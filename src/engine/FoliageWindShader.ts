import * as THREE from 'three';

export const MAX_FOLIAGE_BENDERS = 8;

export interface FoliageWindUniforms {
  uTime: { value: number };
  uWindDir: { value: THREE.Vector2 };
  uWindSpeed: { value: number }; // km/h (e.g. 12 = gentle breeze, 45 = coastal monsoon gale)
  /** Up to 8 active entities (player + nearest dinosaurs/vehicles): (worldX, worldY, worldZ, bendRadius) */
  uBenders?: { value: THREE.Vector4[] };
}

export interface FoliageWindOptions {
  /** Base bend multiplier applied to pow(heightAboveRoot, 1.5). Tuned separately for trees/shrubs vs grass cards. */
  bendScale: number;
  /** Secondary fast canopy leaf-flutter amplitude (strictly bounded so leaf blocks NEVER detach from branches!) */
  flutterAmp: number;
  /** If true, treats entire mesh as flexible blade/leaf (grass cards, ferns, horsetails) without requiring aWindData attribute */
  isCardFoliage?: boolean;
  /** If true, soft foliage (ferns, horsetails, cycads, grass) bends smoothly aside when explorer or dinosaurs walk through it */
  enableParting?: boolean;
  /** Strength multiplier for foliage-parting displacement (default 1.0) */
  partingStrength?: number;
  /** Unique cache key suffix so Three.js caches compiled shader programs cleanly */
  cacheKey: string;
}

/**
 * Shared global bender array updated once per frame in GameCanvas.tsx (zero GC churn!)
 * Slot 0 = Explorer / active vehicle; Slots 1..7 = 7 nearest terrestrial dinosaurs.
 */
const sharedBenders: THREE.Vector4[] = Array.from(
  { length: MAX_FOLIAGE_BENDERS },
  () => new THREE.Vector4(0, -99999, 0, 0)
);
const _maxBenderSlots = MAX_FOLIAGE_BENDERS - 1;
const _topBenderDistSq = new Float64Array(_maxBenderSlots);
const _topBenderX = new Float64Array(_maxBenderSlots);
const _topBenderY = new Float64Array(_maxBenderSlots);
const _topBenderZ = new Float64Array(_maxBenderSlots);
const _topBenderR = new Float64Array(_maxBenderSlots);

/**
 * FoliageWindShader.ts
 * Root-anchored hierarchical GPU wind bending + live explorer/dinosaur foliage-parting via Material.onBeforeCompile:
 *
 * 1. Uses each tree/shrub/fern's exact ground-root anchor (aBaseY / instance world base) + uWindDir + uWindSpeed + uTime.
 * 2. Bends trunks and branches progressively from STRICTLY 0 movement at the roots up to smooth swaying
 *    at the crown via pow(heightAboveRoot, 1.5), projecting world-space uWindDir into each rotated
 *    instance's local frame so every tree in the valley bends cohesively downwind with sweeping spatial gusts!
 * 3. Adds a faster, tightly bounded secondary leaf-flutter shimmer ONLY on canopy cubes (aWindData.x = 1.0),
 *    preserving 100% solid branch-to-canopy attachment even in 48 km/h Coastal Monsoon storm gales.
 * 4. Soft prehistoric flora (ferns, Equisetum horsetails, cycad fronds, tall grass) parts radially away
 *    from passing explorer boots and dinosaur legs/bodies in real time on the GPU!
 */
export class FoliageWindShader {
  public static getSharedBendersUniform(): { value: THREE.Vector4[] } {
    return { value: sharedBenders };
  }

  /**
   * Updates the 8 GPU bender slots once per frame with zero heap allocations.
   */
  public static updateBenders(
    playerPos: THREE.Vector3,
    playerRadius: number,
    creatures: { state: { position: { x: number; y: number; z: number }; species: { habitat: string; lengthMeters: number; rigTemplate?: string }; isDead?: boolean; isJuvenile?: boolean } }[]
  ): void {
    // Slot 0: Explorer (or vehicle)
    sharedBenders[0].set(playerPos.x, playerPos.y, playerPos.z, playerRadius);

    // Collect up to 7 nearest terrestrial creatures within 48m with zero heap allocations
    let topCount = 0;
    const maxDistSq = 48 * 48;
    for (let i = 0; i < creatures.length; i++) {
      const st = creatures[i].state;
      if (st.isDead || st.species.habitat !== 'terrestrial') continue;
      const dx = st.position.x - playerPos.x;
      const dz = st.position.z - playerPos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq > maxDistSq) continue;
      if (topCount === _maxBenderSlots && dSq >= _topBenderDistSq[_maxBenderSlots - 1]) continue;

      const scale = st.isJuvenile ? 0.52 : 1.0;
      const radius =
        st.species.rigTemplate === 'cynodont_mammaliaform'
          ? 0.34
          : THREE.MathUtils.clamp(st.species.lengthMeters * 0.24 * scale, 0.9, 3.2);

      let insertIdx = topCount < _maxBenderSlots ? topCount : _maxBenderSlots - 1;
      if (topCount < _maxBenderSlots) topCount++;
      while (insertIdx > 0 && _topBenderDistSq[insertIdx - 1] > dSq) {
        _topBenderDistSq[insertIdx] = _topBenderDistSq[insertIdx - 1];
        _topBenderX[insertIdx] = _topBenderX[insertIdx - 1];
        _topBenderY[insertIdx] = _topBenderY[insertIdx - 1];
        _topBenderZ[insertIdx] = _topBenderZ[insertIdx - 1];
        _topBenderR[insertIdx] = _topBenderR[insertIdx - 1];
        insertIdx--;
      }
      _topBenderDistSq[insertIdx] = dSq;
      _topBenderX[insertIdx] = st.position.x;
      _topBenderY[insertIdx] = st.position.y;
      _topBenderZ[insertIdx] = st.position.z;
      _topBenderR[insertIdx] = radius;
    }

    for (let i = 0; i < topCount; i++) {
      sharedBenders[i + 1].set(_topBenderX[i], _topBenderY[i], _topBenderZ[i], _topBenderR[i]);
    }

    for (let i = topCount + 1; i < MAX_FOLIAGE_BENDERS; i++) {
      sharedBenders[i].set(0, -99999, 0, 0);
    }
  }

  public static apply(
    material: THREE.MeshStandardMaterial,
    uniforms: FoliageWindUniforms,
    options: FoliageWindOptions
  ): void {
    const isCard = !!options.isCardFoliage;
    const enableParting = options.enableParting ?? isCard;
    const partingStrength = options.partingStrength ?? 1.0;
    const bendersUniform = uniforms.uBenders ?? { value: sharedBenders };

    material.customProgramCacheKey = () =>
      `foliage_wind_v3_${options.cacheKey}_${enableParting ? 'part' : 'rigid'}`;

    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uniforms.uTime;
      shader.uniforms.uWindDir = uniforms.uWindDir;
      shader.uniforms.uWindSpeed = uniforms.uWindSpeed;
      shader.uniforms.uBenders = bendersUniform;

      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `
        #include <common>
        uniform float uTime;
        uniform vec2 uWindDir;
        uniform float uWindSpeed;
        ${enableParting ? `uniform vec4 uBenders[${MAX_FOLIAGE_BENDERS}];` : ''}
        #ifdef USE_INSTANCING
          attribute float aBaseY;
        #endif
        ${isCard ? '' : 'attribute vec2 aWindData;'}
        `
      );

      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        {
          // Compute world-space instance root anchor & local-to-world axis scale
          #ifdef USE_INSTANCING
            vec3 instOrigin = instanceMatrix[3].xyz;
            float sx = max(length(instanceMatrix[0].xyz), 0.001);
            float sy = max(length(instanceMatrix[1].xyz), 0.001);
            float sz = max(length(instanceMatrix[2].xyz), 0.001);
            vec3 axisX = instanceMatrix[0].xyz / sx;
            vec3 axisZ = instanceMatrix[2].xyz / sz;
            float rootAnchorY = (aBaseY > -9000.0) ? aBaseY : instOrigin.y;
            vec3 vertexWorldPos = (instanceMatrix * vec4(transformed, 1.0)).xyz;
            float vertexWorldY = vertexWorldPos.y;
          #else
            vec3 instOrigin = modelMatrix[3].xyz;
            float sx = max(length(modelMatrix[0].xyz), 0.001);
            float sy = max(length(modelMatrix[1].xyz), 0.001);
            float sz = max(length(modelMatrix[2].xyz), 0.001);
            vec3 axisX = modelMatrix[0].xyz / sx;
            vec3 axisZ = modelMatrix[2].xyz / sz;
            float rootAnchorY = instOrigin.y;
            vec3 vertexWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
            float vertexWorldY = vertexWorldPos.y;
          #endif

          // Strict 0.0 movement at & below ground roots!
          float heightAboveRoot = max(0.0, vertexWorldY - rootAnchorY);

          ${
            isCard
              ? `float leafWeight = clamp(heightAboveRoot * 1.25, 0.0, 1.0);
                 float partBendScale = ${options.bendScale.toFixed(4)};`
              : `float leafWeight = aWindData.x;
                 float partBendScale = aWindData.y * ${options.bendScale.toFixed(4)};`
          }

          vec2 worldDispXZ = vec2(0.0);
          float extraDipY = 0.0;

          if (heightAboveRoot > 0.001 && partBendScale > 0.0001) {
            // Normalize physical wind speed (12 km/h = gentle breeze ~0.6, 45 km/h = monsoon gale ~2.6)
            float windNorm = clamp(uWindSpeed / 18.0, 0.12, 3.0);
            float windForce = pow(windNorm, 1.32);

            // Rolling spatial gust front sweeping across the canyon along uWindDir
            float gustTravel = dot(instOrigin.xz, uWindDir) * 0.055;
            float primaryPhase = uTime * (1.25 + windNorm * 0.85) - gustTravel;
            float macroGust = 0.5 + 0.5 * sin(uTime * 0.48 - gustTravel * 0.55);
            float swayOsc = sin(primaryPhase) * 0.62 + sin(primaryPhase * 1.73 + 1.1) * 0.24 + cos(primaryPhase * 0.51) * 0.14;

            // Steady downwind lean + dynamic surging gust oscillation
            float steadyLean = 0.38 * windForce * (0.65 + 0.35 * macroGust);
            float dynamicSway = (0.34 + 0.42 * macroGust) * windForce * swayOsc;
            float crossSway = sin(primaryPhase * 0.83 + 2.1) * 0.14 * windForce;

            // Hierarchical progressive root-to-crown bend: strictly 0 at root, pow(h, 1.5) up trunk & branches!
            float hCurve = pow(min(heightAboveRoot, 14.5), 1.5) * partBendScale;
            float bendDownwind = clamp((steadyLean + dynamicSway) * hCurve, -2.4, 2.8);
            float bendCross = clamp(crossSway * hCurve, -0.9, 0.9);

            vec2 perpDir = vec2(-uWindDir.y, uWindDir.x);
            worldDispXZ += uWindDir * bendDownwind + perpDir * bendCross;

            // Secondary faster localized leaf-flutter shimmer ONLY on canopy cubes (tightly bounded so leaves NEVER detach!)
            if (leafWeight > 0.01) {
              float flutterFreq = 3.8 + windNorm * 3.4;
              float vPhase = uTime * flutterFreq + dot(instOrigin.xz, vec2(0.31, 0.27)) + (transformed.x + transformed.z) * 1.75 + transformed.y * 0.95;
              float flutterMag = ${options.flutterAmp.toFixed(4)} * leafWeight * clamp(windNorm * 0.85, 0.2, 1.85);
              float flX = sin(vPhase) * flutterMag;
              float flZ = cos(vPhase * 1.19 + 0.7) * flutterMag;
              float flY = sin(vPhase * 1.43 + 1.5) * flutterMag * 0.42;
              worldDispXZ += vec2(flX, flZ);
              transformed.y += flY / sy;
            }
          }

          ${
            enableParting
              ? `
          // Live Player & Dinosaur Foliage-Parting: soft fronds, horsetails & cycads bend smoothly aside!
          if (heightAboveRoot > 0.02) {
            float flexWeight = clamp(heightAboveRoot * 0.85, 0.0, 1.35) * ${partingStrength.toFixed(3)};
            for (int bi = 0; bi < ${MAX_FOLIAGE_BENDERS}; bi++) {
              vec4 b = uBenders[bi];
              if (b.w > 0.05) {
                float dyB = abs(rootAnchorY - b.y);
                if (dyB < 4.5) {
                  vec2 toPlant = vertexWorldPos.xz - b.xz;
                  float distSq = dot(toPlant, toPlant);
                  float rad = b.w + 0.65;
                  if (distSq < rad * rad) {
                    float dist = sqrt(max(distSq, 0.0004));
                    float push = smoothstep(rad, 0.0, dist);
                    vec2 dirXZ = (dist > 0.01) ? (toPlant / dist) : vec2(1.0, 0.0);
                    float mag = push * push * flexWeight * min(b.w * 0.62, 1.35);
                    worldDispXZ += dirXZ * mag;
                    extraDipY += mag * 0.32;
                  }
                }
              }
            }
          }
          `
              : ''
          }

          if (dot(worldDispXZ, worldDispXZ) > 0.000001) {
            vec3 worldDisp3 = vec3(worldDispXZ.x, 0.0, worldDispXZ.y);
            transformed.x += dot(worldDisp3, axisX) / sx;
            transformed.z += dot(worldDisp3, axisZ) / sz;

            // Subtle arc-length vertical dip so bending stalks/trunks curve gracefully rather than stretching upward
            float bendLenSq = dot(worldDispXZ, worldDispXZ);
            float arcDip = min(heightAboveRoot * 0.24, bendLenSq * 0.048 / max(heightAboveRoot, 0.8)) + extraDipY;
            transformed.y -= arcDip / sy;
          }
        }
        `
      );
    };

    material.needsUpdate = true;
  }
}
