import * as THREE from 'three';
import { RealAudioEngine } from './RealAudioEngine';
import { PaleoWeatherDirector } from './PaleoWeatherDirector';
import { CustomRiverSystem } from './CustomRiverSystem';
import { AssetCache } from './AssetCache';
import { createInstancedAlphaBasicMaterial } from './RigOptimizationUtils';

export const RIVER_WATER_LEVEL = -118.0;

function getEffectiveWaterY(): number {
  return (
    RIVER_WATER_LEVEL +
    (AssetCache.riverLevelOffsetUniform?.value ?? PaleoWeatherDirector.currentWeather.riverLevelOffset ?? 0)
  );
}

export type SplashSourceKind = 'player' | 'vehicle' | 'dinosaur' | 'mosasaurus' | 'prey';

export interface WaterSplashEvent {
  id: number;
  x: number;
  z: number;
  intensity: number;     // 0.25 (gentle wade) .. 2.5 (sprint plunge / Mosasaurus breach)
  detectRadius: number;  // 18m for gentle wading -> up to 45m for sprint/jump/vehicle plunge
  sourceKind: SplashSourceKind;
  sourceId?: string;
  createdAt: number;
  ttl: number;
}

interface DropletState {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  life: number;
  maxLife: number;
  rotY: number;
  rotSpeed: number;
}

interface RippleState {
  x: number;
  y: number;
  z: number;
  scale: number;
  opacity: number;
  life: number;
  decayRate: number;
  baseScale: number;
  expandRate: number;
  delay: number;
  peakOpacity: number;
  isWake: boolean;
}

/**
 * WaterEventSystem.ts
 * Pooled Blockbench pixel-water splash droplet cubes + concentric expanding ripple rings
 * + V-shaped underwater stalking wakes + river-channel acoustic disturbance event bus.
 *
 * - Gentle wading emits small splashes & ripples detectable up to 18m away.
 * - Sprinting, jumping, falling, or driving into water broadcasts strong splash pings up to 45m away.
 * - Zero per-frame allocations (1 InstancedMesh droplet pool + 1 InstancedMesh ripple ring pool).
 */
export class WaterEventSystem {
  private scene: THREE.Scene;

  // Acoustic disturbance event bus
  private events: WaterSplashEvent[] = [];
  private nextEventId = 1;
  private elapsedTime = 0;
  private lastAudioSplashAt = -10;

  // Pooled 100% Blockbench BoxGeometry pixel-water splash droplet cubes
  private readonly dropletCount = 260;
  private dropletMesh!: THREE.InstancedMesh;
  private droplets: DropletState[] = [];
  private nextDropletIdx = 0;
  private readonly dummy = new THREE.Object3D();
  private readonly tempColor = new THREE.Color();

  // Pooled concentric expanding water ripple rings + V-wake chevrons (1 InstancedMesh draw call!)
  private readonly rippleCount = 72;
  private ripples: RippleState[] = [];
  private nextRippleIdx = 0;
  private rippleInstancedMesh!: THREE.InstancedMesh;
  private rippleOpacityAttr!: THREE.InstancedBufferAttribute;
  private sharedRingGeo!: THREE.RingGeometry;
  private rippleMat!: THREE.MeshBasicMaterial;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.initDropletPool();
    this.initRipplePool();
  }

  private initDropletPool() {
    // Strict Blockbench pixel-water cuboid droplets (BoxGeometry ONLY)
    const geo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.25,
      metalness: 0.05,
      transparent: true,
      opacity: 0.88,
    });

    this.dropletMesh = new THREE.InstancedMesh(geo, mat, this.dropletCount);
    this.dropletMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.dropletMesh.frustumCulled = false;

    const palette = [
      new THREE.Color('#eef9fc'), // crisp white pixel foam
      new THREE.Color('#b8e6f2'), // bright spray aqua
      new THREE.Color('#74c6db'), // river droplet cyan
      new THREE.Color('#4a9cb3'), // deep river teal cube
    ];

    this.dummy.position.set(0, -999, 0);
    this.dummy.scale.set(0.001, 0.001, 0.001);
    this.dummy.updateMatrix();

    for (let i = 0; i < this.dropletCount; i++) {
      this.droplets.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        scale: 1,
        life: 0,
        maxLife: 1,
        rotY: 0,
        rotSpeed: 0,
      });
      this.dropletMesh.setMatrixAt(i, this.dummy.matrix);
      this.dropletMesh.setColorAt(i, palette[i % palette.length]);
    }
    this.dropletMesh.instanceMatrix.needsUpdate = true;
    if (this.dropletMesh.instanceColor) {
      this.dropletMesh.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.dropletMesh);
  }

  private initRipplePool() {
    this.sharedRingGeo = new THREE.RingGeometry(0.18, 0.30, 20);
    this.sharedRingGeo.rotateX(-Math.PI / 2);

    const opacities = new Float32Array(this.rippleCount);
    this.rippleOpacityAttr = new THREE.InstancedBufferAttribute(opacities, 1);
    this.rippleOpacityAttr.setUsage(THREE.DynamicDrawUsage);
    this.sharedRingGeo.setAttribute('aOpacity', this.rippleOpacityAttr);

    this.rippleMat = createInstancedAlphaBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    this.rippleInstancedMesh = new THREE.InstancedMesh(this.sharedRingGeo, this.rippleMat, this.rippleCount);
    this.rippleInstancedMesh.name = 'WaterRipples_Instanced';
    this.rippleInstancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.rippleInstancedMesh.frustumCulled = false;
    this.rippleInstancedMesh.castShadow = false;
    this.rippleInstancedMesh.receiveShadow = false;
    this.rippleInstancedMesh.visible = false;

    this.dummy.position.set(0, -999, 0);
    this.dummy.rotation.set(0, 0, 0);
    this.dummy.scale.set(0.0001, 0.0001, 0.0001);
    this.dummy.updateMatrix();
    this.tempColor.setHex(0xd9f2f7);

    for (let i = 0; i < this.rippleCount; i++) {
      this.rippleInstancedMesh.setMatrixAt(i, this.dummy.matrix);
      this.rippleInstancedMesh.setColorAt(i, this.tempColor);
      this.ripples.push({
        x: 0,
        y: -999,
        z: 0,
        scale: 0.0001,
        opacity: 0,
        life: 0,
        decayRate: 0.9,
        baseScale: 1,
        expandRate: 4.0,
        delay: 0,
        peakOpacity: 0.65,
        isWake: false,
      });
    }
    this.rippleInstancedMesh.instanceMatrix.needsUpdate = true;
    if (this.rippleInstancedMesh.instanceColor) {
      this.rippleInstancedMesh.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.rippleInstancedMesh);
  }

  private spawnDroplet(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    scale: number,
    maxLife: number
  ) {
    const d = this.droplets[this.nextDropletIdx];
    this.nextDropletIdx = (this.nextDropletIdx + 1) % this.dropletCount;

    d.active = true;
    d.x = x;
    d.y = y;
    d.z = z;
    d.vx = vx;
    d.vy = vy;
    d.vz = vz;
    d.scale = scale;
    d.life = maxLife;
    d.maxLife = maxLife;
    d.rotY = Math.random() * Math.PI * 2;
    d.rotSpeed = (Math.random() - 0.5) * 9.0;
  }

  private spawnRipple(
    x: number,
    z: number,
    baseScale: number,
    expandRate: number,
    decayRate: number,
    delay: number,
    peakOpacity: number,
    colorHex: number,
    isWake = false
  ) {
    const idx = this.nextRippleIdx;
    const r = this.ripples[idx];
    this.nextRippleIdx = (this.nextRippleIdx + 1) % this.rippleCount;

    r.x = x;
    r.y = getEffectiveWaterY() + 0.055;
    r.z = z;
    r.scale = baseScale * 0.45;
    r.opacity = delay <= 0 ? peakOpacity : 0;
    r.life = 1.0;
    r.baseScale = baseScale;
    r.expandRate = expandRate;
    r.decayRate = decayRate;
    r.delay = delay;
    r.peakOpacity = peakOpacity;
    r.isWake = isWake;

    this.tempColor.setHex(colorHex);
    this.rippleInstancedMesh.setColorAt(idx, this.tempColor);
    if (this.rippleInstancedMesh.instanceColor) {
      this.rippleInstancedMesh.instanceColor.needsUpdate = true;
    }
    this.rippleOpacityAttr.setX(idx, r.opacity);
    this.rippleOpacityAttr.needsUpdate = true;
    this.dummy.position.set(r.x, r.y, r.z);
    this.dummy.rotation.set(0, 0, 0);
    this.dummy.scale.set(r.scale, 1, r.scale);
    this.dummy.updateMatrix();
    this.rippleInstancedMesh.setMatrixAt(idx, this.dummy.matrix);
    this.rippleInstancedMesh.instanceMatrix.needsUpdate = true;
    this.rippleInstancedMesh.visible = true;
  }

  /**
   * Broadcasts an acoustic WaterSplashEvent across the river channel, spawns Blockbench pixel-water
   * splash droplet cubes + concentric expanding ripple rings, and plays real spatial splash audio.
   *
   * intensity guide:
   *  - 0.30..0.45: gentle wading / slow dino drink step (18m–21m detection)
   *  - 0.75..1.10: brisk wading / running in shallows (28m–37m detection)
   *  - 1.35..2.20: sprinting, jumping, falling, or driving a vehicle into water (42m–45m detection!)
   */
  public emitSplash(
    x: number,
    z: number,
    intensity: number,
    sourceKind: SplashSourceKind,
    playerPos: THREE.Vector3,
    sourceId?: string
  ): WaterSplashEvent {
    const clampedIntensity = THREE.MathUtils.clamp(intensity, 0.2, 2.5);
    const t = THREE.MathUtils.clamp((clampedIntensity - 0.35) / 1.05, 0, 1);
    const detectRadius = THREE.MathUtils.lerp(18.0, 45.0, t);

    const evt: WaterSplashEvent = {
      id: this.nextEventId++,
      x,
      z,
      intensity: clampedIntensity,
      detectRadius,
      sourceKind,
      sourceId,
      createdAt: this.elapsedTime,
      ttl: sourceKind === 'player' || sourceKind === 'vehicle' ? 6.5 : 4.5,
    };

    // Keep event buffer bounded & crisp (latest 32 splashes)
    if (this.events.length >= 32) {
      this.events.shift();
    }
    this.events.push(evt);

    // 1. Spawn pooled Blockbench pixel-water splash droplet cubes
    const dropNum = Math.min(36, Math.round(6 + clampedIntensity * 14));
    for (let i = 0; i < dropNum; i++) {
      const ang = Math.random() * Math.PI * 2;
      const horizSpeed = (0.75 + Math.random() * 2.4) * (0.65 + clampedIntensity * 0.55);
      const vertSpeed = (2.1 + Math.random() * 3.8) * (0.62 + clampedIntensity * 0.45);
      const cubeScale = THREE.MathUtils.clamp(0.55 + Math.random() * 0.75 + clampedIntensity * 0.28, 0.55, 2.0);
      const waterY = getEffectiveWaterY();
      this.spawnDroplet(
        x + Math.cos(ang) * (0.15 + Math.random() * 0.35),
        waterY + 0.08,
        z + Math.sin(ang) * (0.15 + Math.random() * 0.35),
        Math.cos(ang) * horizSpeed,
        vertSpeed,
        Math.sin(ang) * horizSpeed,
        cubeScale,
        0.48 + Math.random() * 0.42
      );
    }

    // 2. Spawn 2–3 staggered concentric expanding ripple rings
    const ringLayers = clampedIntensity > 0.9 ? 3 : 2;
    const baseRingScale = 0.7 + clampedIntensity * 0.85;
    for (let k = 0; k < ringLayers; k++) {
      this.spawnRipple(
        x,
        z,
        baseRingScale * (1.0 + k * 0.15),
        4.2 + clampedIntensity * 1.8,
        0.72 - k * 0.08,
        k * 0.14,
        0.64 - k * 0.12,
        k === 0 ? 0xeaf8fc : 0x9adbe8
      );
    }

    // 3. Trigger real spatial splash audio sample (throttled cleanly)
    const distToPlayer = Math.hypot(x - playerPos.x, z - playerPos.z);
    if (distToPlayer < 85 && this.elapsedTime - this.lastAudioSplashAt > 0.11) {
      this.lastAudioSplashAt = this.elapsedTime;
      RealAudioEngine.playAction('water_splash', distToPlayer * (clampedIntensity > 1.2 ? 0.65 : 1.0));
    }

    return evt;
  }

  /**
   * Directional explosion of Blockbench pixel-water spray cubes + wide shock ripples
   * for Mosasaurus breaches, shoreline ambushes, and underwater prey strikes!
   */
  public emitSprayBurst(
    x: number,
    z: number,
    heading: number,
    power: number,
    playerPos: THREE.Vector3
  ) {
    const fwdX = Math.sin(heading);
    const fwdZ = Math.cos(heading);
    const count = Math.min(54, Math.round(24 + power * 16));

    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * Math.PI * 1.45;
      const dirX = Math.sin(heading + spread);
      const dirZ = Math.cos(heading + spread);
      const speed = (1.8 + Math.random() * 4.4) * (0.75 + power * 0.4);
      const vy = (3.4 + Math.random() * 5.2) * (0.7 + power * 0.35);
      const scale = 0.85 + Math.random() * 1.35;

      this.spawnDroplet(
        x + fwdX * (Math.random() * 1.4 - 0.4) + (Math.random() - 0.5) * 1.1,
        getEffectiveWaterY() + 0.12 + Math.random() * 0.35,
        z + fwdZ * (Math.random() * 1.4 - 0.4) + (Math.random() - 0.5) * 1.1,
        dirX * speed + fwdX * power * 1.8,
        vy,
        dirZ * speed + fwdZ * power * 1.8,
        scale,
        0.62 + Math.random() * 0.52
      );
    }

    // Wide triple concentric shock ripples
    for (let k = 0; k < 3; k++) {
      this.spawnRipple(
        x + fwdX * (k * 0.6),
        z + fwdZ * (k * 0.6),
        1.8 + power * 0.85,
        6.4,
        0.55 - k * 0.06,
        k * 0.12,
        0.78 - k * 0.14,
        k === 0 ? 0xf2fbff : 0xa5e3ef
      );
    }

    const distToPlayer = Math.hypot(x - playerPos.x, z - playerPos.z);
    if (distToPlayer < 120) {
      RealAudioEngine.playAction('water_splash', distToPlayer * 0.45);
      if (power >= 1.2) {
        // Layered heavy breach surge sound
        setTimeout(() => {
          RealAudioEngine.playAction('water_splash', distToPlayer * 0.55);
        }, 120);
      }
    }
  }

  /**
   * Sharp V-shaped surface wake slicing across the river when a Mosasaurus silently stalks
   * underwater toward the player or a shoreline target (gives attentive players a ~1.5s visual cue!).
   */
  public emitVWake(x: number, z: number, heading: number, scale = 1.6) {
    const fwdX = Math.sin(heading);
    const fwdZ = Math.cos(heading);
    const rightX = Math.cos(heading);
    const rightZ = -Math.sin(heading);

    // Leading crest ripple at the slicing dorsal/bow tip
    this.spawnRipple(x, z, scale * 0.72, 4.4, 0.75, 0, 0.68, 0xe8f9fc, true);

    // Angled port & starboard V-arm wake ripples trailing behind
    for (const side of [-1, 1]) {
      const wx = x - fwdX * (scale * 0.95) + rightX * side * (scale * 0.68);
      const wz = z - fwdZ * (scale * 0.95) + rightZ * side * (scale * 0.68);
      this.spawnRipple(wx, wz, scale * 0.85, 4.8, 0.68, 0.04, 0.56, 0xbbe8f2, true);

      // Tiny crisp pixel spray droplets flicked off the V-wake crest
      this.spawnDroplet(
        wx,
        getEffectiveWaterY() + 0.06,
        wz,
        rightX * side * (0.9 + Math.random() * 0.8),
        1.1 + Math.random() * 1.1,
        rightZ * side * (0.9 + Math.random() * 0.8),
        0.52 + Math.random() * 0.35,
        0.34
      );
    }
  }

  /**
   * Directional downstream foam trail kicked up behind wading boots, swimming explorers,
   * river-crossing dinosaurs, and vehicles in moving current.
   */
  public emitCurrentFoamTrail(
    x: number,
    z: number,
    flowDirX: number,
    flowDirZ: number,
    flowSpeed: number,
    scale = 0.9
  ) {
    const waterY = getEffectiveWaterY();
    const trailX = x + flowDirX * (0.35 + scale * 0.35);
    const trailZ = z + flowDirZ * (0.35 + scale * 0.35);
    this.spawnRipple(trailX, trailZ, scale * 0.58, 3.2, 1.15, 0, 0.52, 0xe8f9fc, true);

    const dropCount = Math.min(6, Math.max(2, Math.round(flowSpeed * 1.4)));
    for (let i = 0; i < dropCount; i++) {
      const side = (Math.random() - 0.5) * 0.9;
      const perpX = -flowDirZ;
      const perpZ = flowDirX;
      this.spawnDroplet(
        x + perpX * side * 0.45,
        waterY + 0.05,
        z + perpZ * side * 0.45,
        flowDirX * (flowSpeed * 0.75 + Math.random() * 0.8) + perpX * side * 0.6,
        0.55 + Math.random() * 0.85,
        flowDirZ * (flowSpeed * 0.75 + Math.random() * 0.8) + perpZ * side * 0.6,
        0.42 + Math.random() * 0.35,
        0.36 + Math.random() * 0.22
      );
    }
  }

  /**
   * Query the strongest active acoustic splash disturbance within range for aquatic predators.
   */
  public findStrongestDisturbance(
    x: number,
    z: number,
    allowedKinds?: SplashSourceKind[]
  ): WaterSplashEvent | null {
    let best: WaterSplashEvent | null = null;
    let bestScore = -1;

    for (let i = 0; i < this.events.length; i++) {
      const ev = this.events[i];
      if (allowedKinds && !allowedKinds.includes(ev.sourceKind)) continue;
      const dist = Math.hypot(ev.x - x, ev.z - z);
      if (dist > ev.detectRadius) continue;

      const age = this.elapsedTime - ev.createdAt;
      const freshness = Math.max(0, 1.0 - age / ev.ttl);
      const score = ev.intensity * freshness * (1.2 - dist / (ev.detectRadius + 1));
      if (score > bestScore) {
        bestScore = score;
        best = ev;
      }
    }

    return best;
  }

  public update(delta: number) {
    const dt = Math.min(delta, 0.05);
    this.elapsedTime += dt;

    // 1. Prune expired splash events
    for (let i = this.events.length - 1; i >= 0; i--) {
      if (this.elapsedTime - this.events[i].createdAt > this.events[i].ttl) {
        this.events.splice(i, 1);
      }
    }

    // 2. Step ballistic Blockbench water-spray droplet cubes
    const liveWaterY = getEffectiveWaterY();
    let dropletDirty = false;
    for (let i = 0; i < this.dropletCount; i++) {
      const d = this.droplets[i];
      if (!d.active) continue;

      d.life -= dt;
      d.vy -= 14.5 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      d.rotY += d.rotSpeed * dt;

      if (d.life <= 0 || d.y < liveWaterY - 0.18) {
        d.active = false;
        this.dummy.position.set(0, -999, 0);
        this.dummy.scale.set(0.001, 0.001, 0.001);
        this.dummy.updateMatrix();
        this.dropletMesh.setMatrixAt(i, this.dummy.matrix);
        dropletDirty = true;
        continue;
      }

      const lifeT = d.life / d.maxLife;
      const s = d.scale * (0.45 + lifeT * 0.65);
      this.dummy.position.set(d.x, d.y, d.z);
      this.dummy.rotation.set(d.rotY * 0.5, d.rotY, d.rotY * 0.3);
      this.dummy.scale.set(s, s, s);
      this.dummy.updateMatrix();
      this.dropletMesh.setMatrixAt(i, this.dummy.matrix);
      dropletDirty = true;
    }
    if (dropletDirty) {
      this.dropletMesh.instanceMatrix.needsUpdate = true;
    }

    // 3. Expand, fade & gently advect concentric ripple rings downstream with the Red Deer River
    let anyActiveRipple = false;
    let rippleDirty = false;
    for (let i = 0; i < this.rippleCount; i++) {
      const r = this.ripples[i];
      if (r.life <= 0) continue;

      if (r.delay > 0) {
        r.delay -= dt;
        anyActiveRipple = true;
        if (r.delay <= 0) {
          r.opacity = r.peakOpacity;
          this.rippleOpacityAttr.setX(i, r.opacity);
          rippleDirty = true;
        }
        continue;
      }

      r.life -= dt * r.decayRate;
      if (r.life <= 0) {
        r.life = 0;
        r.opacity = 0;
        r.y = -999;
        this.rippleOpacityAttr.setX(i, 0);
        this.dummy.position.set(0, -999, 0);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(0.0001, 0.0001, 0.0001);
        this.dummy.updateMatrix();
        this.rippleInstancedMesh.setMatrixAt(i, this.dummy.matrix);
        rippleDirty = true;
        continue;
      }

      anyActiveRipple = true;
      // Advect ripple gently downstream along the local CustomRiverSystem channel tangent
      const riverFlow = CustomRiverSystem.evaluateRiverGeometry(r.x, r.z);
      const driftSpd = 0.85 * riverFlow.speedFactor * dt;
      r.x += riverFlow.dirX * driftSpd;
      r.z += riverFlow.dirZ * driftSpd;
      r.y = liveWaterY + 0.055;

      const prog = 1.0 - r.life;
      r.scale = r.baseScale * (0.55 + prog * r.expandRate);
      r.opacity = r.life * r.life * r.peakOpacity;

      this.dummy.position.set(r.x, r.y, r.z);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(r.scale, 1, r.scale);
      this.dummy.updateMatrix();
      this.rippleInstancedMesh.setMatrixAt(i, this.dummy.matrix);
      this.rippleOpacityAttr.setX(i, r.opacity);
      rippleDirty = true;
    }
    if (rippleDirty) {
      this.rippleInstancedMesh.instanceMatrix.needsUpdate = true;
      this.rippleOpacityAttr.needsUpdate = true;
    }
    this.rippleInstancedMesh.visible = anyActiveRipple;
  }

  public dispose() {
    this.scene.remove(this.dropletMesh);
    this.dropletMesh.geometry.dispose();
    (this.dropletMesh.material as THREE.Material).dispose();

    this.scene.remove(this.rippleInstancedMesh);
    this.sharedRingGeo.dispose();
    this.rippleMat.dispose();
    this.events = [];
  }
}
