import * as THREE from 'three';
import type { AmbientParticleKind } from './RealWeatherService';
import { getActiveRegion } from './PermianCutlerBiome';
import { FloraLifecycleSystem, type TreeCanopyAnchor } from './FloraLifecycleSystem';
import { getEffectiveWaterLevel } from './AquaticBoundaryAI';
import { createInstancedAlphaBasicMaterial } from './RigOptimizationUtils';

export interface DisturbanceSource {
  position: THREE.Vector3;
  radius: number;
}

/**
 * VisceralFXManager
 * Handles pooled particle systems, camera shake, footstep dust/splash rings,
 * wind-driven Blockbench falling leaves / fern spores / canyon dust,
 * and wind-slanted rain streak sheets.
 */
export class VisceralFXManager {
  private scene: THREE.Scene;
  private cameraShakeIntensity = 0;
  private cameraShakeDecay = 4.0;
  private disturbanceSources: DisturbanceSource[] = [];

  // Particle Pools
  private dustPoints!: THREE.Points;
  private dustPositions!: Float32Array;
  private dustVelocities!: Float32Array;
  private dustLifetimes!: Float32Array;
  private dustCount = 180;
  private nextDustIdx = 0;

  private splashRingMesh!: THREE.InstancedMesh;
  private splashRingGeo!: THREE.RingGeometry;
  private splashRingMat!: THREE.MeshBasicMaterial;
  private splashRingOpacityAttr!: THREE.InstancedBufferAttribute;
  private splashRingPosX!: Float32Array;
  private splashRingPosY!: Float32Array;
  private splashRingPosZ!: Float32Array;
  private splashRingLifetimes: number[] = [];
  private splashRingBaseScales: number[] = [];
  private splashRingExpandRates: number[] = [];
  private splashRingDecayRates: number[] = [];
  private splashRingMax = 48;
  private nextSplashIdx = 0;

  // Floating sunlit motes / humid spores
  private atmospherePoints!: THREE.Points;
  private atmospherePositions!: Float32Array;
  private atmosphereMat!: THREE.PointsMaterial;
  private atmosphereCount = 260;

  // Wind-slanted rain streak sheets (LineSegments — 2 vertices per streak)
  private rainLines!: THREE.LineSegments;
  private rainLinePositions!: Float32Array;
  private rainDropOrigins!: Float32Array; // x, y, z per drop
  private rainDropSpeeds!: Float32Array;
  private rainMat!: THREE.LineBasicMaterial;
  private rainCount = 900;
  public isRaining = false;

  // Pooled Blockbench pixel wind-blown leaves / spores / canyon dust cuboids
  private windMotesMesh!: THREE.InstancedMesh;
  private windMoteCount = 150;
  private windMotePos!: Float32Array;
  private windMotePhase!: Float32Array;
  private windMoteSpeed!: Float32Array;
  private windMoteScale!: Float32Array;
  // Pooled Blockbench BoxGeometry snow blizzard flakes
  private snowFlakesMesh!: THREE.InstancedMesh;
  private snowFlakeCount = 360;
  private snowFlakePos!: Float32Array;
  private snowFlakePhase!: Float32Array;
  private snowFlakeSpeed!: Float32Array;
  private snowFlakeScale!: Float32Array;

  private activeParticleKind: AmbientParticleKind = 'spores';
  private cachedCanopies: TreeCanopyAnchor[] = [];
  private canopyQueryTimer = 0;
  private lastCanopyQueryX = 1e9;
  private lastCanopyQueryZ = 1e9;
  private tempObj = new THREE.Object3D();
  private tempColor = new THREE.Color();
  private fxTime = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.initDustPool();
    this.initSplashPool();
    this.initAtmosphericParticles();
    this.initWindMotesPool();
    this.initRainPool();
    this.initSnowPool();
  }

  // ==========================================
  // POOLED DUST & MUD PUFFS
  // ==========================================
  private initDustPool() {
    const geo = new THREE.BufferGeometry();
    this.dustPositions = new Float32Array(this.dustCount * 3);
    this.dustVelocities = new Float32Array(this.dustCount * 3);
    this.dustLifetimes = new Float32Array(this.dustCount);

    for (let i = 0; i < this.dustCount; i++) {
      this.dustPositions[i * 3 + 1] = -999; // hide under world
      this.dustLifetimes[i] = 0;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(this.dustPositions, 3));

    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(16, 16, 2, 16, 16, 15);
    grad.addColorStop(0, 'rgba(215, 175, 135, 0.85)');
    grad.addColorStop(0.5, 'rgba(180, 140, 100, 0.4)');
    grad.addColorStop(1, 'rgba(180, 140, 100, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, 32);

    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.PointsMaterial({
      map: tex,
      size: 0.8,
      transparent: true,
      depthWrite: false,
      opacity: 0.7,
      vertexColors: false,
    });

    this.dustPoints = new THREE.Points(geo, mat);
    this.dustPoints.frustumCulled = false;
    this.scene.add(this.dustPoints);
  }

  public emitFootstep(pos: THREE.Vector3, isWater: boolean, scale = 1.0) {
    if (isWater) {
      this.emitWaterSplash(pos, scale);
      return;
    }

    for (let p = 0; p < 4; p++) {
      const idx = this.nextDustIdx;
      this.nextDustIdx = (this.nextDustIdx + 1) % this.dustCount;

      this.dustPositions[idx * 3] = pos.x + (Math.random() - 0.5) * 0.4 * scale;
      this.dustPositions[idx * 3 + 1] = pos.y + 0.1;
      this.dustPositions[idx * 3 + 2] = pos.z + (Math.random() - 0.5) * 0.4 * scale;

      this.dustVelocities[idx * 3] = (Math.random() - 0.5) * 0.8;
      this.dustVelocities[idx * 3 + 1] = 0.4 + Math.random() * 0.5;
      this.dustVelocities[idx * 3 + 2] = (Math.random() - 0.5) * 0.8;

      this.dustLifetimes[idx] = 1.0;
    }
    this.dustPoints.geometry.attributes.position.needsUpdate = true;
  }

  /**
   * Subtle badlands gravel/dust puffs kicked up behind boots during downhill braking
   * and steep loose-scree cliff slides (zero extra draw calls, reuses pooled dustPoints).
   */
  public emitSlopeDust(pos: THREE.Vector3, dirX: number, dirZ: number, intensity = 0.7) {
    const count = intensity > 0.8 ? 3 : 2;
    for (let p = 0; p < count; p++) {
      const idx = this.nextDustIdx;
      this.nextDustIdx = (this.nextDustIdx + 1) % this.dustCount;

      this.dustPositions[idx * 3] = pos.x + (Math.random() - 0.5) * 0.34;
      this.dustPositions[idx * 3 + 1] = pos.y + 0.08 + Math.random() * 0.08;
      this.dustPositions[idx * 3 + 2] = pos.z + (Math.random() - 0.5) * 0.34;

      this.dustVelocities[idx * 3] = -dirX * (0.45 + Math.random() * 0.5) + (Math.random() - 0.5) * 0.55;
      this.dustVelocities[idx * 3 + 1] = 0.35 + Math.random() * 0.45 * intensity;
      this.dustVelocities[idx * 3 + 2] = -dirZ * (0.45 + Math.random() * 0.5) + (Math.random() - 0.5) * 0.55;

      this.dustLifetimes[idx] = 0.55 + Math.random() * 0.35;
    }
    this.dustPoints.geometry.attributes.position.needsUpdate = true;
  }

  /**
   * Heavy dirt/dust kick-up burst for dinosaur combat impacts, horn charges, tail slams,
   * rear stomps, and stagger braking skids.
   */
  public emitCombatDust(
    pos: { x: number; y: number; z: number },
    dirX = 0,
    dirZ = 0,
    count = 10,
    spread = 1.4
  ) {
    const safeCount = Math.min(20, Math.max(4, count));
    for (let p = 0; p < safeCount; p++) {
      const idx = this.nextDustIdx;
      this.nextDustIdx = (this.nextDustIdx + 1) % this.dustCount;

      const angle = Math.random() * Math.PI * 2;
      const rad = Math.random() * spread;
      this.dustPositions[idx * 3] = pos.x + Math.cos(angle) * rad;
      this.dustPositions[idx * 3 + 1] = pos.y + 0.14 + Math.random() * 0.25;
      this.dustPositions[idx * 3 + 2] = pos.z + Math.sin(angle) * rad;

      this.dustVelocities[idx * 3] = dirX * (1.2 + Math.random() * 1.4) + Math.cos(angle) * (1.0 + Math.random() * 1.6);
      this.dustVelocities[idx * 3 + 1] = 0.8 + Math.random() * 1.4;
      this.dustVelocities[idx * 3 + 2] = dirZ * (1.2 + Math.random() * 1.4) + Math.sin(angle) * (1.0 + Math.random() * 1.6);

      this.dustLifetimes[idx] = 0.85 + Math.random() * 0.45;
    }
    this.dustPoints.geometry.attributes.position.needsUpdate = true;
  }

  // ==========================================
  // POOLED EXPANDING WATER SPLASH RINGS
  // ==========================================
  private initSplashPool() {
    this.splashRingGeo = new THREE.RingGeometry(0.1, 0.25, 16);
    this.splashRingGeo.rotateX(-Math.PI / 2);

    const opacities = new Float32Array(this.splashRingMax);
    this.splashRingOpacityAttr = new THREE.InstancedBufferAttribute(opacities, 1);
    this.splashRingOpacityAttr.setUsage(THREE.DynamicDrawUsage);
    this.splashRingGeo.setAttribute('aOpacity', this.splashRingOpacityAttr);

    this.splashRingMat = createInstancedAlphaBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    this.splashRingMesh = new THREE.InstancedMesh(this.splashRingGeo, this.splashRingMat, this.splashRingMax);
    this.splashRingMesh.name = 'SplashRings_Instanced';
    this.splashRingMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.splashRingMesh.frustumCulled = false;
    this.splashRingMesh.castShadow = false;
    this.splashRingMesh.receiveShadow = false;
    this.splashRingMesh.visible = false;

    this.splashRingPosX = new Float32Array(this.splashRingMax);
    this.splashRingPosY = new Float32Array(this.splashRingMax);
    this.splashRingPosZ = new Float32Array(this.splashRingMax);

    this.tempObj.position.set(0, -999, 0);
    this.tempObj.rotation.set(0, 0, 0);
    this.tempObj.scale.set(0.0001, 0.0001, 0.0001);
    this.tempObj.updateMatrix();
    this.tempColor.setHex(0x90e0ef);

    for (let i = 0; i < this.splashRingMax; i++) {
      this.splashRingPosY[i] = -999;
      this.splashRingMesh.setMatrixAt(i, this.tempObj.matrix);
      this.splashRingMesh.setColorAt(i, this.tempColor);
      this.splashRingLifetimes.push(0);
      this.splashRingBaseScales.push(1.0);
      this.splashRingExpandRates.push(3.5);
      this.splashRingDecayRates.push(1.8);
    }
    this.splashRingMesh.instanceMatrix.needsUpdate = true;
    if (this.splashRingMesh.instanceColor) {
      this.splashRingMesh.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.splashRingMesh);
  }

  public emitWaterSplash(pos: THREE.Vector3, scale = 1.0) {
    const idx = this.nextSplashIdx;
    this.nextSplashIdx = (this.nextSplashIdx + 1) % this.splashRingMax;

    this.splashRingPosX[idx] = pos.x;
    this.splashRingPosY[idx] = pos.y + 0.05;
    this.splashRingPosZ[idx] = pos.z;
    this.splashRingBaseScales[idx] = scale;
    this.splashRingExpandRates[idx] = 3.5;
    this.splashRingDecayRates[idx] = 1.8;
    this.splashRingLifetimes[idx] = 1.0;

    this.tempColor.setHex(0x90e0ef);
    this.splashRingMesh.setColorAt(idx, this.tempColor);
    if (this.splashRingMesh.instanceColor) this.splashRingMesh.instanceColor.needsUpdate = true;
    this.splashRingOpacityAttr.setX(idx, 0.72);
    this.splashRingOpacityAttr.needsUpdate = true;
    this.tempObj.position.set(pos.x, pos.y + 0.05, pos.z);
    this.tempObj.rotation.set(0, 0, 0);
    this.tempObj.scale.set(scale * 0.5, scale * 0.5, scale * 0.5);
    this.tempObj.updateMatrix();
    this.splashRingMesh.setMatrixAt(idx, this.tempObj.matrix);
    this.splashRingMesh.instanceMatrix.needsUpdate = true;
    this.splashRingMesh.visible = true;
  }

  /**
   * Broad, smooth expanding wake ring on the river surface for swimming marine giants (Mosasaurus, etc.).
   */
  public emitSwimWake(x: number, waterY: number, z: number, scale = 2.0) {
    const idx = this.nextSplashIdx;
    this.nextSplashIdx = (this.nextSplashIdx + 1) % this.splashRingMax;

    this.splashRingPosX[idx] = x;
    this.splashRingPosY[idx] = waterY + 0.06;
    this.splashRingPosZ[idx] = z;
    this.splashRingBaseScales[idx] = scale;
    this.splashRingExpandRates[idx] = 5.4;
    this.splashRingDecayRates[idx] = 0.62;
    this.splashRingLifetimes[idx] = 1.0;

    this.tempColor.setHex(0xcbe8f0);
    this.splashRingMesh.setColorAt(idx, this.tempColor);
    if (this.splashRingMesh.instanceColor) this.splashRingMesh.instanceColor.needsUpdate = true;
    this.splashRingOpacityAttr.setX(idx, 0.52);
    this.splashRingOpacityAttr.needsUpdate = true;
    this.tempObj.position.set(x, waterY + 0.06, z);
    this.tempObj.rotation.set(0, 0, 0);
    this.tempObj.scale.set(scale * 0.85, scale * 0.85, scale * 0.85);
    this.tempObj.updateMatrix();
    this.splashRingMesh.setMatrixAt(idx, this.tempObj.matrix);
    this.splashRingMesh.instanceMatrix.needsUpdate = true;
    this.splashRingMesh.visible = true;
  }

  // ==========================================
  // FLOATING SPORES & SUN MOTES
  // ==========================================
  private initAtmosphericParticles() {
    const geo = new THREE.BufferGeometry();
    this.atmospherePositions = new Float32Array(this.atmosphereCount * 3);

    for (let i = 0; i < this.atmosphereCount; i++) {
      this.atmospherePositions[i * 3] = (Math.random() - 0.5) * 80;
      this.atmospherePositions[i * 3 + 1] = Math.random() * 20;
      this.atmospherePositions[i * 3 + 2] = (Math.random() - 0.5) * 80;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(this.atmospherePositions, 3));

    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 16;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(8, 8, 1, 8, 8, 7);
    grad.addColorStop(0, 'rgba(255, 240, 185, 0.9)');
    grad.addColorStop(1, 'rgba(255, 220, 140, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 16, 16);

    const tex = new THREE.CanvasTexture(canvas);
    this.atmosphereMat = new THREE.PointsMaterial({
      map: tex,
      size: 0.34,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });

    this.atmospherePoints = new THREE.Points(geo, this.atmosphereMat);
    this.atmospherePoints.frustumCulled = false;
    this.scene.add(this.atmospherePoints);
  }

  // ==========================================
  // WIND-BLOWN BLOCKBENCH LEAVES / FERN SPORES / CANYON DUST CUBOIDS
  // Strict BoxGeometry pixel-art seasonal debris driven by uWindDir & uWindSpeed
  // ==========================================
  private initWindMotesPool() {
    const geo = new THREE.BoxGeometry(0.16, 0.032, 0.11);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.84,
      metalness: 0.0,
    });

    this.windMotesMesh = new THREE.InstancedMesh(geo, mat, this.windMoteCount);
    this.windMotesMesh.frustumCulled = false;
    this.windMotesMesh.castShadow = false;
    this.windMotesMesh.receiveShadow = false;

    this.windMotePos = new Float32Array(this.windMoteCount * 3);
    this.windMotePhase = new Float32Array(this.windMoteCount);
    this.windMoteSpeed = new Float32Array(this.windMoteCount);
    this.windMoteScale = new Float32Array(this.windMoteCount);

    for (let i = 0; i < this.windMoteCount; i++) {
      this.windMotePos[i * 3] = (Math.random() - 0.5) * 68;
      this.windMotePos[i * 3 + 1] = Math.random() * 18;
      this.windMotePos[i * 3 + 2] = (Math.random() - 0.5) * 68;
      this.windMotePhase[i] = Math.random() * Math.PI * 2;
      this.windMoteSpeed[i] = 0.65 + Math.random() * 0.85;
      this.windMoteScale[i] = 0.7 + Math.random() * 0.75;
    }

    this.applyWindMotePalette('spores');
    this.scene.add(this.windMotesMesh);
  }

  private activePaletteRegion = '';

  private applyWindMotePalette(kind: AmbientParticleKind) {
    this.activeParticleKind = kind;
    const region = getActiveRegion();
    this.activePaletteRegion = region;
    const sporePalette = [0xcbe07e, 0xe8e49c, 0x9ec46a, 0xf2df8d];
    const dustPalette = region === 'cutler_permian'
      ? [0xcf6342, 0xb84c2e, 0xdfa06e, 0xa83e26]
      : [0xd4a976, 0xc4915e, 0xe2c396, 0xb5804f];
    const leafPalette = [0x6e9e3e, 0xa89b3c, 0xcf9b38, 0x4f7c30, 0xbd7332];
    const snowPalette = [0xf4f9ff, 0xe2f0fb, 0xd4e8f7, 0xffffff];

    const pal =
      kind === 'snow'
        ? snowPalette
        : kind === 'leaves'
          ? leafPalette
          : kind === 'dust'
            ? dustPalette
            : sporePalette;
    for (let i = 0; i < this.windMoteCount; i++) {
      this.tempColor.setHex(pal[i % pal.length]);
      this.windMotesMesh.setColorAt(i, this.tempColor);
    }
    if (this.windMotesMesh.instanceColor) {
      this.windMotesMesh.instanceColor.needsUpdate = true;
    }

    // Also subtly shift ambient spore mote color
    if (kind === 'snow') {
      this.atmosphereMat.color.setHex(0xe8f4ff);
      this.atmosphereMat.opacity = 0.62;
    } else if (kind === 'dust') {
      this.atmosphereMat.color.setHex(region === 'cutler_permian' ? 0xe8a87c : 0xebd0a7);
      this.atmosphereMat.opacity = region === 'cutler_permian' ? 0.52 : 0.42;
    } else if (kind === 'leaves') {
      this.atmosphereMat.color.setHex(0xd4e2cf);
      this.atmosphereMat.opacity = 0.34;
    } else {
      this.atmosphereMat.color.setHex(0xf2f0b5);
      this.atmosphereMat.opacity = 0.64;
    }
  }

  // ==========================================
  // WIND-SLANTED RAIN STREAK SHEETS (LineSegments)
  // ==========================================
  private initRainPool() {
    const geo = new THREE.BufferGeometry();
    this.rainLinePositions = new Float32Array(this.rainCount * 2 * 3);
    this.rainDropOrigins = new Float32Array(this.rainCount * 3);
    this.rainDropSpeeds = new Float32Array(this.rainCount);

    for (let i = 0; i < this.rainCount; i++) {
      this.rainDropOrigins[i * 3] = (Math.random() - 0.5) * 64;
      this.rainDropOrigins[i * 3 + 1] = Math.random() * 26;
      this.rainDropOrigins[i * 3 + 2] = (Math.random() - 0.5) * 64;
      this.rainDropSpeeds[i] = 24.0 + Math.random() * 14.0;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(this.rainLinePositions, 3));

    this.rainMat = new THREE.LineBasicMaterial({
      color: 0xc8dcf0,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });

    this.rainLines = new THREE.LineSegments(geo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);
  }

  // ==========================================
  // SWEEPING WHITEOUT SNOW BLIZZARD CUBOIDS (Strict BoxGeometry)
  // ==========================================
  private initSnowPool() {
    const geo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xf4faff,
      emissive: 0x3b5870,
      emissiveIntensity: 0.28,
      roughness: 0.62,
      metalness: 0.0,
    });

    this.snowFlakesMesh = new THREE.InstancedMesh(geo, mat, this.snowFlakeCount);
    this.snowFlakesMesh.frustumCulled = false;
    this.snowFlakesMesh.castShadow = false;
    this.snowFlakesMesh.receiveShadow = false;
    this.snowFlakesMesh.visible = false;

    this.snowFlakePos = new Float32Array(this.snowFlakeCount * 3);
    this.snowFlakePhase = new Float32Array(this.snowFlakeCount);
    this.snowFlakeSpeed = new Float32Array(this.snowFlakeCount);
    this.snowFlakeScale = new Float32Array(this.snowFlakeCount);

    const snowTints = [0xffffff, 0xe8f4ff, 0xd8ecfa, 0xf6fbff];
    for (let i = 0; i < this.snowFlakeCount; i++) {
      this.snowFlakePos[i * 3] = (Math.random() - 0.5) * 56;
      this.snowFlakePos[i * 3 + 1] = Math.random() * 20;
      this.snowFlakePos[i * 3 + 2] = (Math.random() - 0.5) * 56;
      this.snowFlakePhase[i] = Math.random() * Math.PI * 2;
      this.snowFlakeSpeed[i] = 0.72 + Math.random() * 0.78;
      this.snowFlakeScale[i] = 0.65 + Math.random() * 1.15;
      this.tempColor.setHex(snowTints[i % snowTints.length]);
      this.snowFlakesMesh.setColorAt(i, this.tempColor);
    }
    if (this.snowFlakesMesh.instanceColor) {
      this.snowFlakesMesh.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.snowFlakesMesh);
  }

  // ==========================================
  // CAMERA SHAKE
  // ==========================================
  public triggerCameraShake(intensity = 0.5) {
    this.cameraShakeIntensity = Math.max(this.cameraShakeIntensity, intensity);
  }

  public getCameraShakeOffset(delta: number): { x: number; y: number } {
    if (this.cameraShakeIntensity <= 0.001) {
      this.cameraShakeIntensity = 0;
      return { x: 0, y: 0 };
    }

    const shakeX = (Math.random() - 0.5) * this.cameraShakeIntensity * 0.2;
    const shakeY = (Math.random() - 0.5) * this.cameraShakeIntensity * 0.2;
    this.cameraShakeIntensity = Math.max(0, this.cameraShakeIntensity - this.cameraShakeDecay * delta);

    return { x: shakeX, y: shakeY };
  }

  // ==========================================
  // PER-FRAME UPDATE LOOP
  // ==========================================
  public update(
    delta: number,
    playerPos: THREE.Vector3,
    windDir?: THREE.Vector2,
    windSpeedKmh = 14,
    rainIntensity?: number,
    particleKind: AmbientParticleKind = 'spores',
    snowIntensity = 0
  ) {
    const dt = Math.min(delta, 0.05);
    this.fxTime += dt;

    const wdx = windDir ? windDir.x : 0.85;
    const wdz = windDir ? windDir.y : 0.52;
    const windMs = Math.max(1.5, windSpeedKmh * 0.2778); // convert km/h -> m/s

    if (particleKind !== this.activeParticleKind || getActiveRegion() !== this.activePaletteRegion) {
      this.applyWindMotePalette(particleKind);
    }

    // 1. Update dust particles (drifting gently with wind)
    let dustNeedsUpdate = false;
    for (let i = 0; i < this.dustCount; i++) {
      if (this.dustLifetimes[i] > 0) {
        this.dustLifetimes[i] -= dt * 1.5;
        this.dustPositions[i * 3] += (this.dustVelocities[i * 3] + wdx * windMs * 0.14) * dt;
        this.dustPositions[i * 3 + 1] += this.dustVelocities[i * 3 + 1] * dt;
        this.dustPositions[i * 3 + 2] += (this.dustVelocities[i * 3 + 2] + wdz * windMs * 0.14) * dt;

        if (this.dustLifetimes[i] <= 0) {
          this.dustPositions[i * 3 + 1] = -999;
        }
        dustNeedsUpdate = true;
      }
    }
    if (dustNeedsUpdate) {
      this.dustPoints.geometry.attributes.position.needsUpdate = true;
    }

    // 2. Update splash & swim wake rings (1 InstancedMesh draw call)
    let anyActiveSplash = false;
    let splashDirty = false;
    for (let i = 0; i < this.splashRingMax; i++) {
      if (this.splashRingLifetimes[i] > 0) {
        this.splashRingLifetimes[i] -= dt * this.splashRingDecayRates[i];
        const life = Math.max(0, this.splashRingLifetimes[i]);
        if (life <= 0) {
          this.splashRingPosY[i] = -999;
          this.splashRingOpacityAttr.setX(i, 0);
          this.tempObj.position.set(0, -999, 0);
          this.tempObj.rotation.set(0, 0, 0);
          this.tempObj.scale.set(0.0001, 0.0001, 0.0001);
          this.tempObj.updateMatrix();
          this.splashRingMesh.setMatrixAt(i, this.tempObj.matrix);
        } else {
          anyActiveSplash = true;
          const baseScale = this.splashRingBaseScales[i];
          const currentScale = baseScale * (0.65 + (1.0 - life) * this.splashRingExpandRates[i]);
          this.splashRingOpacityAttr.setX(i, life * life * 0.62);
          this.tempObj.position.set(this.splashRingPosX[i], this.splashRingPosY[i], this.splashRingPosZ[i]);
          this.tempObj.rotation.set(0, 0, 0);
          this.tempObj.scale.set(currentScale, currentScale, currentScale);
          this.tempObj.updateMatrix();
          this.splashRingMesh.setMatrixAt(i, this.tempObj.matrix);
        }
        splashDirty = true;
      }
    }
    if (splashDirty) {
      this.splashRingMesh.instanceMatrix.needsUpdate = true;
      this.splashRingOpacityAttr.needsUpdate = true;
    }
    this.splashRingMesh.visible = anyActiveSplash;

    // 3. & 4. Update atmospheric pollen/spores and wind-blown falling leaves / canyon dust
    const isLeaves = particleKind === 'leaves';
    const isDust = particleKind === 'dust';
    const needsTreeCanopy = isLeaves || particleKind === 'spores';

    if (needsTreeCanopy) {
      this.canopyQueryTimer -= dt;
      const movedSq =
        (playerPos.x - this.lastCanopyQueryX) * (playerPos.x - this.lastCanopyQueryX) +
        (playerPos.z - this.lastCanopyQueryZ) * (playerPos.z - this.lastCanopyQueryZ);
      if (this.canopyQueryTimer <= 0 || movedSq > 16.0) {
        this.canopyQueryTimer = 0.35;
        this.lastCanopyQueryX = playerPos.x;
        this.lastCanopyQueryZ = playerPos.z;
        this.cachedCanopies = FloraLifecycleSystem.getNearbyTreeCanopyAnchors(playerPos.x, playerPos.z, 46, 48);
      }
    }

    const posArr = this.atmospherePositions;
    const sporeWind = windMs * 0.28;
    if (needsTreeCanopy) {
      const canopies = this.cachedCanopies;
      if (canopies.length === 0) {
        // Zero live trees nearby (open ocean / bare coastal beach): suppress leaf & pollen particles completely!
        this.atmospherePoints.visible = false;
      } else {
        this.atmospherePoints.visible = true;
        const activeAtmos = Math.min(this.atmosphereCount, Math.max(24, canopies.length * 10));
        this.atmospherePoints.geometry.setDrawRange(0, activeAtmos);

        for (let i = 0; i < activeAtmos; i++) {
          const i3 = i * 3;
          const anchor = canopies[i % canopies.length];

          posArr[i3 + 1] -= dt * 0.24;
          posArr[i3] += (wdx * sporeWind * 0.65 + Math.sin(this.fxTime * 1.1 + i) * 0.32) * dt;
          posArr[i3 + 2] += (wdz * sporeWind * 0.65 + Math.cos(this.fxTime * 0.9 + i) * 0.32) * dt;

          const dx = posArr[i3] - anchor.x;
          const dz = posArr[i3 + 2] - anchor.z;
          const maxDrift = anchor.canopyRadius + 4.5;
          const outOfCanopy =
            dx * dx + dz * dz > maxDrift * maxDrift ||
            posArr[i3 + 1] < anchor.y + 0.45 ||
            posArr[i3 + 1] > anchor.canopyMaxY + 2.0 ||
            posArr[i3 + 1] <= getEffectiveWaterLevel(posArr[i3], posArr[i3 + 2]) + 0.45;

          if (outOfCanopy) {
            const ang = Math.random() * Math.PI * 2;
            const rad = Math.sqrt(Math.random()) * anchor.canopyRadius;
            posArr[i3] = anchor.x + Math.cos(ang) * rad;
            posArr[i3 + 1] = THREE.MathUtils.lerp(anchor.canopyMinY, anchor.canopyMaxY, Math.random());
            posArr[i3 + 2] = anchor.z + Math.sin(ang) * rad;
          }
        }
        this.atmospherePoints.geometry.attributes.position.needsUpdate = true;
      }
    } else {
      this.atmospherePoints.visible = true;
      this.atmospherePoints.geometry.setDrawRange(0, this.atmosphereCount);
      for (let i = 0; i < this.atmosphereCount; i++) {
        posArr[i * 3 + 1] -= dt * 0.26;
        posArr[i * 3] += (wdx * sporeWind + Math.sin(this.fxTime * 1.1 + i) * 0.35) * dt;
        posArr[i * 3 + 2] += (wdz * sporeWind + Math.cos(this.fxTime * 0.9 + i) * 0.35) * dt;

        if (posArr[i * 3 + 1] < playerPos.y - 5) posArr[i * 3 + 1] = playerPos.y + 15;
        if (posArr[i * 3 + 1] > playerPos.y + 18) posArr[i * 3 + 1] = playerPos.y - 2;
        if (posArr[i * 3] < playerPos.x - 40) posArr[i * 3] += 80;
        if (posArr[i * 3] > playerPos.x + 40) posArr[i * 3] -= 80;
        if (posArr[i * 3 + 2] < playerPos.z - 40) posArr[i * 3 + 2] += 80;
        if (posArr[i * 3 + 2] > playerPos.z + 40) posArr[i * 3 + 2] -= 80;
      }
      this.atmospherePoints.geometry.attributes.position.needsUpdate = true;
    }

    // 4. Update wind-blown Blockbench falling leaves / fern spores / canyon dust
    const moteDriftMult = isDust ? 0.95 : isLeaves ? 0.52 : 0.36;
    const moteSinkRate = isLeaves ? 0.95 : isDust ? 0.22 : 0.32;
    const sxBase = isLeaves ? 1.15 : isDust ? 0.42 : 0.38;
    const syBase = isLeaves ? 0.9 : isDust ? 1.2 : 1.1;
    const szBase = isLeaves ? 1.05 : isDust ? 0.42 : 0.38;

    const activeMoteRatio = THREE.MathUtils.clamp((windSpeedKmh - 4) / 26, 0.35, 1.0);

    if (needsTreeCanopy) {
      const canopies = this.cachedCanopies;
      if (canopies.length === 0) {
        this.windMotesMesh.count = 0;
      } else {
        const canopyDensity = Math.min(1.0, canopies.length / 10);
        const activeMotes = Math.max(6, Math.floor(this.windMoteCount * activeMoteRatio * canopyDensity));
        this.windMotesMesh.count = activeMotes;

        for (let i = 0; i < activeMotes; i++) {
          const i3 = i * 3;
          const anchor = canopies[i % canopies.length];
          const ph = this.windMotePhase[i];
          const sp = this.windMoteSpeed[i];
          const flutter = Math.sin(this.fxTime * (2.4 + sp) + ph);
          const swirl = Math.cos(this.fxTime * (1.8 + sp * 0.7) + ph * 1.3);

          this.windMotePos[i3] += (wdx * windMs * moteDriftMult * sp + swirl * 0.65) * dt;
          this.windMotePos[i3 + 1] += (-moteSinkRate * sp + flutter * (isLeaves ? 0.5 : 0.22)) * dt;
          this.windMotePos[i3 + 2] += (wdz * windMs * moteDriftMult * sp + flutter * 0.65) * dt;

          const dx = this.windMotePos[i3] - anchor.x;
          const dz = this.windMotePos[i3 + 2] - anchor.z;
          const maxDrift = anchor.canopyRadius + 5.8;
          const needsRespawn =
            dx * dx + dz * dz > maxDrift * maxDrift ||
            this.windMotePos[i3 + 1] < anchor.y + 0.30 ||
            this.windMotePos[i3 + 1] > anchor.canopyMaxY + 2.2 ||
            this.windMotePos[i3 + 1] <= getEffectiveWaterLevel(this.windMotePos[i3], this.windMotePos[i3 + 2]) + 0.40;

          if (needsRespawn) {
            const ang = Math.random() * Math.PI * 2;
            const rad = Math.sqrt(Math.random()) * anchor.canopyRadius;
            this.windMotePos[i3] = anchor.x + Math.cos(ang) * rad;
            this.windMotePos[i3 + 1] = THREE.MathUtils.lerp(anchor.canopyMinY, anchor.canopyMaxY, Math.random());
            this.windMotePos[i3 + 2] = anchor.z + Math.sin(ang) * rad;
          }

          const sc = this.windMoteScale[i];
          this.tempObj.position.set(this.windMotePos[i3], this.windMotePos[i3 + 1], this.windMotePos[i3 + 2]);
          if (isLeaves) {
            this.tempObj.rotation.set(
              this.fxTime * 2.2 * sp + ph,
              this.fxTime * 1.6 + ph * 0.7,
              Math.sin(this.fxTime * 3.1 + ph) * 1.1
            );
          } else {
            this.tempObj.rotation.set(ph, this.fxTime * 1.2 + ph, ph * 0.5);
          }
          this.tempObj.scale.set(sxBase * sc, syBase * sc, szBase * sc);
          this.tempObj.updateMatrix();
          this.windMotesMesh.setMatrixAt(i, this.tempObj.matrix);
        }
        this.windMotesMesh.instanceMatrix.needsUpdate = true;
      }
    } else {
      // Open-air arid canyon dust motes
      const activeMotes = Math.floor(this.windMoteCount * activeMoteRatio);
      this.windMotesMesh.count = activeMotes;

      for (let i = 0; i < activeMotes; i++) {
        const i3 = i * 3;
        const ph = this.windMotePhase[i];
        const sp = this.windMoteSpeed[i];
        const flutter = Math.sin(this.fxTime * (2.4 + sp) + ph);
        const swirl = Math.cos(this.fxTime * (1.8 + sp * 0.7) + ph * 1.3);

        this.windMotePos[i3] += (wdx * windMs * moteDriftMult * sp + swirl * 0.85) * dt;
        this.windMotePos[i3 + 1] += (-moteSinkRate * sp + flutter * 0.25) * dt;
        this.windMotePos[i3 + 2] += (wdz * windMs * moteDriftMult * sp + flutter * 0.85) * dt;

        if (this.windMotePos[i3] < playerPos.x - 32) this.windMotePos[i3] += 64;
        else if (this.windMotePos[i3] > playerPos.x + 32) this.windMotePos[i3] -= 64;

        if (this.windMotePos[i3 + 2] < playerPos.z - 32) this.windMotePos[i3 + 2] += 64;
        else if (this.windMotePos[i3 + 2] > playerPos.z + 32) this.windMotePos[i3 + 2] -= 64;

        if (this.windMotePos[i3 + 1] < playerPos.y - 3) {
          this.windMotePos[i3 + 1] = playerPos.y + 11 + Math.random() * 6;
        } else if (this.windMotePos[i3 + 1] > playerPos.y + 18) {
          this.windMotePos[i3 + 1] = playerPos.y + 1.5;
        }

        const sc = this.windMoteScale[i];
        this.tempObj.position.set(this.windMotePos[i3], this.windMotePos[i3 + 1], this.windMotePos[i3 + 2]);
        this.tempObj.rotation.set(ph, this.fxTime * 1.2 + ph, ph * 0.5);
        this.tempObj.scale.set(sxBase * sc, syBase * sc, szBase * sc);
        this.tempObj.updateMatrix();
        this.windMotesMesh.setMatrixAt(i, this.tempObj.matrix);
      }
      this.windMotesMesh.instanceMatrix.needsUpdate = true;
    }

    // 5. Update wind-slanted rain streak sheets
    const effectiveRain = rainIntensity !== undefined ? rainIntensity : this.isRaining ? 0.65 : 0.0;
    if (effectiveRain > 0.04) {
      this.rainLines.visible = true;
      const activeStreaks = Math.max(80, Math.floor(this.rainCount * THREE.MathUtils.clamp(effectiveRain, 0.1, 1.0)));
      this.rainLines.geometry.setDrawRange(0, activeStreaks * 2);
      this.rainMat.opacity = THREE.MathUtils.lerp(0.20, 0.62, THREE.MathUtils.clamp(effectiveRain, 0, 1));

      // Rain velocity tilts realistically with wind speed & wind direction (dramatic slanted sheets in monsoon gales!)
      const horizSpeed = windMs * 1.15;
      const streakLength = THREE.MathUtils.lerp(0.55, 1.35, THREE.MathUtils.clamp(effectiveRain, 0, 1));

      const origins = this.rainDropOrigins;
      const linePos = this.rainLinePositions;

      for (let i = 0; i < activeStreaks; i++) {
        const i3 = i * 3;
        const fallSpeed = this.rainDropSpeeds[i] * (0.85 + effectiveRain * 0.45);

        origins[i3] += wdx * horizSpeed * dt;
        origins[i3 + 1] -= fallSpeed * dt;
        origins[i3 + 2] += wdz * horizSpeed * dt;

        if (origins[i3 + 1] < playerPos.y - 3) {
          origins[i3 + 1] = playerPos.y + 20 + Math.random() * 8;
          origins[i3] = playerPos.x + (Math.random() - 0.5) * 58;
          origins[i3 + 2] = playerPos.z + (Math.random() - 0.5) * 58;
        }
        if (origins[i3] < playerPos.x - 30) origins[i3] += 60;
        else if (origins[i3] > playerPos.x + 30) origins[i3] -= 60;
        if (origins[i3 + 2] < playerPos.z - 30) origins[i3 + 2] += 60;
        else if (origins[i3 + 2] > playerPos.z + 30) origins[i3 + 2] -= 60;

        // Line start (head) -> line end (tail pointing upwind & upward along exact fall vector)
        const vLen = Math.hypot(wdx * horizSpeed, fallSpeed, wdz * horizSpeed);
        const invLen = streakLength / Math.max(vLen, 0.01);
        const sx = origins[i3];
        const sy = origins[i3 + 1];
        const sz = origins[i3 + 2];

        const l6 = i * 6;
        linePos[l6] = sx;
        linePos[l6 + 1] = sy;
        linePos[l6 + 2] = sz;
        linePos[l6 + 3] = sx - wdx * horizSpeed * invLen;
        linePos[l6 + 4] = sy + fallSpeed * invLen;
        linePos[l6 + 5] = sz - wdz * horizSpeed * invLen;
      }
      this.rainLines.geometry.attributes.position.needsUpdate = true;
    } else {
      this.rainLines.visible = false;
    }

    // 6. Update BoxGeometry sweeping snow blizzard particles
    if (snowIntensity > 0.04) {
      this.snowFlakesMesh.visible = true;
      const activeFlakes = Math.max(
        60,
        Math.floor(this.snowFlakeCount * THREE.MathUtils.clamp(snowIntensity, 0.15, 1.0))
      );
      this.snowFlakesMesh.count = activeFlakes;

      const blizzardDrift = windMs * (0.85 + snowIntensity * 0.75);
      const baseFall = 2.6 + snowIntensity * 3.8;

      for (let i = 0; i < activeFlakes; i++) {
        const i3 = i * 3;
        const ph = this.snowFlakePhase[i];
        const sp = this.snowFlakeSpeed[i];
        const eddyX = Math.sin(this.fxTime * (2.6 + sp) + ph) * (1.2 + snowIntensity * 1.4);
        const eddyZ = Math.cos(this.fxTime * (2.1 + sp * 0.8) + ph * 1.4) * (1.2 + snowIntensity * 1.4);

        this.snowFlakePos[i3] += (wdx * blizzardDrift * sp + eddyX) * dt;
        this.snowFlakePos[i3 + 1] -= baseFall * sp * dt;
        this.snowFlakePos[i3 + 2] += (wdz * blizzardDrift * sp + eddyZ) * dt;

        if (this.snowFlakePos[i3] < playerPos.x - 28) this.snowFlakePos[i3] += 56;
        else if (this.snowFlakePos[i3] > playerPos.x + 28) this.snowFlakePos[i3] -= 56;
        if (this.snowFlakePos[i3 + 2] < playerPos.z - 28) this.snowFlakePos[i3 + 2] += 56;
        else if (this.snowFlakePos[i3 + 2] > playerPos.z + 28) this.snowFlakePos[i3 + 2] -= 56;
        if (this.snowFlakePos[i3 + 1] < playerPos.y - 2.5) {
          this.snowFlakePos[i3 + 1] = playerPos.y + 15 + Math.random() * 6;
        } else if (this.snowFlakePos[i3 + 1] > playerPos.y + 22) {
          this.snowFlakePos[i3 + 1] = playerPos.y + 2;
        }

        const sc = this.snowFlakeScale[i] * (0.85 + snowIntensity * 0.45);
        this.tempObj.position.set(this.snowFlakePos[i3], this.snowFlakePos[i3 + 1], this.snowFlakePos[i3 + 2]);
        this.tempObj.rotation.set(this.fxTime * 2.4 + ph, this.fxTime * 1.9 + ph * 0.6, ph);
        // Stretch subtly along wind vector during intense blizzards for crisp driving-snow feel
        this.tempObj.scale.set(sc * (1.0 + snowIntensity * 0.5), sc, sc);
        this.tempObj.updateMatrix();
        this.snowFlakesMesh.setMatrixAt(i, this.tempObj.matrix);
      }
      this.snowFlakesMesh.instanceMatrix.needsUpdate = true;
    } else {
      this.snowFlakesMesh.visible = false;
    }
  }

  // ==========================================
  // DISPOSAL
  // ==========================================
  public dispose() {
    this.dustPoints.geometry.dispose();
    (this.dustPoints.material as THREE.Material).dispose();
    this.scene.remove(this.splashRingMesh);
    this.splashRingGeo.dispose();
    this.splashRingMat.dispose();
    this.splashRingMesh.dispose();
    this.atmospherePoints.geometry.dispose();
    this.atmosphereMat.dispose();
    this.windMotesMesh.geometry.dispose();
    (this.windMotesMesh.material as THREE.Material).dispose();
    this.windMotesMesh.dispose();
    this.rainLines.geometry.dispose();
    this.rainMat.dispose();
    this.snowFlakesMesh.geometry.dispose();
    (this.snowFlakesMesh.material as THREE.Material).dispose();
    this.snowFlakesMesh.dispose();
  }
}
