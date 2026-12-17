import * as THREE from 'three';
import { RealTerrainDEM, SurfaceNormalSample } from './RealTerrainDEM';

export interface PlayerSlopeStepInput {
  dt: number;
  /** Normalized desired world-space horizontal movement direction (0, 0 if idle) */
  inputDirX: number;
  inputDirZ: number;
  isMovingInput: boolean;
  wantsSprint: boolean;
  isKnockedOut: boolean;
  isAirborne: boolean;
  stamina: number;
  maxStamina: number;
  /** Scales stamina recovery (e.g. 0.28x chilled in Ice Age blizzards, 1.35x warmed by campfire/vehicle) */
  staminaRegenMultiplier?: number;
}

export interface PlayerSlopeStepResult {
  dx: number;
  dz: number;
  /** Desired avatar heading in radians (null if avatar should keep current heading) */
  desiredHeading: number | null;
  sprintingActive: boolean;
  stamina: number;
  /** Signed directional slope along travel: negative = uphill, positive = downhill */
  directionalSlope: number;
  /** Surface normal right under player boots */
  surfaceNormal: SurfaceNormalSample;
  /** True when sliding down a sheer badlands scree slope (> 0.58) */
  isScreeSliding: boolean;
  /** True when deflecting tangentially along an unclimbable cliff contour (> 0.55) */
  isCliffSliding: boolean;
  /** True when downhill braking or scree-sliding should kick up gravel/dust puffs */
  emitSlopeDust: boolean;
  slopeDustIntensity: number;
}

const WALK_SPEED = 5.4;
const SPRINT_SPEED = 10.2;

// Slope thresholds (based on sin(slopeAngle) = |dot(dir, normal)| and surface steepness)
const UPHILL_SLOW_START = 0.15;
const UPHILL_SLOW_MAX = 0.52;
const UPHILL_STAMINA_THRESHOLD = 0.35;
const CLIFF_WALL_THRESHOLD = 0.55;
const SCREE_ENTER_THRESHOLD = 0.58;
const SCREE_EXIT_THRESHOLD = 0.50;

/**
 * PlayerSlopePhysics
 * Smooth, snag-free Drumheller badlands movement controller:
 * - Computes directional slope dot(moveDir, terrainNormal) along player travel
 * - Scales uphill climb speed smoothly down to -40% (0.15..0.52) with extra stamina drain only > 0.35
 * - Projects velocity onto cliff contour tangent (> 0.55) so player glides around cliffs with zero snagging
 * - Keeps brisk smooth downhill speed (+gentle trail momentum boost) with strict ground-sticking
 * - Triggers controlled loose-scree gravel sliding (> 0.58) with lateral carve steering & dust puffs
 */
export class PlayerSlopePhysics {
  private isScreeSliding = false;
  private slideVelX = 0;
  private slideVelZ = 0;
  private smoothedSpeedMult = 1.0;
  private dustCooldown = 0;

  // Reusable zero-GC output buffer
  private readonly out: PlayerSlopeStepResult = {
    dx: 0,
    dz: 0,
    desiredHeading: null,
    sprintingActive: false,
    stamina: 100,
    directionalSlope: 0,
    surfaceNormal: { y: 0, nx: 0, ny: 1, nz: 0, steepness: 0, downX: 0, downZ: 0 },
    isScreeSliding: false,
    isCliffSliding: false,
    emitSlopeDust: false,
    slopeDustIntensity: 0,
  };

  public reset(): void {
    this.isScreeSliding = false;
    this.slideVelX = 0;
    this.slideVelZ = 0;
    this.smoothedSpeedMult = 1.0;
    this.dustCooldown = 0;
  }

  public getIsScreeSliding(): boolean {
    return this.isScreeSliding;
  }

  public getSlideVelocity(): { x: number; z: number } {
    return { x: this.slideVelX, z: this.slideVelZ };
  }

  /**
   * Computes horizontal displacement (dx, dz), stamina update, scree-slide state,
   * and slope telemetry for the current frame.
   */
  public computeHorizontalStep(
    posX: number,
    posZ: number,
    input: PlayerSlopeStepInput
  ): PlayerSlopeStepResult {
    const dt = Math.min(input.dt, 0.05);
    const nHere = RealTerrainDEM.sampleSurfaceNormal(posX, posZ, 1.05);
    this.dustCooldown = Math.max(0, this.dustCooldown - dt);

    let stamina = input.stamina;
    const regenMult = input.staminaRegenMultiplier ?? 1.0;
    let dx = 0;
    let dz = 0;
    let desiredHeading: number | null = null;
    let sprintingActive = false;
    let directionalSlope = 0;
    let isCliffSliding = false;
    let emitSlopeDust = false;
    let slopeDustIntensity = 0;

    // -------------------------------------------------------------------------
    // 1. Loose Scree Slide State Transition (with clean hysteresis 0.58 -> 0.50)
    // -------------------------------------------------------------------------
    if (input.isAirborne || input.isKnockedOut) {
      this.isScreeSliding = false;
      this.slideVelX = THREE.MathUtils.damp(this.slideVelX, 0, 8.0, dt);
      this.slideVelZ = THREE.MathUtils.damp(this.slideVelZ, 0, 8.0, dt);
    } else if (!this.isScreeSliding) {
      if (nHere.steepness > SCREE_ENTER_THRESHOLD) {
        this.isScreeSliding = true;
        // Seed downhill momentum smoothly so entry feels organic rather than jarring
        const initSpeed = 3.2;
        this.slideVelX = nHere.downX * initSpeed;
        this.slideVelZ = nHere.downZ * initSpeed;
      }
    } else if (nHere.steepness < SCREE_EXIT_THRESHOLD) {
      this.isScreeSliding = false;
    }

    // -------------------------------------------------------------------------
    // 2. Active Steep Loose Scree Slide (> 0.58): Controlled Downhill Gravel Slide
    // -------------------------------------------------------------------------
    if (this.isScreeSliding) {
      const steepT = THREE.MathUtils.clamp((nHere.steepness - 0.54) / 0.34, 0, 1);
      let targetSlideSpeed = THREE.MathUtils.lerp(4.4, 9.8, steepT);

      // Lateral tangent perpendicular to downhill normal so player can carve/steer left & right
      const tanX = -nHere.downZ;
      const tanZ = nHere.downX;

      let steerLat = 0;
      if (input.isMovingInput && !input.isKnockedOut) {
        steerLat = input.inputDirX * tanX + input.inputDirZ * tanZ;
        // Pulling uphill against the slide gently brakes descent speed
        const pullAgainst = -(input.inputDirX * nHere.downX + input.inputDirZ * nHere.downZ);
        if (pullAgainst > 0.15) {
          targetSlideSpeed *= 1.0 - pullAgainst * 0.28;
        }
      }

      const targetVx = nHere.downX * targetSlideSpeed + tanX * (steerLat * 4.4);
      const targetVz = nHere.downZ * targetSlideSpeed + tanZ * (steerLat * 4.4);

      this.slideVelX = THREE.MathUtils.damp(this.slideVelX, targetVx, 4.8, dt);
      this.slideVelZ = THREE.MathUtils.damp(this.slideVelZ, targetVz, 4.8, dt);

      dx = this.slideVelX * dt;
      dz = this.slideVelZ * dt;

      // Orient explorer facing smoothly along the slide trajectory
      const slideSpeed = Math.hypot(this.slideVelX, this.slideVelZ);
      if (slideSpeed > 0.4) {
        desiredHeading = Math.atan2(this.slideVelX, this.slideVelZ);
      }

      // Compute directional slope along actual slide vector (positive = downhill)
      if (slideSpeed > 0.05) {
        directionalSlope = (this.slideVelX * nHere.nx + this.slideVelZ * nHere.nz) / slideSpeed;
      }

      // Gentle stamina recovery while sliding downhill
      stamina = Math.min(input.maxStamina, stamina + dt * 8.0 * regenMult);

      // Continuous subtle foot-dust gravel puffs while scree sliding
      if (this.dustCooldown <= 0) {
        emitSlopeDust = true;
        slopeDustIntensity = 0.85 + steepT * 0.45;
        this.dustCooldown = 0.085;
      }
    } else {
      // Decay residual slide momentum smoothly when returning to normal walkable terrain
      this.slideVelX = THREE.MathUtils.damp(this.slideVelX, 0, 9.0, dt);
      this.slideVelZ = THREE.MathUtils.damp(this.slideVelZ, 0, 9.0, dt);

      // -----------------------------------------------------------------------
      // 3. Normal Walk / Sprint with Directional Slope Scaling & Tangential Wall Slide
      // -----------------------------------------------------------------------
      if (input.isMovingInput && !input.isKnockedOut) {
        const dirX = input.inputDirX;
        const dirZ = input.inputDirZ;

        // Probe terrain right under boots AND 0.72m ahead along movement direction
        // so cliff contour sliding engages BEFORE any terrain snagging or penetration!
        const probeDist = 0.72;
        const nAhead = RealTerrainDEM.sampleSurfaceNormal(
          posX + dirX * probeDist,
          posZ + dirZ * probeDist,
          0.95
        );

        // directionalSlope = dot(moveDir, terrainNormal):
        //   negative => walking UPHILL (against horizontal normal)
        //   positive => walking DOWNHILL (along horizontal normal)
        const dotHere = dirX * nHere.nx + dirZ * nHere.nz;
        const dotAhead = dirX * nAhead.nx + dirZ * nAhead.nz;

        // Use steeper uphill dot for resistance/cliff detection, smooth blend for downhill
        const uphillHere = Math.max(0, -dotHere);
        const uphillAhead = Math.max(0, -dotAhead);
        const effectiveUphill = Math.max(uphillHere, uphillAhead);
        const effectiveDownhill = Math.max(0, dotHere * 0.65 + dotAhead * 0.35);

        directionalSlope = effectiveUphill > 0.02 ? -effectiveUphill : effectiveDownhill;

        // Determine speed multiplier from directional slope
        let targetSpeedMult = 1.0;
        if (effectiveUphill >= UPHILL_SLOW_START) {
          // Smooth proportional slowdown up to -40% on steep hills (0.15 -> 0.52)
          const t = THREE.MathUtils.clamp(
            (effectiveUphill - UPHILL_SLOW_START) / (UPHILL_SLOW_MAX - UPHILL_SLOW_START),
            0,
            1
          );
          const smoothT = t * t * (3.0 - 2.0 * t);
          targetSpeedMult = 1.0 - smoothT * 0.40;
        } else if (effectiveDownhill > 0.06) {
          // Slight natural downhill momentum boost on gentle-to-moderate trails (+13% peak)
          const boostIn = THREE.MathUtils.smoothstep(effectiveDownhill, 0.06, 0.24);
          const brakeOut = 1.0 - THREE.MathUtils.smoothstep(effectiveDownhill, 0.38, 0.56) * 0.65;
          targetSpeedMult = 1.0 + 0.13 * boostIn * brakeOut;
        }

        this.smoothedSpeedMult = THREE.MathUtils.damp(this.smoothedSpeedMult, targetSpeedMult, 12.0, dt);

        // Stamina: normal sprint cost + gentle extra drain ONLY on steep uphill climbs (> 0.35)
        sprintingActive = input.wantsSprint && stamina > 5;
        const steepClimbRatio =
          effectiveUphill > UPHILL_STAMINA_THRESHOLD
            ? THREE.MathUtils.clamp(
                (effectiveUphill - UPHILL_STAMINA_THRESHOLD) / (CLIFF_WALL_THRESHOLD - UPHILL_STAMINA_THRESHOLD),
                0,
                1
              )
            : 0;

        if (sprintingActive) {
          const drainRate = 18.0 + steepClimbRatio * 9.0;
          stamina = Math.max(0, stamina - dt * drainRate);
        } else if (steepClimbRatio > 0.01 && !input.isAirborne) {
          // Gentle extra climb effort only when ascending steep hills (> 0.35)
          stamina = Math.max(0, stamina - dt * (steepClimbRatio * 4.5));
        } else {
          stamina = Math.min(input.maxStamina, stamina + dt * 14.0 * regenMult);
        }

        const baseSpeed = sprintingActive ? SPRINT_SPEED : WALK_SPEED;
        const moveSpeed = baseSpeed * this.smoothedSpeedMult;

        let vx = dirX * moveSpeed + this.slideVelX * 0.35;
        let vz = dirZ * moveSpeed + this.slideVelZ * 0.35;

        // ---------------------------------------------------------------------
        // Tangential Cliff-Wall Slide (slope > 0.55):
        // Never snag, freeze, or jitter — smoothly project velocity onto the
        // cliff contour tangent (2 iterations for concave canyon corners)!
        // ---------------------------------------------------------------------
        if (!input.isAirborne) {
          const wallCheck = this.projectAgainstCliffWall(posX, posZ, vx, vz, dt, nHere, nAhead);
          vx = wallCheck.vx;
          vz = wallCheck.vz;
          isCliffSliding = wallCheck.slid;
        }

        dx = vx * dt;
        dz = vz * dt;

        // Orient avatar smoothly toward actual resulting travel direction (or input if tiny)
        const speedSq = vx * vx + vz * vz;
        if (speedSq > 0.04) {
          desiredHeading = Math.atan2(vx, vz);
        } else {
          desiredHeading = Math.atan2(dirX, dirZ);
        }

        // Kick up tiny gravel/dust puffs when descending dry slopes (> 0.16)
        if (!input.isAirborne && effectiveDownhill > 0.16 && this.dustCooldown <= 0) {
          const dustT = THREE.MathUtils.clamp((effectiveDownhill - 0.16) / 0.38, 0, 1);
          emitSlopeDust = true;
          slopeDustIntensity = 0.42 + dustT * 0.48;
          this.dustCooldown = sprintingActive ? 0.14 : 0.24;
        }
      } else {
        // Idle: recover stamina and relax speed multiplier
        stamina = Math.min(input.maxStamina, stamina + dt * 14.0 * regenMult);
        this.smoothedSpeedMult = THREE.MathUtils.damp(this.smoothedSpeedMult, 1.0, 8.0, dt);
        dx = this.slideVelX * dt;
        dz = this.slideVelZ * dt;
      }
    }

    this.out.dx = dx;
    this.out.dz = dz;
    this.out.desiredHeading = desiredHeading;
    this.out.sprintingActive = sprintingActive;
    this.out.stamina = stamina;
    this.out.directionalSlope = directionalSlope;
    this.out.surfaceNormal = nHere;
    this.out.isScreeSliding = this.isScreeSliding;
    this.out.isCliffSliding = isCliffSliding;
    this.out.emitSlopeDust = emitSlopeDust;
    this.out.slopeDustIntensity = slopeDustIntensity;
    return this.out;
  }

  /**
   * Projects velocity cleanly onto the cliff contour tangent whenever the player pushes
   * uphill into an unclimbable badlands cliff face (steepness > 0.55 and moving uphill).
   * Uses 2 lightweight passes so concave cliff corners slide cleanly without snagging.
   */
  private projectAgainstCliffWall(
    posX: number,
    posZ: number,
    vx: number,
    vz: number,
    dt: number,
    nHere: SurfaceNormalSample,
    nAhead: SurfaceNormalSample
  ): { vx: number; vz: number; slid: boolean } {
    let curVx = vx;
    let curVz = vz;
    let slid = false;

    for (let iter = 0; iter < 2; iter++) {
      const speed = Math.hypot(curVx, curVz);
      if (speed < 0.05) break;

      const dirX = curVx / speed;
      const dirZ = curVz / speed;

      const probeDist = Math.max(0.55, speed * dt * 2.2);
      const sample =
        iter === 0 && Math.abs(probeDist - 0.72) < 0.25
          ? nAhead
          : RealTerrainDEM.sampleSurfaceNormal(posX + dirX * probeDist, posZ + dirZ * probeDist, 0.95);

      const dotSample = dirX * sample.nx + dirZ * sample.nz; // negative = uphill into wall
      const dotHere = dirX * nHere.nx + dirZ * nHere.nz;

      // Choose whichever normal represents the unclimbable uphill cliff wall
      let wallNormal: SurfaceNormalSample | null = null;
      if (sample.steepness > CLIFF_WALL_THRESHOLD && dotSample < -0.18) {
        wallNormal = sample;
      } else if (nHere.steepness > CLIFF_WALL_THRESHOLD && dotHere < -0.18) {
        wallNormal = nHere;
      }

      if (!wallNormal) break;

      // Project velocity onto horizontal cliff tangent by removing the into-wall (uphill) component
      const wnx = wallNormal.downX;
      const wnz = wallNormal.downZ;
      const intoWall = curVx * wnx + curVz * wnz; // negative when pushing into cliff

      if (intoWall < 0) {
        // Subtract uphill component + tiny outward bias (1.02) so player glides smoothly along the contour
        curVx = (curVx - wnx * intoWall * 1.02) * 0.94;
        curVz = (curVz - wnz * intoWall * 1.02) * 0.94;
        slid = true;
      } else {
        break;
      }
    }

    // Final safety check: if both passes still end up climbing a sheer > 0.62 wall, gently dampen inward motion
    const finalStepX = posX + curVx * dt;
    const finalStepZ = posZ + curVz * dt;
    const finalSample = RealTerrainDEM.sampleSurfaceNormal(finalStepX, finalStepZ, 0.85);
    if (finalSample.steepness > 0.62 && finalSample.y > nHere.y + 0.08) {
      const intoFinal = curVx * finalSample.downX + curVz * finalSample.downZ;
      if (intoFinal < 0) {
        curVx -= finalSample.downX * intoFinal * 1.06;
        curVz -= finalSample.downZ * intoFinal * 1.06;
        slid = true;
      }
    }

    return { vx: curVx, vz: curVz, slid };
  }
}
