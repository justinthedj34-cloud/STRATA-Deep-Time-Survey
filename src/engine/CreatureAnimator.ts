import * as THREE from 'three';
import { CreatureRig } from './BlockbenchPBRFactory';
import { AnimationState, RigTemplate } from '../types/paleo';
import { CreatureLookDynamics, getCladeLookLimits } from './CreatureAI';
import { isSauropodSpecies } from './CollisionSystem';

/**
 * CreatureAnimator
 * Procedural multi-animation kinematics engine for multi-segment Blockbench cuboid rigs:
 * - Stride-locked 4-segment digitigrade legs (zero foot skating)
 * - Turn-leading head & neck yaw distributed across neck_01..neck_N + head with strict clade limits
 *   (±22° for wide-frilled ceratopsians, ±38° for theropods/hadrosaurs/sauropods)
 * - Subtle head roll tilt & secondary frill/crest follow-through
 * - Counter-balanced delayed spring tail swing across tail_01..tail_05 layered with walking sway
 * - Cleanly layered 2x-stride walking head-bob & continuous breathing chest heave
 */
export class CreatureAnimator {
  public static update(
    rig: CreatureRig,
    animState: AnimationState,
    time: number,
    speedFactor = 1.0,
    stridePhase?: number,
    walkBlend = 1.0,
    delta = 1 / 60,
    dynamics?: CreatureLookDynamics
  ) {
    const dt = Math.min(Math.max(delta, 0.001), 0.05);
    const template = rig.species.rigTemplate;
    const isPureAquatic =
      template === 'marine_reptile' ||
      template === 'marine_invertebrate' ||
      template === 'boomerang_amphibian' ||
      template === 'freshwater_shark' ||
      template === 'sawfish_rostrum' ||
      template === 'gilled_amphibian' ||
      template === 'horseshoe_crab';
    const isAerial =
      template === 'pterosaur' ||
      template === 'rhamphorhynchid_pterosaur' ||
      template === 'azhdarchid_pterosaur' ||
      template === 'prehistoric_insect' ||
      template === 'avian_seabird' ||
      template === 'avian_enantiornithine' ||
      template === 'archaeopteryx' ||
      template === 'eocene_bat';

    // Frame-rate-independent damping toward initial pose before layering active motion
    for (const node of rig.bones.values()) {
      node.group.rotation.x = THREE.MathUtils.damp(node.group.rotation.x, node.initialRotation.x, 11.0, dt);
      node.group.rotation.y = THREE.MathUtils.damp(node.group.rotation.y, node.initialRotation.y, 11.0, dt);
      node.group.rotation.z = THREE.MathUtils.damp(node.group.rotation.z, node.initialRotation.z, 11.0, dt);
      node.group.position.y = THREE.MathUtils.damp(node.group.position.y, node.initialPosition.y, 11.0, dt);
      if (node.name === 'chest') {
        node.group.scale.x = THREE.MathUtils.damp(node.group.scale.x, 1.0, 10.0, dt);
        node.group.scale.y = THREE.MathUtils.damp(node.group.scale.y, 1.0, 10.0, dt);
        node.group.scale.z = THREE.MathUtils.damp(node.group.scale.z, 1.0, 10.0, dt);
      }
    }

    let effectiveState = animState;
    if (isPureAquatic && (animState === 'walk' || animState === 'trot')) effectiveState = 'swim';
    if (isAerial && (animState === 'walk' || animState === 'trot')) effectiveState = 'fly';

    // If stationary in walk/trot, smoothly blend into idle_breathe with planted feet
    if ((effectiveState === 'walk' || effectiveState === 'trot') && walkBlend < 0.05) {
      effectiveState = 'idle';
    }

    // Thermoregulatory / Agonistic Crimson & Amber Vascular Flush on Permian Sailback Synapsids
    if (rig.sailMaterial) {
      if (effectiveState === 'sun_bask') {
        const isEdapho = rig.species.id === 'edaphosaurus';
        if (isEdapho) {
          rig.sailMaterial.emissive.setRGB(0.84, 0.46, 0.08);
        } else {
          rig.sailMaterial.emissive.setRGB(0.88, 0.22, 0.06);
        }
        const targetIntensity = 0.44 + Math.sin(time * 1.35) * 0.14;
        rig.sailMaterial.emissiveIntensity = THREE.MathUtils.damp(
          rig.sailMaterial.emissiveIntensity,
          targetIntensity,
          3.4,
          dt
        );
      } else if (effectiveState === 'threat' || effectiveState === 'threat_display') {
        rig.sailMaterial.emissive.setRGB(0.96, 0.14, 0.04);
        const flarePulse = 0.64 + Math.abs(Math.sin(time * 6.0)) * 0.26;
        rig.sailMaterial.emissiveIntensity = THREE.MathUtils.damp(
          rig.sailMaterial.emissiveIntensity,
          flarePulse,
          6.5,
          dt
        );
      } else {
        rig.sailMaterial.emissiveIntensity = THREE.MathUtils.damp(rig.sailMaterial.emissiveIntensity, 0, 2.8, dt);
      }
    }

    // Build graceful fallback look dynamics for preview canvases (Field Guide) when AI dynamics aren't passed
    const activeDynamics = dynamics ?? this.computeFallbackPreviewDynamics(rig, effectiveState, time);

    if (isPureAquatic) {
      if (effectiveState === 'sleep') {
        this.animateSleep(rig, time);
      } else {
        this.animateSwim(rig, time, activeDynamics, effectiveState);
      }
      return;
    }

    if (template === 'prehistoric_arachnid') {
      this.animateArachnid(rig, effectiveState, time, speedFactor, stridePhase, walkBlend, activeDynamics);
      return;
    }

    switch (effectiveState) {
      case 'idle':
        this.animateIdle(rig, time, activeDynamics);
        break;
      case 'walk': {
        const phase = stridePhase !== undefined ? stridePhase : time * speedFactor * 4.0;
        this.animateLocomotion(rig, phase, 0.42 * walkBlend, template, time, activeDynamics);
        if (template === 'proboscidean_mammoth') this.animateMammothTrunk(rig, 'walk', time);
        break;
      }
      case 'trot': {
        const phase = stridePhase !== undefined ? stridePhase : time * speedFactor * 6.8;
        this.animateLocomotion(rig, phase, 0.64 * walkBlend, template, time, activeDynamics);
        if (template === 'proboscidean_mammoth') this.animateMammothTrunk(rig, 'walk', time * 1.35);
        break;
      }
      case 'stalk': {
        const phase = stridePhase !== undefined ? stridePhase : time * speedFactor * 3.0;
        this.animateStalk(rig, phase, walkBlend, template, time, activeDynamics);
        break;
      }
      case 'charge': {
        const phase = stridePhase !== undefined ? stridePhase : time * speedFactor * 7.8;
        this.animateCharge(rig, phase, Math.max(0.45, walkBlend), template, time, activeDynamics);
        if (template === 'proboscidean_mammoth') this.animateMammothTrunk(rig, 'trumpet', time);
        break;
      }
      case 'back_up_step': {
        const phase = stridePhase !== undefined ? stridePhase : -time * speedFactor * 3.8;
        this.animateBackUpStep(rig, phase, Math.max(0.32, walkBlend), template, time, activeDynamics);
        break;
      }
      case 'bite':
        this.animateBite(rig, time, activeDynamics);
        break;
      case 'bite_lunge':
        this.animateBiteLunge(rig, time, activeDynamics);
        break;
      case 'horn_thrust':
        this.animateHornThrust(rig, time, activeDynamics);
        break;
      case 'tail_strike':
        this.animateTailStrike(rig, time, activeDynamics);
        break;
      case 'tail_whip':
        this.animateTailWhip(rig, time, activeDynamics);
        break;
      case 'stomp':
        this.animateStomp(rig, time, activeDynamics);
        break;
      case 'rear_stomp':
        this.animateRearStomp(rig, time, activeDynamics);
        break;
      case 'flinch_stagger':
        this.animateFlinchStagger(rig, time, activeDynamics);
        break;
      case 'court':
        this.animateCourt(rig, time, activeDynamics);
        break;
      case 'tend_nest':
        this.animateTendNest(rig, time, activeDynamics);
        break;
      case 'feed':
        this.animateFeed(rig, time, activeDynamics);
        break;
      case 'drink':
        this.animateDrink(rig, time, activeDynamics);
        break;
      case 'graze':
        this.animateGraze(rig, time, activeDynamics);
        if (template === 'proboscidean_mammoth') this.animateMammothTrunk(rig, 'sweep', time);
        break;
      case 'browse_high':
        this.animateBrowseHigh(rig, time, activeDynamics);
        break;
      case 'alert':
        this.animateAlert(rig, time, activeDynamics);
        if (template === 'proboscidean_mammoth') this.animateMammothTrunk(rig, 'idle', time * 1.4);
        break;
      case 'threat':
      case 'threat_display':
        this.animateThreat(rig, time, activeDynamics);
        if (template === 'proboscidean_mammoth') this.animateMammothTrunk(rig, 'trumpet', time);
        break;
      case 'sun_bask':
        this.animateSunBask(rig, time, activeDynamics);
        break;
      case 'roar':
        this.animateRoar(rig, time, activeDynamics);
        if (template === 'proboscidean_mammoth') this.animateMammothTrunk(rig, 'trumpet', time * 1.2);
        break;
      case 'sleep':
        this.animateSleep(rig, time);
        break;
      case 'swim':
        this.animateSwim(rig, time, activeDynamics, 'swim');
        break;
      case 'fly':
        this.animateFly(rig, time, activeDynamics);
        break;
      case 'glide':
        this.animateGlide(rig, time, activeDynamics);
        break;
      case 'swoop_skim':
        this.animateSwoopSkim(rig, time, activeDynamics);
        break;
      case 'perch_idle':
        this.animatePerchIdle(rig, time, activeDynamics);
        break;
      case 'scurry': {
        const phase = stridePhase !== undefined ? stridePhase : time * speedFactor * 14.0;
        this.animateScurry(rig, phase, Math.max(0.35, walkBlend), time, activeDynamics);
        break;
      }
      case 'sniff_rear':
        this.animateSniffRear(rig, time, activeDynamics);
        break;
      case 'forage_insects':
        this.animateForageInsects(rig, time, activeDynamics);
        break;
      case 'crouch_freeze':
        this.animateCrouchFreeze(rig, time, activeDynamics);
        break;
      case 'peek_tunnel':
        this.animatePeekTunnel(rig, time, activeDynamics);
        break;
      case 'dome_ram': {
        const phase = stridePhase !== undefined ? stridePhase : time * speedFactor * 8.6;
        this.animateDomeRam(rig, phase, Math.max(0.55, walkBlend), template, time, activeDynamics);
        break;
      }
      case 'shoulder_gore':
        this.animateShoulderGore(rig, time, activeDynamics);
        break;
      case 'thumb_spike_slash':
        this.animateThumbSpikeSlash(rig, time, activeDynamics);
        break;
      case 'curl_defense':
        this.animateCurlDefense(rig, time);
        break;
      case 'trunk_sweep':
        this.animateTrunkSweep(rig, time, activeDynamics);
        break;
      case 'tusk_toss':
        this.animateTuskToss(rig, time, activeDynamics);
        break;
      default:
        this.animateIdle(rig, time, activeDynamics);
    }
  }

  /**
   * Subtle organic scanning glances when CreatureAnimator is used standalone (e.g. Field Guide preview)
   */
  private static computeFallbackPreviewDynamics(
    rig: CreatureRig,
    state: AnimationState,
    time: number
  ): CreatureLookDynamics {
    const limits = getCladeLookLimits(rig.species);
    const wave =
      Math.sin(time * 0.42) * 0.55 +
      Math.sin(time * 0.91 + 1.1) * 0.30 +
      Math.sin(time * 0.23 + 2.4) * 0.15;
    const shaped = Math.sign(wave) * Math.pow(Math.abs(wave), 1.4);
    const scale = state === 'walk' || state === 'trot' ? 0.38 : state === 'idle' ? 0.45 : 0.2;
    const headYaw = THREE.MathUtils.clamp(shaped * limits.maxTotalYaw * scale, -limits.maxTotalYaw, limits.maxTotalYaw);
    const headRoll = THREE.MathUtils.clamp(-headYaw * 0.22, -limits.maxRoll, limits.maxRoll);
    const headPitch = Math.sin(time * 0.55) * 0.05;
    return {
      headYaw,
      headPitch,
      headRoll,
      turnRate: 0,
      frillFollow: headYaw * 0.85,
      tailTurnLag: [0, 0, 0, 0, 0],
      lookAtWeight: 0,
      isAlertGlare: false,
      terrainPitch: 0,
    };
  }

  /**
   * Layers continuous organic ribcage breathing heave without overwriting stride roll/pitch.
   */
  private static applyBreathingChestHeave(
    rig: CreatureRig,
    time: number,
    intensity = 1.0,
    extraScale = 0.0
  ) {
    const chest = rig.bones.get('chest');
    if (!chest) return;
    const breath = Math.sin(time * 1.85) * 0.028 * intensity;
    chest.group.rotation.x += breath * 0.65;
    chest.group.scale.set(
      1.0 + extraScale + breath * 0.45,
      1.0 + extraScale + breath * 0.68,
      1.0 + extraScale * 0.35 + breath * 0.18
    );
  }

  /**
   * Distributes head + neck yaw strictly within clade limits across neck_01..neck_N and head,
   * while cleanly layering base pitch (such as 2x-stride walking head-bob or grazing pitch),
   * subtle head roll tilt, and secondary frill/crest follow-through.
   */
  private static applyHeadAndNeckKinematics(
    rig: CreatureRig,
    dynamics: CreatureLookDynamics,
    baseNeckPitch: number,
    baseHeadPitch: number,
    baseNeckYaw = 0,
    baseHeadYaw = 0,
    dynamicsWeight = 1.0
  ) {
    const limits = getCladeLookLimits(rig.species);

    // Clamp combined yaw strictly inside anatomical clade bounds (±22° ceratopsians, ±38° agile clades)
    const combinedYaw = THREE.MathUtils.clamp(
      dynamics.headYaw * dynamicsWeight + baseNeckYaw + baseHeadYaw,
      -limits.maxTotalYaw,
      limits.maxTotalYaw
    );

    const neckTotalYaw = combinedYaw * limits.neckShare;
    const headYawPortion = combinedYaw * limits.headShare;

    const lookPitch = dynamics.headPitch * dynamicsWeight;
    // Shoulder-clearance pitch guard: when turning sharply near anatomical yaw limit (especially wide-frilled ceratopsians
    // or armored dinosaurs), keep neck & head pitch slightly elevated/clear so frills & brow horns never slice shoulders!
    const yawRatio = Math.abs(combinedYaw) / Math.max(0.01, limits.maxTotalYaw);
    const isWideShouldered = rig.species.rigTemplate === 'ceratopsian' || rig.species.rigTemplate === 'thyreophoran';
    const maxDownPitchSafe = isWideShouldered
      ? THREE.MathUtils.lerp(limits.maxPitchDown + 0.22, 0.14, yawRatio)
      : limits.maxPitchDown + 0.34;
    const minUpPitchSafe = isWideShouldered
      ? THREE.MathUtils.lerp(limits.maxPitchUp - 0.14, -0.18, yawRatio)
      : limits.maxPitchUp - 0.28;

    const downhillNeckClearance =
      isSauropodSpecies(rig.species) && dynamics
        ? Math.max(0, dynamics.terrainPitch) * 0.42
        : 0;

    const neckPitchTotal = THREE.MathUtils.clamp(
      baseNeckPitch + lookPitch * 0.48 - downhillNeckClearance,
      minUpPitchSafe,
      maxDownPitchSafe
    );
    const headPitchTotal = THREE.MathUtils.clamp(
      baseHeadPitch + lookPitch * 0.52 - downhillNeckClearance * 0.25,
      minUpPitchSafe,
      maxDownPitchSafe
    );

    // Collect all neck segments in anatomical order (neck_01..neck_07)
    const neckBones = [];
    for (let i = 1; i <= 7; i++) {
      const seg = rig.bones.get(`neck_0${i}`);
      if (seg) neckBones.push(seg);
    }

    if (neckBones.length > 0) {
      let yawWeightSum = 0;
      const rawWeights: number[] = [];
      for (let i = 0; i < neckBones.length; i++) {
        const w = 0.72 + (i / Math.max(1, neckBones.length - 1)) * 0.56;
        rawWeights.push(w);
        yawWeightSum += w;
      }

      for (let i = 0; i < neckBones.length; i++) {
        const seg = neckBones[i];
        const normW = rawWeights[i] / yawWeightSum;
        seg.group.rotation.x = seg.initialRotation.x + neckPitchTotal * normW;
        seg.group.rotation.y = seg.initialRotation.y + neckTotalYaw * normW;
        seg.group.rotation.z = seg.initialRotation.z + dynamics.headRoll * dynamicsWeight * 0.25 * normW;
      }
    } else {
      const neck = rig.bones.get('neck');
      if (neck) {
        neck.group.rotation.x = neck.initialRotation.x + neckPitchTotal;
        neck.group.rotation.y = neck.initialRotation.y + neckTotalYaw;
      }
    }

    const head = rig.bones.get('head');
    if (head) {
      const yawVelLag = (dynamics.headYaw - dynamics.frillFollow) * dynamicsWeight;
      head.group.rotation.x = head.initialRotation.x + headPitchTotal + Math.abs(yawVelLag) * 0.08;
      head.group.rotation.y = head.initialRotation.y + headYawPortion;
      head.group.rotation.z =
        head.initialRotation.z +
        THREE.MathUtils.clamp(
          dynamics.headRoll * dynamicsWeight - yawVelLag * 0.14,
          -limits.maxRoll,
          limits.maxRoll
        );
    }

    // Secondary delayed follow-through on ceratopsian frill (clamped strictly to prevent shoulder clipping)
    const frill = rig.bones.get('frill');
    if (frill) {
      const frillLag = (dynamics.frillFollow - dynamics.headYaw) * dynamicsWeight;
      frill.group.rotation.y = frill.initialRotation.y + THREE.MathUtils.clamp(frillLag * 0.22, -0.075, 0.075);
      frill.group.rotation.z = frill.initialRotation.z + THREE.MathUtils.clamp(-frillLag * 0.14, -0.055, 0.055);
    }
  }

  /**
   * Traveling S-wave tail animation across tail_01..tail_05 layered with counter-balanced
   * delayed turn lag so as the head turns left and hips pivot, the tail naturally swings right.
   *
   * Sign note: tail bones extend along local -Z, so +rotation.y swings the tail tip toward -X (RIGHT),
   * which directly counterbalances a left (+yaw, +X) head turn & body turn!
   */
  private static animateTailWave(
    rig: CreatureRig,
    phase: number,
    baseAmp: number,
    phaseStep = 0.5,
    dynamics?: CreatureLookDynamics,
    turnLagStrength = 1.0
  ) {
    const template = rig.species.rigTemplate;
    // Heavy armored/ceratopsian tails flex slightly less per joint than whip-like theropod/sauropod tails
    const cladeFlex =
      template === 'ceratopsian'
        ? 0.68
        : template === 'thyreophoran'
          ? 0.72
          : template === 'rhamphorhynchid_pterosaur'
            ? 1.48
            : template === 'diplodocid_whiptail'
              ? 1.46
              : template === 'sauropod' || template === 'mamenchisaur' || template === 'rebbachisaur_arch'
                ? 1.18
                : template === 'spinosaur_sail'
                  ? 1.24
                  : 1.0;

    // Progressive counter-balance distribution across tail_01..tail_08 (supports 5-seg and 8-seg nested FK tails)
    const segTurnWeights = [0.11, 0.14, 0.17, 0.20, 0.22, 0.24, 0.26, 0.28];
    // Uphill slope clearance: when rootGroup.rotation.x < 0 (uphill), the -Z tail points toward the slope behind.
    // Adding POSITIVE rotation.x to tail segments lifts the tail cleanly upward so it NEVER pokes underground!
    const uphillLift = dynamics ? Math.max(0, -dynamics.terrainPitch) : 0;
    const uphillSegWeights = [0.46, 0.34, 0.24, 0.16, 0.12, 0.09, 0.07, 0.05];

    let maxTailIdx = 0;
    for (let i = 1; i <= 8; i++) {
      const seg = rig.bones.get(`tail_0${i}`);
      if (seg) {
        maxTailIdx = i;
        const ampScale = 0.85 + Math.min(i, 8) * 0.19;
        const sway = Math.sin(phase - (i - 1) * phaseStep) * (baseAmp * ampScale);
        const lagIdx = dynamics ? Math.min(i - 1, dynamics.tailTurnLag.length - 1) : 0;
        const turnLag = dynamics
          ? dynamics.tailTurnLag[lagIdx] * segTurnWeights[i - 1] * cladeFlex * turnLagStrength
          : 0;
        seg.group.rotation.y = seg.initialRotation.y + THREE.MathUtils.clamp(sway + turnLag, -0.46, 0.46);

        // Uphill ground clearance lift + dynamic counterbalance lift during turns
        const turnLift = dynamics && i <= 2 ? Math.abs(dynamics.tailTurnLag[lagIdx]) * 0.05 : 0;
        const targetPitch = seg.initialRotation.x + uphillLift * uphillSegWeights[i - 1] + turnLift;
        // Prevent tail segments from ever drooping below safe ground clearance floor
        const minSafePitch = uphillLift > 0.03 ? Math.max(-0.04, seg.initialRotation.x) : seg.initialRotation.x - 0.12;
        seg.group.rotation.x = Math.max(minSafePitch, THREE.MathUtils.clamp(targetPitch, -0.35, 0.48));
      }
    }

    const tailFin = rig.bones.get('tail_fin');
    if (tailFin) {
      const finLag = dynamics ? dynamics.tailTurnLag[Math.min(4, dynamics.tailTurnLag.length - 1)] * 0.26 * turnLagStrength : 0;
      const finCount = Math.max(5, maxTailIdx);
      tailFin.group.rotation.y =
        tailFin.initialRotation.y + Math.sin(phase - finCount * phaseStep) * (baseAmp * 1.9) + finLag;
    }
  }

  // =========================================================================
  // IDLE BREATHE (Planted feet, ribcage heave, organic glances & tail settle)
  // =========================================================================
  private static animateIdle(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    if (rig.species.rigTemplate === 'prehistoric_insect') {
      this.animateFly(rig, time, dynamics);
      return;
    }
    const chest = rig.bones.get('chest');
    if (chest) {
      chest.group.rotation.x = chest.initialRotation.x;
    }
    if (isSauropodSpecies(rig.species)) {
      // Lock all 4 columnar sauropod legs flat on the ground in idle pose (zero floating feet!)
      const pelvis = rig.bones.get('pelvis');
      if (pelvis) {
        pelvis.group.position.y = pelvis.initialPosition.y;
        pelvis.group.rotation.x = pelvis.initialRotation.x;
        pelvis.group.rotation.z = pelvis.initialRotation.z;
      }
      const lockBones = [
        'leg_fore_L',
        'leg_fore_R',
        'leg_hind_L',
        'leg_hind_R',
        'thigh_L',
        'thigh_R',
        'shin_L',
        'shin_R',
        'ankle_L',
        'ankle_R',
        'foot_L',
        'foot_R',
      ];
      for (const bName of lockBones) {
        const b = rig.bones.get(bName);
        if (b) {
          b.group.rotation.x = b.initialRotation.x;
          b.group.rotation.z = b.initialRotation.z;
        }
      }
    }
    this.applyBreathingChestHeave(rig, time, 1.05);

    const isLookout = dynamics.documentaryState === 'lookout_scan';
    const idleNeckPitch = isLookout ? -0.26 + Math.sin(time * 1.4) * 0.04 : Math.sin(time * 1.4) * 0.028;
    const idleHeadPitch = isLookout ? -0.14 + Math.sin(time * 1.3 - 0.3) * 0.04 : Math.sin(time * 1.3 - 0.3) * 0.025;
    const lookoutSweep = isLookout ? Math.sin(time * 0.95) * 0.38 : 0;
    this.applyHeadAndNeckKinematics(
      rig,
      dynamics,
      idleNeckPitch,
      idleHeadPitch,
      lookoutSweep * 0.48,
      lookoutSweep * 0.52,
      1.0
    );
    this.animateMammothTrunk(rig, 'idle', time);
    if (rig.species.rigTemplate === 'azhdarchid_pterosaur') {
      // Fold wide wings cleanly down into tall stork-like quadrupedal stilts when standing on tidal flats!
      const wingL = rig.bones.get('wing_L');
      const wingR = rig.bones.get('wing_R');
      const wingMidL = rig.bones.get('wing_mid_L');
      const wingMidR = rig.bones.get('wing_mid_R');
      const wingTipL = rig.bones.get('wing_tip_L');
      const wingTipR = rig.bones.get('wing_tip_R');
      if (wingL) { wingL.group.rotation.z = wingL.initialRotation.z + 1.24; wingL.group.rotation.y = wingL.initialRotation.y + 0.24; }
      if (wingR) { wingR.group.rotation.z = wingR.initialRotation.z - 1.24; wingR.group.rotation.y = wingR.initialRotation.y - 0.24; }
      if (wingMidL) { wingMidL.group.rotation.z = wingMidL.initialRotation.z - 2.42; wingMidL.group.rotation.x = wingMidL.initialRotation.x - 0.25; }
      if (wingMidR) { wingMidR.group.rotation.z = wingMidR.initialRotation.z + 2.42; wingMidR.group.rotation.x = wingMidR.initialRotation.x - 0.25; }
      if (wingTipL) wingTipL.group.rotation.z = wingTipL.initialRotation.z - 0.45;
      if (wingTipR) wingTipR.group.rotation.z = wingTipR.initialRotation.z + 0.45;
    }

    if (
      rig.species.id === 'radiolarian_bloom' ||
      rig.species.id === 'coccolithophore_bloom' ||
      rig.species.id === 'foraminifera_cluster' ||
      rig.species.id === 'diatom_silicoflagellate'
    ) {
      const chest = rig.bones.get('chest');
      if (chest) {
        chest.group.rotation.y = chest.initialRotation.y + time * 0.42;
        chest.group.rotation.x = chest.initialRotation.x + Math.sin(time * 1.1) * 0.14;
      }
      const pelvis = rig.bones.get('pelvis');
      if (pelvis) {
        pelvis.group.position.y = pelvis.initialPosition.y + Math.sin(time * 1.6) * 0.12;
      }
      for (let t = 0; t < 10; t++) {
        const tent = rig.bones.get(`tentacle_${t}`);
        if (tent) {
          tent.group.rotation.z = tent.initialRotation.z + Math.sin(time * 2.2 + t * 0.7) * 0.16;
        }
      }
    }

    this.animateTailWave(rig, time * 1.35, 0.055, 0.42, dynamics, 0.85);
  }

  // =========================================================================
  // TRUE MULTI-JOINT WALK & TROT GAIT (Stride-Locked Swing vs Stance + Turn-Leading)
  // =========================================================================
  private static animateLocomotion(
    rig: CreatureRig,
    cycle: number,
    amp: number,
    template: RigTemplate,
    time: number,
    dynamics: CreatureLookDynamics
  ) {
    if (template === 'azhdarchid_pterosaur') {
      // Graceful tall stork-like quadrupedal walking on folded wing-knuckles along coastal sandbars!
      const pelvis = rig.bones.get('pelvis');
      const wingL = rig.bones.get('wing_L');
      const wingR = rig.bones.get('wing_R');
      const wingMidL = rig.bones.get('wing_mid_L');
      const wingMidR = rig.bones.get('wing_mid_R');
      const wingTipL = rig.bones.get('wing_tip_L');
      const wingTipR = rig.bones.get('wing_tip_R');
      const hlL = rig.bones.get('leg_hind_L');
      const hlR = rig.bones.get('leg_hind_R');
      const stride = Math.sin(cycle) * Math.min(0.42, amp * 0.65);
      if (pelvis) {
        pelvis.group.position.y = pelvis.initialPosition.y + Math.abs(Math.cos(cycle)) * 0.05;
      }
      if (wingL) { wingL.group.rotation.z = wingL.initialRotation.z + 1.24; wingL.group.rotation.x = wingL.initialRotation.x + stride * 0.62; wingL.group.rotation.y = wingL.initialRotation.y + 0.22; }
      if (wingR) { wingR.group.rotation.z = wingR.initialRotation.z - 1.24; wingR.group.rotation.x = wingR.initialRotation.x - stride * 0.62; wingR.group.rotation.y = wingR.initialRotation.y - 0.22; }
      if (wingMidL) { wingMidL.group.rotation.z = wingMidL.initialRotation.z - 2.42; wingMidL.group.rotation.x = wingMidL.initialRotation.x - 0.25 - stride * 0.35; }
      if (wingMidR) { wingMidR.group.rotation.z = wingMidR.initialRotation.z + 2.42; wingMidR.group.rotation.x = wingMidR.initialRotation.x - 0.25 + stride * 0.35; }
      if (wingTipL) wingTipL.group.rotation.z = wingTipL.initialRotation.z - 0.45;
      if (wingTipR) wingTipR.group.rotation.z = wingTipR.initialRotation.z + 0.45;
      if (hlL) hlL.group.rotation.x = hlL.initialRotation.x - stride * 0.72;
      if (hlR) hlR.group.rotation.x = hlR.initialRotation.x + stride * 0.72;
      // Rhythmic stork head-probe bobbing while scanning mudflats for fish & lizards
      const probeBob = Math.sin(cycle * 2.0) * 0.10;
      this.applyHeadAndNeckKinematics(rig, dynamics, 0.14 + probeBob * 0.5, 0.18 + probeBob, 0, 0, 0.85);
      return;
    }
    if (template === 'arthropleurid') {
      const pelvis = rig.bones.get('pelvis');
      const chest = rig.bones.get('chest');
      const ampClamp = THREE.MathUtils.clamp(amp, 0.08, 0.72);
      const legSweep = ampClamp * 0.56;
      const legLift = ampClamp * 0.34;
      const spineS = ampClamp * 0.095;

      // Metachronal traveling wave across all 12 pairs of Blockbench legs (`mleg_L_0..11`, `mleg_R_0..11`)
      for (let i = 0; i < 12; i++) {
        const phaseL = cycle - i * 0.72;
        const phaseR = phaseL + Math.PI * 0.45;
        const legL = rig.bones.get(`mleg_L_${i}`);
        const legR = rig.bones.get(`mleg_R_${i}`);
        if (legL) {
          legL.group.rotation.y = legL.initialRotation.y + Math.sin(phaseL) * legSweep;
          legL.group.rotation.z = legL.initialRotation.z - Math.max(0, Math.cos(phaseL)) * legLift;
        }
        if (legR) {
          legR.group.rotation.y = legR.initialRotation.y - Math.sin(phaseR) * legSweep;
          legR.group.rotation.z = legR.initialRotation.z + Math.max(0, Math.cos(phaseR)) * legLift;
        }
      }

      if (pelvis) {
        pelvis.group.position.y = pelvis.initialPosition.y + Math.sin(cycle * 2.0) * 0.012;
        pelvis.group.rotation.y = pelvis.initialRotation.y + Math.sin(cycle) * spineS * 0.7;
      }
      if (chest) {
        chest.group.rotation.y = chest.initialRotation.y + Math.sin(cycle + 0.55) * spineS + dynamics.turnRate * 0.08;
      }
      for (let i = 1; i <= 10; i++) {
        const seg = rig.bones.get(`seg_${String(i).padStart(2, '0')}`);
        if (seg) {
          const lagYaw = dynamics ? dynamics.tailTurnLag[Math.min(4, Math.floor((i - 1) / 2))] * 0.08 : 0;
          seg.group.rotation.y =
            seg.initialRotation.y + Math.sin(cycle - i * 0.48) * spineS * (0.75 + i * 0.04) + lagYaw;
        }
      }

      const antL = rig.bones.get('antenna_L');
      const antR = rig.bones.get('antenna_R');
      if (antL) antL.group.rotation.x = antL.initialRotation.x + Math.sin(time * 7.2) * 0.14;
      if (antR) antR.group.rotation.x = antR.initialRotation.x + Math.cos(time * 6.8) * 0.14;

      this.applyHeadAndNeckKinematics(rig, dynamics, 0.02, 0.02, Math.sin(cycle + 0.9) * spineS * 0.4, 0, 0.85);
      return;
    }

    const isBiped =
      template === 'theropod' ||
      template === 'spinosaur_sail' ||
      template === 'carcharodontosaur' ||
      template === 'megaraptorid' ||
      template === 'ornithopod' ||
      template === 'pachycephalosaur';
    const isSprawling =
      template === 'sailback_synapsid' ||
      template === 'giant_amphibian' ||
      template === 'parareptile_micro';

    const pelvis = rig.bones.get('pelvis');
    const chest = rig.bones.get('chest');

    const thighL = rig.bones.get('thigh_L') || rig.bones.get('leg_hind_L');
    const thighR = rig.bones.get('thigh_R') || rig.bones.get('leg_hind_R');
    const shinL = rig.bones.get('shin_L');
    const shinR = rig.bones.get('shin_R');
    const ankleL = rig.bones.get('ankle_L');
    const ankleR = rig.bones.get('ankle_R');
    const footL = rig.bones.get('foot_L');
    const footR = rig.bones.get('foot_R');

    const legFL = rig.bones.get('leg_fore_L') || rig.bones.get('arm_L');
    const legFR = rig.bones.get('leg_fore_R') || rig.bones.get('arm_R');

    if (isSprawling) {
      // Early Permian semi-sprawling undulating tetrapod gait:
      // Diagonal footfall (foreL + hindR together) with horizontal Y sweep, Z lift, and lateral S-wave spine!
      const sDiagA = Math.sin(cycle);
      const sDiagB = Math.sin(cycle + Math.PI);
      const liftA = Math.max(0, Math.cos(cycle));
      const liftB = Math.max(0, Math.cos(cycle + Math.PI));
      const sweepAmp = THREE.MathUtils.clamp(amp * 0.92, 0.08, 0.56);
      const liftAmp = THREE.MathUtils.clamp(amp * 0.42, 0.04, 0.28);

      // Left side (-X): +rotation.y swings forward (+Z), -rotation.z lifts upward
      // Right side (+X): -rotation.y swings forward (+Z), +rotation.z lifts upward
      if (legFL) {
        legFL.group.rotation.y = legFL.initialRotation.y + sDiagA * sweepAmp;
        legFL.group.rotation.z = legFL.initialRotation.z - liftA * liftAmp;
        legFL.group.rotation.x = legFL.initialRotation.x + Math.cos(cycle) * 0.08 * amp;
      }
      if (thighR) {
        thighR.group.rotation.y = thighR.initialRotation.y - sDiagA * sweepAmp;
        thighR.group.rotation.z = thighR.initialRotation.z + liftA * liftAmp;
        thighR.group.rotation.x = thighR.initialRotation.x + Math.cos(cycle) * 0.08 * amp;
      }
      if (legFR) {
        legFR.group.rotation.y = legFR.initialRotation.y - sDiagB * sweepAmp;
        legFR.group.rotation.z = legFR.initialRotation.z + liftB * liftAmp;
        legFR.group.rotation.x = legFR.initialRotation.x + Math.cos(cycle + Math.PI) * 0.08 * amp;
      }
      if (thighL) {
        thighL.group.rotation.y = thighL.initialRotation.y + sDiagB * sweepAmp;
        thighL.group.rotation.z = thighL.initialRotation.z - liftB * liftAmp;
        thighL.group.rotation.x = thighL.initialRotation.x + Math.cos(cycle + Math.PI) * 0.08 * amp;
      }

      const spineWave = Math.sin(cycle) * THREE.MathUtils.clamp(amp * 0.24, 0.04, 0.20);
      const bodyRoll = Math.cos(cycle) * THREE.MathUtils.clamp(amp * 0.12, 0.02, 0.10);
      if (pelvis) {
        pelvis.group.position.y = pelvis.initialPosition.y + Math.abs(Math.sin(cycle)) * (amp * 0.055);
        pelvis.group.rotation.y = pelvis.initialRotation.y + spineWave;
        pelvis.group.rotation.z = pelvis.initialRotation.z + bodyRoll;
      }
      if (chest) {
        chest.group.rotation.y = chest.initialRotation.y - spineWave * 1.35 + dynamics.turnRate * 0.06;
        chest.group.rotation.z = chest.initialRotation.z - bodyRoll * 0.7;
      }
      const sail = rig.bones.get('sail');
      if (sail) {
        sail.group.rotation.z = sail.initialRotation.z - bodyRoll * 0.45;
      }
      this.applyBreathingChestHeave(rig, time, 0.9);
      this.applyHeadAndNeckKinematics(
        rig,
        dynamics,
        Math.sin(cycle * 2.0) * 0.03 * amp,
        -Math.sin(cycle * 2.0) * 0.025 * amp,
        spineWave * 0.35,
        -spineWave * 0.25,
        1.0
      );
      this.animateTailWave(rig, cycle - 0.5, amp * 0.38, 0.54, dynamics, 1.15);
      return;
    }

    if (rig.species.id === 'steropodon') {
      // STEROPODON GALMANI: Clumsy sprawling monotreme creek-bank waddle with webbed-foot sway & bill bob!
      const waddleCycle = cycle * 1.45;
      const wA = Math.sin(waddleCycle);
      const wB = -wA;
      const stepAmt = THREE.MathUtils.clamp(amp * 1.4, 0.25, 0.65);

      if (legFL) {
        legFL.group.rotation.x = legFL.initialRotation.x + wA * stepAmt;
        legFL.group.rotation.z = legFL.initialRotation.z - 0.08 - Math.max(0, wA) * 0.16;
      }
      if (legFR) {
        legFR.group.rotation.x = legFR.initialRotation.x + wB * stepAmt;
        legFR.group.rotation.z = legFR.initialRotation.z + 0.08 + Math.max(0, wB) * 0.16;
      }
      const hlL = rig.bones.get('leg_hind_L');
      const hlR = rig.bones.get('leg_hind_R');
      if (hlL) {
        hlL.group.rotation.x = hlL.initialRotation.x + wB * stepAmt * 0.92;
        hlL.group.rotation.z = hlL.initialRotation.z - Math.max(0, wB) * 0.14;
      }
      if (hlR) {
        hlR.group.rotation.x = hlR.initialRotation.x + wA * stepAmt * 0.92;
        hlR.group.rotation.z = hlR.initialRotation.z + Math.max(0, wA) * 0.14;
      }
      if (pelvis) {
        pelvis.group.position.y = pelvis.initialPosition.y + Math.abs(wA) * 0.012;
        pelvis.group.rotation.z = pelvis.initialRotation.z + Math.cos(waddleCycle) * 0.11;
        pelvis.group.rotation.y = pelvis.initialRotation.y + wA * 0.09;
      }
      if (chest) {
        chest.group.rotation.y = chest.initialRotation.y - wA * 0.11 + dynamics.turnRate * 0.08;
        chest.group.rotation.z = chest.initialRotation.z - Math.cos(waddleCycle) * 0.07;
      }
      this.applyHeadAndNeckKinematics(
        rig,
        dynamics,
        0.10 + Math.sin(waddleCycle * 2.0) * 0.04,
        0.08,
        Math.sin(waddleCycle) * 0.12,
        Math.cos(waddleCycle * 0.7) * 0.14,
        0.85
      );
      this.animateTailWave(rig, waddleCycle - 0.6, 0.16, 0.42, dynamics, 0.9);
      return;
    }

    // =========================================================================
    // TRUE DIAGONAL SAUROPOD TETRAPOD WALK CYCLE (Never lifts both front legs!)
    // - frontLeft & backRight share phase sin(cycle)
    // - frontRight & backLeft share phase -sin(cycle) (Math.PI offset)
    // - Subtle heavy lumbering stride (max(0, sin) * 0.14 rad swing, minimal knee tuck)
    // =========================================================================
    if (isSauropodSpecies(rig.species)) {
      const blendAmt = THREE.MathUtils.clamp(amp / 0.42, 0.0, 1.15);
      const sDiagA = Math.sin(cycle); // frontLeft & backRight
      const sDiagB = -sDiagA;         // frontRight & backLeft (exact Math.PI offset)

      const swingLiftA = Math.max(0, sDiagA);
      const swingLiftB = Math.max(0, sDiagB);
      const strideSwing = 0.14 * blendAmt;

      // Front-Left & Back-Right paired in phase sin(cycle)
      if (legFL) {
        legFL.group.rotation.x = legFL.initialRotation.x + (-sDiagA * strideSwing);
        legFL.group.rotation.z = Math.max(legFL.initialRotation.z, -0.02);
      }
      if (thighR) {
        thighR.group.rotation.x = thighR.initialRotation.x + (-sDiagA * strideSwing);
        thighR.group.rotation.z = Math.min(thighR.initialRotation.z, 0.02);
      }
      if (shinR) shinR.group.rotation.x = shinR.initialRotation.x + swingLiftA * 0.08 * blendAmt;
      if (ankleR) ankleR.group.rotation.x = ankleR.initialRotation.x - swingLiftA * 0.05 * blendAmt;
      if (footR) footR.group.rotation.x = footR.initialRotation.x + swingLiftA * 0.04 * blendAmt;

      // Front-Right & Back-Left paired in opposite phase -sin(cycle)
      if (legFR) {
        legFR.group.rotation.x = legFR.initialRotation.x + (-sDiagB * strideSwing);
        legFR.group.rotation.z = Math.min(legFR.initialRotation.z, 0.02);
      }
      if (thighL) {
        thighL.group.rotation.x = thighL.initialRotation.x + (-sDiagB * strideSwing);
        thighL.group.rotation.z = Math.max(thighL.initialRotation.z, -0.02);
      }
      if (shinL) shinL.group.rotation.x = shinL.initialRotation.x + swingLiftB * 0.08 * blendAmt;
      if (ankleL) ankleL.group.rotation.x = ankleL.initialRotation.x - swingLiftB * 0.05 * blendAmt;
      if (footL) footL.group.rotation.x = footL.initialRotation.x + swingLiftB * 0.04 * blendAmt;

      // Subtle weighty lumbering hip sway (near-zero vertical lift so planted feet stay flush!)
      const heavyShift = Math.cos(cycle) * 0.024 * blendAmt;
      if (pelvis) {
        pelvis.group.position.y = pelvis.initialPosition.y + Math.abs(Math.sin(cycle)) * 0.014 * blendAmt;
        pelvis.group.rotation.z = pelvis.initialRotation.z + heavyShift;
        pelvis.group.rotation.y = pelvis.initialRotation.y + sDiagA * 0.022 * blendAmt;
      }
      if (chest) {
        chest.group.rotation.z = chest.initialRotation.z - heavyShift * 0.7;
        chest.group.rotation.x = chest.initialRotation.x + Math.sin(cycle * 2.0) * 0.014 * blendAmt;
        chest.group.rotation.y = chest.initialRotation.y + dynamics.turnRate * 0.045;
      }

      this.applyBreathingChestHeave(rig, time, 0.8);
      const neckBob = Math.sin(cycle * 2.0 - 0.5) * 0.035 * blendAmt;
      this.applyHeadAndNeckKinematics(
        rig,
        dynamics,
        neckBob * 0.55,
        -neckBob * 0.35,
        -sDiagA * 0.022 * blendAmt,
        sDiagA * 0.018 * blendAmt,
        1.0
      );
      this.animateTailWave(rig, cycle, 0.14 * blendAmt, 0.48, dynamics, 1.05);
      return;
    }

    const evalHindLeg = (p: number) => {
      const s = Math.sin(p);
      const c = Math.cos(p);
      const swingLift = Math.max(0, s);
      const stanceLoad = Math.max(0, -s);

      const thighRotX = c * amp;
      const shinRotX = swingLift * (amp * 1.18) - stanceLoad * (amp * 0.14);
      const ankleRotX = -swingLift * (amp * 0.62) + stanceLoad * (amp * 0.12);
      const footRotX = swingLift * (amp * 0.58);
      return { thighRotX, shinRotX, ankleRotX, footRotX };
    };

    const left = evalHindLeg(cycle);
    const right = evalHindLeg(cycle + Math.PI);

    // Clamp limb & foot swing angles strictly outside the torso/belly bounding envelope (zero self-clipping!)
    const maxThighSwing = isBiped ? 0.62 : 0.50;
    const maxShinFlex = 0.78;
    if (thighL) {
      thighL.group.rotation.x = thighL.initialRotation.x + THREE.MathUtils.clamp(left.thighRotX, -maxThighSwing, maxThighSwing);
      thighL.group.rotation.z = Math.max(thighL.initialRotation.z, -0.04); // keep left leg clear of torso midline
    }
    if (thighR) {
      thighR.group.rotation.x = thighR.initialRotation.x + THREE.MathUtils.clamp(right.thighRotX, -maxThighSwing, maxThighSwing);
      thighR.group.rotation.z = Math.min(thighR.initialRotation.z, 0.04);  // keep right leg clear of torso midline
    }
    if (shinL) shinL.group.rotation.x = shinL.initialRotation.x + THREE.MathUtils.clamp(left.shinRotX, -0.22, maxShinFlex);
    if (shinR) shinR.group.rotation.x = shinR.initialRotation.x + THREE.MathUtils.clamp(right.shinRotX, -0.22, maxShinFlex);
    if (ankleL) ankleL.group.rotation.x = ankleL.initialRotation.x + THREE.MathUtils.clamp(left.ankleRotX, -0.48, 0.25);
    if (ankleR) ankleR.group.rotation.x = ankleR.initialRotation.x + THREE.MathUtils.clamp(right.ankleRotX, -0.48, 0.25);
    if (footL) footL.group.rotation.x = footL.initialRotation.x + THREE.MathUtils.clamp(left.footRotX, -0.25, 0.42);
    if (footR) footR.group.rotation.x = footR.initialRotation.x + THREE.MathUtils.clamp(right.footRotX, -0.25, 0.42);

    const iguanodontBipedBlend =
      template === 'iguanodontian' ? THREE.MathUtils.smoothstep(amp, 0.44, 0.56) : 0.0;

    if (isBiped) {
      if (legFL) {
        legFL.group.rotation.x = legFL.initialRotation.x + THREE.MathUtils.clamp(right.thighRotX * 0.30, -0.28, 0.28);
        legFL.group.rotation.z = Math.max(legFL.initialRotation.z, -0.04);
      }
      if (legFR) {
        legFR.group.rotation.x = legFR.initialRotation.x + THREE.MathUtils.clamp(left.thighRotX * 0.30, -0.28, 0.28);
        legFR.group.rotation.z = Math.min(legFR.initialRotation.z, 0.04);
      }
    } else if (template === 'iguanodontian') {
      // Magnamanus transitions seamlessly from heavy 4-legged grazing/walking to upright 2-legged sprinting!
      const quadForeL = THREE.MathUtils.clamp(Math.cos(cycle + Math.PI * 0.85) * (amp * 0.80), -0.44, 0.44);
      const quadForeR = THREE.MathUtils.clamp(Math.cos(cycle + Math.PI * 1.85) * (amp * 0.80), -0.44, 0.44);
      const bipedForeL = THREE.MathUtils.clamp(right.thighRotX * 0.34 - 0.34, -0.62, 0.22);
      const bipedForeR = THREE.MathUtils.clamp(left.thighRotX * 0.34 - 0.34, -0.62, 0.22);
      if (legFL) {
        legFL.group.rotation.x =
          legFL.initialRotation.x + THREE.MathUtils.lerp(quadForeL, bipedForeL, iguanodontBipedBlend);
        legFL.group.rotation.z = Math.max(legFL.initialRotation.z, -0.04);
      }
      if (legFR) {
        legFR.group.rotation.x =
          legFR.initialRotation.x + THREE.MathUtils.lerp(quadForeR, bipedForeR, iguanodontBipedBlend);
        legFR.group.rotation.z = Math.min(legFR.initialRotation.z, 0.04);
      }
    } else {
      const foreL = THREE.MathUtils.clamp(Math.cos(cycle + Math.PI * 0.85) * (amp * 0.82), -0.46, 0.46);
      const foreR = THREE.MathUtils.clamp(Math.cos(cycle + Math.PI * 1.85) * (amp * 0.82), -0.46, 0.46);
      if (legFL) {
        legFL.group.rotation.x = legFL.initialRotation.x + foreL;
        legFL.group.rotation.z = Math.max(legFL.initialRotation.z, -0.04);
      }
      if (legFR) {
        legFR.group.rotation.x = legFR.initialRotation.x + foreR;
        legFR.group.rotation.z = Math.min(legFR.initialRotation.z, 0.04);
      }
    }

    // Vertical stride bounce (2 bounces per full L+R cycle) + pelvis hip sway & subtle turn anticipation
    const strideBounce = Math.abs(Math.sin(cycle)) * (amp * 0.11);
    const hipSway = Math.cos(cycle) * (amp * 0.09);
    if (pelvis) {
      pelvis.group.position.y = pelvis.initialPosition.y + strideBounce + iguanodontBipedBlend * 0.12;
      pelvis.group.rotation.x = pelvis.initialRotation.x - iguanodontBipedBlend * 0.14;
      pelvis.group.rotation.z = pelvis.initialRotation.z + hipSway;
      pelvis.group.rotation.y = pelvis.initialRotation.y + Math.sin(cycle) * (amp * 0.07);
    }
    if (chest) {
      chest.group.rotation.z = chest.initialRotation.z - hipSway * 0.7;
      chest.group.rotation.x =
        chest.initialRotation.x + Math.sin(cycle * 2.0) * (amp * 0.048) - iguanodontBipedBlend * 0.18;
      // Slight chest yaw anticipation into the turn (capped subtly so hips stay grounded)
      chest.group.rotation.y = chest.initialRotation.y + dynamics.turnRate * 0.06;
    }
    if (template === 'bone_crushing_canid') {
      const earL = rig.bones.get('ear_L');
      const earR = rig.bones.get('ear_R');
      const earBounce = Math.sin(cycle * 2.0) * (amp * 0.08);
      if (earL) earL.group.rotation.x = earL.initialRotation.x + earBounce;
      if (earR) earR.group.rotation.x = earR.initialRotation.x + earBounce;
    }
    // Layer continuous breathing chest heave cleanly on top of locomotion
    this.applyBreathingChestHeave(rig, time, 0.85);

    // Subtle walking head-bob synced at 2x stride frequency, cleanly layered WITH turn-leading & glances
    const headBob = Math.sin(cycle * 2.0 - 0.5) * (amp * 0.15);
    const gaitNeckYaw = -Math.sin(cycle) * (amp * 0.05);
    const gaitHeadYaw = Math.sin(cycle) * (amp * 0.04);

    this.applyHeadAndNeckKinematics(
      rig,
      dynamics,
      headBob * 0.58,
      -headBob * 0.42,
      gaitNeckYaw,
      gaitHeadYaw,
      1.0
    );

    // Traveling S-wave tail counterbalance + delayed turn-lag follow-through across tail_01..tail_05
    this.animateTailWave(rig, cycle, amp * 0.30, 0.52, dynamics, 1.15);
  }

  // =========================================================================
  // GRAZE / BITE_PLANT (Low browsers dip into ferns/horsetails/cycads, bite & pull!)
  // =========================================================================
  private static animateGraze(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    const jaw = rig.bones.get('jaw');
    const chest = rig.bones.get('chest');
    const liftFromGraze = 1.0 - dynamics.lookAtWeight * 0.78;

    // Distinct 2.2s plant-bite & tug rhythm: dip -> clamp -> upward tug -> chew!
    const biteCycle = (time * 0.48) % 1.0;
    const tugPull = biteCycle > 0.42 && biteCycle < 0.70 ? Math.sin(((biteCycle - 0.42) / 0.28) * Math.PI) : 0;
    if (chest) {
      chest.group.rotation.x = chest.initialRotation.x + (0.09 - tugPull * 0.06) * liftFromGraze;
    }
    this.applyBreathingChestHeave(rig, time, 0.92);

    const grazeNeckPitch = (0.36 - tugPull * 0.16) * liftFromGraze;
    const grazeHeadPitch = (0.30 - tugPull * 0.12) * liftFromGraze;
    const chewNudge = (Math.sin(time * 2.1) * 0.08 + tugPull * 0.06) * liftFromGraze;

    this.applyHeadAndNeckKinematics(rig, dynamics, grazeNeckPitch, grazeHeadPitch, chewNudge * 0.45, chewNudge * 0.65, 0.92);

    if (jaw) {
      const chewAmt = tugPull > 0.1 ? 0.06 : Math.max(0, Math.sin(time * 5.2) * 0.22);
      jaw.group.rotation.x = jaw.initialRotation.x + chewAmt * liftFromGraze;
    }
    this.animateTailWave(rig, time * 1.25, 0.06, 0.42, dynamics, 0.75);
  }

  // =========================================================================
  // HIGH CANOPY BROWSING (Parasaurolophus, Edmontosaurus, Brachiosaurus, Diplodocus
  // stretch necks up into Ginkgo, Swamp Cypress & Metasequoia branches and strip leaves!)
  // =========================================================================
  private static animateBrowseHigh(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    const jaw = rig.bones.get('jaw');
    const chest = rig.bones.get('chest');
    const pelvis = rig.bones.get('pelvis');
    const reachWave = Math.sin(time * 2.4);
    const tug = Math.max(0, Math.sin(time * 2.4 - 0.8));

    if (pelvis) {
      pelvis.group.rotation.x = pelvis.initialRotation.x - 0.07;
    }
    if (chest) {
      chest.group.rotation.x = chest.initialRotation.x - 0.14 + tug * 0.05;
    }
    this.applyBreathingChestHeave(rig, time, 1.0);

    // Stretch neck & head noticeably upward (-pitch) with gentle side-to-side leaf-stripping pulls!
    const neckPitch = -0.34 + tug * 0.08;
    const headPitch = -0.22 + reachWave * 0.07;
    const stripYaw = Math.sin(time * 3.1) * 0.11;

    this.applyHeadAndNeckKinematics(rig, dynamics, neckPitch, headPitch, stripYaw * 0.45, stripYaw * 0.55, 0.65);

    if (jaw) {
      jaw.group.rotation.x = jaw.initialRotation.x + 0.06 + Math.max(0, Math.sin(time * 5.8)) * 0.24;
    }
    this.animateTailWave(rig, time * 1.45, 0.07, 0.44, dynamics, 0.8);
  }

  // =========================================================================
  // ALERT / CURIOUS
  // =========================================================================
  private static animateAlert(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    const chest = rig.bones.get('chest');
    if (chest) chest.group.rotation.x = chest.initialRotation.x;
    this.applyBreathingChestHeave(rig, time, 1.1);

    this.applyHeadAndNeckKinematics(rig, dynamics, -0.16, -0.10, 0, 0, 1.0);
    this.animateTailWave(rig, time * 1.8, 0.08, 0.44, dynamics, 0.95);
  }

  // =========================================================================
  // THREAT DISPLAY (Foot-stamping, horn/frill flare, head bob & aggressive tail lash)
  // =========================================================================
  private static animateThreat(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    const template = rig.species.rigTemplate;
    const isSprawling =
      template === 'sailback_synapsid' ||
      template === 'giant_amphibian' ||
      template === 'parareptile_micro';
    const frill = rig.bones.get('frill');
    const sail = rig.bones.get('sail');
    const chest = rig.bones.get('chest');
    const pelvis = rig.bones.get('pelvis');
    const jaw = rig.bones.get('jaw');
    const legFL = rig.bones.get('leg_fore_L') || rig.bones.get('arm_L');
    const legFR = rig.bones.get('leg_fore_R') || rig.bones.get('arm_R');
    const thighR = rig.bones.get('thigh_R') || rig.bones.get('leg_hind_R');

    if (chest) chest.group.rotation.x = chest.initialRotation.x;
    this.applyBreathingChestHeave(rig, time, 1.4, 0.08);

    if (isSprawling) {
      // Wide territorial Permian hiss / sail flare crouch
      const hissPulse = 0.5 + 0.5 * Math.sin(time * 4.5);
      if (pelvis) {
        pelvis.group.position.y = pelvis.initialPosition.y - 0.09;
        pelvis.group.rotation.z = pelvis.initialRotation.z + Math.sin(time * 3.8) * 0.06;
      }
      if (chest) {
        chest.group.rotation.x = chest.initialRotation.x - 0.08 * hissPulse;
      }
      if (sail) {
        sail.group.rotation.z = sail.initialRotation.z + Math.sin(time * 4.2) * 0.06;
      }
      if (legFL) legFL.group.rotation.z = legFL.initialRotation.z - 0.14;
      if (legFR) legFR.group.rotation.z = legFR.initialRotation.z + 0.14;
    } else {
      // Distinct intimidating foot-stamp pulse!
      const stampWave = Math.max(0, Math.sin(time * 5.6));
      const stampPeak = Math.pow(stampWave, 2.2);
      const isBipedArm =
        template === 'theropod' ||
        template === 'spinosaur_sail' ||
        template === 'carcharodontosaur' ||
        template === 'megaraptorid';
      if (legFL && !isBipedArm) {
        legFL.group.rotation.x = legFL.initialRotation.x - stampPeak * 0.48;
      } else if (thighR) {
        thighR.group.rotation.x = thighR.initialRotation.x - stampPeak * 0.34;
      }
      if (legFR && !isBipedArm) {
        const altStamp = Math.pow(Math.max(0, Math.sin(time * 5.6 + Math.PI)), 2.2);
        legFR.group.rotation.x = legFR.initialRotation.x - altStamp * 0.32;
      }
      if (pelvis) {
        pelvis.group.position.y = pelvis.initialPosition.y + stampPeak * 0.06;
      }
    }

    const bob = dynamics.isWindup ? -0.24 : Math.sin(time * 6.0) * 0.14;
    const threatShake = dynamics.isWindup ? Math.sin(time * 16.0) * 0.06 : Math.sin(time * 3.0) * 0.09;
    const windupNeckLift = dynamics.isWindup ? -0.26 : dynamics.documentaryState === 'phalanx_defense' ? 0.12 : -0.06;
    if (dynamics.isWindup && pelvis && chest) {
      pelvis.group.position.y = pelvis.initialPosition.y - 0.12;
      pelvis.group.rotation.x = pelvis.initialRotation.x - 0.14;
      chest.group.rotation.x = chest.initialRotation.x - 0.18;
    }
    this.applyHeadAndNeckKinematics(
      rig,
      dynamics,
      windupNeckLift + bob * 0.28,
      bob * 0.85,
      threatShake * 0.4,
      threatShake * 0.6,
      1.0
    );

    if (jaw) {
      jaw.group.rotation.x =
        jaw.initialRotation.x + (dynamics.isWindup ? 0.46 : 0.24 + Math.abs(Math.sin(time * 5.0)) * 0.14);
    }
    if (frill) {
      // Bold intimidation frill flare layered cleanly on top of secondary follow-through
      frill.group.rotation.x = frill.initialRotation.x - (dynamics.documentaryState === 'phalanx_defense' ? 0.22 : 0.10) + Math.sin(time * 5.5) * 0.08;
    }
    this.animateTailWave(rig, time * 5.2, dynamics.isWindup ? 0.30 : 0.22, 0.52, dynamics, 1.05);
  }

  // =========================================================================
  // MORNING SOLAR BASKING (Broadside sandstone slab sprawl + slow breathing)
  // =========================================================================
  private static animateSunBask(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    const pelvis = rig.bones.get('pelvis');
    const chest = rig.bones.get('chest');
    const sail = rig.bones.get('sail');
    const legFL = rig.bones.get('leg_fore_L');
    const legFR = rig.bones.get('leg_fore_R');
    const thighL = rig.bones.get('leg_hind_L');
    const thighR = rig.bones.get('leg_hind_R');

    const isCrocBasker =
      rig.species.rigTemplate === 'terror_croc' ||
      rig.species.rigTemplate === 'shieldcroc' ||
      rig.species.rigTemplate === 'pancake_caiman' ||
      rig.species.rigTemplate === 'giant_gharial' ||
      rig.species.clade === 'Alligatoridae';

    // Settle belly low onto warm sandstone slab or dry sandy riverbank
    if (pelvis) {
      pelvis.group.position.y = pelvis.initialPosition.y - (isCrocBasker ? 0.11 : 0.14);
      pelvis.group.rotation.z = pelvis.initialRotation.z + Math.sin(time * 0.55) * (isCrocBasker ? 0.015 : 0.03);
    }
    if (chest) {
      chest.group.rotation.x = chest.initialRotation.x - (isCrocBasker ? 0.02 : 0.04);
      // Gently lean dorsal sail toward morning rays (level sprawl for basking alligators)
      chest.group.rotation.z = chest.initialRotation.z + (isCrocBasker ? 0.01 : 0.06) + Math.sin(time * 0.65) * 0.015;
    }
    if (sail) {
      sail.group.rotation.z = sail.initialRotation.z + 0.05;
    }
    if (legFL) legFL.group.rotation.z = legFL.initialRotation.z - (isCrocBasker ? 0.24 : 0.18);
    if (legFR) legFR.group.rotation.z = legFR.initialRotation.z + (isCrocBasker ? 0.24 : 0.18);
    if (thighL) thighL.group.rotation.z = thighL.initialRotation.z - (isCrocBasker ? 0.22 : 0.16);
    if (thighR) thighR.group.rotation.z = thighR.initialRotation.z + (isCrocBasker ? 0.22 : 0.16);

    if (isCrocBasker) {
      const jaw = rig.bones.get('jaw');
      if (jaw) {
        // Relaxed thermoregulatory sun-basking gape on dry sandy banks
        const gape = 0.08 + Math.max(0, Math.sin(time * 0.35)) * 0.14;
        jaw.group.rotation.x = jaw.initialRotation.x + gape;
      }
    }

    this.applyBreathingChestHeave(rig, time * 0.78, 0.95);
    const solarScan = Math.sin(time * 0.45) * 0.06;
    this.applyHeadAndNeckKinematics(rig, dynamics, -0.06 + solarScan * 0.4, -0.05, 0, 0, 0.85);
    this.animateTailWave(rig, time * 0.72, 0.032, 0.38, dynamics, 0.5);
  }

  // =========================================================================
  // CROUCH-STALK (Predator lowered posture, horizontal tense spine & prowling gait)
  // =========================================================================
  private static animateStalk(
    rig: CreatureRig,
    cycle: number,
    walkBlend: number,
    template: RigTemplate,
    time: number,
    dynamics: CreatureLookDynamics
  ) {
    this.animateLocomotion(rig, cycle, 0.34 * Math.max(0.25, walkBlend), template, time, dynamics);
    const pelvis = rig.bones.get('pelvis');
    const chest = rig.bones.get('chest');
    if (pelvis) {
      pelvis.group.position.y = pelvis.initialPosition.y - 0.16;
      pelvis.group.rotation.x = pelvis.initialRotation.x + 0.12;
    }
    if (chest) {
      chest.group.rotation.x = chest.initialRotation.x + 0.14;
    }
    this.applyHeadAndNeckKinematics(rig, dynamics, 0.06, -0.10, 0, 0, 1.0);
    this.animateTailWave(rig, time * 2.1, 0.09, 0.35, dynamics, 0.9);
  }

  // =========================================================================
  // PREDATOR LUNGING JAW-SNAP BITE
  // =========================================================================
  private static animateBite(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    const chest = rig.bones.get('chest');
    const pelvis = rig.bones.get('pelvis');
    const jaw = rig.bones.get('jaw');
    const snap = Math.sin(time * 13.5);
    const lunge = 0.5 + 0.5 * snap;

    if (pelvis) {
      pelvis.group.rotation.x = pelvis.initialRotation.x + 0.16 * lunge;
    }
    if (chest) {
      chest.group.rotation.x = chest.initialRotation.x + 0.22 * lunge;
    }
    this.applyBreathingChestHeave(rig, time, 1.4, 0.08);
    this.applyHeadAndNeckKinematics(rig, dynamics, 0.18 * lunge, 0.12 * lunge - 0.06, 0, 0, 0.9);

    if (jaw) {
      // Wide open mouth snapping violently shut!
      const openAmt = Math.max(0, Math.sin(time * 13.5 + 0.7));
      jaw.group.rotation.x = jaw.initialRotation.x + 0.12 + openAmt * 0.62;
    }
    this.animateTailWave(rig, time * 7.5, 0.26, 0.52, dynamics, 1.15);
  }

  // =========================================================================
  // CERATOPSIAN / TERRITORIAL HEAD-DOWN CHARGE
  // =========================================================================
  private static animateCharge(
    rig: CreatureRig,
    cycle: number,
    walkBlend: number,
    template: RigTemplate,
    time: number,
    dynamics: CreatureLookDynamics
  ) {
    this.animateLocomotion(rig, cycle, 0.72 * walkBlend, template, time, dynamics);
    const chest = rig.bones.get('chest');
    const frill = rig.bones.get('frill');
    if (chest) {
      chest.group.rotation.x = chest.initialRotation.x + 0.12;
    }
    // Lower head & horns forward into charging thrust!
    this.applyHeadAndNeckKinematics(rig, dynamics, 0.24, 0.26, 0, 0, 0.85);
    if (frill) {
      frill.group.rotation.x = frill.initialRotation.x - 0.12;
    }
    this.animateTailWave(rig, cycle * 1.1, 0.24, 0.48, dynamics, 1.1);
  }

  // =========================================================================
  // ANKYLOSAUR / STEGOSAUR SWEEPING TAIL-CLUB / THAGOMIZER STRIKE
  // =========================================================================
  private static animateTailStrike(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    const pelvis = rig.bones.get('pelvis');
    const chest = rig.bones.get('chest');
    const sweep = Math.sin(time * 9.5);

    if (pelvis) {
      pelvis.group.rotation.y = pelvis.initialRotation.y + sweep * 0.28;
      pelvis.group.rotation.z = pelvis.initialRotation.z - sweep * 0.10;
    }
    if (chest) {
      chest.group.rotation.y = chest.initialRotation.y - sweep * 0.18;
    }
    this.applyBreathingChestHeave(rig, time, 1.35, 0.06);
    this.applyHeadAndNeckKinematics(rig, dynamics, -0.05, 0.04, 0, 0, 0.9);

    // High-power whipping swing across tail_01..tail_05
    for (let i = 1; i <= 5; i++) {
      const seg = rig.bones.get(`tail_0${i}`);
      if (seg) {
        const lag = (i - 1) * 0.28;
        const whip = Math.sin(time * 9.5 - lag) * (0.28 + i * 0.075);
        seg.group.rotation.y = seg.initialRotation.y + THREE.MathUtils.clamp(whip, -0.62, 0.62);
        seg.group.rotation.x = seg.initialRotation.x + 0.08;
      }
    }
  }

  // =========================================================================
  // HADROSAUR REAR-AND-STOMP DEFENSIVE STRIKE
  // =========================================================================
  private static animateStomp(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    const pelvis = rig.bones.get('pelvis');
    const chest = rig.bones.get('chest');
    const legFL = rig.bones.get('leg_fore_L') || rig.bones.get('arm_L');
    const legFR = rig.bones.get('leg_fore_R') || rig.bones.get('arm_R');
    const rear = 0.5 + 0.5 * Math.sin(time * 7.2);
    const slam = Math.pow(rear, 1.6);

    if (pelvis) {
      pelvis.group.position.y = pelvis.initialPosition.y + slam * 0.22;
      pelvis.group.rotation.x = pelvis.initialRotation.x - slam * 0.24;
    }
    if (chest) {
      chest.group.rotation.x = chest.initialRotation.x - slam * 0.22;
    }
    if (legFL) legFL.group.rotation.x = legFL.initialRotation.x - slam * 0.58;
    if (legFR) legFR.group.rotation.x = legFR.initialRotation.x - slam * 0.58;

    this.applyHeadAndNeckKinematics(rig, dynamics, -0.18 * slam, 0.14 * slam, 0, 0, 0.9);
    this.animateTailWave(rig, time * 4.8, 0.18, 0.45, dynamics, 1.0);
  }

  // =========================================================================
  // TACTICAL BACK-UP STEP (Reverse stride cycle keeping head/weapons aimed!)
  // =========================================================================
  private static animateBackUpStep(
    rig: CreatureRig,
    cycle: number,
    walkBlend: number,
    template: RigTemplate,
    time: number,
    dynamics: CreatureLookDynamics
  ) {
    // CreatureAI decrements stridePhase during back_up, producing a true reverse leg swing
    this.animateLocomotion(rig, cycle, 0.42 * walkBlend, template, time, dynamics);
    const pelvis = rig.bones.get('pelvis');
    const chest = rig.bones.get('chest');
    const frill = rig.bones.get('frill');
    const jaw = rig.bones.get('jaw');
    const brace = 0.08 + Math.sin(time * 4.5) * 0.025;

    if (pelvis) {
      pelvis.group.position.y = pelvis.initialPosition.y - 0.07;
      pelvis.group.rotation.x = pelvis.initialRotation.x + 0.05;
    }
    if (chest) {
      chest.group.rotation.x = chest.initialRotation.x + brace;
    }
    this.applyHeadAndNeckKinematics(rig, dynamics, 0.08, -0.05, 0, 0, 1.0);
    if (frill) {
      frill.group.rotation.x = frill.initialRotation.x - 0.12;
    }
    if (jaw && rig.species.diet === 'carnivore') {
      jaw.group.rotation.x = jaw.initialRotation.x + 0.22 + Math.abs(Math.sin(time * 6.5)) * 0.10;
    }
    this.animateTailWave(rig, time * 3.2, 0.14, 0.48, dynamics, 1.05);
  }

  // =========================================================================
  // PREDATOR SNAP BITE LUNGE (Coiled crouch into violent 0.68 rad jaw snap)
  // =========================================================================
  private static animateBiteLunge(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    const chest = rig.bones.get('chest');
    const pelvis = rig.bones.get('pelvis');
    const jaw = rig.bones.get('jaw');
    const p = (time * 2.2) % 1.0;
    const lunge = p < 0.35 ? -0.35 * (p / 0.35) : Math.sin(((p - 0.35) / 0.65) * Math.PI);

    if (pelvis) {
      pelvis.group.position.y = pelvis.initialPosition.y - Math.max(0, -lunge) * 0.14;
      pelvis.group.rotation.x = pelvis.initialRotation.x + 0.20 * lunge;
    }
    if (chest) {
      chest.group.rotation.x = chest.initialRotation.x + 0.26 * lunge;
    }
    this.applyBreathingChestHeave(rig, time, 1.45, 0.09);
    // Fast sideways gharial jaw-snap for Bageherpeton & Rhamphosuchus; explosive wide jaw ambush for Deinosuchus & Acrophyseter!
    const isGharial =
      rig.species.rigTemplate === 'archegosaur_gharial' ||
      rig.species.rigTemplate === 'giant_gharial';
    const isTerrorCroc =
      rig.species.rigTemplate === 'terror_croc' ||
      rig.species.rigTemplate === 'killer_sperm_whale';
    const sideWhip = isGharial ? Math.sin(p * Math.PI * 2.0) * 0.48 : 0;
    this.applyHeadAndNeckKinematics(
      rig,
      dynamics,
      0.24 * lunge,
      0.14 * lunge - 0.06,
      sideWhip * 0.6,
      sideWhip,
      0.95
    );

    if (jaw) {
      const snapOpen = p > 0.25 && p < 0.72 ? Math.sin(((p - 0.25) / 0.47) * Math.PI) : 0.12;
      jaw.group.rotation.x = jaw.initialRotation.x + 0.10 + snapOpen * (isTerrorCroc ? 0.82 : 0.68);
    }
    this.animateTailWave(rig, time * 8.2, isTerrorCroc ? 0.36 : 0.28, 0.54, dynamics, 1.2);
  }

  // =========================================================================
  // CERATOPSIAN HORN THRUST / GORE HOOK
  // =========================================================================
  private static animateHornThrust(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    const chest = rig.bones.get('chest');
    const pelvis = rig.bones.get('pelvis');
    const frill = rig.bones.get('frill');
    const legFL = rig.bones.get('leg_fore_L') || rig.bones.get('arm_L');
    const legFR = rig.bones.get('leg_fore_R') || rig.bones.get('arm_R');
    const phase = Math.sin(time * 10.5);
    const goreUp = Math.max(0, phase);

    if (pelvis) {
      pelvis.group.position.y = pelvis.initialPosition.y - 0.08 + goreUp * 0.10;
      pelvis.group.rotation.x = pelvis.initialRotation.x + 0.12 - goreUp * 0.18;
    }
    if (chest) {
      chest.group.rotation.x = chest.initialRotation.x + 0.18 - goreUp * 0.22;
    }
    if (legFL) legFL.group.rotation.x = legFL.initialRotation.x - 0.25 * (1 - goreUp);
    if (legFR) legFR.group.rotation.x = legFR.initialRotation.x + 0.22 * goreUp;

    this.applyHeadAndNeckKinematics(
      rig,
      dynamics,
      0.30 - goreUp * 0.42,
      0.28 - goreUp * 0.48,
      Math.cos(time * 10.5) * 0.08,
      Math.cos(time * 10.5) * 0.10,
      0.9
    );
    if (frill) {
      frill.group.rotation.x = frill.initialRotation.x - 0.16;
    }
    this.animateTailWave(rig, time * 6.5, 0.22, 0.48, dynamics, 1.1);
  }

  // =========================================================================
  // ANKYLOSAUR / STEGOSAUR HIGH-TORQUE TAIL WHIP
  // =========================================================================
  private static animateTailWhip(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    const pelvis = rig.bones.get('pelvis');
    const chest = rig.bones.get('chest');
    const whipCycle = Math.sin(time * 12.0);

    if (pelvis) {
      pelvis.group.rotation.y = pelvis.initialRotation.y + whipCycle * 0.36;
      pelvis.group.rotation.z = pelvis.initialRotation.z - whipCycle * 0.14;
    }
    if (chest) {
      chest.group.rotation.y = chest.initialRotation.y - whipCycle * 0.24;
    }
    this.applyBreathingChestHeave(rig, time, 1.4, 0.07);
    this.applyHeadAndNeckKinematics(rig, dynamics, -0.06, 0.04, 0, 0, 0.95);

    for (let i = 1; i <= 5; i++) {
      const seg = rig.bones.get(`tail_0${i}`);
      if (seg) {
        const lag = (i - 1) * 0.24;
        const whip = Math.sin(time * 12.0 - lag) * (0.34 + i * 0.085);
        seg.group.rotation.y = seg.initialRotation.y + THREE.MathUtils.clamp(whip, -0.74, 0.74);
        seg.group.rotation.x = seg.initialRotation.x + 0.09;
      }
    }
  }

  // =========================================================================
  // PACHYCEPHALOSAUR HEAD-DOWN DOME RAM (Acrotholus horizontal battering-ram!)
  // =========================================================================
  private static animateDomeRam(
    rig: CreatureRig,
    cycle: number,
    walkBlend: number,
    template: RigTemplate,
    time: number,
    dynamics: CreatureLookDynamics
  ) {
    this.animateLocomotion(rig, cycle, 0.72 * walkBlend, template, time, dynamics);
    const pelvis = rig.bones.get('pelvis');
    const chest = rig.bones.get('chest');
    const impactPulse = Math.max(0, Math.sin(time * 9.5));

    if (pelvis) {
      pelvis.group.rotation.x = pelvis.initialRotation.x + 0.14;
    }
    if (chest) {
      chest.group.rotation.x = chest.initialRotation.x + 0.22 + impactPulse * 0.08;
    }
    // Lock neck straight horizontally and pitch stepped bone dome crown straight forward!
    this.applyHeadAndNeckKinematics(rig, dynamics, 0.34, 0.44 + impactPulse * 0.10, 0, 0, 0.4);
    this.animateTailWave(rig, cycle * 1.1, 0.14, 0.38, dynamics, 0.9);
  }

  // =========================================================================
  // BOREALOPELTA FORWARD SHOULDER-SPIKE GORE SWEEP (Clubless Nodosaur Defense)
  // =========================================================================
  private static animateShoulderGore(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    const pelvis = rig.bones.get('pelvis');
    const chest = rig.bones.get('chest');
    const legFL = rig.bones.get('leg_fore_L');
    const legFR = rig.bones.get('leg_fore_R');
    const slash = Math.sin(time * 9.2);
    const lunge = 0.5 + 0.5 * Math.cos(time * 9.2);

    if (pelvis) {
      pelvis.group.position.y = pelvis.initialPosition.y - 0.08;
      pelvis.group.rotation.x = pelvis.initialRotation.x + 0.10 * lunge;
      pelvis.group.rotation.y = pelvis.initialRotation.y + slash * 0.16;
    }
    if (chest) {
      chest.group.rotation.x = chest.initialRotation.x + 0.18;
      chest.group.rotation.y = chest.initialRotation.y + slash * 0.36;
      chest.group.rotation.z = chest.initialRotation.z - slash * 0.14;
    }
    if (legFL) legFL.group.rotation.x = legFL.initialRotation.x - 0.22 * lunge;
    if (legFR) legFR.group.rotation.x = legFR.initialRotation.x + 0.22 * lunge;

    this.applyBreathingChestHeave(rig, time, 1.4, 0.06);
    this.applyHeadAndNeckKinematics(rig, dynamics, 0.20, 0.18, slash * 0.18, slash * 0.14, 0.65);
    this.animateTailWave(rig, time * 5.2, 0.16, 0.45, dynamics, 0.95);
  }

  // =========================================================================
  // MAGNAMANUS HEAVY THUMB-SPIKE FORELIMB SLASH (Iguanodontian Defense)
  // =========================================================================
  private static animateThumbSpikeSlash(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    const pelvis = rig.bones.get('pelvis');
    const chest = rig.bones.get('chest');
    const legFL = rig.bones.get('leg_fore_L');
    const legFR = rig.bones.get('leg_fore_R');
    const jaw = rig.bones.get('jaw');
    const slash = Math.sin(time * 9.8);
    const strikeLift = Math.max(0, Math.sin(time * 9.8));
    const altLift = Math.max(0, -Math.sin(time * 9.8));

    if (pelvis) {
      pelvis.group.position.y = pelvis.initialPosition.y + 0.14;
      pelvis.group.rotation.x = pelvis.initialRotation.x - 0.22;
      pelvis.group.rotation.y = pelvis.initialRotation.y + slash * 0.18;
    }
    if (chest) {
      chest.group.rotation.x = chest.initialRotation.x - 0.28 + Math.abs(slash) * 0.14;
      chest.group.rotation.y = chest.initialRotation.y + slash * 0.34;
    }
    if (legFL) {
      legFL.group.rotation.x = legFL.initialRotation.x - 0.52 - strikeLift * 0.68;
      legFL.group.rotation.y = legFL.initialRotation.y + slash * 0.45;
      legFL.group.rotation.z = legFL.initialRotation.z - 0.18;
    }
    if (legFR) {
      legFR.group.rotation.x = legFR.initialRotation.x - 0.52 - altLift * 0.68;
      legFR.group.rotation.y = legFR.initialRotation.y + slash * 0.45;
      legFR.group.rotation.z = legFR.initialRotation.z + 0.18;
    }
    if (jaw) {
      jaw.group.rotation.x = jaw.initialRotation.x + 0.18 + Math.abs(slash) * 0.14;
    }

    this.applyBreathingChestHeave(rig, time, 1.45, 0.06);
    this.applyHeadAndNeckKinematics(rig, dynamics, -0.14, 0.08, slash * 0.16, slash * 0.12, 0.72);
    this.animateTailWave(rig, time * 5.6, 0.18, 0.45, dynamics, 1.05);
  }

  // =========================================================================
  // ARTHROPLEURA DEFENSIVE COIL (Spirals anterior & 10 tergites into armor shell)
  // =========================================================================
  private static animateCurlDefense(rig: CreatureRig, time: number) {
    const pelvis = rig.bones.get('pelvis');
    const chest = rig.bones.get('chest');
    const head = rig.bones.get('head');
    const breathe = Math.sin(time * 2.4) * 0.015;

    if (rig.species.rigTemplate === 'thyreophoran') {
      if (pelvis) {
        pelvis.group.position.y = pelvis.initialPosition.y - 0.22 + breathe * 0.5;
        pelvis.group.rotation.x = pelvis.initialRotation.x + 0.04;
      }
      if (chest) {
        chest.group.rotation.x = chest.initialRotation.x + 0.14 + breathe;
      }
      if (head) {
        head.group.rotation.x = head.initialRotation.x + 0.22;
      }
      for (const side of [-1, 1]) {
        const s = side < 0 ? 'L' : 'R';
        const fore = rig.bones.get(`forearm_${s}`) ?? rig.bones.get(`arm_${s}`);
        const hind = rig.bones.get(`leg_hind_${s}`) ?? rig.bones.get(`thigh_${s}`);
        if (fore) fore.group.rotation.z = fore.initialRotation.z + side * 0.24;
        if (hind) hind.group.rotation.z = hind.initialRotation.z + side * 0.22;
      }
      return;
    }

    if (pelvis) {
      pelvis.group.position.y = pelvis.initialPosition.y + 0.16;
      pelvis.group.rotation.x = pelvis.initialRotation.x + 0.10 + breathe;
    }
    if (chest) {
      chest.group.rotation.x = chest.initialRotation.x + 0.52 + breathe;
    }
    if (head) {
      head.group.rotation.x = head.initialRotation.x + 0.44;
    }
    // Negative X rotation curls posterior -Z tergite segments ventrally into an armored spiral
    for (let i = 1; i <= 10; i++) {
      const seg = rig.bones.get(`seg_${String(i).padStart(2, '0')}`);
      if (seg) {
        seg.group.rotation.x = seg.initialRotation.x - 0.34 - breathe * 0.2;
      }
    }
    // Tuck all 24 legs snugly inward beneath the dorsal armor plates
    for (let i = 0; i < 12; i++) {
      const legL = rig.bones.get(`mleg_L_${i}`);
      const legR = rig.bones.get(`mleg_R_${i}`);
      if (legL) legL.group.rotation.z = legL.initialRotation.z + 0.45;
      if (legR) legR.group.rotation.z = legR.initialRotation.z - 0.45;
    }
  }

  // =========================================================================
  // CORNERED HADROSAUR HEAVY REAR-UP & FORELEG STOMP
  // =========================================================================
  private static animateRearStomp(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    const pelvis = rig.bones.get('pelvis');
    const chest = rig.bones.get('chest');
    const jaw = rig.bones.get('jaw');
    const legFL = rig.bones.get('leg_fore_L') || rig.bones.get('arm_L');
    const legFR = rig.bones.get('leg_fore_R') || rig.bones.get('arm_R');
    const rear = 0.5 + 0.5 * Math.sin(time * 8.4);
    const slam = Math.pow(rear, 1.4);

    if (pelvis) {
      pelvis.group.position.y = pelvis.initialPosition.y + slam * 0.30;
      pelvis.group.rotation.x = pelvis.initialRotation.x - slam * 0.32;
    }
    if (chest) {
      chest.group.rotation.x = chest.initialRotation.x - slam * 0.28;
    }
    if (legFL) legFL.group.rotation.x = legFL.initialRotation.x - slam * 0.74;
    if (legFR) legFR.group.rotation.x = legFR.initialRotation.x - slam * 0.74;
    if (jaw) {
      jaw.group.rotation.x = jaw.initialRotation.x + 0.28 * slam;
    }

    this.applyHeadAndNeckKinematics(rig, dynamics, -0.24 * slam, 0.16 * slam, 0, 0, 0.9);
    this.animateTailWave(rig, time * 5.6, 0.20, 0.48, dynamics, 1.05);
  }

  // =========================================================================
  // HIT REACTION / FLINCH STAGGER
  // =========================================================================
  private static animateFlinchStagger(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    const pelvis = rig.bones.get('pelvis');
    const chest = rig.bones.get('chest');
    const jaw = rig.bones.get('jaw');
    const jolt = Math.sin(time * 18.0);
    const recoil = Math.abs(Math.sin(time * 9.0));

    if (pelvis) {
      pelvis.group.position.y = pelvis.initialPosition.y - 0.12 * recoil;
      pelvis.group.rotation.z = pelvis.initialRotation.z + jolt * 0.14;
      pelvis.group.rotation.x = pelvis.initialRotation.x - 0.08 * recoil;
    }
    if (chest) {
      chest.group.rotation.z = chest.initialRotation.z - jolt * 0.12;
      chest.group.rotation.x = chest.initialRotation.x - 0.10 * recoil;
    }
    if (jaw) {
      jaw.group.rotation.x = jaw.initialRotation.x + 0.32 * recoil;
    }
    this.applyHeadAndNeckKinematics(rig, dynamics, -0.18 * recoil, -0.14 * recoil, jolt * 0.18, jolt * 0.22, 0.55);
    this.animateTailWave(rig, time * 9.0, 0.22, 0.52, dynamics, 1.1);
  }

  // =========================================================================
  // NATURE-DOCUMENTARY COURTSHIP DISPLAY (Head bowing, frill/crest flare, sway)
  // =========================================================================
  private static animateCourt(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    const chest = rig.bones.get('chest');
    const frill = rig.bones.get('frill');
    const pelvis = rig.bones.get('pelvis');
    const bow = Math.sin(time * 2.4);
    const sway = Math.sin(time * 1.6);

    if (pelvis) {
      pelvis.group.rotation.z = pelvis.initialRotation.z + sway * 0.08;
    }
    if (chest) {
      chest.group.rotation.x = chest.initialRotation.x - 0.05 + bow * 0.06;
    }
    this.applyBreathingChestHeave(rig, time, 1.25, 0.06);

    // Rhythmic head-bowing & proud crest/frill tilt + feathered arm display
    const isSauropodCourt = isSauropodSpecies(rig.species);
    this.applyHeadAndNeckKinematics(
      rig,
      dynamics,
      (isSauropodCourt ? -0.24 : 0) + bow * 0.16,
      bow * 0.22 - 0.08,
      sway * 0.14,
      sway * 0.16,
      0.75
    );
    const armL = rig.bones.get('arm_L');
    const armR = rig.bones.get('arm_R');
    if (armL) armL.group.rotation.z = armL.initialRotation.z + 0.28 + Math.sin(time * 4.2) * 0.24;
    if (armR) armR.group.rotation.z = armR.initialRotation.z - 0.28 - Math.sin(time * 4.2) * 0.24;
    if (frill) {
      frill.group.rotation.x = frill.initialRotation.x - 0.12 + Math.sin(time * 3.8) * 0.07;
    }
    this.animateTailWave(rig, time * 2.6, 0.16, 0.46, dynamics, 0.9);
  }

  // =========================================================================
  // PARENT NEST-TENDING & BROODING (Crouch shelter, dip head to turn eggs, scan vigilantly)
  // =========================================================================
  private static animateTendNest(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    const pelvis = rig.bones.get('pelvis');
    const chest = rig.bones.get('chest');
    const jaw = rig.bones.get('jaw');
    const legFL = rig.bones.get('leg_fore_L') || rig.bones.get('arm_L');
    const legFR = rig.bones.get('leg_fore_R') || rig.bones.get('arm_R');
    const isOviraptoridBrood = dynamics.documentaryState === 'brooding_nest';

    // Alternate smoothly between dipping head to inspect/turn eggs (~60% of cycle)
    // and lifting head vigilantly to scan left/right across the clearing (~40% of cycle)
    const cycle = (Math.sin(time * 0.58) + 1.0) * 0.5; // 0..1
    const inspectWeight = THREE.MathUtils.smoothstep(cycle, 0.35, 0.72);
    const scanWeight = 1.0 - inspectWeight;

    // Gentle protective brooding crouch to shelter eggs (oviraptorids settle low directly onto clutch)
    const crouchDepth = isOviraptoridBrood ? 0.26 + inspectWeight * 0.05 : 0.10 + inspectWeight * 0.05;
    if (pelvis) {
      pelvis.group.position.y = pelvis.initialPosition.y - crouchDepth;
      pelvis.group.rotation.x = pelvis.initialRotation.x + 0.07 * inspectWeight;
    }
    if (chest) {
      chest.group.rotation.x = chest.initialRotation.x + 0.12 * inspectWeight - 0.04 * scanWeight;
    }
    const isBipedRig =
      rig.species.rigTemplate === 'theropod' ||
      rig.species.rigTemplate === 'spinosaur_sail' ||
      rig.species.rigTemplate === 'carcharodontosaur' ||
      rig.species.rigTemplate === 'megaraptorid';
    if (isOviraptoridBrood) {
      // Spread feathered arms out warmly over the ring of eggs!
      if (legFL) {
        legFL.group.rotation.z = legFL.initialRotation.z + 0.68 + Math.sin(time * 1.4) * 0.05;
        legFL.group.rotation.x = legFL.initialRotation.x - 0.18;
      }
      if (legFR) {
        legFR.group.rotation.z = legFR.initialRotation.z - 0.68 - Math.sin(time * 1.4) * 0.05;
        legFR.group.rotation.x = legFR.initialRotation.x - 0.18;
      }
    } else {
      if (legFL && !isBipedRig) {
        legFL.group.rotation.x = legFL.initialRotation.x - 0.10 * inspectWeight;
      }
      if (legFR && !isBipedRig) {
        legFR.group.rotation.x = legFR.initialRotation.x - 0.10 * inspectWeight;
      }
    }
    this.applyBreathingChestHeave(rig, time, 0.92);

    // Gentle egg-turning snout nudges when dipped + vigilant sweeping head scan when lifted
    const eggTurnYaw = Math.sin(time * 2.3) * 0.11 * inspectWeight;
    const eggDipBob = Math.sin(time * 1.9) * 0.06 * inspectWeight;
    const vigilantScanYaw = Math.sin(time * 1.15) * 0.34 * scanWeight;

    const neckPitch = (0.34 + eggDipBob) * inspectWeight - 0.12 * scanWeight;
    const headPitch = (0.28 - eggDipBob * 0.5) * inspectWeight - 0.06 * scanWeight;

    this.applyHeadAndNeckKinematics(
      rig,
      dynamics,
      neckPitch,
      headPitch,
      (eggTurnYaw + vigilantScanYaw) * 0.45,
      (eggTurnYaw + vigilantScanYaw) * 0.55,
      0.55 + scanWeight * 0.45
    );

    if (jaw) {
      jaw.group.rotation.x = jaw.initialRotation.x + Math.max(0, Math.sin(time * 2.6)) * 0.07 * inspectWeight;
    }
    this.animateTailWave(rig, time * 1.25, 0.065, 0.44, dynamics, 0.78);
  }

  // =========================================================================
  // PREDATOR FEEDING AT CARCASS (Lower & Bite -> Tear & Pull -> Chew x3 -> Vigilant Scan)
  // =========================================================================
  private static animateFeed(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    const pelvis = rig.bones.get('pelvis');
    const chest = rig.bones.get('chest');
    const head = rig.bones.get('head');
    const jaw = rig.bones.get('jaw');

    // Use AI-driven 4-stage cycle, with automatic 7.2s cycle fallback for Field Guide preview
    let phase = dynamics.feedCyclePhase;
    let t = dynamics.feedCycleT ?? 0;
    if (!phase) {
      const ct = time % 7.2;
      if (ct < 1.4) {
        phase = 'lower_bite';
        t = ct / 1.4;
      } else if (ct < 2.7) {
        phase = 'tear_pull';
        t = (ct - 1.4) / 1.3;
      } else if (ct < 4.8) {
        phase = 'chew';
        t = (ct - 2.7) / 2.1;
      } else {
        phase = 'vigilant_scan';
        t = (ct - 4.8) / 2.4;
      }
    }

    let pelvisDrop = 0;
    let pelvisPitch = 0;
    let chestPitch = 0;
    let neckPitch = 0;
    let headPitch = 0;
    let neckYaw = 0;
    let headYaw = 0;
    let headRollExtra = 0;
    let jawOpen = 0.04;
    let dynWeight = 0.25;

    if (phase === 'lower_bite') {
      // Stage 1: Lower neck & open jaws right down onto the carcass rib/flank, then clamp shut!
      const dip = THREE.MathUtils.smoothstep(t, 0.0, 0.72);
      pelvisDrop = 0.16 * dip;
      pelvisPitch = 0.22 * dip;
      chestPitch = 0.30 * dip;
      neckPitch = 0.44 * dip;
      headPitch = 0.34 * dip;
      // Open jaws wide as snout descends, then snap firmly closed at t >= 0.76
      if (t < 0.76) {
        const openCurve = Math.sin(THREE.MathUtils.clamp((t - 0.12) / 0.64, 0, 1) * Math.PI);
        jawOpen = 0.08 + openCurve * 0.48;
      } else {
        jawOpen = 0.05;
      }
      dynWeight = 0.15;
    } else if (phase === 'tear_pull') {
      // Stage 2: Clamped jaws tug neck backward and upward with tense head-shake tension!
      const pull = THREE.MathUtils.smoothstep(t, 0.05, 0.88);
      const tensionShake = Math.sin(t * 24.0) * (1.0 - t * 0.35);
      pelvisDrop = THREE.MathUtils.lerp(0.16, 0.04, pull);
      pelvisPitch = THREE.MathUtils.lerp(0.22, -0.02, pull);
      chestPitch = THREE.MathUtils.lerp(0.30, -0.04, pull);
      neckPitch = THREE.MathUtils.lerp(0.44, -0.06, pull);
      headPitch = THREE.MathUtils.lerp(0.34, -0.10, pull);
      neckYaw = tensionShake * 0.14;
      headYaw = tensionShake * 0.19;
      headRollExtra = Math.cos(t * 24.0) * 0.16;
      jawOpen = 0.07; // Firmly gripping meat while tearing
      dynWeight = 0.10;
    } else if (phase === 'chew') {
      // Stage 3: Lift head slightly and chew (3 distinct jaw open/close cycles) + throat gulp nods
      const lift = THREE.MathUtils.smoothstep(t, 0.0, 0.22);
      const chewWave = Math.max(0, Math.sin(t * Math.PI * 6.0)); // 3 full jaw open/close chews
      const gulpNod = Math.sin(t * Math.PI * 6.0 - 0.8) * 0.06;
      pelvisDrop = THREE.MathUtils.lerp(0.04, 0.0, lift);
      pelvisPitch = THREE.MathUtils.lerp(-0.02, 0.02, lift);
      chestPitch = -0.02 + gulpNod * 0.3;
      neckPitch = -0.10 + gulpNod * 0.6;
      headPitch = -0.08 - gulpNod * 0.8;
      jawOpen = 0.05 + chewWave * 0.34;
      dynWeight = 0.45;
    } else {
      // Stage 4: Vigilant scan — rise tall, pause, and sweep head left/right watching for rivals/explorer!
      const scanSweep = Math.sin(t * Math.PI * 2.0) * Math.sin(t * Math.PI);
      pelvisDrop = 0.0;
      pelvisPitch = -0.03;
      chestPitch = -0.05;
      neckPitch = -0.16;
      headPitch = -0.10;
      neckYaw = scanSweep * 0.26;
      headYaw = scanSweep * 0.30;
      jawOpen = 0.03;
      dynWeight = 0.85;
    }

    if (pelvis) {
      pelvis.group.position.y = pelvis.initialPosition.y - pelvisDrop;
      pelvis.group.rotation.x = pelvis.initialRotation.x + pelvisPitch;
    }
    if (chest) {
      chest.group.rotation.x = chest.initialRotation.x + chestPitch;
    }
    this.applyBreathingChestHeave(rig, time, phase === 'tear_pull' ? 1.35 : 1.05, phase === 'tear_pull' ? 0.04 : 0);
    this.applyHeadAndNeckKinematics(rig, dynamics, neckPitch, headPitch, neckYaw, headYaw, dynWeight);

    if (head && headRollExtra !== 0) {
      head.group.rotation.z += headRollExtra;
    }
    if (jaw) {
      jaw.group.rotation.x = jaw.initialRotation.x + jawOpen;
    }
    this.animateTailWave(
      rig,
      time * (phase === 'tear_pull' ? 4.4 : 1.8),
      phase === 'tear_pull' ? 0.18 : 0.085,
      0.44,
      dynamics,
      0.85
    );
  }

  // =========================================================================
  // RIVERBANK DRINKING (Graceful lowered neck & sipping bob)
  // =========================================================================
  private static animateDrink(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    const chest = rig.bones.get('chest');
    const jaw = rig.bones.get('jaw');
    if (chest) chest.group.rotation.x = chest.initialRotation.x + 0.12;
    this.applyBreathingChestHeave(rig, time, 0.85);

    const sip = Math.sin(time * 2.2) * 0.08;
    const liftFromDrink = 1.0 - dynamics.lookAtWeight * 0.65;
    this.applyHeadAndNeckKinematics(
      rig,
      dynamics,
      (0.38 + sip) * liftFromDrink,
      (0.28 - sip * 0.5) * liftFromDrink,
      0,
      0,
      0.8
    );
    if (jaw) {
      jaw.group.rotation.x = jaw.initialRotation.x + Math.max(0, Math.sin(time * 3.8)) * 0.12 * liftFromDrink;
    }
    this.animateTailWave(rig, time * 1.0, 0.045, 0.40, dynamics, 0.7);
  }

  // =========================================================================
  // ROAR / VOCALIZE
  // =========================================================================
  private static animateRoar(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    const jaw = rig.bones.get('jaw');
    const chest = rig.bones.get('chest');
    const pulse = 0.5 + 0.5 * Math.sin(time * 3.2);

    if (chest) chest.group.rotation.x = chest.initialRotation.x;
    this.applyBreathingChestHeave(rig, time, 1.2, 0.09 + pulse * 0.04);

    const vibrato = Math.sin(time * 9.0) * 0.025;
    this.applyHeadAndNeckKinematics(rig, dynamics, -0.22 - pulse * 0.08, -0.32 - pulse * 0.10, vibrato, vibrato, 0.45);

    if (jaw) {
      jaw.group.rotation.x = jaw.initialRotation.x + 0.44 + pulse * 0.14;
    }
    this.animateTailWave(rig, time * 3.0, 0.12, 0.42, dynamics, 0.8);
  }

  // =========================================================================
  // SLEEP / REST
  // =========================================================================
  private static animateSleep(rig: CreatureRig, time: number) {
    const pelvis = rig.bones.get('pelvis');
    const head = rig.bones.get('head');
    const chest = rig.bones.get('chest');

    if (pelvis) {
      pelvis.group.position.y = THREE.MathUtils.lerp(pelvis.group.position.y, pelvis.initialPosition.y * 0.55, 0.15);
    }
    if (chest) chest.group.rotation.x = chest.initialRotation.x;
    this.applyBreathingChestHeave(rig, time * 0.55, 1.25);

    for (let i = 1; i <= 7; i++) {
      const seg = rig.bones.get(`neck_0${i}`);
      if (seg) {
        seg.group.rotation.x = seg.initialRotation.x + 0.08;
      }
    }
    if (head) {
      head.group.rotation.z = head.initialRotation.z + 0.28;
    }
  }

  // =========================================================================
  // SWIM, SILENT STALK, JAW-THRASH, INERTIAL SWALLOW & BREACH LUNGE (Marine Reptiles)
  // =========================================================================
  private static animateSwim(
    rig: CreatureRig,
    time: number,
    dynamics: CreatureLookDynamics,
    mode: AnimationState = 'swim'
  ) {
    const isStalk = mode === 'stalk';
    const isCharge = mode === 'charge';
    const isBite = mode === 'bite' || mode === 'bite_lunge';
    const isThrash = mode === 'thrash_prey';
    const isSwallow = mode === 'swallow_prey';

    const speed = isBite ? 9.4 : isThrash ? 8.8 : isCharge ? 7.4 : isSwallow ? 3.8 : isStalk ? 2.6 : 3.2;
    const tailAmp = isBite ? 0.46 : isThrash ? 0.42 : isCharge ? 0.38 : isSwallow ? 0.26 : isStalk ? 0.16 : 0.24;
    const flipperAmp = isBite ? 0.56 : isThrash ? 0.48 : isCharge ? 0.50 : isStalk ? 0.20 : 0.36;

    const swallowP = dynamics.marineEatProgress ?? ((time % 1.2) / 1.2);
    let headYawSway = Math.sin(time * speed) * (isBite ? 0.09 : isCharge ? 0.06 : isStalk ? 0.015 : 0.04);
    let extraHeadYaw = 0;
    let neckPitch = isBite ? -0.10 : isCharge ? -0.04 : isStalk ? 0.02 : 0;
    let headPitch = isBite ? -0.08 : isCharge ? -0.03 : 0;

    if (isThrash) {
      // Violent left/right head shake (1.4s) tearing & stunning prey clamped in jaws!
      const shake = Math.sin(time * 24.0);
      headYawSway = shake * 0.26;
      extraHeadYaw = shake * 0.28;
      neckPitch = -0.06;
      headPitch = -0.05;
    } else if (isSwallow) {
      // Inertial Swallowing (1.2s): pitch head & neck upward with two rhythmic gulp jerks!
      const gulpKick = Math.sin(swallowP * Math.PI * 4.0) * 0.08;
      headYawSway = 0;
      neckPitch = -0.16 + gulpKick * 0.5;
      headPitch = -0.22 - gulpKick;
    }

    this.applyHeadAndNeckKinematics(
      rig,
      dynamics,
      neckPitch,
      headPitch,
      headYawSway,
      extraHeadYaw,
      isThrash || isSwallow ? 0.15 : isStalk ? 0.55 : isBite ? 0.45 : 0.9
    );

    if (isThrash) {
      const head = rig.bones.get('head');
      if (head) {
        head.group.rotation.z = head.initialRotation.z + Math.cos(time * 24.0) * 0.22;
      }
    }

    this.animateTailWave(
      rig,
      time * speed,
      tailAmp,
      isCharge || isBite || isThrash ? 0.58 : 0.52,
      dynamics,
      isBite || isThrash ? 1.35 : 1.2
    );

    // Delicate coral-pink external gill-feather flutter on Branchiosaurus!
    if (rig.species.rigTemplate === 'gilled_amphibian') {
      for (const side of [-1, 1] as const) {
        const suf = side < 0 ? 'L' : 'R';
        for (let g = 0; g < 3; g++) {
          const gill = rig.bones.get(`gill_${suf}_${g}`);
          if (gill) {
            gill.group.rotation.y = gill.initialRotation.y + side * Math.sin(time * 5.2 + g * 0.9) * 0.14;
            gill.group.rotation.z = gill.initialRotation.z + Math.cos(time * 4.4 + g * 1.1) * 0.09;
          }
        }
      }
    }

    const jaw = rig.bones.get('jaw');
    if (jaw) {
      if (isThrash) {
        // Jaws clamped securely around dangling prey during violent shake
        jaw.group.rotation.x = jaw.initialRotation.x + 0.24 + Math.abs(Math.sin(time * 18.0)) * 0.08;
      } else if (isSwallow) {
        // Two distinct wide open-and-snap inertial swallow gulps!
        const gulpSnap = Math.max(0, Math.sin(swallowP * Math.PI * 4.0));
        jaw.group.rotation.x = jaw.initialRotation.x + 0.10 + gulpSnap * 0.62;
      } else if (isBite) {
        // Wide-open toothed Mosasaurus jaws snapping violently during breach / shoreline lunge!
        const snapPulse = Math.max(0, Math.sin(time * 16.0));
        jaw.group.rotation.x = jaw.initialRotation.x + 0.54 + snapPulse * 0.18;
      } else if (isCharge) {
        // Jaws parted in high-speed predatory pursuit
        jaw.group.rotation.x = jaw.initialRotation.x + 0.22 + Math.max(0, Math.sin(time * 9.0)) * 0.08;
      } else if (isStalk) {
        jaw.group.rotation.x = jaw.initialRotation.x + 0.05;
      }
    }

    const chest = rig.bones.get('chest');
    if (chest) {
      if (isThrash) {
        chest.group.rotation.y = chest.initialRotation.y - Math.sin(time * 24.0) * 0.16;
      } else if (isSwallow) {
        const heave = Math.max(0, Math.sin(swallowP * Math.PI * 4.0 - 0.7)) * 0.09;
        chest.group.scale.set(1.0 + heave * 0.6, 1.0 + heave, 1.0 + heave * 0.3);
      } else if (isCharge || isBite) {
        chest.group.rotation.y = chest.initialRotation.y + Math.sin(time * speed + 0.6) * (isBite ? 0.12 : 0.08);
      }
    }

    const flipperFL = rig.bones.get('flipper_FL') || rig.bones.get('flap_L') || rig.bones.get('pectoral_L');
    const flipperFR = rig.bones.get('flipper_FR') || rig.bones.get('flap_R') || rig.bones.get('pectoral_R');
    const flipperHL = rig.bones.get('flipper_HL');
    const flipperHR = rig.bones.get('flipper_HR');

    const isFreshwaterShark =
      rig.species.rigTemplate === 'freshwater_shark' || rig.species.rigTemplate === 'sawfish_rostrum';
    const isSpinosaur = rig.species.rigTemplate === 'spinosaur_sail';
    const isBoomerang = rig.species.rigTemplate === 'boomerang_amphibian';
    const isGiantAmphib = rig.species.rigTemplate === 'giant_amphibian';
    const isAvianDiver = rig.species.rigTemplate === 'avian_diver';
    const isKillerWhale = rig.species.rigTemplate === 'killer_sperm_whale';
    const isPancakeCaiman = rig.species.rigTemplate === 'pancake_caiman';
    if (rig.species.id === 'steropodon') {
      // STEROPODON GALMANI SWIMMING: Alternating webbed fore-limb paddle strokes,
      // trailing hind steering feet, broad flattened beaver-tail propulsion, and electroreceptive bill sweep!
      const pPhase = time * 6.4;
      const foreL = rig.bones.get('leg_fore_L');
      const foreR = rig.bones.get('leg_fore_R');
      const hindL = rig.bones.get('leg_hind_L');
      const hindR = rig.bones.get('leg_hind_R');
      const pelvis = rig.bones.get('pelvis');

      // Alternating duck-billed platypus fore-paddle strokes (primary underwater thrust!)
      if (foreL) {
        foreL.group.rotation.x = foreL.initialRotation.x + 0.32 + Math.sin(pPhase) * 0.68;
        foreL.group.rotation.z = foreL.initialRotation.z - 0.35 - Math.cos(pPhase) * 0.24;
      }
      if (foreR) {
        foreR.group.rotation.x = foreR.initialRotation.x + 0.32 - Math.sin(pPhase) * 0.68;
        foreR.group.rotation.z = foreR.initialRotation.z + 0.35 + Math.cos(pPhase) * 0.24;
      }
      // Trailing webbed hind feet tucked back as hydroplane rudders
      if (hindL) {
        hindL.group.rotation.x = hindL.initialRotation.x + 0.78 + Math.sin(pPhase * 0.5) * 0.12;
        hindL.group.rotation.z = hindL.initialRotation.z - 0.22;
      }
      if (hindR) {
        hindR.group.rotation.x = hindR.initialRotation.x + 0.78 - Math.sin(pPhase * 0.5) * 0.12;
        hindR.group.rotation.z = hindR.initialRotation.z + 0.22;
      }
      if (pelvis) {
        pelvis.group.rotation.z = pelvis.initialRotation.z + Math.cos(pPhase) * 0.065 + dynamics.turnRate * 0.18;
        pelvis.group.rotation.y = pelvis.initialRotation.y + Math.sin(pPhase * 0.5) * 0.06;
      }
      // Electroreceptive bill sweeping side-to-side while probing sandy cove bottom
      const probeSweep = Math.sin(time * 4.2) * 0.22;
      this.applyHeadAndNeckKinematics(rig, dynamics, 0.14, 0.12, probeSweep * 0.45, probeSweep * 0.65, 0.5);
      // Broad flattened 4-segment beaver tail undulating vertically & laterally for stability
      const t1 = rig.bones.get('tail_01');
      const t2 = rig.bones.get('tail_02');
      const t3 = rig.bones.get('tail_03');
      const t4 = rig.bones.get('tail_04');
      if (t1) t1.group.rotation.x = t1.initialRotation.x + Math.sin(pPhase * 0.75) * 0.14;
      if (t2) t2.group.rotation.x = t2.initialRotation.x + Math.sin(pPhase * 0.75 - 0.55) * 0.18;
      if (t3) t3.group.rotation.x = t3.initialRotation.x + Math.sin(pPhase * 0.75 - 1.1) * 0.22;
      if (t4) t4.group.rotation.x = t4.initialRotation.x + Math.sin(pPhase * 0.75 - 1.65) * 0.24;
      this.animateTailWave(rig, pPhase * 0.6, 0.11, 0.42, dynamics, 0.9);
      return;
    }

    if (isSpinosaur) {
      // Spinosaurus swimming: tucked hind paddling + strong lateral paddle-tail propulsion!
      const pelvis = rig.bones.get('pelvis');
      const sw = Math.sin(time * speed * 1.1) * 0.12;
      if (pelvis) {
        pelvis.group.rotation.y = pelvis.initialRotation.y + sw;
        pelvis.group.rotation.x = pelvis.initialRotation.x - 0.08;
      }
      if (chest) chest.group.rotation.y = chest.initialRotation.y - sw * 0.8;
      const thL = rig.bones.get('thigh_L');
      const thR = rig.bones.get('thigh_R');
      const pad = Math.sin(time * speed * 1.4) * 0.34;
      if (thL) thL.group.rotation.x = thL.initialRotation.x + 0.32 + pad;
      if (thR) thR.group.rotation.x = thR.initialRotation.x + 0.32 - pad;
      this.animateTailWave(rig, time * speed * 1.25, 0.34, 0.56, dynamics, 1.35);
      return;
    }
    if (isKillerWhale) {
      // Authentic cetacean VERTICAL up-and-down fluke swimming wave (unlike horizontal fish/croc sculling!)
      const pelvis = rig.bones.get('pelvis');
      const flukeSpeed = isCharge || isBite ? speed * 1.45 : speed * 1.1;
      const heave = Math.sin(time * flukeSpeed);
      if (pelvis) {
        pelvis.group.rotation.x = pelvis.initialRotation.x + heave * 0.08;
        pelvis.group.rotation.z = pelvis.initialRotation.z + dynamics.turnRate * 0.26;
      }
      for (let i = 1; i <= 4; i++) {
        const seg = rig.bones.get(`tail_0${i}`);
        if (seg) {
          seg.group.rotation.y = seg.initialRotation.y;
          seg.group.rotation.x = seg.initialRotation.x + Math.sin(time * flukeSpeed - i * 0.62) * (0.14 + i * 0.055);
        }
      }
      const fluke = rig.bones.get('tail_fluke');
      if (fluke) {
        fluke.group.rotation.x = fluke.initialRotation.x + Math.sin(time * flukeSpeed - 2.9) * 0.42;
      }
      if (flipperFL) flipperFL.group.rotation.z = flipperFL.initialRotation.z + Math.cos(time * flukeSpeed) * 0.14;
      if (flipperFR) flipperFR.group.rotation.z = flipperFR.initialRotation.z - Math.cos(time * flukeSpeed) * 0.14;
      const jaw = rig.bones.get('jaw');
      if (jaw && (isCharge || isBite)) {
        jaw.group.rotation.x = jaw.initialRotation.x + 0.18 + Math.max(0, Math.sin(time * 9.0)) * 0.56;
      }
      return;
    }
    if (isPancakeCaiman) {
      // Slow relaxed pelican-style flat-jaw skim opening periodically while cruising Pebas backwaters
      const jaw = rig.bones.get('jaw');
      if (jaw) {
        const gulp = Math.max(0, Math.sin(time * 1.15)) * 0.24;
        jaw.group.rotation.x = jaw.initialRotation.x + gulp;
      }
    }
    const isCrocSwimmer =
      rig.species.rigTemplate === 'terror_croc' ||
      rig.species.rigTemplate === 'shieldcroc' ||
      rig.species.rigTemplate === 'pancake_caiman' ||
      rig.species.rigTemplate === 'giant_gharial' ||
      rig.species.clade === 'Alligatoridae';
    if (isCrocSwimmer) {
      // Smooth crocodilian/alligator aquatic glide: limbs tucked sleekly back against flanks + sinuous undulating nested-FK tail!
      const pelvis = rig.bones.get('pelvis');
      const swimWave = Math.sin(time * speed);
      if (pelvis) {
        pelvis.group.rotation.y = pelvis.initialRotation.y + swimWave * (isCharge || isBite ? 0.16 : 0.10);
        pelvis.group.rotation.z = pelvis.initialRotation.z + dynamics.turnRate * 0.12;
      }
      if (chest) {
        chest.group.rotation.y = chest.initialRotation.y - swimWave * (isCharge || isBite ? 0.11 : 0.07);
      }
      const legFL = rig.bones.get('leg_fore_L');
      const legFR = rig.bones.get('leg_fore_R');
      const thighL = rig.bones.get('leg_hind_L');
      const thighR = rig.bones.get('leg_hind_R');
      const tuckTrim = Math.sin(time * speed * 0.85) * 0.10;
      if (legFL) {
        legFL.group.rotation.x = legFL.initialRotation.x + 0.78 + tuckTrim;
        legFL.group.rotation.z = legFL.initialRotation.z - 0.14;
      }
      if (legFR) {
        legFR.group.rotation.x = legFR.initialRotation.x + 0.78 - tuckTrim;
        legFR.group.rotation.z = legFR.initialRotation.z + 0.14;
      }
      if (thighL) {
        thighL.group.rotation.x = thighL.initialRotation.x + 0.84 - tuckTrim;
        thighL.group.rotation.z = thighL.initialRotation.z - 0.12;
      }
      if (thighR) {
        thighR.group.rotation.x = thighR.initialRotation.x + 0.84 + tuckTrim;
        thighR.group.rotation.z = thighR.initialRotation.z + 0.12;
      }
      this.animateTailWave(
        rig,
        time * speed * 1.15,
        isBite ? 0.44 : isCharge ? 0.38 : 0.30,
        0.54,
        dynamics,
        1.25
      );
      return;
    }
    if (isAvianDiver) {
      // Hesperornis streamlined underwater kick-paddling with backward-set webbed feet + tucked stubby wings
      const legL = rig.bones.get('leg_L');
      const legR = rig.bones.get('leg_R');
      const footL = rig.bones.get('foot_L');
      const footR = rig.bones.get('foot_R');
      const wingL = rig.bones.get('wing_L');
      const wingR = rig.bones.get('wing_R');
      const kick = Math.sin(time * (speed * 2.1));
      if (legL) legL.group.rotation.x = legL.initialRotation.x + 0.52 + kick * 0.46;
      if (legR) legR.group.rotation.x = legR.initialRotation.x + 0.52 - kick * 0.46;
      if (footL) footL.group.rotation.x = footL.initialRotation.x + 0.35 + Math.cos(time * speed * 2.1) * 0.42;
      if (footR) footR.group.rotation.x = footR.initialRotation.x + 0.35 - Math.cos(time * speed * 2.1) * 0.42;
      if (wingL) wingL.group.rotation.z = wingL.initialRotation.z + 0.06;
      if (wingR) wingR.group.rotation.z = wingR.initialRotation.z - 0.06;
      const pelvis = rig.bones.get('pelvis');
      if (pelvis) {
        pelvis.group.rotation.z = pelvis.initialRotation.z + Math.sin(time * speed) * 0.05 + dynamics.turnRate * 0.16;
      }
    } else if (isFreshwaterShark) {
      const pelvis = rig.bones.get('pelvis');
      const sw = Math.sin(time * speed * 1.15) * (isCharge || isBite ? 0.16 : 0.09);
      if (pelvis) pelvis.group.rotation.y = pelvis.initialRotation.y + sw;
      if (chest) chest.group.rotation.y = chest.initialRotation.y - sw * 0.75;
    } else if (isBoomerang || isGiantAmphib) {
      // Lateral sculling & tucked paddling limbs for aquatic amphibians & Champsosaurus
      const pelvis = rig.bones.get('pelvis');
      const glideRoll = Math.sin(time * 2.2) * 0.06 + dynamics.turnRate * 0.14;
      if (pelvis) {
        pelvis.group.rotation.z = pelvis.initialRotation.z + glideRoll;
        if (isGiantAmphib) {
          pelvis.group.rotation.y = pelvis.initialRotation.y + Math.sin(time * speed) * 0.12;
        }
      }
      if (chest && isGiantAmphib) {
        chest.group.rotation.y = chest.initialRotation.y - Math.sin(time * speed) * 0.10;
      }
      const legFL = rig.bones.get('leg_fore_L');
      const legFR = rig.bones.get('leg_fore_R');
      const thighL = rig.bones.get('leg_hind_L');
      const thighR = rig.bones.get('leg_hind_R');
      const pad = Math.sin(time * speed) * 0.22;
      if (legFL) legFL.group.rotation.y = legFL.initialRotation.y - 0.42 + pad;
      if (legFR) legFR.group.rotation.y = legFR.initialRotation.y + 0.42 - pad;
      if (thighL) thighL.group.rotation.y = thighL.initialRotation.y - 0.48 - pad;
      if (thighR) thighR.group.rotation.y = thighR.initialRotation.y + 0.48 + pad;
    }

    const isKronosaurus = rig.species.id === 'kronosaurus';
    const isPlatypterygius = rig.species.id === 'platypterygius';
    const isAmmonite =
      rig.species.id === 'eromanga_ammonite' ||
      rig.species.id === 'miria_ammonite' ||
      rig.species.id === 'chimbuites_ammonite' ||
      rig.species.id === 'turonian_ammonite' ||
      rig.species.id === 'clearwater_ammonite';
    const isBelemnite = rig.species.id === 'eromanga_belemnite' || rig.species.id === 'png_belemnite';

    if (isKronosaurus) {
      // Authentic Giant Pliosaur 4-Flipper Underwater "Flight":
      // Fore & hind hydrofoil pairs stroke smoothly in alternating 180-deg phase with feathering pitch twist & tip flex!
      const flyFreq = isCharge || isBite ? speed * 1.18 : speed * 0.72;
      const flyPhase = time * flyFreq;
      const foreRoll = Math.sin(flyPhase) * (isCharge || isBite ? 0.56 : 0.42);
      const foreFeather = Math.cos(flyPhase) * 0.28;
      const hindRoll = Math.sin(flyPhase + Math.PI) * (isCharge || isBite ? 0.52 : 0.38);
      const hindFeather = Math.cos(flyPhase + Math.PI) * 0.25;

      const tipFL = rig.bones.get('flipper_FL_tip');
      const tipFR = rig.bones.get('flipper_FR_tip');
      const tipHL = rig.bones.get('flipper_HL_tip');
      const tipHR = rig.bones.get('flipper_HR_tip');

      if (flipperFL) {
        flipperFL.group.rotation.z = flipperFL.initialRotation.z + foreRoll;
        flipperFL.group.rotation.x = flipperFL.initialRotation.x + foreFeather;
      }
      if (flipperFR) {
        flipperFR.group.rotation.z = flipperFR.initialRotation.z - foreRoll;
        flipperFR.group.rotation.x = flipperFR.initialRotation.x + foreFeather;
      }
      if (flipperHL) {
        flipperHL.group.rotation.z = flipperHL.initialRotation.z + hindRoll;
        flipperHL.group.rotation.x = flipperHL.initialRotation.x + hindFeather;
      }
      if (flipperHR) {
        flipperHR.group.rotation.z = flipperHR.initialRotation.z - hindRoll;
        flipperHR.group.rotation.x = flipperHR.initialRotation.x + hindFeather;
      }
      const foreTipFlex = Math.sin(flyPhase - 0.65) * 0.26;
      const hindTipFlex = Math.sin(flyPhase + Math.PI - 0.65) * 0.24;
      if (tipFL) tipFL.group.rotation.z = tipFL.initialRotation.z + foreTipFlex;
      if (tipFR) tipFR.group.rotation.z = tipFR.initialRotation.z - foreTipFlex;
      if (tipHL) tipHL.group.rotation.z = tipHL.initialRotation.z + hindTipFlex;
      if (tipHR) tipHR.group.rotation.z = tipHR.initialRotation.z - hindTipFlex;

      const pelvis = rig.bones.get('pelvis');
      if (pelvis) {
        pelvis.group.position.y = pelvis.initialPosition.y + Math.sin(flyPhase * 2.0) * 0.03;
        pelvis.group.rotation.z = pelvis.initialRotation.z + dynamics.turnRate * 0.16;
      }
      const jaw = rig.bones.get('jaw');
      if (jaw) {
        if (isBite) {
          jaw.group.rotation.x = jaw.initialRotation.x + 0.26 + Math.max(0, Math.sin(time * 8.5)) * 0.56;
        } else if (isCharge) {
          jaw.group.rotation.x = jaw.initialRotation.x + 0.18 + Math.sin(time * 4.2) * 0.08;
        } else {
          jaw.group.rotation.x = jaw.initialRotation.x + 0.03 + Math.sin(time * 1.4) * 0.025;
        }
      }
      // Subtle steering sway on short tapered rudder tail
      this.animateTailWave(rig, flyPhase * 0.9, 0.09, 0.42, dynamics, 1.15);
      return;
    }

    if (isPlatypterygius) {
      // Authentic Australian Ichthyosaur: swift thunniform side-to-side propulsion across 8 nested-FK body/tail segments!
      const swimFreq = isCharge || isBite ? speed * 1.55 : speed * 1.18;
      const swimPhase = time * swimFreq;
      const pelvis = rig.bones.get('pelvis');
      const bodyYaw = Math.sin(swimPhase) * (isCharge || isBite ? 0.09 : 0.055);
      if (pelvis) {
        pelvis.group.rotation.y = pelvis.initialRotation.y + bodyYaw;
        pelvis.group.rotation.z = pelvis.initialRotation.z + dynamics.turnRate * 0.28;
      }
      if (chest) {
        chest.group.rotation.y = chest.initialRotation.y - bodyYaw * 0.72;
      }
      // Streamlined front steering flippers + small rear stabilizing flippers (bank smoothly, never row)
      const bank = THREE.MathUtils.clamp(dynamics.turnRate * 0.36, -0.32, 0.32);
      const trim = Math.sin(swimPhase * 0.5) * 0.06;
      if (flipperFL) {
        flipperFL.group.rotation.z = flipperFL.initialRotation.z + trim + bank;
        flipperFL.group.rotation.x = flipperFL.initialRotation.x - bank * 0.45;
      }
      if (flipperFR) {
        flipperFR.group.rotation.z = flipperFR.initialRotation.z - trim + bank;
        flipperFR.group.rotation.x = flipperFR.initialRotation.x + bank * 0.45;
      }
      if (flipperHL) {
        flipperHL.group.rotation.z = flipperHL.initialRotation.z + trim * 0.65 - bank * 0.4;
      }
      if (flipperHR) {
        flipperHR.group.rotation.z = flipperHR.initialRotation.z - trim * 0.65 - bank * 0.4;
      }
      const jaw = rig.bones.get('jaw');
      if (jaw && (isCharge || isBite)) {
        jaw.group.rotation.x = jaw.initialRotation.x + 0.14 + Math.max(0, Math.sin(time * 9.5)) * 0.34;
      }
      // 8-segment side-to-side wave into vertical crescent tail fin
      this.animateTailWave(rig, swimPhase, isCharge || isBite ? 0.24 : 0.17, 0.46, dynamics, 1.35);
      return;
    }

    const isBonyFish =
      rig.species.id === 'cooyoo' ||
      rig.species.id === 'australopachycormus' ||
      rig.species.id === 'pachyrhizodus' ||
      rig.species.id === 'png_shelf_fish';
    if (isBonyFish) {
      const fishFreq = isCharge || isBite ? speed * 1.45 : speed * 1.05;
      const fishPhase = time * fishFreq;
      const pelvis = rig.bones.get('pelvis');
      const bodyYaw = Math.sin(fishPhase) * (isCharge || isBite ? 0.08 : 0.045);
      if (pelvis) {
        pelvis.group.rotation.y = pelvis.initialRotation.y + bodyYaw;
        pelvis.group.rotation.z = pelvis.initialRotation.z + dynamics.turnRate * 0.22;
      }
      if (chest) {
        chest.group.rotation.y = chest.initialRotation.y - bodyYaw * 0.65;
      }
      const finFeather = Math.cos(fishPhase * 0.85) * 0.13;
      if (flipperFL) {
        flipperFL.group.rotation.z = flipperFL.initialRotation.z + finFeather;
        flipperFL.group.rotation.y = flipperFL.initialRotation.y + Math.sin(fishPhase * 0.85) * 0.08;
      }
      if (flipperFR) {
        flipperFR.group.rotation.z = flipperFR.initialRotation.z - finFeather;
        flipperFR.group.rotation.y = flipperFR.initialRotation.y - Math.sin(fishPhase * 0.85) * 0.08;
      }
      const jaw = rig.bones.get('jaw');
      if (jaw) {
        if (isCharge || isBite) {
          jaw.group.rotation.x = jaw.initialRotation.x + 0.16 + Math.max(0, Math.sin(time * 9.0)) * 0.34;
        } else {
          jaw.group.rotation.x = jaw.initialRotation.x + 0.03 + Math.sin(time * 2.2) * 0.025;
        }
      }
      this.animateTailWave(rig, fishPhase, isCharge || isBite ? 0.24 : 0.16, 0.52, dynamics, 1.25);
      return;
    }

    const stroke = Math.cos(time * speed) * flipperAmp;
    const hindStroke = Math.cos(time * speed - 1.2) * (flipperAmp * 0.72);
    if (flipperFL) flipperFL.group.rotation.z = flipperFL.initialRotation.z + stroke;
    if (flipperFR) flipperFR.group.rotation.z = flipperFR.initialRotation.z - stroke;
    if (flipperHL) flipperHL.group.rotation.z = flipperHL.initialRotation.z + hindStroke;
    if (flipperHR) flipperHR.group.rotation.z = flipperHR.initialRotation.z - hindStroke;

    if (
      rig.species.id === 'radiolarian_bloom' ||
      rig.species.id === 'coccolithophore_bloom' ||
      rig.species.id === 'foraminifera_cluster' ||
      rig.species.id === 'diatom_silicoflagellate'
    ) {
      if (chest) {
        chest.group.rotation.y = chest.initialRotation.y + time * 0.58;
        chest.group.rotation.z = chest.initialRotation.z + Math.cos(time * 1.3) * 0.15;
      }
      const pelvis = rig.bones.get('pelvis');
      if (pelvis) {
        pelvis.group.position.y = pelvis.initialPosition.y + Math.sin(time * 1.8) * 0.14;
      }
    }

    if (isAmmonite) {
      // Gentle buoyant rock of ribbed coiled/heteromorph shell while tentacles undulate
      const pelvis = rig.bones.get('pelvis');
      if (pelvis) {
        pelvis.group.rotation.x = pelvis.initialRotation.x + Math.sin(time * 1.8) * 0.08;
        pelvis.group.rotation.z = pelvis.initialRotation.z + Math.cos(time * 1.35) * 0.06;
      }
    } else if (isBelemnite) {
      // Darting jet-propulsion pulse on bullet-shaped belemnite squid + caudal stabilizing fins
      const jetPulse = Math.sin(time * 4.8);
      const pelvis = rig.bones.get('pelvis');
      if (pelvis) {
        pelvis.group.position.y = pelvis.initialPosition.y + jetPulse * 0.03;
        pelvis.group.rotation.z = pelvis.initialRotation.z + dynamics.turnRate * 0.24;
      }
      const t1 = rig.bones.get('tail_01');
      const t2 = rig.bones.get('tail_02');
      if (t1) t1.group.rotation.y = t1.initialRotation.y + Math.sin(time * 5.2) * 0.09;
      if (t2) t2.group.rotation.y = t2.initialRotation.y + Math.sin(time * 5.2 - 0.6) * 0.14;
    }

    const tentSpeed = isBelemnite ? 5.6 : 3.4;
    const tentAmp = isBelemnite ? 0.24 : 0.34;
    for (let t = 0; t < 10; t++) {
      const tent = rig.bones.get(`tentacle_${t}`);
      if (tent) {
        tent.group.rotation.x = tent.initialRotation.x + Math.sin(time * tentSpeed + t * 0.65) * tentAmp;
        tent.group.rotation.y = tent.initialRotation.y + Math.cos(time * (tentSpeed * 0.72) + t * 0.85) * (tentAmp * 0.55);
      }
    }
  }

  // =========================================================================
  // FLY / GLIDE / SWOOP SKIM / PERCH IDLE (Pterosaurs & Bellubrunnus)
  // =========================================================================
  private static animateFly(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    if (rig.species.rigTemplate === 'prehistoric_insect') {
      const wingFL = rig.bones.get('wing_FL');
      const wingFR = rig.bones.get('wing_FR');
      const wingHL = rig.bones.get('wing_HL');
      const wingHR = rig.bones.get('wing_HR');
      const chest = rig.bones.get('chest');

      const isKoonwarra = rig.species.id === 'koonwarra_pollinators';
      const beatF = Math.sin(time * (isKoonwarra ? 46.0 : 38.0)) * (isKoonwarra ? 0.52 : 0.44);
      const beatH = Math.sin(time * (isKoonwarra ? 10.5 : 38.0) + 1.2) * (isKoonwarra ? 0.58 : 0.40);
      if (wingFL) wingFL.group.rotation.z = wingFL.initialRotation.z + beatF;
      if (wingFR) wingFR.group.rotation.z = wingFR.initialRotation.z - beatF;
      if (wingHL) wingHL.group.rotation.z = wingHL.initialRotation.z + beatH;
      if (wingHR) wingHR.group.rotation.z = wingHR.initialRotation.z - beatH;
      if (chest) {
        chest.group.position.y = chest.initialPosition.y + Math.sin(time * (isKoonwarra ? 4.8 : 7.0)) * 0.032;
      }
      if (isKoonwarra) {
        const damsel = rig.bones.get('tail_03');
        if (damsel) {
          damsel.group.position.y = damsel.initialPosition.y + Math.sin(time * 5.6 + 1.1) * 0.025;
        }
      } else {
        this.animateTailWave(rig, time * 5.2, 0.04, 0.35, dynamics, 0.6);
      }
      return;
    }

    const isRhampho =
      rig.species.rigTemplate === 'rhamphorhynchid_pterosaur' ||
      rig.species.rigTemplate === 'avian_seabird' ||
      rig.species.rigTemplate === 'avian_enantiornithine' ||
      rig.species.rigTemplate === 'avian_forest' ||
      rig.species.rigTemplate === 'avian_wader' ||
      rig.species.rigTemplate === 'archaeopteryx' ||
      rig.species.rigTemplate === 'eocene_bat';
    const wingL = rig.bones.get('wing_L');
    const wingR = rig.bones.get('wing_R');
    const wingMidL = rig.bones.get('wing_mid_L');
    const wingMidR = rig.bones.get('wing_mid_R');
    const wingTipL = rig.bones.get('wing_tip_L');
    const wingTipR = rig.bones.get('wing_tip_R');
    const pelvis = rig.bones.get('pelvis');

    if (isRhampho) {
      // Unfold folded ground-bird wings (Palintropus / Cimolopteryx) smoothly into spread flight attitude
      const isBat = rig.species.rigTemplate === 'eocene_bat';
      const isGroundFlier =
        rig.species.rigTemplate === 'avian_forest' || rig.species.rigTemplate === 'avian_wader' || isBat;
      const isArchaeo = rig.species.rigTemplate === 'archaeopteryx';
      const baseWingZ_L = isGroundFlier && !isBat ? 0 : wingL ? wingL.initialRotation.z : 0;
      const baseWingZ_R = isGroundFlier && !isBat ? 0 : wingR ? wingR.initialRotation.z : 0;

      // Fast Flutter-Glide Cycle: energetic wingbeat burst alternating with brief soaring glide
      // Archaeopteryx uses rapid burst-flapping island hops; Aegyptonycteris bats use continuous leathery wingbeats!
      const cycleT = (time % (isArchaeo ? 2.4 : 3.2)) / (isArchaeo ? 2.4 : 3.2);
      let flutterEnv = 1.0;
      if (!isGroundFlier) {
        if (cycleT > 0.56 && cycleT < 0.66) {
          flutterEnv = 1.0 - THREE.MathUtils.smoothstep(cycleT, 0.56, 0.66);
        } else if (cycleT >= 0.66 && cycleT < 0.90) {
          flutterEnv = 0.0;
        } else if (cycleT >= 0.90) {
          flutterEnv = THREE.MathUtils.smoothstep(cycleT, 0.90, 1.0);
        }
      }

      const beatFreq = isBat
        ? 15.5
        : isGroundFlier
          ? 22.0
          : isArchaeo
            ? 19.5
            : rig.species.rigTemplate === 'avian_seabird'
              ? 12.5
              : 16.5;
      const beatPhase = time * beatFreq;
      const flap = Math.sin(beatPhase) * flutterEnv;
      const midLag = Math.sin(beatPhase - 0.55) * flutterEnv;
      const tipLag = Math.sin(beatPhase - 1.05) * flutterEnv;
      const glideDihedral = (1.0 - flutterEnv) * 0.14 + Math.sin(time * 3.1) * 0.03 * (1.0 - flutterEnv);

      if (wingL) wingL.group.rotation.z = baseWingZ_L + flap * 0.62 - glideDihedral;
      if (wingR) wingR.group.rotation.z = baseWingZ_R - flap * 0.62 + glideDihedral;

      if (wingMidL) wingMidL.group.rotation.z = wingMidL.initialRotation.z + midLag * 0.34;
      if (wingMidR) wingMidR.group.rotation.z = wingMidR.initialRotation.z - midLag * 0.34;

      if (wingTipL) wingTipL.group.rotation.z = wingTipL.initialRotation.z + tipLag * 0.38;
      if (wingTipR) wingTipR.group.rotation.z = wingTipR.initialRotation.z - tipLag * 0.38;

      if (pelvis) {
        pelvis.group.position.y = pelvis.initialPosition.y - flap * 0.04;
      }

      this.applyHeadAndNeckKinematics(rig, dynamics, -0.06, 0.04, 0, 0, 0.9);
      this.animateTailWave(rig, time * 4.4, 0.075, 0.45, dynamics, 1.35);
      const tailFin = rig.bones.get('tail_fin');
      if (tailFin) {
        tailFin.group.rotation.z = tailFin.initialRotation.z + dynamics.turnRate * 0.28;
      }
      return;
    }

    const flap = Math.sin(time * 4.5);
    if (wingL) {
      wingL.group.rotation.z = wingL.initialRotation.z + flap * 0.45;
      wingL.group.rotation.x = wingL.initialRotation.x;
      wingL.group.rotation.y = wingL.initialRotation.y;
    }
    if (wingR) {
      wingR.group.rotation.z = wingR.initialRotation.z - flap * 0.45;
      wingR.group.rotation.x = wingR.initialRotation.x;
      wingR.group.rotation.y = wingR.initialRotation.y;
    }
    if (wingMidL) { wingMidL.group.rotation.z = wingMidL.initialRotation.z + flap * 0.22; wingMidL.group.rotation.x = wingMidL.initialRotation.x; }
    if (wingMidR) { wingMidR.group.rotation.z = wingMidR.initialRotation.z - flap * 0.22; wingMidR.group.rotation.x = wingMidR.initialRotation.x; }
    if (wingTipL) wingTipL.group.rotation.z = wingTipL.initialRotation.z + flap * 0.28;
    if (wingTipR) wingTipR.group.rotation.z = wingTipR.initialRotation.z - flap * 0.28;

    this.applyHeadAndNeckKinematics(rig, dynamics, -0.05, 0.04, 0, 0, 0.85);
    this.animateTailWave(rig, time * 2.8, 0.07, 0.4, dynamics, 0.7);
  }

  private static animateGlide(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    if (rig.species.rigTemplate === 'prehistoric_insect') {
      this.animateFly(rig, time, dynamics);
      return;
    }
    const wingL = rig.bones.get('wing_L');
    const wingR = rig.bones.get('wing_R');
    const wingMidL = rig.bones.get('wing_mid_L');
    const wingMidR = rig.bones.get('wing_mid_R');
    const wingTipL = rig.bones.get('wing_tip_L');
    const wingTipR = rig.bones.get('wing_tip_R');
    const pelvis = rig.bones.get('pelvis');

    const microTrim = Math.sin(time * 2.8) * 0.035;
    const tipFlex = Math.sin(time * 3.6 + 0.8) * 0.055;
    if (wingL) { wingL.group.rotation.z = wingL.initialRotation.z - 0.14 + microTrim; wingL.group.rotation.x = wingL.initialRotation.x; wingL.group.rotation.y = wingL.initialRotation.y; }
    if (wingR) { wingR.group.rotation.z = wingR.initialRotation.z + 0.14 - microTrim; wingR.group.rotation.x = wingR.initialRotation.x; wingR.group.rotation.y = wingR.initialRotation.y; }
    if (wingMidL) { wingMidL.group.rotation.z = wingMidL.initialRotation.z - 0.05; wingMidL.group.rotation.x = wingMidL.initialRotation.x; }
    if (wingMidR) { wingMidR.group.rotation.z = wingMidR.initialRotation.z + 0.05; wingMidR.group.rotation.x = wingMidR.initialRotation.x; }
    if (wingTipL) wingTipL.group.rotation.z = wingTipL.initialRotation.z - 0.06 + tipFlex;
    if (wingTipR) wingTipR.group.rotation.z = wingTipR.initialRotation.z + 0.06 - tipFlex;

    if (pelvis) {
      pelvis.group.position.y = pelvis.initialPosition.y + Math.sin(time * 2.2) * 0.025;
    }

    this.applyHeadAndNeckKinematics(rig, dynamics, -0.04, 0.05, 0, 0, 0.92);
    this.animateTailWave(rig, time * 3.2, 0.06, 0.48, dynamics, 1.45);
    const tailFin = rig.bones.get('tail_fin');
    if (tailFin) {
      tailFin.group.rotation.z = tailFin.initialRotation.z + dynamics.turnRate * 0.32;
    }
  }

  private static animateSwoopSkim(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    const wingL = rig.bones.get('wing_L');
    const wingR = rig.bones.get('wing_R');
    const wingMidL = rig.bones.get('wing_mid_L');
    const wingMidR = rig.bones.get('wing_mid_R');
    const wingTipL = rig.bones.get('wing_tip_L');
    const wingTipR = rig.bones.get('wing_tip_R');
    const jaw = rig.bones.get('jaw');
    const pelvis = rig.bones.get('pelvis');

    // Held slightly high in V-dihedral clear of water/reeds with brisk shallow skim beats
    const skimBeat = Math.sin(time * 14.0) * 0.22;
    if (wingL) {
      wingL.group.rotation.z = wingL.initialRotation.z - 0.26 + skimBeat;
      wingL.group.rotation.y = wingL.initialRotation.y - 0.14;
    }
    if (wingR) {
      wingR.group.rotation.z = wingR.initialRotation.z + 0.26 - skimBeat;
      wingR.group.rotation.y = wingR.initialRotation.y + 0.14;
    }
    if (wingMidL) wingMidL.group.rotation.z = wingMidL.initialRotation.z + skimBeat * 0.6;
    if (wingMidR) wingMidR.group.rotation.z = wingMidR.initialRotation.z - skimBeat * 0.6;
    if (wingTipL) wingTipL.group.rotation.z = wingTipL.initialRotation.z - 0.12 + skimBeat * 0.5;
    if (wingTipR) wingTipR.group.rotation.z = wingTipR.initialRotation.z + 0.12 - skimBeat * 0.5;

    if (pelvis) {
      pelvis.group.rotation.x = pelvis.initialRotation.x + 0.10;
    }

    // Reach short toothed beak down to snatch insects or minnows
    const dip = Math.max(0, Math.sin(time * 6.5)) * 0.16;
    this.applyHeadAndNeckKinematics(rig, dynamics, 0.24 + dip * 0.5, 0.16 + dip, 0, 0, 0.45);
    if (jaw) {
      jaw.group.rotation.x = jaw.initialRotation.x + Math.max(0, Math.sin(time * 9.5)) * 0.38;
    }

    // Arch long banded tail slightly upward clear of the river surface while flexing in turns
    for (let i = 1; i <= 4; i++) {
      const seg = rig.bones.get(`tail_0${i}`);
      if (seg) seg.group.rotation.x = seg.initialRotation.x - 0.08;
    }
    this.animateTailWave(rig, time * 5.0, 0.065, 0.45, dynamics, 1.3);
  }

  private static animatePerchIdle(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    const pelvis = rig.bones.get('pelvis');
    const chest = rig.bones.get('chest');
    const wingL = rig.bones.get('wing_L');
    const wingR = rig.bones.get('wing_R');
    const wingMidL = rig.bones.get('wing_mid_L');
    const wingMidR = rig.bones.get('wing_mid_R');
    const wingTipL = rig.bones.get('wing_tip_L');
    const wingTipR = rig.bones.get('wing_tip_R');

    // Upright quadrupedal pterosaur perch posture
    if (pelvis) {
      pelvis.group.position.y = pelvis.initialPosition.y - 0.06;
      pelvis.group.rotation.x = pelvis.initialRotation.x - 0.16;
    }
    if (chest) {
      chest.group.rotation.x = chest.initialRotation.x - 0.34;
    }
    this.applyBreathingChestHeave(rig, time * 1.4, 0.9);

    // Fold wing spars upright like a quadrupedal pterosaur:
    // Humerus down/forward to 3-clawed wrist -> forearm angled up -> wing-finger folded back/up!
    if (wingL) {
      wingL.group.rotation.x = wingL.initialRotation.x + 0.18;
      wingL.group.rotation.y = wingL.initialRotation.y + 0.38;
      wingL.group.rotation.z = wingL.initialRotation.z + 0.48;
    }
    if (wingR) {
      wingR.group.rotation.x = wingR.initialRotation.x + 0.18;
      wingR.group.rotation.y = wingR.initialRotation.y - 0.38;
      wingR.group.rotation.z = wingR.initialRotation.z - 0.48;
    }
    if (wingMidL) {
      wingMidL.group.rotation.y = wingMidL.initialRotation.y - 0.18;
      wingMidL.group.rotation.z = wingMidL.initialRotation.z - 1.24;
    }
    if (wingMidR) {
      wingMidR.group.rotation.y = wingMidR.initialRotation.y + 0.18;
      wingMidR.group.rotation.z = wingMidR.initialRotation.z + 1.24;
    }
    if (wingTipL) {
      wingTipL.group.rotation.y = wingTipL.initialRotation.y - 1.22;
      wingTipL.group.rotation.z = wingTipL.initialRotation.z + 1.48;
    }
    if (wingTipR) {
      wingTipR.group.rotation.y = wingTipR.initialRotation.y + 1.22;
      wingTipR.group.rotation.z = wingTipR.initialRotation.z - 1.48;
    }

    // Turn red-crested head curiously to scan around
    const scanYaw = Math.sin(time * 1.7) * 0.44 + Math.sin(time * 3.8) * 0.14;
    const scanPitch = Math.sin(time * 2.3) * 0.08;
    this.applyHeadAndNeckKinematics(
      rig,
      dynamics,
      0.14 + scanPitch * 0.4,
      0.10 + scanPitch,
      scanYaw * 0.42,
      scanYaw * 0.58,
      0.55
    );

    const head = rig.bones.get('head');
    if (head) {
      head.group.rotation.z += Math.sin(time * 2.1 + 0.6) * 0.12;
    }

    // Bat echolocation/sensory ear twitch while clinging to mangrove perches
    if (rig.species.rigTemplate === 'eocene_bat') {
      const earL = rig.bones.get('ear_L');
      const earR = rig.bones.get('ear_R');
      if (earL) earL.group.rotation.x = earL.initialRotation.x + Math.sin(time * 4.8) * 0.16;
      if (earR) earR.group.rotation.x = earR.initialRotation.x + Math.cos(time * 5.2) * 0.16;
    }

    this.animateTailWave(rig, time * 1.6, 0.04, 0.35, dynamics, 0.5);
  }

  // =========================================================================
  // CYNODONT SCURRY (Fast, low, darting quadruped trot through ferns)
  // =========================================================================
  private static animateScurry(
    rig: CreatureRig,
    cycle: number,
    walkBlend: number,
    time: number,
    dynamics: CreatureLookDynamics
  ) {
    const pelvis = rig.bones.get('pelvis');
    const chest = rig.bones.get('chest');
    const foreL = rig.bones.get('leg_fore_L');
    const foreR = rig.bones.get('leg_fore_R');
    const hindL = rig.bones.get('leg_hind_L');
    const hindR = rig.bones.get('leg_hind_R');

    const amp = 0.62 * Math.max(0.35, walkBlend);
    const diagA = Math.sin(cycle) * amp;
    const diagB = Math.sin(cycle + Math.PI) * amp;

    if (foreL) foreL.group.rotation.x = foreL.initialRotation.x + diagA;
    if (hindR) hindR.group.rotation.x = hindR.initialRotation.x + diagA * 1.05;
    if (foreR) foreR.group.rotation.x = foreR.initialRotation.x + diagB;
    if (hindL) hindL.group.rotation.x = hindL.initialRotation.x + diagB * 1.05;

    const bounce = Math.abs(Math.sin(cycle)) * 0.035;
    const spineYaw = Math.cos(cycle) * 0.14;
    if (pelvis) {
      pelvis.group.position.y = pelvis.initialPosition.y - 0.04 + bounce;
      pelvis.group.rotation.y = pelvis.initialRotation.y + spineYaw;
      pelvis.group.rotation.z = pelvis.initialRotation.z + Math.sin(cycle) * 0.08;
    }
    if (chest) {
      chest.group.rotation.x = chest.initialRotation.x + 0.08;
      chest.group.rotation.y = chest.initialRotation.y - spineYaw * 1.15;
    }
    this.applyBreathingChestHeave(rig, time * 1.8, 0.65);

    const snoutBob = Math.sin(cycle * 2.0) * 0.07;
    this.applyHeadAndNeckKinematics(rig, dynamics, 0.05 + snoutBob, -0.04 - snoutBob * 0.5, 0, 0, 0.85);
    this.animateTailWave(rig, cycle * 0.85, 0.22, 0.62, dynamics, 1.15);
  }

  // =========================================================================
  // CYNODONT SNIFF REAR (Props up slightly on hind feet, twitching snout & turning head left/right)
  // =========================================================================
  private static animateSniffRear(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    const pelvis = rig.bones.get('pelvis');
    const chest = rig.bones.get('chest');
    const foreL = rig.bones.get('leg_fore_L');
    const foreR = rig.bones.get('leg_fore_R');
    const hindL = rig.bones.get('leg_hind_L');
    const hindR = rig.bones.get('leg_hind_R');

    const prop = 0.85 + Math.sin(time * 2.6) * 0.15;
    if (pelvis) {
      pelvis.group.position.y = pelvis.initialPosition.y + 0.04 * prop;
      pelvis.group.rotation.x = pelvis.initialRotation.x - 0.34 * prop;
    }
    if (chest) {
      chest.group.rotation.x = chest.initialRotation.x - 0.22 * prop;
    }
    if (hindL) hindL.group.rotation.x = hindL.initialRotation.x + 0.30 * prop;
    if (hindR) hindR.group.rotation.x = hindR.initialRotation.x + 0.30 * prop;
    if (foreL) foreL.group.rotation.x = foreL.initialRotation.x - 0.44 * prop + Math.sin(time * 6.5) * 0.06;
    if (foreR) foreR.group.rotation.x = foreR.initialRotation.x - 0.44 * prop - Math.sin(time * 6.5) * 0.06;

    this.applyBreathingChestHeave(rig, time * 1.4, 1.1);

    // Quick alert head turns left/right + rapid shrew-like snout sniff twitches
    const scanYaw = Math.sin(time * 2.3) * 0.42 + Math.sin(time * 4.7) * 0.14;
    const sniffTwitch = Math.sin(time * 19.0) * 0.075;
    this.applyHeadAndNeckKinematics(
      rig,
      dynamics,
      -0.14,
      0.06 + sniffTwitch,
      scanYaw * 0.38,
      scanYaw * 0.62,
      0.35
    );

    const tail1 = rig.bones.get('tail_01');
    const tail2 = rig.bones.get('tail_02');
    if (tail1) tail1.group.rotation.x = tail1.initialRotation.x + 0.28;
    if (tail2) tail2.group.rotation.x = tail2.initialRotation.x + 0.16;
  }

  // =========================================================================
  // CYNODONT FORAGE INSECTS (Darts nose-first into rotting logs & fern litter)
  // =========================================================================
  private static animateForageInsects(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    const pelvis = rig.bones.get('pelvis');
    const chest = rig.bones.get('chest');
    const jaw = rig.bones.get('jaw');
    const foreL = rig.bones.get('leg_fore_L');
    const foreR = rig.bones.get('leg_fore_R');

    const probe = Math.max(0, Math.sin(time * 7.5));
    const rootSweep = Math.sin(time * 4.4) * 0.22;

    if (pelvis) {
      pelvis.group.position.y = pelvis.initialPosition.y - 0.03;
      pelvis.group.rotation.x = pelvis.initialRotation.x + 0.10;
    }
    if (chest) {
      chest.group.rotation.x = chest.initialRotation.x + 0.22 + probe * 0.12;
      chest.group.rotation.y = chest.initialRotation.y + rootSweep * 0.35;
    }
    if (foreL) foreL.group.rotation.x = foreL.initialRotation.x + Math.sin(time * 12.0) * 0.16;
    if (foreR) foreR.group.rotation.x = foreR.initialRotation.x - Math.sin(time * 12.0) * 0.16;

    this.applyBreathingChestHeave(rig, time * 1.6, 0.9);
    this.applyHeadAndNeckKinematics(
      rig,
      dynamics,
      0.28 + probe * 0.18,
      0.24 + Math.sin(time * 16.0) * 0.09,
      rootSweep * 0.45,
      rootSweep * 0.55,
      0.2
    );

    if (jaw) {
      jaw.group.rotation.x = jaw.initialRotation.x + Math.max(0, Math.sin(time * 18.0)) * 0.26;
    }
    this.animateTailWave(rig, time * 3.8, 0.16, 0.5, dynamics, 0.85);
  }

  // =========================================================================
  // CYNODONT CROUCH FREEZE (Motionless low freeze under cover when threats are near)
  // =========================================================================
  private static animateCrouchFreeze(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    const pelvis = rig.bones.get('pelvis');
    const chest = rig.bones.get('chest');
    const foreL = rig.bones.get('leg_fore_L');
    const foreR = rig.bones.get('leg_fore_R');
    const hindL = rig.bones.get('leg_hind_L');
    const hindR = rig.bones.get('leg_hind_R');

    if (pelvis) {
      pelvis.group.position.y = pelvis.initialPosition.y - 0.14;
    }
    if (chest) {
      chest.group.rotation.x = chest.initialRotation.x + 0.04;
    }
    if (foreL) foreL.group.rotation.z = foreL.initialRotation.z - 0.22;
    if (foreR) foreR.group.rotation.z = foreR.initialRotation.z + 0.22;
    if (hindL) hindL.group.rotation.z = hindL.initialRotation.z - 0.20;
    if (hindR) hindR.group.rotation.z = hindR.initialRotation.z + 0.20;

    this.applyBreathingChestHeave(rig, time * 1.2, 0.45);
    this.applyHeadAndNeckKinematics(rig, dynamics, 0.08, -0.06, 0, 0, 0.75);
    this.animateTailWave(rig, time * 0.5, 0.015, 0.3, dynamics, 0.3);
  }

  // =========================================================================
  // CYNODONT PEEK TUNNEL (Pokes snout, whiskers & eyes from tunnel mouth, sniffing left/right)
  // =========================================================================
  private static animatePeekTunnel(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    const pelvis = rig.bones.get('pelvis');
    const chest = rig.bones.get('chest');
    const foreL = rig.bones.get('leg_fore_L');
    const foreR = rig.bones.get('leg_fore_R');
    const hindL = rig.bones.get('leg_hind_L');
    const hindR = rig.bones.get('leg_hind_R');

    // Low crouched tunnel posture: forepaws braced on threshold, hindquarters tucked inside
    if (pelvis) {
      pelvis.group.position.y = pelvis.initialPosition.y - 0.07;
      pelvis.group.rotation.x = pelvis.initialRotation.x + 0.08;
    }
    if (chest) {
      chest.group.rotation.x = chest.initialRotation.x - 0.14;
    }
    if (foreL) foreL.group.rotation.x = foreL.initialRotation.x - 0.36;
    if (foreR) foreR.group.rotation.x = foreR.initialRotation.x - 0.36;
    if (hindL) hindL.group.rotation.x = hindL.initialRotation.x + 0.25;
    if (hindR) hindR.group.rotation.x = hindR.initialRotation.x + 0.25;

    this.applyBreathingChestHeave(rig, time * 1.5, 0.8);

    // Quick alert head turns left/right + rapid snout sniffing twitches
    const scanYaw = Math.sin(time * 1.9) * 0.44 + Math.sin(time * 4.4) * 0.15;
    const sniffTwitch = Math.sin(time * 20.0) * 0.08;
    this.applyHeadAndNeckKinematics(
      rig,
      dynamics,
      -0.06,
      0.03 + sniffTwitch,
      scanYaw * 0.42,
      scanYaw * 0.58,
      0.32
    );

    this.animateTailWave(rig, time * 0.8, 0.02, 0.25, dynamics, 0.3);
  }

  // =========================================================================
  // WOOLLY MAMMOTH ARTICULATED TRUNK (`trunk_01..04`) KINEMATICS
  // =========================================================================
  private static animateMammothTrunk(
    rig: CreatureRig,
    mode: 'idle' | 'walk' | 'sweep' | 'trumpet' | 'toss',
    time: number
  ) {
    const t1 = rig.bones.get('trunk_01');
    const t2 = rig.bones.get('trunk_02');
    const t3 = rig.bones.get('trunk_03');
    const t4 = rig.bones.get('trunk_04');
    if (!t1 || !t2 || !t3 || !t4) return;

    if (mode === 'sweep') {
      // Sweeping snow side-to-side low over the Mammoth Steppe
      const sweep = Math.sin(time * 2.4);
      t1.group.rotation.x = t1.initialRotation.x + 0.16;
      t1.group.rotation.z = sweep * 0.36;
      t2.group.rotation.x = t2.initialRotation.x + 0.08;
      t2.group.rotation.z = Math.sin(time * 2.4 - 0.45) * 0.32;
      t3.group.rotation.x = t3.initialRotation.x - 0.14;
      t3.group.rotation.z = Math.sin(time * 2.4 - 0.9) * 0.28;
      t4.group.rotation.x = t4.initialRotation.x - 0.28;
      t4.group.rotation.z = Math.sin(time * 2.4 - 1.3) * 0.24;
    } else if (mode === 'trumpet' || mode === 'toss') {
      // Raised curling trumpet arc / violent combat toss flare!
      const flare = mode === 'toss' ? Math.sin(time * 9.0) * 0.28 : Math.sin(time * 5.2) * 0.14;
      t1.group.rotation.x = t1.initialRotation.x - 1.12 + flare;
      t2.group.rotation.x = t2.initialRotation.x - 0.56 + flare * 0.7;
      t3.group.rotation.x = t3.initialRotation.x - 0.48;
      t4.group.rotation.x = t4.initialRotation.x - 0.52;
      t1.group.rotation.z = Math.sin(time * 3.8) * 0.14;
    } else if (mode === 'walk') {
      const sway = Math.sin(time * 2.6);
      t1.group.rotation.x = t1.initialRotation.x + Math.sin(time * 2.6) * 0.12;
      t1.group.rotation.z = sway * 0.10;
      t2.group.rotation.x = t2.initialRotation.x + Math.sin(time * 2.6 - 0.4) * 0.12;
      t3.group.rotation.x = t3.initialRotation.x + Math.sin(time * 2.6 - 0.8) * 0.14;
      t4.group.rotation.x = t4.initialRotation.x - 0.16 + Math.sin(time * 2.6 - 1.2) * 0.16;
    } else {
      const sway = Math.sin(time * 1.15);
      t1.group.rotation.x = t1.initialRotation.x + sway * 0.08;
      t1.group.rotation.z = Math.sin(time * 0.82) * 0.09;
      t2.group.rotation.x = t2.initialRotation.x + Math.sin(time * 1.15 - 0.45) * 0.09;
      t3.group.rotation.x = t3.initialRotation.x + Math.sin(time * 1.15 - 0.9) * 0.11;
      t4.group.rotation.x = t4.initialRotation.x - 0.12 + Math.sin(time * 1.15 - 1.3) * 0.12;
    }
  }

  private static animateTrunkSweep(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    this.applyBreathingChestHeave(rig, time, 0.95);
    const headSway = Math.sin(time * 2.4) * 0.16;
    this.applyHeadAndNeckKinematics(rig, dynamics, 0.14, 0.18, headSway * 0.5, headSway * 0.5, 0.25);
    this.animateMammothTrunk(rig, 'sweep', time);
    this.animateTailWave(rig, time * 1.4, 0.06, 0.4, dynamics, 0.7);
  }

  private static animateTuskToss(rig: CreatureRig, time: number, dynamics: CreatureLookDynamics) {
    const chest = rig.bones.get('chest');
    const cycle = Math.sin(time * 8.2);
    // Dip tusks low then violently heave head, tusks & trunk skyward!
    const heavePitch = cycle > 0 ? -0.44 * cycle : 0.34 * (-cycle);
    if (chest) {
      chest.group.rotation.x = chest.initialRotation.x + heavePitch * 0.35;
    }
    this.applyBreathingChestHeave(rig, time * 1.8, 1.3, 0.04);
    this.applyHeadAndNeckKinematics(
      rig,
      dynamics,
      heavePitch * 0.6,
      heavePitch * 0.95,
      Math.cos(time * 8.2) * 0.18,
      Math.cos(time * 8.2) * 0.24,
      0.15
    );
    this.animateMammothTrunk(rig, 'toss', time);
    this.animateTailWave(rig, time * 5.2, 0.16, 0.5, dynamics, 1.0);
  }

  // =========================================================================
  // PREHISTORIC ARACHNID (Scorpion & Spider 8-Legged Alternating Gait + Sting)
  // =========================================================================
  private static animateArachnid(
    rig: CreatureRig,
    state: AnimationState,
    time: number,
    speedFactor: number,
    stridePhase: number | undefined,
    walkBlend: number,
    _dynamics: CreatureLookDynamics
  ) {
    const pelvis = rig.bones.get('pelvis');
    const armL = rig.bones.get('arm_L');
    const armR = rig.bones.get('arm_R');
    const isMoving = state === 'walk' || state === 'trot' || state === 'scurry' || state === 'charge';
    const isAttack = state === 'bite' || state === 'bite_lunge' || state === 'threat' || state === 'threat_display';
    const phase = stridePhase !== undefined ? stridePhase : time * speedFactor * (isMoving ? 14.0 : 2.0);
    const amp = isMoving ? 0.36 * Math.max(0.35, walkBlend) : 0.03;

    // Alternating tetrapod arachnid gait across 8 legs (`leg_0..3_L/R`)
    for (let l = 0; l < 4; l++) {
      const legPhase = phase + l * 1.45;
      const legL = rig.bones.get(`leg_${l}_L`);
      const legR = rig.bones.get(`leg_${l}_R`);
      const oppPhase = legPhase + Math.PI;
      if (legL) {
        legL.group.rotation.y = legL.initialRotation.y + Math.sin(legPhase) * amp;
        legL.group.rotation.z = legL.initialRotation.z - Math.max(0, Math.cos(legPhase)) * amp * 0.55;
      }
      if (legR) {
        legR.group.rotation.y = legR.initialRotation.y - Math.sin(oppPhase) * amp;
        legR.group.rotation.z = legR.initialRotation.z + Math.max(0, Math.cos(oppPhase)) * amp * 0.55;
      }
    }

    if (pelvis) {
      pelvis.group.position.y =
        pelvis.initialPosition.y - (state === 'crouch_freeze' ? 0.04 : 0) + (isMoving ? Math.abs(Math.sin(phase)) * 0.015 : 0);
    }

    // Defensive raised pincers + stinging metasoma tail strike
    if (armL) {
      armL.group.rotation.x = armL.initialRotation.x - (isAttack ? 0.28 + Math.sin(time * 9.0) * 0.14 : Math.sin(time * 2.1) * 0.05);
    }
    if (armR) {
      armR.group.rotation.x = armR.initialRotation.x - (isAttack ? 0.28 + Math.cos(time * 9.0) * 0.14 : Math.sin(time * 2.1) * 0.05);
    }
    for (let i = 1; i <= 4; i++) {
      const seg = rig.bones.get(`tail_0${i}`);
      if (seg) {
        const strikeFwd = isAttack ? Math.max(0, Math.sin(time * 10.5)) * 0.34 : Math.sin(time * 1.8 - i * 0.4) * 0.05;
        seg.group.rotation.x = seg.initialRotation.x + strikeFwd;
      }
    }
  }
}
