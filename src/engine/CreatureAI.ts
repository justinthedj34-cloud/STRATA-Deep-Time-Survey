import * as THREE from 'three';
import { CreatureState, DocumentaryBehaviorKind, Species, WeaponType } from '../types/paleo';
import { CreatureRig } from './BlockbenchPBRFactory';
import { RealTerrainDEM } from './RealTerrainDEM';
import { RealAudioEngine } from './RealAudioEngine';
import { CollisionSystem, isSauropodSpecies } from './CollisionSystem';
import { HerdManager, HerdMemberDirective } from './HerdManager';
import { WaterEventSystem } from './WaterEventSystem';
import { BlockbenchAquaticPreyManager } from './BlockbenchAquaticPrey';
import { AquaticBoundaryAI } from './AquaticBoundaryAI';
import { CarcassSystem } from './CarcassSystem';
import { BrowseTier, FloraLifecycleSystem } from './FloraLifecycleSystem';
import { TreeToppleSystem } from './TreeToppleSystem';
import { CASCADE_PLUNGE_POOL, CustomRiverSystem, VALLEY_WATER_Y } from './CustomRiverSystem';
import { BlockbenchBurrows } from './BlockbenchBurrows';
import { BlockbenchDragonflySwarmManager } from './BlockbenchDragonflySwarm';
import { AssetCache } from './AssetCache';
import { CoastalFlightNetwork } from './CoastalFlightNetwork';

import { CUTLER_ORIGIN_ELEVATION_ASL, MOENKOPI_TIDAL_POOLS, PANGAEAN_BAYOU_TARNS, getActiveRegion } from './PermianCutlerBiome';

const _mouthWorldScratch = new THREE.Vector3();
const _aiDeltaScratch = new THREE.Vector3();
const _aiFlankScratch = new THREE.Vector3();
const _aiTargetScratch = new THREE.Vector3();
const _steerSeekScratch = new THREE.Vector2();
const _steerAvoidScratch = new THREE.Vector2();
const _steerWanderScratch = new THREE.Vector2();
const _steerSepScratch = new THREE.Vector2();
const _steerAlignScratch = new THREE.Vector2();
const _steerCohScratch = new THREE.Vector2();
const _steerSumScratch = new THREE.Vector2();

const AMBUSH_SHALLOW_SPECIES_IDS = new Set([
  'isisfordia',
  'aegyptosuchus',
  'paracyclotosaurus',
  'beelzebufo',
  'koolasuchus',
  'deinosuchus',
  'aegisuchus',
  'acynodon',
  'acanthostega',
  'actinodon',
  'acerastia',
  'abiadisaurus',
  'aktiogavialis_puertoricensis',
]);

const SKIM_WADE_SCATTER_IDS = new Set([
  'balaenognathus',
  'argentinadraco',
  'feitianius',
  'antarcticavis',
  'boreopterus_cuiae',
  'cacibupteryx_caribensis',
  'nesodactylus_hesperius',
  'camposipterus_nasutus',
]);

export function getSpeciesMaxHealth(species: Species, isJuvenile = false): number {
  if (species.id === 'steropodon') {
    return isJuvenile ? 10 : 16;
  }
  if (
    species.id === 'eromanga_ammonite' ||
    species.id === 'eromanga_belemnite' ||
    species.id === 'chimbuites_ammonite' ||
    species.id === 'turonian_ammonite' ||
    species.id === 'miria_ammonite' ||
    species.id === 'png_shelf_fish' ||
    species.id === 'pachyrhizodus' ||
    species.id === 'png_belemnite' ||
    species.id === 'gosfordia' ||
    species.id === 'brookvalia'
  ) {
    return isJuvenile ? 12 : 20;
  }
  if (species.id === 'cooyoo' || species.id === 'australopachycormus') {
    return isJuvenile ? 26 : 46;
  }
  if (
    species.id === 'holaster_urchin' ||
    species.id === 'lamellibranch_bivalve' ||
    species.id === 'inoceramus_clam' ||
    species.id === 'rudist_bivalve' ||
    species.id === 'hoploparia_lobster' ||
    species.id === 'cretaceous_sea_biscuit' ||
    species.id === 'cretaceous_coral_reef' ||
    species.id === 'cretaceous_crinoid' ||
    species.id === 'radiolarian_bloom' ||
    species.id === 'coccolithophore_bloom' ||
    species.id === 'foraminifera_cluster' ||
    species.id === 'diatom_silicoflagellate'
  ) {
    return 10;
  }
  if (species.id === 'bishops_whitmorei' || species.id === 'purbeckodon' || species.rigTemplate === 'gondwanan_mammal') {
    return isJuvenile ? 9 : 14;
  }
  if (species.id === 'archaeopteryx' || species.rigTemplate === 'archaeopteryx') {
    return isJuvenile ? 10 : 18;
  }
  if (species.id === 'mesolimulus' || species.rigTemplate === 'horseshoe_crab') {
    return isJuvenile ? 10 : 16;
  }
  if (species.id === 'branchiosaurus' || species.rigTemplate === 'gilled_amphibian') {
    return isJuvenile ? 9 : 14;
  }
  if (species.id === 'acherontiscus') {
    return isJuvenile ? 6 : 10;
  }
  if (species.id === 'actiobates' || species.id === 'adelogyrinus' || species.id === 'acanthostega') {
    return isJuvenile ? 12 : 22;
  }
  if (species.id === 'acroplous' || species.id === 'adamanterpeton' || species.id === 'acerastia') {
    return isJuvenile ? 18 : 38;
  }
  if (species.id === 'actinodon') {
    return isJuvenile ? 32 : 66;
  }
  if (species.id === 'abiadisaurus') {
    return isJuvenile ? 45 : 95;
  }
  if (species.id === 'bageherpeton' || species.rigTemplate === 'archegosaur_gharial') {
    return isJuvenile ? 38 : 78;
  }
  if (species.id === 'leaellynasaura') {
    return isJuvenile ? 28 : 52;
  }
  if (species.id === 'gryposaurus') {
    return isJuvenile ? 130 : 260;
  }
  if (species.id === 'araripesuchus') {
    return isJuvenile ? 28 : 56;
  }
  if (species.id === 'deinosuchus' || species.rigTemplate === 'terror_croc') {
    if (species.id === 'acaenasuchus' || species.id === 'adzhosuchus' || species.id === 'adamantinasuchus') {
      return isJuvenile ? 16 : 34;
    }
    if (species.id === 'acynodon') return isJuvenile ? 34 : 74;
    if (species.id === 'acresuchus') return isJuvenile ? 110 : 240;
    if (species.clade === 'Alligatoridae' || species.id.startsWith('alligator_')) {
      const len = species.lengthMeters;
      const adultHp = Math.round(THREE.MathUtils.clamp(len * 62, 72, 265));
      return isJuvenile ? Math.round(adultHp * 0.45) : adultHp;
    }
    return isJuvenile ? 180 : 420;
  }
  if (species.id === 'aegisuchus' || species.rigTemplate === 'shieldcroc') {
    return isJuvenile ? 195 : 440;
  }
  if (species.id === 'rhamphosuchus' || species.rigTemplate === 'giant_gharial') {
    if (species.id === 'acherontisuchus') return isJuvenile ? 130 : 290;
    if (species.id === 'aeolodon') return isJuvenile ? 56 : 120;
    return isJuvenile ? 160 : 370;
  }
  if (species.id === 'mourasuchus' || species.rigTemplate === 'pancake_caiman') {
    return isJuvenile ? 150 : 340;
  }
  if (species.id === 'magnamanus' || species.rigTemplate === 'iguanodontian') {
    return isJuvenile ? 155 : 340;
  }
  if (species.id === 'adynomosaurus') {
    return isJuvenile ? 90 : 195;
  }
  if (species.id === 'aelurodon' || species.rigTemplate === 'bone_crushing_canid') {
    return isJuvenile ? 34 : 68;
  }
  if (species.id === 'acrophyseter' || species.rigTemplate === 'killer_sperm_whale') {
    return isJuvenile ? 170 : 390;
  }
  if (species.id === 'mamenchisaurus' || species.rigTemplate === 'mamenchisaur') {
    return isJuvenile ? 420 : 1080;
  }
  if (species.id === 'supersaurus' || species.rigTemplate === 'diplodocid_whiptail') {
    return isJuvenile ? 460 : 1180;
  }
  if (species.id === 'spinosaurus' || species.rigTemplate === 'spinosaur_sail') {
    return isJuvenile ? 195 : 440;
  }
  if (species.id === 'carcharodontosaurus' || species.rigTemplate === 'carcharodontosaur') {
    if (species.id === 'giganotosaurus') return isJuvenile ? 200 : 450;
    if (species.id === 'acrocanthosaurus') return isJuvenile ? 195 : 440;
    return species.id === 'victorian_carcharodontosaur'
      ? isJuvenile ? 85 : 185
      : isJuvenile ? 190 : 430;
  }
  if (species.id === 'strzelecki_megaraptorid' || species.rigTemplate === 'megaraptorid') {
    return isJuvenile ? 160 : 340;
  }
  if (species.id === 'southern_raptor') {
    return isJuvenile ? 18 : 34;
  }
  if (species.id === 'koolasuchus') {
    return isJuvenile ? 110 : 240;
  }
  if (species.id === 'umoonasaurus') {
    return isJuvenile ? 42 : 88;
  }
  if (species.id === 'platypterygius') {
    return isJuvenile ? 120 : 265;
  }
  if (species.id === 'acamptonectes') {
    return isJuvenile ? 72 : 145;
  }
  if (species.id === 'kronosaurus') {
    return isJuvenile ? 260 : 580;
  }
  if (species.id === 'diamantinasaurus') {
    return isJuvenile ? 320 : 760;
  }
  if (species.id === 'fostoria') {
    return isJuvenile ? 75 : 155;
  }
  if (species.id === 'weewarrasaurus') {
    return isJuvenile ? 22 : 42;
  }
  if (species.id === 'minmi') {
    return isJuvenile ? 115 : 245;
  }
  if (species.id === 'broome_stegosaur') {
    return isJuvenile ? 165 : 340;
  }
  if (species.id === 'qantassaurus') {
    return isJuvenile ? 22 : 44;
  }
  if (species.id === 'timimus') {
    return isJuvenile ? 28 : 58;
  }
  if (species.id === 'taniwhasaurus') {
    return isJuvenile ? 165 : 360;
  }
  if (species.id === 'moanasaurus') {
    return isJuvenile ? 260 : 590;
  }
  if (species.id === 'kaikaifilu') {
    return isJuvenile ? 270 : 600;
  }
  if (species.id === 'argentinosaurus') {
    return isJuvenile ? 480 : 1250;
  }
  if (species.id === 'buitreraptor') {
    return isJuvenile ? 14 : 26;
  }
  if (species.id === 'antarctopelta') {
    return isJuvenile ? 125 : 260;
  }
  if (species.id === 'imperobator') {
    return isJuvenile ? 55 : 115;
  }
  if (species.id === 'trinisaura') {
    return isJuvenile ? 22 : 44;
  }
  if (species.id === 'pachyrhinosaurus_perotorum') {
    return isJuvenile ? 165 : 360;
  }
  if (species.id === 'nanuqsaurus') {
    return isJuvenile ? 145 : 310;
  }
  if (species.id === 'ugrunaaluk') {
    return isJuvenile ? 150 : 320;
  }
  if (species.id === 'vegavis') {
    return isJuvenile ? 10 : 16;
  }
  if (species.id === 'alexandronectes') {
    return isJuvenile ? 140 : 295;
  }
  if (species.id === 'mangahouanga_pterosaur') {
    return isJuvenile ? 20 : 42;
  }
  if (species.id === 'nz_ankylosaur') {
    return isJuvenile ? 135 : 290;
  }
  if (species.id === 'mangahouanga_ornithopod') {
    return isJuvenile ? 28 : 56;
  }
  if (species.id === 'haliskia' || species.id === 'anhanguera') {
    return isJuvenile ? 22 : 46;
  }
  if (species.id === 'altmuehlopterus') {
    return isJuvenile ? 14 : 26;
  }
  if (species.id === 'allkaruen') {
    return isJuvenile ? 12 : 22;
  }
  if (species.id === 'campylognathoides') {
    return isJuvenile ? 13 : 24;
  }
  if (species.id === 'onchopristis' || species.rigTemplate === 'sawfish_rostrum') {
    return isJuvenile ? 48 : 95;
  }
  if (species.id === 'rebbachisaurus' || species.rigTemplate === 'rebbachisaur_arch') {
    return isJuvenile ? 290 : 680;
  }
  if (species.id === 'alanqa') {
    return isJuvenile ? 28 : 62;
  }
  if (species.id === 'zhejiangopterus' || species.rigTemplate === 'azhdarchid_pterosaur') {
    return isJuvenile ? 26 : 54;
  }
  if (
    species.rigTemplate === 'cynodont_mammaliaform' ||
    species.rigTemplate === 'parareptile_micro' ||
    species.rigTemplate === 'rhamphorhynchid_pterosaur' ||
    species.rigTemplate === 'eocene_bat' ||
    species.rigTemplate === 'prehistoric_insect' ||
    species.lengthMeters < 0.5
  ) {
    return isJuvenile
      ? 10
      : species.rigTemplate === 'rhamphorhynchid_pterosaur' || species.rigTemplate === 'eocene_bat'
        ? 16
        : 18;
  }
  if (species.rigTemplate === 'boomerang_amphibian' || species.id === 'seymouria') {
    return isJuvenile ? 28 : 52;
  }
  if (species.id === 'hesperornis') return isJuvenile ? 14 : 26;
  if (
    species.rigTemplate === 'avian_seabird' ||
    species.rigTemplate === 'avian_forest' ||
    species.rigTemplate === 'avian_wader' ||
    species.rigTemplate === 'avian_enantiornithine'
  ) {
    return isJuvenile ? 10 : 16;
  }
  if (species.id === 'borealopelta' || species.id === 'acantholipan' || species.id === 'acanthopholis') return isJuvenile ? 280 : 700;
  if (species.id === 'acompsosaurus') return isJuvenile ? 85 : 185;
  if (species.id === 'aetosaurus') return isJuvenile ? 26 : 54;
  if (species.id === 'aetosauroides' || species.id === 'aetobarbakinoides') return isJuvenile ? 42 : 88;
  if (species.id === 'kunbarrasaurus') return isJuvenile ? 120 : 260;
  if (species.id === 'australovenator') return isJuvenile ? 95 : 215;
  if (species.id === 'muttaburrasaurus') return isJuvenile ? 120 : 265;
  if (species.id === 'ferrodraco') return isJuvenile ? 22 : 48;
  if (species.id === 'acrocanthosaurus') return isJuvenile ? 215 : 480;
  if (species.id === 'abelisaurus') return isJuvenile ? 145 : 320;
  if (species.id === 'allosaurus') return isJuvenile ? 160 : 360;
  if (species.id === 'rapator') return isJuvenile ? 130 : 290;
  if (species.id === 'bistahieversor_sealeyi') return isJuvenile ? 195 : 440;
  if (species.id === 'tylosaurus_pembinensis') return isJuvenile ? 250 : 560;
  if (species.id === 'australotitan') return isJuvenile ? 460 : 1150;
  if (species.id === 'chungkingosaurus_jiangbeiensis') return isJuvenile ? 155 : 340;
  if (species.id === 'dentaneosuchus') return isJuvenile ? 165 : 360;
  if (species.id === 'achelousaurus') return isJuvenile ? 180 : 410;
  if (species.id === 'pulmonoscorpius_kirktonensis') return isJuvenile ? 14 : 24;
  if (species.rigTemplate === 'prehistoric_arachnid') return 14;
  if (species.id === 'acrotholus') return isJuvenile ? 60 : 140;
  if (species.id === 'arthropleura') return isJuvenile ? 58 : 130;
  if (species.id === 'champsosaurus') return isJuvenile ? 52 : 115;
  if (species.id === 'eocyclotosaurus') return isJuvenile ? 45 : 95;
  if (species.id === 'nichollsia') return isJuvenile ? 75 : 165;
  if (species.id === 'arizonasaurus') return isJuvenile ? 115 : 260;
  if (species.id === 'woolly_mammoth') return isJuvenile ? 380 : 920;
  if (species.id === 'bison_antiquus') return isJuvenile ? 230 : 560;
  if (species.id === 'short_faced_bear') return isJuvenile ? 210 : 490;
  if (species.id === 'helmeted_muskox') return isJuvenile ? 160 : 360;
  if (species.id === 'western_camel') return isJuvenile ? 120 : 270;
  if (species.id === 'homotherium') return isJuvenile ? 110 : 250;
  if (species.id === 'ice_age_horse') return isJuvenile ? 90 : 200;
  const base = THREE.MathUtils.clamp(
    Math.round(species.weightTonnes * 38 + species.lengthMeters * 14),
    110,
    950
  );
  return isJuvenile ? Math.max(55, Math.round(base * 0.45)) : base;
}

export interface SpeciesArmorProfile {
  isArmored: boolean;
  backArmorReduction: number;
  poiseResist: number;
  isApex: boolean;
}

export function getSpeciesArmorProfile(species: Species): SpeciesArmorProfile {
  const id = species.id;
  const tmpl = species.rigTemplate;
  const isArmored =
    id === 'borealopelta' ||
    id === 'acantholipan' ||
    id === 'acanthopholis' ||
    id === 'antarctopelta' ||
    id === 'achelousaurus' ||
    id === 'chungkingosaurus_jiangbeiensis' ||
    id === 'kunbarrasaurus' ||
    id === 'minmi' ||
    id === 'nz_ankylosaur' ||
    id === 'dentaneosuchus' ||
    id === 'aegisuchus' ||
    id === 'deinosuchus' ||
    tmpl === 'thyreophoran' ||
    tmpl === 'ceratopsian' ||
    tmpl === 'terror_croc' ||
    tmpl === 'shieldcroc' ||
    tmpl === 'giant_gharial' ||
    tmpl === 'pancake_caiman' ||
    tmpl === 'arthropleurid';
  const isApex =
    (species.diet === 'carnivore' && (species.lengthMeters >= 7.5 || species.weightTonnes >= 1.5)) ||
    id === 'acrocanthosaurus' ||
    id === 'abelisaurus' ||
    id === 'allosaurus' ||
    id === 'rapator' ||
    id === 'bistahieversor_sealeyi' ||
    id === 'tylosaurus_pembinensis' ||
    id === 'australotitan' ||
    species.weightTonnes >= 12.0;
  const poiseResist = isApex || isArmored ? 0.72 : species.weightTonnes >= 0.8 ? 0.35 : 0.0;
  return {
    isArmored,
    backArmorReduction: isArmored ? 0.62 : 0.0,
    poiseResist,
    isApex,
  };
}

export function evaluateDirectionalHit(
  creature: CreatureState,
  hitX: number,
  hitY: number,
  hitZ: number,
  armorPiercing: boolean,
  isStarterWeapon: boolean
): { damageMultiplier: number; isArmoredDeflect: boolean; isWeakPointCrit: boolean } {
  const profile = getSpeciesArmorProfile(creature.species);
  const dx = hitX - creature.position.x;
  const dz = hitZ - creature.position.z;
  const fwdX = Math.sin(creature.rotationY);
  const fwdZ = Math.cos(creature.rotationY);
  const distHoriz = Math.max(0.05, Math.hypot(dx, dz));
  const dotFront = (dx * fwdX + dz * fwdZ) / distHoriz;
  const relY = hitY - creature.position.y;
  const normHeight = Math.max(0.4, creature.species.heightMeters * (creature.isJuvenile ? 0.55 : 1.0));
  const heightRatio = relY / normHeight;

  // Weak point: head/snout (front dot > 0.68), low underbelly (heightRatio < 0.36), or exposed unarmored side flank!
  const isCeratopsianFrill = creature.species.rigTemplate === 'ceratopsian' && dotFront > 0.35 && heightRatio > 0.45;
  const isHeadSpot = !isCeratopsianFrill && dotFront > 0.68 && heightRatio >= 0.38;
  const isUnderbelly = heightRatio < 0.34;
  const isBackArmor =
    profile.isArmored &&
    (isCeratopsianFrill || (heightRatio >= 0.46 && Math.abs(dotFront) < 0.75) || creature.behavior === 'curl_defense');

  if (isBackArmor && !armorPiercing && isStarterWeapon) {
    return {
      damageMultiplier: 1.0 - profile.backArmorReduction, // ~0.38x (62% armored deflection!)
      isArmoredDeflect: true,
      isWeakPointCrit: false,
    };
  }
  if (isHeadSpot || isUnderbelly) {
    return {
      damageMultiplier: isHeadSpot ? 1.85 : 1.65,
      isArmoredDeflect: false,
      isWeakPointCrit: true,
    };
  }
  return {
    damageMultiplier: 1.0,
    isArmoredDeflect: false,
    isWeakPointCrit: false,
  };
}

export function getCreatureMaxTorpor(species: Species, isJuvenile = false): number {
  let base: number;
  if (
    species.weightTonnes >= 5.0 ||
    species.lengthMeters >= 10.5 ||
    species.id === 'spinosaurus' ||
    species.id === 'deinosuchus' ||
    species.id === 'aegisuchus' ||
    species.id === 'rhamphosuchus' ||
    species.id === 'mourasuchus' ||
    species.id === 'acrophyseter' ||
    species.id === 'carcharodontosaurus' ||
    species.id === 'woolly_mammoth' ||
    species.id === 'tyrannosaurus' ||
    species.id === 'triceratops' ||
    species.id === 'supersaurus' ||
    species.id === 'mamenchisaurus' ||
    species.id === 'rebbachisaurus' ||
    species.id === 'kronosaurus' ||
    species.id === 'moanasaurus' ||
    species.id === 'kaikaifilu' ||
    species.id === 'giganotosaurus' ||
    species.id === 'acrocanthosaurus' ||
    species.id === 'argentinosaurus' ||
    species.id === 'diamantinasaurus' ||
    species.id === 'abydosaurus' ||
    species.id === 'abdarainurus' ||
    species.id === 'adamantisaurus'
  ) {
    // Giant apexes & sauropods: 6-8 Standard Darts or 3-4 Heavy Darts
    base = 360;
  } else if (
    species.weightTonnes < 0.16 ||
    species.lengthMeters <= 2.9 ||
    species.id === 'coelophysis' ||
    species.id === 'archaeopteryx' ||
    species.id === 'bishops_whitmorei' ||
    species.id === 'aegyptonycteris' ||
    species.id === 'leaellynasaura' ||
    species.id === 'qantassaurus' ||
    species.id === 'timimus' ||
    species.id === 'mangahouanga_pterosaur' ||
    species.id === 'mangahouanga_ornithopod' ||
    species.id === 'southern_raptor' ||
    species.id === 'buitreraptor' ||
    species.id === 'araripesuchus' ||
    species.id === 'trinisaura' ||
    species.id === 'vegavis' ||
    species.id === 'umoonasaurus' ||
    species.id === 'weewarrasaurus' ||
    species.id === 'steropodon' ||
    species.id === 'eromanga_ammonite' ||
    species.id === 'eromanga_belemnite' ||
    species.id === 'chimbuites_ammonite' ||
    species.id === 'turonian_ammonite' ||
    species.id === 'miria_ammonite' ||
    species.id === 'holaster_urchin' ||
    species.id === 'lamellibranch_bivalve' ||
    species.id === 'inoceramus_clam' ||
    species.id === 'rudist_bivalve' ||
    species.id === 'hoploparia_lobster' ||
    species.id === 'png_belemnite' ||
    species.id === 'png_shelf_fish' ||
    species.id === 'gosfordia' ||
    species.id === 'brookvalia' ||
    species.id === 'multituberculate' ||
    species.id === 'albanerpetontid' ||
    species.id === 'radiolarian_bloom' ||
    species.id === 'coccolithophore_bloom' ||
    species.id === 'foraminifera_cluster' ||
    species.id === 'diatom_silicoflagellate' ||
    species.id === 'tenuicruris' ||
    species.id === 'haliskia' ||
    species.id === 'aerodraco' ||
    species.id === 'aetodactylus' ||
    species.id === 'aerotitan' ||
    species.id === 'jixiangornis' ||
    species.id === 'yandangornis' ||
    species.id === 'altanulia' ||
    species.id === 'apricosiren' ||
    species.id === 'aralobatrachus' ||
    species.id === 'purbeckodon' ||
    species.id === 'bridetherium' ||
    species.id === 'paceyodon' ||
    species.id === 'haramiyida' ||
    species.id === 'hahnodon' ||
    species.id === 'acaenasuchus' ||
    species.id === 'acompsosaurus' ||
    species.id === 'adamanasuchus' ||
    species.id === 'adzhosuchus' ||
    species.id === 'adamantinasuchus' ||
    species.id === 'acynodon' ||
    species.id === 'pachyrhizodus' ||
    species.id === 'cooyoo' ||
    species.id === 'australopachycormus' ||
    species.id === 'alanqa' ||
    species.id === 'zhejiangopterus' ||
    species.id === 'rhamphorhynchus' ||
    species.id === 'bellubrunnus' ||
    species.id === 'campylognathoides' ||
    species.id === 'allkaruen' ||
    species.id === 'altmuehlopterus' ||
    species.id === 'anhanguera' ||
    species.id === 'schizooura' ||
    species.id === 'mesolimulus' ||
    species.id === 'branchiosaurus' ||
    species.id === 'hesperornis' ||
    species.id === 'ichthyornis' ||
    species.id === 'saurornitholestes' ||
    species.id === 'atrociraptor' ||
    species.id === 'acheroraptor' ||
    species.id === 'adasaurus' ||
    species.id === 'balaur' ||
    species.id === 'euharamiyida' ||
    species.id === 'gondwanatheria' ||
    species.id === 'aetosaurus' ||
    species.id === 'aetosauroides' ||
    species.id === 'aetobarbakinoides' ||
    species.id === 'acanthostega' ||
    species.id === 'acherontiscus' ||
    species.id === 'adelogyrinus' ||
    species.id === 'adamanterpeton' ||
    species.id === 'actiobates' ||
    species.id === 'acroplous' ||
    species.id === 'actinodon' ||
    species.id === 'acerastia' ||
    species.id === 'abiadisaurus'
  ) {
    // Small / nimble fauna: 1-2 Darts
    base = 80;
  } else {
    // Medium predators & herbivores: 3-4 Darts (or 2 Heavy Darts)
    base = 180;
  }
  return isJuvenile ? Math.max(45, Math.round(base * 0.55)) : base;
}

export function getSpeciesWeaponType(species: Species): WeaponType {
  if (species.id === 'borealopelta' || species.id === 'acantholipan' || species.id === 'acanthopholis') return 'shoulder_gore';
  if (species.rigTemplate === 'iguanodontian') return 'thumb_spike_slash';
  if (species.rigTemplate === 'proboscidean_mammoth') return 'tusk_toss';
  if (species.rigTemplate === 'pachycephalosaur') return 'dome_ram';
  if (species.rigTemplate === 'ceratopsian' || species.rigTemplate === 'bovid_horned') return 'horn_charge';
  if (
    species.rigTemplate === 'thyreophoran' ||
    species.rigTemplate === 'diplodocid_whiptail' ||
    species.rigTemplate === 'rebbachisaur_arch' ||
    species.rigTemplate === 'pancake_caiman'
  ) {
    return 'tail_sweep';
  }
  if (
    species.rigTemplate === 'theropod' ||
    species.rigTemplate === 'spinosaur_sail' ||
    species.rigTemplate === 'carcharodontosaur' ||
    species.rigTemplate === 'megaraptorid' ||
    species.rigTemplate === 'marine_reptile' ||
    species.rigTemplate === 'freshwater_shark' ||
    species.rigTemplate === 'sawfish_rostrum' ||
    species.rigTemplate === 'giant_amphibian' ||
    species.rigTemplate === 'sabertooth_felid' ||
    species.rigTemplate === 'bone_crushing_canid' ||
    species.rigTemplate === 'ursid_bear' ||
    species.rigTemplate === 'terror_croc' ||
    species.rigTemplate === 'shieldcroc' ||
    species.rigTemplate === 'archegosaur_gharial' ||
    species.rigTemplate === 'giant_gharial' ||
    species.rigTemplate === 'killer_sperm_whale' ||
    (species.rigTemplate === 'sailback_synapsid' && species.diet === 'carnivore')
  ) {
    return 'bite_lunge';
  }
  return 'kick_shove';
}

function getHerbivoreBrowseTier(species: Species): BrowseTier {
  if (species.diet !== 'herbivore') return 'none';
  if (
    species.rigTemplate === 'sauropod' ||
    species.rigTemplate === 'mamenchisaur' ||
    species.rigTemplate === 'diplodocid_whiptail' ||
    species.rigTemplate === 'rebbachisaur_arch' ||
    species.rigTemplate === 'ornithopod' ||
    species.rigTemplate === 'iguanodontian' ||
    species.rigTemplate === 'camelid_browser' ||
    species.id === 'parasaurolophus' ||
    species.id === 'edmontosaurus' ||
    species.id === 'corythosaurus' ||
    species.id === 'adynomosaurus' ||
    species.id === 'magnamanus' ||
    species.id === 'brachiosaurus' ||
    species.id === 'abydosaurus' ||
    species.id === 'diplodocus' ||
    species.id === 'mamenchisaurus' ||
    species.id === 'supersaurus' ||
    species.id === 'rebbachisaurus' ||
    species.id === 'diamantinasaurus' ||
    species.id === 'argentinosaurus' ||
    species.id === 'abdarainurus' ||
    species.id === 'adamantisaurus' ||
    species.id === 'acristavus' ||
    species.id === 'adelolophus' ||
    species.id === 'ugrunaaluk'
  ) {
    return 'high';
  }
  return 'low';
}

export interface CreatureAttentionTarget {
  position: THREE.Vector3;
  eyeHeight: number;
  speed: number;
  isVehicle: boolean;
}

export interface CombatHitEvent {
  attackerId: string;
  attackerName: string;
  attackType:
    | 'bite'
    | 'bite_lunge'
    | 'charge'
    | 'horn_thrust'
    | 'tusk_toss'
    | 'dome_ram'
    | 'shoulder_gore'
    | 'thumb_spike_slash'
    | 'tail_strike'
    | 'tail_whip'
    | 'stomp'
    | 'rear_stomp'
    | 'vehicle_ram';
  damage: number;
  knockbackX: number;
  knockbackZ: number;
  isVehicleHit: boolean;
  dismountKnockOff?: boolean;
}

export interface EcosystemContext {
  playerInVehicle: boolean;
  playerVehicleType?: string;
  playerVehicleSpeedKmh: number;
  activeFlares: { x: number; z: number; life: number }[];
  activeLures: { x: number; z: number; life: number }[];
  repellentBeacons?: { x: number; z: number; radius: number }[];
  floodlights?: { x: number; z: number; radius: number }[];
  campfires?: { id: string; x: number; y: number; z: number }[];
  timeOfDayHours?: number;
  isHeavyStorm?: boolean;
  playerTorchLit?: boolean;
  playerArmedWarning?: boolean;
  playerLookYaw?: number;
  playerIsReloading?: boolean;
  playerWounded?: boolean;
  playerInSkiff?: boolean;
  playerDivingFarFromSkiff?: boolean;
  feedingTroughs?: { x: number; z: number }[];
  herdDirective?: HerdMemberDirective;
  herdManager?: HerdManager;
  waterEvents?: WaterEventSystem;
  aquaticPrey?: BlockbenchAquaticPreyManager;
  dragonflySwarms?: BlockbenchDragonflySwarmManager;
  carcassSystem?: CarcassSystem;
  onCombatHit?: (hit: CombatHitEvent) => void;
  onPreyKilled?: (predator: CreatureState, prey: CreatureState) => void;
  onCameraShake?: (intensity: number) => void;
  onDustBurst?: (
    pos: { x: number; y: number; z: number },
    dirX?: number,
    dirZ?: number,
    count?: number,
    spread?: number
  ) => void;
}

export interface CreatureLookDynamics {
  /** Final damped total head+neck yaw (radians, + = left, - = right), clamped by clade */
  headYaw: number;
  /** Final damped look pitch offset (radians, - = look up, + = look down) */
  headPitch: number;
  /** Subtle natural head roll tilt (radians) paired with turn/glance */
  headRoll: number;
  /** Smoothed angular turn velocity in [-1, 1] (+ = turning left, - = turning right) */
  turnRate: number;
  /** Delayed frill/crest follow-through yaw (radians) */
  frillFollow: number;
  /** Delayed spring lag per tail segment (tail_01..tail_05) for counter-balanced swing */
  tailTurnLag: [number, number, number, number, number];
  /** 0..1 blend weight for explorer/vehicle awareness look */
  lookAtWeight: number;
  /** True when predator is glaring during stalk or ceratopsian is in threat stance */
  isAlertGlare: boolean;
  /** Current body longitudinal pitch on terrain (< 0 = uphill, > 0 = downhill) for tail clearance */
  terrainPitch: number;
  /** Structured terrestrial carcass feeding sub-phase & normalized progress (0..1) */
  feedCyclePhase?: 'lower_bite' | 'tear_pull' | 'chew' | 'vigilant_scan';
  feedCycleT?: number;
  /** Aquatic predation jaw-thrash (1.4s) & inertial swallow (1.2s) progress (0..1) */
  marineEatPhase?: 'none' | 'thrash' | 'swallow';
  marineEatProgress?: number;
  /** Active documentary behavior posture & heavy attack wind-up flag */
  documentaryState?: DocumentaryBehaviorKind | null;
  isWindup?: boolean;
}

export interface CreatureMotionData {
  stridePhase: number;
  horizontalSpeed: number;
  smoothedPitch: number;
  smoothedRoll: number;
  desiredHeading: number;
  blendToWalk: number; // 0 = idle planted, 1 = full locomotion

  // Turn-leading head/neck kinematics, periodic glances, player awareness & tail counterbalance
  turnRate: number;
  headYaw: number;
  headPitch: number;
  headRoll: number;
  frillFollow: number;
  tailTurnLag: [number, number, number, number, number];
  glanceSeed: number;
  glanceClock: number;
  lookAtWeight: number;
  lookAtHoldTimer: number;
  lookAtCooldown: number;
  isAlertGlare: boolean;

  // Terrestrial carcass tear-pull-chew cycle & kill-guarding state
  feedCycleTimer: number;
  feedCyclePhase: 'lower_bite' | 'tear_pull' | 'chew' | 'vigilant_scan';
  feedCycleT: number;
  feedBiteApplied: boolean;
  guardGrowlTimer: number;

  // Marine apex predator hunting, jaw-snatch thrash/swallow, acoustic splash stalking & shoreline ambush state
  marinePhase:
    | 'cruise'
    | 'hunt_prey'
    | 'thrash_prey'
    | 'swallow_prey'
    | 'stalk_player'
    | 'lunge'
    | 'retreat'
    | 'satisfied';
  marineTargetPreyId: string | null;
  marineCaughtPreyId: string | null;
  marineEatTimer: number;
  marineTargetDinoId: string | null;
  marineLungeTimer: number;
  marineRetreatTimer: number;
  marineSatisfiedTimer: number;
  marineWakeTimer: number;
  marineDryAbortTimer: number;
  waterSplashTimer: number;
  wasInWater: boolean;
  /** Real prehistoric flora browsing target & bite interval timer */
  browseTargetFloraId: string | null;
  browseBiteTimer: number;
  /** Tactical CombatAI footwork, knockback stagger & defensive retreat tracking */
  isBackingUp: boolean;
  staggerKnockVelX: number;
  staggerKnockVelZ: number;
  combatRetreatPhaseTimer: number;
  /** Bellubrunnus aerial flutter-glide, river swooping, breach evasion & riverside perching state */
  aerialPhase: 'flutter_glide' | 'river_swoop' | 'perch_idle' | 'evade_breach';
  aerialPhaseTimer: number;
  aerialCruiseAlt: number;
  aerialPerchSpot: { x: number; y: number; z: number; yaw: number } | null;
  aerialSwoopTarget: { x: number; y: number; z: number } | null;
  aerialSplashCooldown: number;
  /** Campylognathoides & coastal pterosaur 4-state Reynolds + Boids shore-to-shore flight controller */
  flightState: 'transit_shore_to_shore' | 'coastal_patrol' | 'approach_perch' | 'flocking';
  flightWaypointId: string | null;
  flightPerchTarget: { x: number; y: number; z: number } | null;
  flightWanderAngle: number;
  flightSkimTimer: number;
  flightSkimCooldown: number;
  /** Adelobasileus crepuscular/nocturnal burrow & cliff-crevice shelter cycle */
  burrowId: string | null;
  burrowPhase:
    | 'resting_in_burrow'
    | 'peek_tunnel'
    | 'emerge_pause'
    | 'foraging'
    | 'campfire_forage'
    | 'bolt_to_burrow'
    | 'hidden_inside';
  burrowPhaseTimer: number;
  burrowWaitAfterDanger: number;
  burrowPeekCooldown: number;
  /** Permian morning solar basking timers */
  sunBaskTimer: number;
  sunBaskCooldown: number;
  /** Ecological behavior state timers (threat displays, pack flanking, post-strike recovery, ambush lurking) */
  threatDisplayTimer: number;
  threatCooldown: number;
  packFlankSign: number;
  postStrikeFeedTimer: number;
  ambushLurkTimer: number;
  /** Umoonasaurus shallow gravel gastrolith dive timers */
  gastrolithTimer: number;
  gastrolithCooldown: number;
  /** Giant sauropod wide-body navigation, 5-ray whisker hysteresis, & active anti-stuck watchdog */
  sauropodTurnBias: number;
  sauropodTurnCommitTimer: number;
  sauropodWatchdogTimer: number;
  sauropodWatchdogWindow: number;
  sauropodLastCheckX: number;
  sauropodLastCheckZ: number;
  sauropodBackUpDistRemaining: number;
  sauropodRecoveryPivotTimer: number;
  sauropodRecoveryHeading: number;
  sauropodAvoidDirs: { heading: number; expiresAt: number }[];
  sauropodRoamTarget: { x: number; z: number } | null;
  /** Zero-allocation Clade-Scaled Long-Range Roam & Thermal Soaring Waypoints */
  roamHomeX: number;
  roamHomeZ: number;
  roamWaypointX: number;
  roamWaypointZ: number;
  hasRoamWaypoint: boolean;
  roamCommitTimer: number;
  /** Staggered neighbor avoidance cache (recomputed every 3rd frame) */
  avoidSteerOffset: number;
  avoidSpeedScale: number;
  avoidCheckCounter: number;
  /** Cached DEM terrain ground height/pitch/roll (recomputed when moved >= 0.20m or yaw turns) */
  lastGroundX: number;
  lastGroundZ: number;
  lastGroundRotY: number;
  lastGroundY: number;
  lastGroundPitch: number;
  lastGroundRoll: number;
  documentaryState: DocumentaryBehaviorKind | null;
  isWindup: boolean;
}

export interface CladeLookLimits {
  maxTotalYaw: number;
  neckShare: number;
  headShare: number;
  maxPitchUp: number;
  maxPitchDown: number;
  maxRoll: number;
}

// RealTerrainDEM.sampleTerrain().slope = 1 - normalY.
// 0.11 corresponds to ~27° (sin(27°) ≈ 0.45) so creatures never climb or clip into steep riverbanks!
const MAX_WALKABLE_SLOPE = 0.11;
const SAFE_SPAWN_SLOPE = 0.085;
const WATER_LEVEL = -118.0;
const ATTENTION_RADIUS_METERS = 15.0;
const ATTENTION_HALF_FOV_RAD = THREE.MathUtils.degToRad(70); // Front 140° field of view

interface CladePatrolProfile {
  readonly patrolRadiusMax: number;
  readonly legMin: number;
  readonly legMax: number;
  readonly holdMin: number;
  readonly holdMax: number;
  readonly maxSlope: number;
  readonly maxWaterDepth: number;
}

const PATROL_COLOSSAL_APEX: CladePatrolProfile = {
  patrolRadiusMax: 160,
  legMin: 48,
  legMax: 90,
  holdMin: 14,
  holdMax: 24,
  maxSlope: 0.28,
  maxWaterDepth: 1.8,
};

const PATROL_PACK_MEDIUM: CladePatrolProfile = {
  patrolRadiusMax: 115,
  legMin: 36,
  legMax: 72,
  holdMin: 12,
  holdMax: 22,
  maxSlope: 0.26,
  maxWaterDepth: 0.35,
};

const PATROL_AERIAL_THERMAL: CladePatrolProfile = {
  patrolRadiusMax: 200,
  legMin: 55,
  legMax: 120,
  holdMin: 14,
  holdMax: 24,
  maxSlope: 1.0,
  maxWaterDepth: 999,
};

const PATROL_MARINE_BASIN: CladePatrolProfile = {
  patrolRadiusMax: 150,
  legMin: 40,
  legMax: 85,
  holdMin: 12,
  holdMax: 22,
  maxSlope: 1.0,
  maxWaterDepth: 999,
};

const PATROL_SMALL_MICRO: CladePatrolProfile = {
  patrolRadiusMax: 45,
  legMin: 14,
  legMax: 26,
  holdMin: 10,
  holdMax: 18,
  maxSlope: 0.22,
  maxWaterDepth: 0.45,
};

function getCladePatrolProfile(species: Species): CladePatrolProfile {
  if (species.habitat === 'aerial') return PATROL_AERIAL_THERMAL;
  if (species.habitat === 'aquatic') return PATROL_MARINE_BASIN;
  const id = species.id;
  if (
    isSauropodSpecies(species) ||
    (species.diet === 'carnivore' && species.lengthMeters >= 7.5) ||
    id === 'australotitan' ||
    id === 'diamantinasaurus' ||
    id === 'abydosaurus' ||
    id === 'adamantisaurus' ||
    id === 'abdarainurus' ||
    id === 'acrocanthosaurus' ||
    id === 'abelisaurus' ||
    id === 'rapator'
  ) {
    return PATROL_COLOSSAL_APEX;
  }
  if (
    species.lengthMeters < 1.8 ||
    species.rigTemplate === 'cynodont_mammaliaform' ||
    species.rigTemplate === 'gondwanan_mammal' ||
    species.rigTemplate === 'parareptile_micro' ||
    id === 'beelzebufo' ||
    id === 'purbeckodon' ||
    id === 'aralobatrachus' ||
    id === 'altanulia' ||
    id === 'apricosiren' ||
    id === 'steropodon' ||
    id === 'koolasuchus' ||
    id === 'diplocaulus' ||
    id === 'branchiosaurus'
  ) {
    return PATROL_SMALL_MICRO;
  }
  return PATROL_PACK_MEDIUM;
}

function commitNextRoamWaypoint(
  state: CreatureState,
  motion: CreatureMotionData,
  eco: EcosystemContext | undefined,
  nowSec: number,
  mode: 'terrestrial' | 'aquatic' | 'aerial',
  minWaterDepth = 1.6
): boolean {
  const profile = getCladePatrolProfile(state.species);
  if (mode === 'aerial') {
    const dxHome = motion.roamHomeX - state.position.x;
    const dzHome = motion.roamHomeZ - state.position.z;
    const distHome = Math.hypot(dxHome, dzHome);
    const baseAngle =
      distHome > profile.patrolRadiusMax * 0.78
        ? Math.atan2(dxHome, dzHome) + (Math.random() - 0.5) * 0.7
        : state.rotationY + (Math.random() - 0.5) * 1.45;
    const leg = profile.legMin + Math.random() * (profile.legMax - profile.legMin);
    motion.roamWaypointX = state.position.x + Math.sin(baseAngle) * leg;
    motion.roamWaypointZ = state.position.z + Math.cos(baseAngle) * leg;
    motion.hasRoamWaypoint = true;
    motion.roamCommitTimer = profile.holdMin + Math.random() * (profile.holdMax - profile.holdMin);
    motion.desiredHeading = Math.atan2(
      motion.roamWaypointX - state.position.x,
      motion.roamWaypointZ - state.position.z
    );
    return true;
  }

  const wp =
    mode === 'aquatic'
      ? CollisionSystem.findValidatedAquaticWaypoint(
          state.position.x,
          state.position.z,
          profile.legMin,
          profile.legMax,
          state.rotationY,
          minWaterDepth,
          motion.roamHomeX,
          motion.roamHomeZ,
          profile.patrolRadiusMax
        )
      : CollisionSystem.findValidatedTerrestrialWaypoint(
          state.position.x,
          state.position.z,
          profile.legMin,
          profile.legMax,
          {
            preferHeading: state.rotationY,
            maxSlope: profile.maxSlope,
            maxWaterDepth: profile.maxWaterDepth,
            minCorridorWidth: isSauropodSpecies(state.species) ? 6.0 : 2.6,
            homeX: motion.roamHomeX,
            homeZ: motion.roamHomeZ,
            maxHomeRadius: profile.patrolRadiusMax,
            repellentBeacons: eco?.repellentBeacons,
            avoidDirs: motion.sauropodAvoidDirs,
            nowSec,
          }
        );

  if (wp) {
    motion.roamWaypointX = wp.x;
    motion.roamWaypointZ = wp.z;
    motion.hasRoamWaypoint = true;
    motion.roamCommitTimer = profile.holdMin + Math.random() * (profile.holdMax - profile.holdMin);
    motion.desiredHeading = Math.atan2(wp.x - state.position.x, wp.z - state.position.z);
    return true;
  }

  motion.hasRoamWaypoint = false;
  motion.desiredHeading = state.rotationY + (Math.random() - 0.5) * 1.3;
  return false;
}

function shortestAngleDiff(from: number, to: number): number {
  let diff = (to - from + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

function getRiverNearestChannel(x: number, z: number): { x: number; z: number; dirX: number; dirZ: number } {
  const g = RealTerrainDEM.getRiverGuideAt(x, z);
  return { x: g.nearestX, z: g.nearestZ, dirX: g.dirX, dirZ: g.dirZ };
}

/**
 * Clade-specific anatomical neck + head yaw/pitch/roll limits so wide-frilled ceratopsians
 * never clip their frills into their shoulders while theropods, hadrosaurs, and sauropods
 * enjoy natural ±38° agile sweeps.
 */
export function getCladeLookLimits(species: Species): CladeLookLimits {
  switch (species.rigTemplate) {
    case 'ceratopsian':
      return {
        maxTotalYaw: THREE.MathUtils.degToRad(22),
        neckShare: 0.50,
        headShare: 0.50,
        maxPitchUp: -0.22,
        maxPitchDown: 0.24,
        maxRoll: THREE.MathUtils.degToRad(6.5),
      };
    case 'thyreophoran':
      return {
        maxTotalYaw: THREE.MathUtils.degToRad(28),
        neckShare: 0.48,
        headShare: 0.52,
        maxPitchUp: -0.24,
        maxPitchDown: 0.26,
        maxRoll: THREE.MathUtils.degToRad(7.5),
      };
    case 'sauropod':
    case 'mamenchisaur':
    case 'diplodocid_whiptail':
    case 'rebbachisaur_arch':
      return {
        maxTotalYaw: THREE.MathUtils.degToRad(38),
        neckShare: 0.72,
        headShare: 0.28,
        maxPitchUp: -0.32,
        maxPitchDown: 0.34,
        maxRoll: THREE.MathUtils.degToRad(9.0),
      };
    case 'cynodont_mammaliaform':
    case 'gondwanan_mammal':
    case 'parareptile_micro':
      return {
        maxTotalYaw: THREE.MathUtils.degToRad(48),
        neckShare: 0.38,
        headShare: 0.62,
        maxPitchUp: -0.45,
        maxPitchDown: 0.48,
        maxRoll: THREE.MathUtils.degToRad(14.0),
      };
    case 'rhamphorhynchid_pterosaur':
    case 'archaeopteryx':
    case 'azhdarchid_pterosaur':
    case 'eocene_bat':
      return {
        maxTotalYaw: THREE.MathUtils.degToRad(48),
        neckShare: 0.52,
        headShare: 0.48,
        maxPitchUp: -0.46,
        maxPitchDown: 0.52,
        maxRoll: THREE.MathUtils.degToRad(14.5),
      };
    case 'sailback_synapsid':
      return {
        maxTotalYaw: THREE.MathUtils.degToRad(34),
        neckShare: 0.45,
        headShare: 0.55,
        maxPitchUp: -0.26,
        maxPitchDown: 0.28,
        maxRoll: THREE.MathUtils.degToRad(9.0),
      };
    case 'giant_amphibian':
    case 'boomerang_amphibian':
    case 'freshwater_shark':
    case 'sawfish_rostrum':
    case 'terror_croc':
    case 'shieldcroc':
    case 'archegosaur_gharial':
    case 'giant_gharial':
    case 'pancake_caiman':
    case 'killer_sperm_whale':
    case 'gilled_amphibian':
    case 'horseshoe_crab':
      return {
        maxTotalYaw: THREE.MathUtils.degToRad(28),
        neckShare: 0.35,
        headShare: 0.65,
        maxPitchUp: -0.20,
        maxPitchDown: 0.24,
        maxRoll: THREE.MathUtils.degToRad(7.0),
      };
    case 'arthropleurid':
      return {
        maxTotalYaw: THREE.MathUtils.degToRad(18),
        neckShare: 0.0,
        headShare: 1.0,
        maxPitchUp: -0.15,
        maxPitchDown: 0.25,
        maxRoll: THREE.MathUtils.degToRad(4.0),
      };
    case 'proboscidean_mammoth':
      return {
        maxTotalYaw: THREE.MathUtils.degToRad(24),
        neckShare: 0.42,
        headShare: 0.58,
        maxPitchUp: -0.26,
        maxPitchDown: 0.30,
        maxRoll: THREE.MathUtils.degToRad(6.0),
      };
    case 'bovid_horned':
    case 'ursid_bear':
      return {
        maxTotalYaw: THREE.MathUtils.degToRad(32),
        neckShare: 0.46,
        headShare: 0.54,
        maxPitchUp: -0.26,
        maxPitchDown: 0.32,
        maxRoll: THREE.MathUtils.degToRad(8.5),
      };
    case 'sabertooth_felid':
    case 'camelid_browser':
    case 'equid_grazer':
    case 'pachycephalosaur':
    case 'theropod':
    case 'spinosaur_sail':
    case 'carcharodontosaur':
    case 'ornithopod':
    default:
      return {
        maxTotalYaw: THREE.MathUtils.degToRad(38),
        neckShare: 0.54,
        headShare: 0.46,
        maxPitchUp: -0.32,
        maxPitchDown: 0.34,
        maxRoll: THREE.MathUtils.degToRad(10.5),
      };
  }
}

/**
 * CreatureAI.ts
 * Living Drumheller & Early Permian Cutler ecosystem AI:
 * - Cohesive herbivore herds, juveniles, river drinking, courtship & guarded nest territory
 * - Morning solar basking (`sun_bask`) & vascular crimson/amber sail display for Permian synapsids & Eryops
 * - Two-stage predator crouch-stalking -> ambush sprint -> lunging jaw-snap bite & carcass feeding/defense
 * - Two-stage territorial herbivore warning (foot-stamping, horn/frill flare, bellow) -> charge / tail_strike / stomp
 * - Real counterplay: Signal Flares startle predators, Acoustic Lures distract/attract, solid Hoodoos/Trees break LOS
 * - Terrain cliff-edge avoidance (slope > 0.35), 2-point ground pitching, and clade-clamped head/tail kinematics
 */
export class CreatureAI {
  public static findSafeSpawnPosition(
    targetX: number,
    targetZ: number,
    species: Species,
    maxSearchRadius = 32
  ): { x: number; y: number; z: number } | null {
    const baseSample = RealTerrainDEM.sampleTerrain(targetX, targetZ);

    if (species.habitat === 'aerial') {
      if (species.rigTemplate === 'azhdarchid_pterosaur') {
        const wY = AquaticBoundaryAI.getEffectiveWaterLevelAt(targetX, targetZ);
        if (baseSample.y > wY + 0.5 && baseSample.slope <= 0.22) {
          return { x: targetX, y: baseSample.y, z: targetZ };
        }
        return { x: targetX, y: Math.max(baseSample.y, wY) + 12.0, z: targetZ };
      }
      if (
        species.rigTemplate === 'rhamphorhynchid_pterosaur' ||
        species.rigTemplate === 'archaeopteryx' ||
        species.rigTemplate === 'avian_seabird' ||
        species.rigTemplate === 'avian_enantiornithine' ||
        species.rigTemplate === 'eocene_bat' ||
        species.id === 'haliskia' ||
        species.id === 'altmuehlopterus' ||
        species.id === 'anhanguera'
      ) {
        const effWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(targetX, targetZ);
        const clearAlt = species.id === 'haliskia' || species.id === 'anhanguera' ? 5.0 : 3.6;
        return { x: targetX, y: Math.max(baseSample.y, effWaterY) + clearAlt, z: targetZ };
      }
      return { x: targetX, y: baseSample.y + 28.0, z: targetZ };
    }
    if (species.habitat === 'aquatic') {
      const isMosa =
        species.id === 'mosasaurus' ||
        species.id === 'prognathodon' ||
        species.id === 'acrophyseter' ||
        species.id === 'kronosaurus' ||
        species.id === 'kaikaifilu' ||
        species.id === 'platypterygius';
      const isOrtho = species.id === 'orthacanthus';
      const isSawfish = species.id === 'onchopristis';
      const isDiplo = species.id === 'diplocaulus' || species.id === 'branchiosaurus' || species.id === 'mesolimulus';
      const isChampso = species.id === 'champsosaurus';
      const isEocyclo = species.id === 'eocyclotosaurus';
      const isKoolasuchus = species.id === 'koolasuchus' || species.id === 'paracyclotosaurus';
      const isShoreAmphib =
        species.id === 'acanthostega' ||
        species.id === 'actinodon' ||
        species.id === 'acerastia' ||
        species.id === 'abiadisaurus';
      const isShallowAmphibSwimmer =
        species.id === 'acherontiscus' ||
        species.id === 'adelogyrinus' ||
        species.id === 'acroplous';
      const isAeolodon = species.id === 'aeolodon';
      const isAlligator = species.clade === 'Alligatoridae' || species.id.startsWith('alligator_');
      if (isAlligator) {
        // Preserve dry flat sandy bank basking spots when requested right next to water
        const bankSurf = AquaticBoundaryAI.classifySurfaceMedium(targetX, targetZ);
        const bankSample = RealTerrainDEM.sampleTerrain(targetX, targetZ);
        const bankDepth = bankSurf.waterY - bankSample.y;
        if (bankDepth >= -1.1 && bankDepth <= 0.25 && bankSample.slope <= 0.25) {
          return { x: targetX, y: bankSample.y, z: targetZ };
        }
      }
      const isCenozoicCroc =
        species.id === 'acherontisuchus' ||
        species.id === 'acresuchus' ||
        species.id === 'acynodon' ||
        isAlligator;
      const isDeino =
        species.id === 'deinosuchus' ||
        species.id === 'rhamphosuchus' ||
        species.id === 'mourasuchus' ||
        species.id === 'aegisuchus' ||
        isCenozoicCroc;
      const isBage = species.id === 'bageherpeton';
      const isSemiAmp = isChampso || isEocyclo || isDeino || isBage || isKoolasuchus || isShoreAmphib;
      const minD =
        species.id === 'platypterygius'
          ? 2.6
          : species.id === 'kronosaurus'
            ? 3.2
            : species.id === 'kaikaifilu'
              ? 1.65
              : species.id === 'umoonasaurus' || isAeolodon
                ? 0.78
                : species.id === 'eromanga_ammonite' ||
                    species.id === 'eromanga_belemnite' ||
                    species.id === 'chimbuites_ammonite' ||
                    species.id === 'turonian_ammonite' ||
                    species.id === 'miria_ammonite' ||
                    species.id === 'png_belemnite' ||
                    species.id === 'png_shelf_fish'
                  ? 1.15
                  : species.id === 'gosfordia' || species.id === 'brookvalia' || isShallowAmphibSwimmer
                    ? 0.45
                    : species.id === 'paracyclotosaurus' || isShoreAmphib
                      ? 0.55
                      : species.id === 'holaster_urchin' ||
                          species.id === 'lamellibranch_bivalve' ||
                          species.id === 'inoceramus_clam' ||
                          species.id === 'rudist_bivalve' ||
                          species.id === 'hoploparia_lobster'
                        ? 0.52
                        : isDiplo
                          ? 0.65
                          : isSawfish
                            ? 0.92
                            : isCenozoicCroc
                              ? 0.52
                              : isDeino
                                ? 0.95
                                : isSemiAmp
                                  ? 0.95
                                  : AquaticBoundaryAI.MIN_SPAWN_DEPTH;
      const minC =
        species.id === 'platypterygius'
          ? 2.8
          : species.id === 'kronosaurus'
            ? 3.4
            : species.id === 'kaikaifilu'
              ? 2.25
              : species.id === 'umoonasaurus' || isAeolodon
                ? 1.05
                : species.id === 'eromanga_ammonite' ||
                    species.id === 'eromanga_belemnite' ||
                    species.id === 'chimbuites_ammonite' ||
                    species.id === 'turonian_ammonite' ||
                    species.id === 'miria_ammonite' ||
                    species.id === 'png_belemnite' ||
                    species.id === 'png_shelf_fish'
                  ? 1.25
                  : species.id === 'gosfordia' || species.id === 'brookvalia' || isShallowAmphibSwimmer
                    ? 0.68
                    : species.id === 'paracyclotosaurus' || isShoreAmphib
                      ? 0.78
                      : species.id === 'holaster_urchin' ||
                          species.id === 'lamellibranch_bivalve' ||
                          species.id === 'inoceramus_clam' ||
                          species.id === 'rudist_bivalve' ||
                          species.id === 'hoploparia_lobster'
                        ? 0.72
                        : isMosa
                          ? 2.6
                          : isOrtho
                            ? 2.2
                            : isSawfish
                              ? 1.15
                              : isDiplo
                                ? 0.9
                                : isCenozoicCroc
                                  ? 0.72
                                  : isDeino || species.id === 'koolasuchus'
                                    ? 1.25
                                    : isSemiAmp
                                    ? 1.05
                                    : 2.0;
      let deepPoint = AquaticBoundaryAI.findStrictDeepWaterPoint(
        targetX,
        targetZ,
        Math.max(maxSearchRadius, species.id === 'kronosaurus' || species.id === 'platypterygius' ? 140 : 52),
        minD,
        minC
      );
      if (!deepPoint && (species.id === 'kronosaurus' || species.id === 'platypterygius')) {
        deepPoint = AquaticBoundaryAI.findStrictDeepWaterPoint(
          targetX,
          targetZ,
          Math.max(maxSearchRadius, 160),
          species.id === 'kronosaurus' ? 1.85 : 1.4,
          species.id === 'kronosaurus' ? 2.45 : 1.9
        );
      }
      if (!deepPoint) return null;
      const waterLevel = AquaticBoundaryAI.getEffectiveWaterLevelAt(deepPoint.x, deepPoint.z);
      const initSubmerge = isMosa
        ? species.id === 'kronosaurus'
          ? 4.4
          : species.id === 'platypterygius'
            ? 2.9
            : species.id === 'acrophyseter' || species.id === 'kaikaifilu'
              ? 1.55
              : 1.85
        : species.id === 'umoonasaurus' || isAeolodon
          ? 0.72
          : species.id === 'eromanga_ammonite' || species.id === 'eromanga_belemnite' || species.id === 'miria_ammonite'
            ? 1.65
            : isOrtho
              ? 0.95
              : isSawfish
                ? 0.72
                : isDeino
                  ? 0.72
                  : isKoolasuchus
                    ? 0.62
                  : isDiplo || isShallowAmphibSwimmer
                    ? 0.48
                    : isSemiAmp
                      ? 0.54
                      : species.rigTemplate === 'marine_reptile'
                        ? 1.15
                        : 0.85;
      const clampedY = AquaticBoundaryAI.clampUnderwaterY(
        waterLevel - initSubmerge,
        deepPoint.x,
        deepPoint.z,
        species.id === 'kronosaurus' ? 1.35 : 0.32,
        0.42
      );
      return { x: deepPoint.x, y: clampedY, z: deepPoint.z };
    }

    const baseWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(targetX, targetZ);
    if (baseSample.slope <= SAFE_SPAWN_SLOPE && baseSample.y > baseWaterY + 1.4) {
      return { x: targetX, y: baseSample.y, z: targetZ };
    }

    let best: { x: number; y: number; z: number; slope: number } | null = null;
    const rings = [6, 12, 20, maxSearchRadius];
    for (const r of rings) {
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        const cx = targetX + Math.cos(ang) * r;
        const cz = targetZ + Math.sin(ang) * r;
        const s = RealTerrainDEM.sampleTerrain(cx, cz);
        const wY = AquaticBoundaryAI.getEffectiveWaterLevelAt(cx, cz);
        if (s.y > wY + 1.4 && s.slope <= MAX_WALKABLE_SLOPE) {
          if (!best || s.slope < best.slope) {
            best = { x: cx, y: s.y, z: cz, slope: s.slope };
          }
        }
      }
      if (best && best.slope <= SAFE_SPAWN_SLOPE) break;
    }

    return best ? { x: best.x, y: best.y, z: best.z } : null;
  }

  public static createMotionData(initialHeading: number): CreatureMotionData {
    return {
      stridePhase: Math.random() * Math.PI * 2,
      horizontalSpeed: 0,
      smoothedPitch: 0,
      smoothedRoll: 0,
      desiredHeading: initialHeading,
      blendToWalk: 0,
      turnRate: 0,
      headYaw: 0,
      headPitch: 0,
      headRoll: 0,
      frillFollow: 0,
      tailTurnLag: [0, 0, 0, 0, 0],
      glanceSeed: Math.random() * 100.0,
      glanceClock: Math.random() * 40.0,
      lookAtWeight: 0,
      lookAtHoldTimer: 0,
      lookAtCooldown: 0,
      isAlertGlare: false,
      feedCycleTimer: 0,
      feedCyclePhase: 'lower_bite',
      feedCycleT: 0,
      feedBiteApplied: false,
      guardGrowlTimer: 0,
      marinePhase: 'cruise',
      marineTargetPreyId: null,
      marineCaughtPreyId: null,
      marineEatTimer: 0,
      marineTargetDinoId: null,
      marineLungeTimer: 0,
      marineRetreatTimer: 0,
      marineSatisfiedTimer: 0,
      marineWakeTimer: 0,
      marineDryAbortTimer: 0,
      waterSplashTimer: 0,
      wasInWater: false,
      browseTargetFloraId: null,
      browseBiteTimer: 0,
      isBackingUp: false,
      staggerKnockVelX: 0,
      staggerKnockVelZ: 0,
      combatRetreatPhaseTimer: 0,
      aerialPhase: 'flutter_glide',
      aerialPhaseTimer: 4.0 + Math.random() * 4.5,
      aerialCruiseAlt: 3.4 + Math.random() * 2.6,
      aerialPerchSpot: null,
      aerialSwoopTarget: null,
      aerialSplashCooldown: 0,
      flightState: 'coastal_patrol',
      flightWaypointId: null,
      flightPerchTarget: null,
      flightWanderAngle: Math.random() * Math.PI * 2,
      flightSkimTimer: 0,
      flightSkimCooldown: 2.5 + Math.random() * 4.0,
      burrowId: null,
      burrowPhase: 'foraging',
      burrowPhaseTimer: 0,
      burrowWaitAfterDanger: 0,
      burrowPeekCooldown: 8.0 + Math.random() * 14.0,
      sunBaskTimer: 0,
      sunBaskCooldown: 0,
      threatDisplayTimer: 0,
      threatCooldown: 0,
      packFlankSign: Math.random() < 0.5 ? -1 : 1,
      postStrikeFeedTimer: 0,
      ambushLurkTimer: 0,
      gastrolithTimer: 0,
      gastrolithCooldown: 12.0 + Math.random() * 18.0,
      sauropodTurnBias: 0,
      sauropodTurnCommitTimer: 0,
      sauropodWatchdogTimer: 0,
      sauropodWatchdogWindow: 0,
      sauropodLastCheckX: 0,
      sauropodLastCheckZ: 0,
      sauropodBackUpDistRemaining: 0,
      sauropodRecoveryPivotTimer: 0,
      sauropodRecoveryHeading: initialHeading,
      sauropodAvoidDirs: [],
      sauropodRoamTarget: null,
      roamHomeX: Number.NaN,
      roamHomeZ: Number.NaN,
      roamWaypointX: 0,
      roamWaypointZ: 0,
      hasRoamWaypoint: false,
      roamCommitTimer: 0,
      avoidSteerOffset: 0,
      avoidSpeedScale: 1.0,
      avoidCheckCounter: Math.floor(Math.random() * 3),
      lastGroundX: Number.NaN,
      lastGroundZ: Number.NaN,
      lastGroundRotY: Number.NaN,
      lastGroundY: 0,
      lastGroundPitch: 0,
      lastGroundRoll: 0,
      documentaryState: null,
      isWindup: false,
    };
  }

  /**
   * Unified damage & hit reaction handler (predator bites, player Rock Hammer, vehicle rams,
   * herbivore horn/tail/stomp counters):
   * - Applies real HP loss, flinch_stagger animation + knockback impulse + dust burst
   * - Immediately locks aggro onto the attacker (`fight_back`), bellows, and rallies herd/packmates within 35m!
   */
  public static applyDamage(
    attackerId: string,
    attackerX: number,
    attackerZ: number,
    victim: CreatureState,
    victimMotion: CreatureMotionData | null,
    damage: number,
    knockStrength: number,
    playerPos: THREE.Vector3,
    eco?: EcosystemContext,
    options?: { armorPiercing?: boolean; interruptWindup?: boolean }
  ): boolean {
    if (victim.isDead) return false;

    const isArthro = victim.species.rigTemplate === 'arthropleurid';
    const isCurled =
      isArthro && (victim.behavior === 'curl_defense' || victim.currentAnimation === 'curl_defense');
    const armorProfile = getSpeciesArmorProfile(victim.species);
    const piercing = !!options?.armorPiercing;
    const rawDamage = isCurled && !piercing ? Math.max(1, Math.round(damage * 0.25)) : damage;
    const finalDamage = Math.max(1, Math.round(rawDamage));
    const finalKnock = isCurled ? knockStrength * 0.45 : knockStrength;

    victim.health = Math.max(0, victim.health - finalDamage);

    // Poise resistance: giant apex predators & heavily armored tanks shrug off weak starter taps without flinch-stagger!
    const poiseBroken = piercing || !!options?.interruptWindup || finalDamage >= 36 || armorProfile.poiseResist < 0.5;
    if (poiseBroken) {
      victim.staggerTimer = isCurled
        ? 0.14
        : Math.max(victim.staggerTimer ?? 0, victim.species.weightTonnes > 4 ? 0.34 : 0.46);
      victim.behavior = isArthro ? 'curl_defense' : 'stagger';
      victim.currentAnimation = isArthro ? 'curl_defense' : 'flinch_stagger';
      if ((victim.windupTimer ?? 0) > 0 && (piercing || options?.interruptWindup || finalDamage >= 42)) {
        victim.windupTimer = 0;
        victim.windupType = null;
      }
    }

    const dx = victim.position.x - attackerX;
    const dz = victim.position.z - attackerZ;
    const d = Math.max(0.1, Math.hypot(dx, dz));
    const nx = dx / d;
    const nz = dz / d;

    if (victimMotion && poiseBroken) {
      const massDamp = THREE.MathUtils.clamp(2.2 / Math.max(0.6, Math.sqrt(victim.species.weightTonnes)), 0.32, 1.35);
      victimMotion.staggerKnockVelX = nx * finalKnock * massDamp;
      victimMotion.staggerKnockVelZ = nz * finalKnock * massDamp;
      victimMotion.isBackingUp = false;
    }

    const distToPlayer = Math.hypot(victim.position.x - playerPos.x, victim.position.z - playerPos.z);
    RealAudioEngine.playCreatureCall(victim.species.soundType, victim.species.lengthMeters, distToPlayer);
    eco?.onDustBurst?.(victim.position, nx, nz, 10, 1.3);

    if (victim.health <= 0) {
      victim.isDead = true;
      victim.behavior = 'dead';
      victim.currentAnimation = 'sleep';
      return true;
    }

    // Apex Predator Enrage below 35% HP!
    if (
      armorProfile.isApex &&
      victim.species.diet === 'carnivore' &&
      !victim.isEnraged &&
      victim.health / Math.max(1, victim.maxHealth) < 0.35
    ) {
      victim.isEnraged = true;
      victim.fearTimer = 0;
      RealAudioEngine.playCreatureCall('carnivore_roar', victim.species.lengthMeters, distToPlayer);
    }

    if (isArthro) {
      // Arthropleura coils into protective dorsal tergite armor instead of aggressive counter-attack!
      victim.behavior = 'curl_defense';
      victim.currentAnimation = 'curl_defense';
      victim.stateTimer = 5.0;
      victim.staggerTimer = 0;
      victim.aggroTargetId = null;
      victim.aggroTimer = 0;
      return false;
    }

    // Never ignore attacks: lock onto attacker & emit 35m distress rally!
    victim.aggroTargetId = attackerId;
    victim.aggroTimer = 15.0;
    victim.fearTimer = 0; // Pain snaps out of passive stroll/graze; cornered logic handles timid species
    if (
      victim.species.id === 'parasaurolophus' ||
      victim.species.id === 'plesiolophus' ||
      victim.species.id === 'edmontosaurus' ||
      victim.species.id === 'corythosaurus'
    ) {
      // Cornered or repeatedly struck hadrosaurs snap into fight_back rear_stomp!
      if (victim.health / Math.max(1, victim.maxHealth) < 0.78) {
        victim.corneredTimer = Math.max(victim.corneredTimer ?? 0, 5.5);
      }
    }

    if ((victim.distressCooldown ?? 0) <= 0) {
      victim.distressCooldown = 3.2;
      eco?.herdManager?.emitCombatDistress(victim, attackerId, attackerX, attackerZ);
    }

    return false;
  }

  /**
   * Non-lethal tranquilizer dart sedation handler:
   * Accumulates Torpor toward getCreatureMaxTorpor() and transitions creature smoothly
   * into 'tranquilized' sleep state for 90 seconds without killing or carving a carcass.
   */
  public static applyTorpor(
    attackerPos: THREE.Vector3,
    victim: CreatureState,
    victimMotion: CreatureMotionData | null,
    torporAmount: number,
    playerPos: THREE.Vector3,
    eco?: EcosystemContext
  ): { fellAsleep: boolean; alreadyAsleep: boolean; torpor: number; maxTorpor: number } {
    const maxTorpor = victim.maxTorpor ?? getCreatureMaxTorpor(victim.species, !!victim.isJuvenile);
    victim.maxTorpor = maxTorpor;
    if (victim.isDead) {
      return { fellAsleep: false, alreadyAsleep: false, torpor: victim.torpor ?? 0, maxTorpor };
    }
    if (victim.behavior === 'tranquilized') {
      victim.tranquilizedTimer = Math.max(victim.tranquilizedTimer ?? 90, 90);
      victim.torpor = maxTorpor;
      return { fellAsleep: false, alreadyAsleep: true, torpor: maxTorpor, maxTorpor };
    }

    const nextTorpor = Math.min(maxTorpor, (victim.torpor ?? 0) + Math.max(1, torporAmount));
    victim.torpor = nextTorpor;

    const dx = victim.position.x - attackerPos.x;
    const dz = victim.position.z - attackerPos.z;
    const d = Math.max(0.1, Math.hypot(dx, dz));
    const nx = dx / d;
    const nz = dz / d;
    const distToPlayer = Math.hypot(victim.position.x - playerPos.x, victim.position.z - playerPos.z);

    if (nextTorpor >= maxTorpor) {
      victim.behavior = 'tranquilized';
      victim.currentAnimation = 'sleep';
      victim.tranquilizedTimer = 90.0;
      victim.aggroTargetId = null;
      victim.aggroTimer = 0;
      victim.staggerTimer = 0;
      victim.attackAnimTimer = 0;
      victim.fearTimer = 0;
      victim.velocity.x = 0;
      victim.velocity.z = 0;
      victim.isHiddenInBurrow = false;
      if (victimMotion) {
        victimMotion.horizontalSpeed = 0;
        victimMotion.blendToWalk = 0;
        victimMotion.staggerKnockVelX = 0;
        victimMotion.staggerKnockVelZ = 0;
        victimMotion.isBackingUp = false;
      }
      RealAudioEngine.playAction('tranq_sleep', distToPlayer);
      eco?.onDustBurst?.(victim.position, nx, nz, 8, 0.9);
      return { fellAsleep: true, alreadyAsleep: false, torpor: maxTorpor, maxTorpor };
    }

    // Drowsy flinch without lethal harm
    victim.staggerTimer = Math.max(victim.staggerTimer ?? 0, 0.24);
    if (victimMotion) {
      victimMotion.staggerKnockVelX = nx * 1.4;
      victimMotion.staggerKnockVelZ = nz * 1.4;
    }
    if (!victim.isSanctuaryResident && !victim.isTamed) {
      if (
        victim.species.diet === 'carnivore' ||
        victim.species.diet === 'omnivore' ||
        victim.weaponType === 'horn_charge' ||
        victim.weaponType === 'tusk_toss' ||
        victim.weaponType === 'thumb_spike_slash' ||
        victim.weaponType === 'tail_sweep'
      ) {
        victim.aggroTargetId = 'player';
        victim.aggroTimer = 10.0;
      } else {
        victim.fearTimer = Math.max(victim.fearTimer ?? 0, 5.5);
      }
    }
    RealAudioEngine.playCreatureCall(victim.species.soundType, victim.species.lengthMeters, distToPlayer);
    return { fellAsleep: false, alreadyAsleep: false, torpor: nextTorpor, maxTorpor };
  }

  public static getLookDynamics(motion: CreatureMotionData): CreatureLookDynamics {
    const marineEatPhase: 'none' | 'thrash' | 'swallow' =
      motion.marinePhase === 'thrash_prey'
        ? 'thrash'
        : motion.marinePhase === 'swallow_prey'
          ? 'swallow'
          : 'none';
    const marineEatProgress =
      marineEatPhase === 'thrash'
        ? THREE.MathUtils.clamp(1.0 - motion.marineEatTimer / 1.4, 0, 1)
        : marineEatPhase === 'swallow'
          ? THREE.MathUtils.clamp(1.0 - motion.marineEatTimer / 1.2, 0, 1)
          : 0;
    return {
      headYaw: motion.headYaw,
      headPitch: motion.headPitch,
      headRoll: motion.headRoll,
      turnRate: motion.turnRate,
      frillFollow: motion.frillFollow,
      tailTurnLag: motion.tailTurnLag,
      lookAtWeight: motion.lookAtWeight,
      isAlertGlare: motion.isAlertGlare,
      terrainPitch: motion.smoothedPitch,
      feedCyclePhase: motion.feedCyclePhase,
      feedCycleT: motion.feedCycleT,
      marineEatPhase,
      marineEatProgress,
      documentaryState: motion.documentaryState,
      isWindup: motion.isWindup,
    };
  }

  private static evaluateWalkability(
    px: number,
    pz: number,
    currY: number,
    probeDist: number,
    allowShallowEdge = false
  ): { walkable: boolean; score: number; slope: number } {
    const s = RealTerrainDEM.sampleTerrain(px, pz);
    const heightDelta = Math.abs(s.y - currY);
    const effectiveSlope = Math.max(s.slope, heightDelta / Math.max(1.0, probeDist));
    const localWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(px, pz);
    const minWaterY = allowShallowEdge ? localWaterY - 0.35 : localWaterY + 1.25;
    const inWater = s.y < minWaterY;
    const walkable = !inWater && effectiveSlope <= MAX_WALKABLE_SLOPE;
    const score = effectiveSlope + (inWater ? 10.0 : 0.0);
    return { walkable, score, slope: effectiveSlope };
  }

  /**
   * Advances ecosystem behavior (herding, courtship, nest defense, predator crouch-stalk/ambush/bite/feed,
   * territorial herbivore warnings -> charge/tail_strike/stomp), cliff-safe steering, 2-point ground pitching,
   * distance-locked stride phase, and turn-leading head/neck/tail dynamics.
   */
  public static updateCreature(
    state: CreatureState,
    rig: CreatureRig,
    motion: CreatureMotionData,
    delta: number,
    playerPos: THREE.Vector3,
    isPlayerSprinting: boolean,
    attentionTargets?: CreatureAttentionTarget[],
    allCreatures?: { state: CreatureState }[],
    eco?: EcosystemContext
  ): void {
    const dt = Math.min(delta, 0.05);
    if (state.isDead) return;

    state.stateTimer -= dt;
    motion.glanceClock += dt;
    motion.isBackingUp = false;
    if ((state.attackCooldown ?? 0) > 0) state.attackCooldown = Math.max(0, (state.attackCooldown ?? 0) - dt);
    if ((state.attackAnimTimer ?? 0) > 0) state.attackAnimTimer = Math.max(0, (state.attackAnimTimer ?? 0) - dt);
    if ((state.staggerTimer ?? 0) > 0) state.staggerTimer = Math.max(0, (state.staggerTimer ?? 0) - dt);
    if ((state.backUpTimer ?? 0) > 0) state.backUpTimer = Math.max(0, (state.backUpTimer ?? 0) - dt);
    if ((state.ambushSpotTimer ?? 0) > 0) state.ambushSpotTimer = Math.max(0, (state.ambushSpotTimer ?? 0) - dt);
    if ((state.aggroTimer ?? 0) > 0) {
      state.aggroTimer = Math.max(0, (state.aggroTimer ?? 0) - dt);
      if (state.aggroTimer <= 0) state.aggroTargetId = null;
    }
    if ((state.distressCooldown ?? 0) > 0) state.distressCooldown = Math.max(0, (state.distressCooldown ?? 0) - dt);
    if ((state.corneredTimer ?? 0) > 0) state.corneredTimer = Math.max(0, (state.corneredTimer ?? 0) - dt);
    if ((state.fearTimer ?? 0) > 0) state.fearTimer = Math.max(0, (state.fearTimer ?? 0) - dt);
    if (motion.sunBaskCooldown > 0) motion.sunBaskCooldown = Math.max(0, motion.sunBaskCooldown - dt);
    if (motion.sunBaskTimer > 0) motion.sunBaskTimer = Math.max(0, motion.sunBaskTimer - dt);
    if (eco?.herdDirective?.documentaryState) {
      state.documentaryState = eco.herdDirective.documentaryState;
    } else if (state.behavior !== 'tend_nest' && state.behavior !== 'nest_guard' && state.behavior !== 'court') {
      state.documentaryState = null;
    }
    motion.documentaryState = state.documentaryState ?? null;
    motion.isWindup = (state.windupTimer ?? 0) > 0;

    if (state.behavior === 'tranquilized') {
      state.tranquilizedTimer = Math.max(0, (state.tranquilizedTimer ?? 90) - dt);
      state.currentAnimation = 'sleep';
      state.velocity.x = 0;
      state.velocity.z = 0;
      state.isHiddenInBurrow = false;
      motion.horizontalSpeed = 0;
      motion.blendToWalk = 0;
      motion.turnRate = 0;
      motion.lookAtWeight = THREE.MathUtils.damp(motion.lookAtWeight, 0, 8.0, dt);

      const centerSample = RealTerrainDEM.sampleTerrain(state.position.x, state.position.z);
      const localWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(state.position.x, state.position.z);
      const isPureAqu = state.species.habitat === 'aquatic' && centerSample.y <= localWaterY - 0.35;
      const targetRestY = isPureAqu
        ? Math.max(centerSample.y + 0.55, Math.min(localWaterY - 0.85, state.position.y))
        : RealTerrainDEM.getFootprintHeight(state.position.x, state.position.z, 0.32) + 0.03;
      state.position.y = THREE.MathUtils.damp(state.position.y, targetRestY, 4.8, dt);
      motion.smoothedPitch = THREE.MathUtils.damp(motion.smoothedPitch, 0, 6.0, dt);
      motion.smoothedRoll = THREE.MathUtils.damp(motion.smoothedRoll, 0, 6.0, dt);

      rig.rootGroup.position.set(state.position.x, state.position.y, state.position.z);
      rig.rootGroup.rotation.order = 'YXZ';
      rig.rootGroup.rotation.y = state.rotationY;
      rig.rootGroup.rotation.x = motion.smoothedPitch;
      rig.rootGroup.rotation.z = motion.smoothedRoll;

      if (state.tranquilizedTimer <= 0) {
        state.torpor = 0;
        const wakeAerial = state.species.habitat === 'aerial' && state.species.rigTemplate !== 'azhdarchid_pterosaur';
        state.behavior = wakeAerial ? 'flutter_glide' : state.species.habitat === 'aquatic' ? 'patrol' : 'graze';
        state.currentAnimation = wakeAerial ? 'fly' : state.species.habitat === 'aquatic' ? 'swim' : 'idle';
        state.stateTimer = 4.0;
      }
      return;
    } else if ((state.torpor ?? 0) > 0) {
      // Partial sedation gradually wears off if not topped up
      state.torpor = Math.max(0, (state.torpor ?? 0) - dt * 1.4);
    }

    if (state.isTamed) {
      if (state.aggroTargetId === 'player') {
        state.aggroTargetId = null;
        state.aggroTimer = 0;
      }
      if (state.driverRider === 'p1') {
        // Player 1 steers tamed mount directly inside GameCanvas
        rig.rootGroup.position.set(state.position.x, state.position.y, state.position.z);
        rig.rootGroup.rotation.order = 'YXZ';
        rig.rootGroup.rotation.y = state.rotationY;
        return;
      }
    }

    const isAzhdarchid = state.species.rigTemplate === 'azhdarchid_pterosaur';
    const isAerial = state.species.habitat === 'aerial' && !isAzhdarchid;
    const isHesperornis = state.species.id === 'hesperornis';
    const isDeinosuchus = state.species.id === 'deinosuchus';
    const isRhamphosuchus = state.species.id === 'rhamphosuchus' || state.species.id === 'acherontisuchus';
    const isMourasuchus = state.species.id === 'mourasuchus';
    const isAegisuchus = state.species.id === 'aegisuchus';
    const isAcresuchus = state.species.id === 'acresuchus';
    const isAcynodon = state.species.id === 'acynodon';
    const isAlligator =
      state.species.clade === 'Alligatoridae' || state.species.id.startsWith('alligator_');
    const isGiantCroc =
      isDeinosuchus ||
      isRhamphosuchus ||
      isMourasuchus ||
      isAegisuchus ||
      isAcresuchus ||
      isAcynodon ||
      isAlligator;
    const isBageherpeton = state.species.id === 'bageherpeton';
    const isKoolasuchus = state.species.id === 'koolasuchus';
    const isSpinosaurus = state.species.id === 'spinosaurus';
    const isSteropodon = state.species.id === 'steropodon';
    const isAmbushSpecialist = AMBUSH_SHALLOW_SPECIES_IDS.has(state.species.id);
    const isSemiAquaticAmp =
      state.species.id === 'champsosaurus' ||
      state.species.id === 'eocyclotosaurus' ||
      state.species.id === 'paracyclotosaurus' ||
      state.species.id === 'isisfordia' ||
      state.species.id === 'aegyptosuchus' ||
      state.species.id === 'acanthostega' ||
      state.species.id === 'actinodon' ||
      state.species.id === 'acerastia' ||
      state.species.id === 'abiadisaurus' ||
      isHesperornis ||
      isGiantCroc ||
      isBageherpeton ||
      isKoolasuchus ||
      isSteropodon;
    const isAquatic = state.species.habitat === 'aquatic' && !isSemiAquaticAmp;
    const isBolosaurid = state.species.rigTemplate === 'parareptile_micro';
    const isMicroBurrower =
      state.species.rigTemplate === 'cynodont_mammaliaform' ||
      (state.species.rigTemplate === 'gondwanan_mammal' && !isSteropodon) ||
      isBolosaurid;
    const isSmallTerrestrialBird =
      state.species.rigTemplate === 'avian_forest' || state.species.rigTemplate === 'avian_wader';
    const isRhamphorhynchid =
      state.species.rigTemplate === 'rhamphorhynchid_pterosaur' ||
      state.species.rigTemplate === 'avian_seabird' ||
      state.species.rigTemplate === 'avian_enantiornithine' ||
      state.species.rigTemplate === 'archaeopteryx' ||
      state.species.rigTemplate === 'eocene_bat' ||
      state.species.id === 'haliskia' ||
      state.species.id === 'altmuehlopterus' ||
      state.species.id === 'anhanguera';
    const isCoastalPterosaur =
      state.species.id === 'campylognathoides' || state.species.id === 'mangahouanga_pterosaur';
    const isArachnid = state.species.rigTemplate === 'prehistoric_arachnid';
    const isCarnivore =
      state.species.diet === 'carnivore' &&
      !isAerial &&
      !isAzhdarchid &&
      !isAquatic &&
      !isSemiAquaticAmp &&
      !isArachnid;
    const isHerbivore =
      state.species.diet === 'herbivore' &&
      !isAerial &&
      !isAzhdarchid &&
      !isAquatic &&
      !isSemiAquaticAmp &&
      !isArachnid;
    const isSauropod = isSauropodSpecies(state.species);
    const nowSec = motion.glanceClock;
    if (!Number.isFinite(motion.roamHomeX)) {
      motion.roamHomeX = state.position.x;
      motion.roamHomeZ = state.position.z;
    }
    if (motion.roamCommitTimer > 0) motion.roamCommitTimer = Math.max(0, motion.roamCommitTimer - dt);
    // Tick ecological timers cleanly with zero allocations
    if (motion.threatCooldown > 0) motion.threatCooldown = Math.max(0, motion.threatCooldown - dt);
    if (motion.postStrikeFeedTimer > 0) motion.postStrikeFeedTimer = Math.max(0, motion.postStrikeFeedTimer - dt);
    if (motion.ambushLurkTimer > 0) motion.ambushLurkTimer = Math.max(0, motion.ambushLurkTimer - dt);
    if (isSauropod) {
      if (motion.sauropodTurnCommitTimer > 0) {
        motion.sauropodTurnCommitTimer = Math.max(0, motion.sauropodTurnCommitTimer - dt);
      }
      if (motion.sauropodAvoidDirs.length > 0) {
        motion.sauropodAvoidDirs = motion.sauropodAvoidDirs.filter((d) => d.expiresAt > nowSec);
      }
      if (motion.sauropodLastCheckX === 0 && motion.sauropodLastCheckZ === 0) {
        motion.sauropodLastCheckX = state.position.x;
        motion.sauropodLastCheckZ = state.position.z;
      }
    }
    _aiDeltaScratch.set(playerPos.x - state.position.x, 0, playerPos.z - state.position.z);
    const distToPlayer = _aiDeltaScratch.length();
    // Filter-feeders, shorebirds & aerial skimmers scatter upward/away cleanly when startled at close range
    if (SKIM_WADE_SCATTER_IDS.has(state.species.id) && distToPlayer < 13.0) {
      if (isAerial || isRhamphorhynchid) {
        motion.aerialPhase = 'evade_breach';
        motion.aerialPhaseTimer = Math.max(motion.aerialPhaseTimer, 3.6);
        motion.aerialCruiseAlt = Math.max(motion.aerialCruiseAlt, 9.5);
      } else if (isSmallTerrestrialBird) {
        state.fearTimer = Math.max(state.fearTimer ?? 0, 4.0);
      }
    }

    let targetSpeed = 0;
    let ignorePlayerObstacle = false;

    const findCreatureById = (cid: string | null | undefined): CreatureState | null => {
      if (!cid || cid === 'player' || !allCreatures) return null;
      for (let i = 0; i < allCreatures.length; i++) {
        const st = allCreatures[i].state;
        if (st.id === cid && !st.isDead) return st;
      }
      return null;
    };

    const getMotionById = (cid: string): CreatureMotionData | null => {
      if (!allCreatures) return null;
      for (let i = 0; i < allCreatures.length; i++) {
        const entry = allCreatures[i] as { state: CreatureState; motion?: CreatureMotionData };
        if (entry.state.id === cid) return entry.motion ?? null;
      }
      return null;
    };

    const emitHit = (
      attackType: CombatHitEvent['attackType'],
      baseDamage: number,
      knockStrength: number
    ) => {
      if (!eco?.onCombatHit) return;
      const inVeh = eco.playerInVehicle;
      const dx = playerPos.x - state.position.x;
      const dz = playerPos.z - state.position.z;
      const d = Math.max(0.1, Math.hypot(dx, dz));
      const isHeavyCharger =
        state.species.rigTemplate === 'ceratopsian' ||
        state.species.id === 'gorgosaurus' ||
        state.species.id === 'tromerosaurus' ||
        state.species.id === 'tyrannosaurus' ||
        state.species.id === 'albertosaurus' ||
        state.species.id === 'allosaurus' ||
        state.species.id === 'carcharodontosaurus' ||
        state.species.id === 'strzelecki_megaraptorid' ||
        state.species.id === 'lightning_claw' ||
        state.species.id === 'spinosaurus' ||
        state.species.id === 'rebbachisaurus';
      const isChargeOrHeavy =
        attackType === 'horn_thrust' ||
        attackType === 'dome_ram' ||
        attackType === 'shoulder_gore' ||
        attackType === 'charge' ||
        attackType === 'bite_lunge' ||
        attackType === 'tail_whip';
      const dismountKnockOff = inVeh && eco.playerVehicleType === 'dirtbike' && isHeavyCharger && isChargeOrHeavy;
      const damage = inVeh ? Math.round(baseDamage * (dismountKnockOff ? 0.65 : 0.34)) : baseDamage;
      const kb = inVeh ? knockStrength * (isHeavyCharger ? 0.92 : 0.68) : knockStrength;
      eco.onCombatHit({
        attackerId: state.id,
        attackerName: state.species.name,
        attackType: inVeh ? 'vehicle_ram' : attackType,
        damage,
        knockbackX: (dx / d) * kb,
        knockbackZ: (dz / d) * kb,
        isVehicleHit: inVeh,
        dismountKnockOff,
      });
    };

    const strikeCreatureTarget = (
      target: CreatureState,
      anim: CreatureState['currentAnimation'],
      damage: number,
      knockStrength: number,
      cooldown: number,
      animDur: number
    ) => {
      state.behavior = 'fight_back';
      state.currentAnimation = anim;
      state.attackAnimTimer = animDur;
      state.attackCooldown = cooldown;
      // After committing an attack, immediately step back (`back_up`) to reset spacing (4m-6m) instead of face-hugging!
      state.backUpTimer = 1.25;
      const killed = this.applyDamage(
        state.id,
        state.position.x,
        state.position.z,
        target,
        getMotionById(target.id),
        damage,
        knockStrength,
        playerPos,
        eco
      );
      if (killed && eco?.onPreyKilled) {
        eco.onPreyKilled(state, target);
      }
    };

    // =========================================================================
    // 0. UNIVERSAL FLINCH STAGGER REACTION (Hit stun + knockback skid)
    // =========================================================================
    if (!isAerial && !isAquatic && (state.staggerTimer ?? 0) > 0) {
      state.behavior = 'stagger';
      state.currentAnimation = 'flinch_stagger';
      targetSpeed = 0;

      const oldX = state.position.x;
      const oldZ = state.position.z;
      const nextX = oldX + motion.staggerKnockVelX * dt;
      const nextZ = oldZ + motion.staggerKnockVelZ * dt;
      const ns = RealTerrainDEM.sampleTerrain(nextX, nextZ);
      const nsWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(nextX, nextZ);
      if (ns.y > nsWaterY + 1.0 && ns.slope <= MAX_WALKABLE_SLOPE + 0.08) {
        state.position.x = nextX;
        state.position.z = nextZ;
      }
      CollisionSystem.resolveTerrainCliffBlocking(oldX, oldZ, state.position, 0.65);
      const bodyRad = CollisionSystem.computeCreatureDualCircles(state).frontR;
      CollisionSystem.resolveStaticCollisions(state.position, bodyRad, 2);
      motion.staggerKnockVelX = THREE.MathUtils.damp(motion.staggerKnockVelX, 0, 7.5, dt);
      motion.staggerKnockVelZ = THREE.MathUtils.damp(motion.staggerKnockVelZ, 0, 7.5, dt);
    } else if (isCarnivore) {
      // =========================================================================
      // 1A. CARNIVORE TACTICAL COMBAT AI (Aggro lock, Injured Retreat, Back Up & Pack Flanking)
      // =========================================================================
      let flareDanger: { x: number; z: number } | null = null;
      if (eco?.activeFlares) {
        for (const f of eco.activeFlares) {
          if (Math.hypot(f.x - state.position.x, f.z - state.position.z) < 38.0) {
            flareDanger = f;
            state.fearTimer = Math.max(state.fearTimer ?? 0, 6.5);
            break;
          }
        }
      }
      if (!flareDanger && eco?.repellentBeacons && eco.repellentBeacons.length > 0) {
        for (const b of eco.repellentBeacons) {
          if (Math.hypot(b.x - state.position.x, b.z - state.position.z) < b.radius) {
            flareDanger = b;
            state.fearTimer = Math.max(state.fearTimer ?? 0, 3.5);
            break;
          }
        }
      }
      if (!flareDanger && state.isAmbushStalker && eco?.floodlights && eco.floodlights.length > 0) {
        for (const fl of eco.floodlights) {
          if (Math.hypot(fl.x - state.position.x, fl.z - state.position.z) < fl.radius) {
            flareDanger = fl;
            state.fearTimer = Math.max(state.fearTimer ?? 0, 4.5);
            break;
          }
        }
      }
      if (!flareDanger && state.isAmbushStalker && eco?.campfires && eco.campfires.length > 0) {
        for (const cf of eco.campfires) {
          if (Math.hypot(cf.x - state.position.x, cf.z - state.position.z) < 12.5) {
            flareDanger = { x: cf.x, z: cf.z };
            state.fearTimer = Math.max(state.fearTimer ?? 0, 4.0);
            break;
          }
        }
      }

      // Check outnumbered condition (3+ adult horned ceratopsians within 16m) OR low HP (< 30%)
      let nearbyAdultHornedCount = 0;
      if (allCreatures) {
        for (const entry of allCreatures) {
          const other = entry.state;
          if (!other.isDead && !other.isJuvenile && other.species.rigTemplate === 'ceratopsian') {
            if (Math.hypot(other.position.x - state.position.x, other.position.z - state.position.z) < 16.5) {
              nearbyAdultHornedCount++;
            }
          }
        }
      }
      const isCriticallyInjured = !state.isEnraged && state.health / Math.max(1, state.maxHealth) < 0.30;
      const isOutnumberedByHorns = nearbyAdultHornedCount >= 3;

      if ((isCriticallyInjured || isOutnumberedByHorns) && (state.fearTimer ?? 0) <= 0 && !flareDanger) {
        // Trigger Defensive Retreat: back up slowly snapping & snarling for ~2.4s before breaking into full flee
        if (motion.combatRetreatPhaseTimer <= 0) {
          motion.combatRetreatPhaseTimer = 2.4;
          RealAudioEngine.playCreatureCall('carnivore_roar', state.species.lengthMeters, distToPlayer);
        }
      }

      const isAelurodon = state.species.id === 'aelurodon' || state.species.rigTemplate === 'bone_crushing_canid';
      // Injured Aelurodon bone-crushing canids retreat toward sandstone den boulders!
      let aelurodonDenTarget: { x: number; z: number } | null = null;
      if (isAelurodon && state.health < state.maxHealth * 0.36 && (state.fearTimer ?? 0) <= 0) {
        const statics = CollisionSystem.queryNearbyStatic(state.position.x, state.position.z, 42);
        let bestDenDist = Infinity;
        for (let i = 0; i < statics.length; i++) {
          const st = statics[i];
          if (st.kind === 'boulder' && st.radius >= 0.65) {
            const db = Math.hypot(st.x - state.position.x, st.z - state.position.z);
            if (db < bestDenDist) {
              bestDenDist = db;
              aelurodonDenTarget = { x: st.x, z: st.z };
            }
          }
        }
      }

      // Victoria 2025 Flipped Predator Hierarchy: smaller Victorian Carcharodontosaurs & Southern Raptors keep clear of larger Strzelecki Megaraptorids!
      let polarApexDanger: { x: number; z: number } | null = null;
      if (
        (state.species.id === 'victorian_carcharodontosaur' || state.species.id === 'southern_raptor') &&
        allCreatures
      ) {
        const fleeDist = state.species.id === 'victorian_carcharodontosaur' ? 20.0 : 14.0;
        for (const entry of allCreatures) {
          const other = entry.state;
          if (!other.isDead && other.species.id === 'strzelecki_megaraptorid') {
            if (Math.hypot(other.position.x - state.position.x, other.position.z - state.position.z) < fleeDist) {
              polarApexDanger = { x: other.position.x, z: other.position.z };
              break;
            }
          }
        }
      }

      // Resin Torch deterrence: nocturnal Southern Raptors (Unenlagiines) recoil from bright firelight!
      if (state.species.id === 'southern_raptor' && eco?.playerTorchLit && distToPlayer < 14.5) {
        polarApexDanger = { x: playerPos.x, z: playerPos.z };
      }

      if (polarApexDanger) {
        state.behavior = 'flee';
        state.currentAnimation = 'trot';
        motion.desiredHeading = Math.atan2(
          state.position.x - polarApexDanger.x,
          state.position.z - polarApexDanger.z
        );
        targetSpeed = state.species.id === 'southern_raptor' ? 7.8 : 7.2;
      } else if (aelurodonDenTarget) {
        const dDen = Math.hypot(aelurodonDenTarget.x - state.position.x, aelurodonDenTarget.z - state.position.z);
        if (dDen > 2.4) {
          state.behavior = 'flee';
          state.currentAnimation = 'trot';
          motion.desiredHeading = Math.atan2(aelurodonDenTarget.x - state.position.x, aelurodonDenTarget.z - state.position.z);
          targetSpeed = 7.2;
        } else {
          state.behavior = 'idle';
          state.currentAnimation = 'crouch_freeze';
          motion.desiredHeading = Math.atan2(playerPos.x - state.position.x, playerPos.z - state.position.z);
          targetSpeed = 0;
        }
      } else if ((state.fearTimer ?? 0) > 0) {
        state.behavior = 'flee';
        state.currentAnimation = 'trot';
        const awayX = flareDanger ? state.position.x - flareDanger.x : state.position.x - playerPos.x;
        const awayZ = flareDanger ? state.position.z - flareDanger.z : state.position.z - playerPos.z;
        motion.desiredHeading = Math.atan2(awayX, awayZ);
        targetSpeed = 7.4;
      } else if (motion.combatRetreatPhaseTimer > 0) {
        motion.combatRetreatPhaseTimer -= dt;
        const threatObj = findCreatureById(state.aggroTargetId);
        const tx = threatObj ? threatObj.position.x : playerPos.x;
        const tz = threatObj ? threatObj.position.z : playerPos.z;
        motion.desiredHeading = Math.atan2(tx - state.position.x, tz - state.position.z);
        state.behavior = 'defensive_retreat';
        motion.isBackingUp = true;
        state.currentAnimation = Math.sin(motion.glanceClock * 7.0) > 0.45 ? 'threat' : 'back_up_step';
        targetSpeed = 2.8;
        if (motion.combatRetreatPhaseTimer <= 0) {
          state.fearTimer = 8.5;
          state.aggroTargetId = null;
        }
      } else if ((state.attackAnimTimer ?? 0) > 0) {
        state.behavior = state.aggroTargetId ? 'fight_back' : 'attack';
        state.currentAnimation = 'bite_lunge';
        targetSpeed = 1.6;
        ignorePlayerObstacle = true;
      } else if ((state.backUpTimer ?? 0) > 0) {
        // Tactical Back Up after lunge or when target inside < 2.5m minimum range: reverse walk facing threat!
        const aggroDino = findCreatureById(state.aggroTargetId);
        const tx = aggroDino ? aggroDino.position.x : playerPos.x;
        const tz = aggroDino ? aggroDino.position.z : playerPos.z;
        const distThreat = Math.hypot(tx - state.position.x, tz - state.position.z);
        motion.desiredHeading = Math.atan2(tx - state.position.x, tz - state.position.z);
        state.behavior = 'back_up';
        state.currentAnimation = 'back_up_step';
        motion.isBackingUp = true;
        ignorePlayerObstacle = true;
        targetSpeed = distThreat < 5.2 ? 3.2 : 0;
        if (distThreat >= 5.2) {
          state.backUpTimer = 0;
        }
      } else {
        // Check 35m Pack Distress Rally if not already locked onto an attacker
        if (!state.aggroTargetId && eco?.herdManager) {
          const rally = eco.herdManager.getActiveDistressRally(state, 35.0);
          if (rally) {
            state.aggroTargetId = rally.attackerId;
            state.aggroTimer = 11.0;
            state.carcassId = null;
          }
        }

        // --- B. Persistent Downed Carcass Feeding, 2026 Dromaeosaurid Scavenging & Sphenacodon vs Dimetrodon Contests ---
        const isDromaeosaur =
          state.species.clade === 'Dromaeosauridae' ||
          state.species.id === 'saurornitholestes' ||
          state.species.id === 'atrociraptor' ||
          state.species.id === 'southern_raptor';
        const isCutlerApex = state.species.id === 'dimetrodon' || state.species.id === 'sphenacodon';

        motion.guardGrowlTimer = Math.max(0, motion.guardGrowlTimer - dt);
        let carcass = !state.aggroTargetId ? (eco?.carcassSystem?.getCarcass(state.carcassId) ?? null) : null;
        if (!carcass && !state.aggroTargetId && eco?.carcassSystem) {
          if (isDromaeosaur) {
            // 2026 UofA Ecology & Scavenger Ecology: dromaeosaurids actively scavenge downed carcasses within 45m
            const scavenge = eco.carcassSystem.findNearestScavengeableCarcass(
              state.position.x,
              state.position.z,
              45.0,
              'albertosaurus'
            );
            if (scavenge) {
              carcass = scavenge;
              state.carcassId = scavenge.id;
            }
          } else if (state.species.id === 'short_faced_bear') {
            // Giant Short-Faced Bear (Arctodus simus) detects & dominates mammoth/megafauna carcasses across wide glacial corridors!
            const scavenge = eco.carcassSystem.findNearestEdibleCarcass(state.position.x, state.position.z, 65.0);
            if (scavenge) {
              carcass = scavenge;
              state.carcassId = scavenge.id;
            }
          } else if (isCutlerApex) {
            // Cutler apex synapsids (Sphenacodon & Dimetrodon) both converge on nearby kills and contest them
            const nearby = eco.carcassSystem.findNearestEdibleCarcass(state.position.x, state.position.z, 45.0);
            if (nearby) {
              carcass = nearby;
              state.carcassId = nearby.id;
            }
          } else {
            // Any wild carnivore / scavenger detects fresh carcasses within ~45m (or its own kill)
            const freshScavenge = eco.carcassSystem.findNearestEdibleCarcass(
              state.position.x,
              state.position.z,
              45.0,
              true
            );
            if (freshScavenge) {
              carcass = freshScavenge;
              state.carcassId = freshScavenge.id;
            } else {
              const ownKill = eco.carcassSystem.findNearestEdibleCarcass(state.position.x, state.position.z, 26.0);
              if (ownKill && ownKill.ownerPredatorId === state.id) {
                carcass = ownKill;
                state.carcassId = ownKill.id;
              }
            }
          }
        }

        if (carcass && carcass.remainingBites > 0) {
          const playerNearCarcass = Math.hypot(carcass.x - playerPos.x, carcass.z - playerPos.z);

          let rivalIntruder: CreatureState | null = null;
          let bestRivalDist = 14.0;
          let largeApexNearCarcass: CreatureState | null = null;
          let bestApexDist = 12.0;
          if (allCreatures) {
            for (const entry of allCreatures) {
              const other = entry.state;
              if (
                other.id === state.id ||
                other.isDead ||
                other.species.habitat !== 'terrestrial' ||
                other.species.diet !== 'carnivore'
              ) {
                continue;
              }
              const dCarcass = Math.hypot(other.position.x - carcass.x, other.position.z - carcass.z);
              if (isDromaeosaur && other.species.lengthMeters >= 5.5 && dCarcass < bestApexDist) {
                bestApexDist = dCarcass;
                largeApexNearCarcass = other;
              }
              if (dCarcass < bestRivalDist) {
                bestRivalDist = dCarcass;
                rivalIntruder = other;
              }
            }
          }

          if (isDromaeosaur && (largeApexNearCarcass || playerNearCarcass < 8.5)) {
            // Dromaeosaurid cautious approach: hold alert perimeter (~8–10m) while large tyrannosaur or explorer stands over kill
            motion.feedCycleTimer = 0;
            motion.feedBiteApplied = false;
            const dFromCarcass = Math.hypot(carcass.x - state.position.x, carcass.z - state.position.z);
            motion.desiredHeading = Math.atan2(carcass.x - state.position.x, carcass.z - state.position.z);
            if (dFromCarcass < 7.2) {
              state.behavior = 'back_up';
              state.currentAnimation = 'back_up_step';
              motion.isBackingUp = true;
              targetSpeed = 2.6;
            } else if (dFromCarcass > 11.2) {
              state.behavior = 'stalk';
              state.currentAnimation = 'stalk';
              targetSpeed = 3.1;
            } else {
              state.behavior = 'stalk';
              state.currentAnimation = 'alert';
              targetSpeed = 0;
            }
          } else if (!isDromaeosaur && (playerNearCarcass < 14.0 || rivalIntruder)) {
            motion.feedCycleTimer = 0;
            motion.feedBiteApplied = false;

            const guardPlayer = playerNearCarcass < 14.0 && (!rivalIntruder || playerNearCarcass <= bestRivalDist);
            if (guardPlayer) {
              motion.desiredHeading = Math.atan2(playerPos.x - state.position.x, playerPos.z - state.position.z);
              ignorePlayerObstacle = true;
              const biteReach = Math.max(3.2, state.species.lengthMeters * 0.36);

              if (distToPlayer < 2.35 && (state.attackCooldown ?? 0) > 0) {
                state.backUpTimer = 1.1;
                state.behavior = 'back_up';
                state.currentAnimation = 'back_up_step';
                motion.isBackingUp = true;
                targetSpeed = 3.0;
              } else if (distToPlayer <= biteReach && (state.attackCooldown ?? 0) <= 0) {
                state.behavior = 'attack';
                state.currentAnimation = 'bite_lunge';
                state.attackAnimTimer = 0.72;
                state.attackCooldown = 2.4;
                state.backUpTimer = 1.25;
                RealAudioEngine.playCreatureCall('carnivore_roar', state.species.lengthMeters, distToPlayer);
                eco?.onDustBurst?.(state.position, Math.sin(state.rotationY), Math.cos(state.rotationY), 8, 1.1);
                emitHit('bite_lunge', 26, 9.5);
                targetSpeed = 1.6;
              } else if (playerNearCarcass < 7.0 || distToPlayer < 7.8) {
                state.behavior = 'guard_kill';
                state.currentAnimation = distToPlayer < 5.5 ? 'roar' : 'trot';
                targetSpeed = distToPlayer < 5.5 ? 2.2 : 5.6;
                if (motion.guardGrowlTimer <= 0) {
                  motion.guardGrowlTimer = 2.2;
                  RealAudioEngine.playCreatureCall('carnivore_roar', state.species.lengthMeters, distToPlayer);
                }
              } else {
                state.behavior = 'guard_kill';
                state.currentAnimation = distToPlayer < 11.5 ? 'roar' : 'threat';
                targetSpeed = 0;
                if (motion.guardGrowlTimer <= 0) {
                  motion.guardGrowlTimer = 2.6;
                  RealAudioEngine.playCreatureCall('carnivore_roar', state.species.lengthMeters, distToPlayer);
                }
              }
            } else if (rivalIntruder) {
              const isCutlerRival =
                isCutlerApex &&
                (rivalIntruder.species.id === 'dimetrodon' || rivalIntruder.species.id === 'sphenacodon') &&
                rivalIntruder.species.id !== state.species.id;

              const distRival = Math.hypot(
                rivalIntruder.position.x - state.position.x,
                rivalIntruder.position.z - state.position.z
              );
              motion.desiredHeading = Math.atan2(
                rivalIntruder.position.x - state.position.x,
                rivalIntruder.position.z - state.position.z
              );
              if (isCutlerRival) {
                // Sphenacodon vs Dimetrodon: fierce territorial carcass contest rather than passive retreat
                state.aggroTargetId = rivalIntruder.id;
                state.aggroTimer = 10.0;
                state.carcassId = null;
                if (!rivalIntruder.aggroTargetId) {
                  rivalIntruder.aggroTargetId = state.id;
                  rivalIntruder.aggroTimer = 10.0;
                  rivalIntruder.carcassId = null;
                }
                if (motion.guardGrowlTimer <= 0) {
                  motion.guardGrowlTimer = 2.0;
                  RealAudioEngine.playCreatureCall('carnivore_roar', state.species.lengthMeters, distToPlayer);
                }
                state.behavior = 'fight_back';
                state.currentAnimation = 'threat_display';
                targetSpeed = 4.2;
              } else {
                state.behavior = 'guard_kill';
                state.currentAnimation = distRival < 8.5 ? 'roar' : 'threat';
                targetSpeed = distRival < 6.5 ? 2.2 : 0;
                if (motion.guardGrowlTimer <= 0) {
                  motion.guardGrowlTimer = 2.4;
                  RealAudioEngine.playCreatureCall('carnivore_roar', state.species.lengthMeters, distToPlayer);
                }
                // Never force rival dromaeosaurids to flee wildly on first frame if they are already circling cautiously
                if (distRival < 11.5 && rivalIntruder.species.clade !== 'Dromaeosauridae') {
                  rivalIntruder.fearTimer = Math.max(rivalIntruder.fearTimer ?? 0, 5.5);
                }
              }
            }
          } else {
            const flank = eco!.carcassSystem!.getFlankFeedPosition(carcass, state.position.x, state.position.z);
            const distToFlank = Math.hypot(flank.standX - state.position.x, flank.standZ - state.position.z);

            if (distToFlank > 1.35) {
              state.behavior = 'patrol';
              state.currentAnimation = isDromaeosaur ? 'trot' : 'walk';
              motion.desiredHeading = Math.atan2(flank.standX - state.position.x, flank.standZ - state.position.z);
              motion.feedCycleTimer = 0;
              motion.feedBiteApplied = false;
              targetSpeed = isDromaeosaur ? 4.4 : 2.55;
            } else {
              state.behavior = 'feed';
              state.currentAnimation = 'feed';
              motion.desiredHeading = Math.atan2(flank.ribX - state.position.x, flank.ribZ - state.position.z);
              targetSpeed = 0;

              motion.feedCycleTimer += dt;
              const ct = motion.feedCycleTimer;
              if (ct < 1.4) {
                motion.feedCyclePhase = 'lower_bite';
                motion.feedCycleT = ct / 1.4;
              } else if (ct < 2.7) {
                motion.feedCyclePhase = 'tear_pull';
                motion.feedCycleT = (ct - 1.4) / 1.3;
                if (motion.feedCycleT >= 0.35 && !motion.feedBiteApplied) {
                  if (rig.jawCatchSocket) {
                    rig.jawCatchSocket.getWorldPosition(_mouthWorldScratch);
                  } else {
                    _mouthWorldScratch.set(flank.ribX, flank.ribY, flank.ribZ);
                  }
                  eco!.carcassSystem!.consumeBite(carcass.id, _mouthWorldScratch, state.rotationY);
                  if (isDromaeosaur) {
                    eco!.carcassSystem!.markRaptorScavenged(carcass.id);
                  }
                  motion.feedBiteApplied = true;
                }
              } else if (ct < 4.8) {
                motion.feedCyclePhase = 'chew';
                motion.feedCycleT = (ct - 2.7) / 2.1;
              } else if (ct < 7.2) {
                motion.feedCyclePhase = 'vigilant_scan';
                motion.feedCycleT = (ct - 4.8) / 2.4;
              } else {
                motion.feedCycleTimer = 0;
                motion.feedCyclePhase = 'lower_bite';
                motion.feedCycleT = 0;
                motion.feedBiteApplied = false;
                if (carcass.remainingBites <= 0) {
                  state.carcassId = null;
                }
              }
            }
          }
        } else {
          state.carcassId = null;
          motion.feedCycleTimer = 0;
          motion.feedBiteApplied = false;

          // --- C. Active Aggro Combat Lock (from Hit / Rally / Pack Call) ---
          const aggroCreature = findCreatureById(state.aggroTargetId);
          const fightingPlayer = state.aggroTargetId === 'player';

          if (fightingPlayer || aggroCreature) {
            const tx = fightingPlayer ? playerPos.x : aggroCreature!.position.x;
            const tz = fightingPlayer ? playerPos.z : aggroCreature!.position.z;
            const targetId = fightingPlayer ? 'player' : aggroCreature!.id;
            const dTarget = Math.hypot(tx - state.position.x, tz - state.position.z);
            ignorePlayerObstacle = fightingPlayer;

            const allStates = allCreatures ? allCreatures.map((e) => e.state) : [state];
            const packDir = eco?.herdManager?.getPackFlankDirective(state, targetId, tx, tz, allStates);
            state.combatRole = packDir?.role ?? 'bait_front';

            const biteReach =
              Math.max(3.3, state.species.lengthMeters * 0.36) + (fightingPlayer && eco?.playerInVehicle ? 1.1 : 0);

            if ((state.windupTimer ?? 0) > 0) {
              state.windupTimer = Math.max(0, (state.windupTimer ?? 0) - dt);
              state.behavior = 'fight_back';
              state.currentAnimation = 'threat';
              motion.isWindup = true;
              motion.desiredHeading = Math.atan2(tx - state.position.x, tz - state.position.z);
              targetSpeed = 0.5;
              if (state.windupTimer <= 0) {
                motion.isWindup = false;
                if (dTarget <= biteReach + 1.45) {
                  RealAudioEngine.playCreatureCall('carnivore_roar', state.species.lengthMeters, distToPlayer);
                  eco?.onDustBurst?.(state.position, Math.sin(state.rotationY), Math.cos(state.rotationY), 9, 1.2);
                  const enrageMult = state.isEnraged ? 1.28 : 1.0;
                  if (fightingPlayer) {
                    state.behavior = 'fight_back';
                    state.currentAnimation = 'bite_lunge';
                    state.attackAnimTimer = 0.72;
                    state.attackCooldown = state.isEnraged ? 1.85 : 2.3;
                    state.backUpTimer = 1.25;
                    emitHit('bite_lunge', Math.round((state.species.lengthMeters > 10 ? 34 : 26) * enrageMult), 11.0);
                    targetSpeed = 1.8;
                  } else if (aggroCreature) {
                    strikeCreatureTarget(aggroCreature, 'bite_lunge', Math.round(48 * enrageMult), 10.5, 2.3, 0.72);
                    targetSpeed = 1.6;
                  }
                } else {
                  state.attackCooldown = 1.1;
                }
              }
            } else if (dTarget < 2.45) {
              // Too close (< 2.5m) — step backward cleanly while facing target!
              state.backUpTimer = 1.15;
              state.behavior = 'back_up';
              state.currentAnimation = 'back_up_step';
              motion.isBackingUp = true;
              motion.desiredHeading = Math.atan2(tx - state.position.x, tz - state.position.z);
              targetSpeed = 3.1;
            } else if (dTarget <= biteReach && (state.attackCooldown ?? 0) <= 0) {
              if (state.species.lengthMeters >= 4.0) {
                // ~0.65s telegraphed heavy wind-up so player can dodge or counter-interrupt!
                state.windupTimer = 0.65;
                state.windupType = 'bite_lunge';
                state.behavior = 'fight_back';
                state.currentAnimation = 'threat';
                motion.isWindup = true;
                motion.desiredHeading = Math.atan2(tx - state.position.x, tz - state.position.z);
                RealAudioEngine.playCreatureCall('carnivore_roar', state.species.lengthMeters, distToPlayer);
                targetSpeed = 0.5;
              } else {
                RealAudioEngine.playCreatureCall('carnivore_roar', state.species.lengthMeters, distToPlayer);
                eco?.onDustBurst?.(state.position, Math.sin(state.rotationY), Math.cos(state.rotationY), 9, 1.2);
                if (fightingPlayer) {
                  state.behavior = 'fight_back';
                  state.currentAnimation = 'bite_lunge';
                  state.attackAnimTimer = 0.72;
                  state.attackCooldown = 2.3;
                  state.backUpTimer = 1.25;
                  emitHit('bite_lunge', 22, 10.0);
                  targetSpeed = 1.8;
                } else if (aggroCreature) {
                  motion.desiredHeading = Math.atan2(tx - state.position.x, tz - state.position.z);
                  strikeCreatureTarget(aggroCreature, 'bite_lunge', 44, 10.0, 2.3, 0.72);
                  targetSpeed = 1.6;
                }
              }
            } else if (packDir && packDir.role !== 'bait_front' && dTarget > 7.2) {
              // Pack Flanker circles wide ±65° around target before closing from the blindside!
              const distFlankWp = Math.hypot(packDir.targetX - state.position.x, packDir.targetZ - state.position.z);
              state.behavior = 'flank';
              state.currentAnimation = 'trot';
              if (distFlankWp > 2.8) {
                motion.desiredHeading = Math.atan2(packDir.targetX - state.position.x, packDir.targetZ - state.position.z);
              } else {
                motion.desiredHeading = Math.atan2(tx - state.position.x, tz - state.position.z);
              }
              targetSpeed = state.species.lengthMeters > 10 ? 7.4 : 8.2;
            } else {
              motion.desiredHeading = Math.atan2(tx - state.position.x, tz - state.position.z);
              state.behavior = 'fight_back';
              state.currentAnimation = 'trot';
              targetSpeed = state.species.lengthMeters > 10 ? 7.2 : 7.8;
            }
          } else {
            // --- D. Counterplay: Active Acoustic Lure distracts predators! ---
            let nearestLure: { x: number; z: number; dist: number } | null = null;
            if (eco?.activeLures) {
              for (const l of eco.activeLures) {
                const ld = Math.hypot(l.x - state.position.x, l.z - state.position.z);
                if (ld < 44.0 && (!nearestLure || ld < nearestLure.dist)) {
                  nearestLure = { x: l.x, z: l.z, dist: ld };
                }
              }
            }

            // --- E. Find best hunt target: isolated herbivore prey, Kem Kem fish/theropod rivalry, Cutler micro-reptile/tetrapod, or exposed player ---
            let preyTarget: CreatureState | null = null;
            let bestPreyScore = 44.0;
            const isPermianPredator =
              state.species.id === 'dimetrodon' ||
              state.species.id === 'sphenacodon' ||
              state.species.id === 'eryops';
            const isCarcharo = state.species.id === 'carcharodontosaurus';
            const isStrzeleckiMega = state.species.id === 'strzelecki_megaraptorid';
            const isSouthernRaptor = state.species.id === 'southern_raptor';
            if (allCreatures) {
              for (const entry of allCreatures) {
                const other = entry.state;
                if (other.id === state.id || other.isDead) continue;
                const d = Math.hypot(other.position.x - state.position.x, other.position.z - state.position.z);
                const validTerrestrialPrey =
                  other.species.habitat === 'terrestrial' &&
                  (other.species.diet === 'herbivore' ||
                    (isSouthernRaptor && other.species.id === 'bishops_whitmorei' && !other.isHiddenInBurrow) ||
                    (isPermianPredator &&
                      (other.species.id === 'seymouria' ||
                        (other.species.id === 'halgaito_bolosaurid' && !other.isHiddenInBurrow))));
                const validCutlerRivalry =
                  isCutlerApex &&
                  (other.species.id === 'dimetrodon' || other.species.id === 'sphenacodon') &&
                  other.species.id !== state.species.id &&
                  d < 13.0;
                const validShallowAmp =
                  state.species.id === 'eryops' &&
                  other.species.id === 'diplocaulus' &&
                  d < 22.0;
                const validSpinoRiverPrey =
                  isSpinosaurus &&
                  other.species.id === 'onchopristis' &&
                  d < 42.0;
                const validKemKemRivalry =
                  ((isCarcharo && other.species.id === 'spinosaurus') ||
                    (isSpinosaurus && (other.species.id === 'carcharodontosaurus' || other.species.id === 'aegisuchus')) ||
                    (isStrzeleckiMega && other.species.id === 'victorian_carcharodontosaur')) &&
                  d < 24.0;
                if (
                  !validTerrestrialPrey &&
                  !validShallowAmp &&
                  !validCutlerRivalry &&
                  !validSpinoRiverPrey &&
                  !validKemKemRivalry
                ) {
                  continue;
                }
                if (d > 44.0) continue;
                const penalty =
                  other.behavior === 'defensive_ring'
                    ? 18.0
                    : validSpinoRiverPrey
                      ? -8.0
                      : validKemKemRivalry
                        ? 2.0
                        : validCutlerRivalry
                          ? 4.0
                          : other.isJuvenile
                            ? -6.0
                            : 0.0;
                if (d + penalty < bestPreyScore) {
                  bestPreyScore = d + penalty;
                  preyTarget = other;
                }
              }
            }

            const playerTooFastInVehicle = eco?.playerInVehicle && (eco.playerVehicleSpeedKmh ?? 0) > 34;
            const canSeePlayer =
              distToPlayer < 36.0 &&
              !playerTooFastInVehicle &&
              CollisionSystem.hasLineOfSight(
                state.position.x,
                state.position.z,
                playerPos.x,
                playerPos.z,
                Math.max(1.8, state.species.heightMeters * 0.7),
                eco?.playerInVehicle ? 1.55 : 1.35
              );

            if (nearestLure && (!canSeePlayer || distToPlayer > 14.0)) {
              motion.desiredHeading = Math.atan2(nearestLure.x - state.position.x, nearestLure.z - state.position.z);
              if (nearestLure.dist > 3.8) {
                state.behavior = 'stalk';
                state.currentAnimation = 'stalk';
                targetSpeed = 2.6;
              } else {
                state.behavior = 'idle';
                state.currentAnimation = 'alert';
                targetSpeed = 0;
              }
            } else if (
              canSeePlayer &&
              !(state.isAmbushStalker && state.ambushGoal === 'stalk_prey' && preyTarget) &&
              (!preyTarget || distToPlayer < bestPreyScore - 4.0)
            ) {
              const isPackHunter = state.species.socialStructure === 'pack';
              const dirToPlayer = Math.atan2(playerPos.x - state.position.x, playerPos.z - state.position.z);
              motion.desiredHeading = dirToPlayer;
              ignorePlayerObstacle = true;
              const biteReach = Math.max(3.3, state.species.lengthMeters * 0.34) + (eco?.playerInVehicle ? 1.1 : 0);

              // Lurking Predator Ambush: if spotted early while player holds lit Torch or Weapon, freeze & hiss first!
              let playerLookingAtStalker = false;
              if (state.isAmbushStalker && eco?.playerLookYaw !== undefined && distToPlayer < 26.0) {
                const yawFromPlayer = Math.atan2(state.position.x - playerPos.x, state.position.z - playerPos.z);
                playerLookingAtStalker = Math.abs(shortestAngleDiff(eco.playerLookYaw, yawFromPlayer)) < 0.62;
              }
              if (
                state.isAmbushStalker &&
                playerLookingAtStalker &&
                (eco?.playerTorchLit || eco?.playerArmedWarning) &&
                distToPlayer > 6.5
              ) {
                if ((state.ambushSpotTimer ?? 0) <= 0) {
                  state.ambushSpotTimer = 2.0;
                  RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
                }
                if (distToPlayer < 12.5) {
                  state.fearTimer = Math.max(state.fearTimer ?? 0, 6.0);
                  state.behavior = 'flee';
                  state.currentAnimation = 'trot';
                  motion.desiredHeading = dirToPlayer + Math.PI;
                  targetSpeed = 7.4;
                } else {
                  state.behavior = 'warn_threat';
                  state.currentAnimation = 'crouch_freeze';
                  targetSpeed = 0;
                }
              } else if (state.isAmbushStalker && distToPlayer >= 11.5) {
                // Silent crouched ambush creep behind cover before final pounce!
                state.behavior = 'stalk';
                state.currentAnimation = 'stalk';
                targetSpeed = 2.45;
              } else if (motion.postStrikeFeedTimer > 0 && distToPlayer > 2.6) {
                // Ecological recovery / cautious pacing pause after a hit-and-run strike instead of endless aggro
                state.behavior = 'stalk';
                state.currentAnimation = distToPlayer < 6.5 ? 'back_up_step' : 'alert';
                motion.isBackingUp = distToPlayer < 6.5;
                targetSpeed = distToPlayer < 6.5 ? 2.6 : 0;
              } else if (isAmbushSpecialist && distToPlayer > 11.5 && distToPlayer < 25.0) {
                // Ambush specialists (Beelzebufo, crocs, giant amphibians): lurk motionless in mudbank/shallows until target nears edge!
                state.behavior = 'idle';
                state.currentAnimation = 'idle';
                motion.ambushLurkTimer = 1.5;
                targetSpeed = 0;
              } else if (!state.isAmbushStalker && distToPlayer >= 15.0 && distToPlayer <= 24.5 && motion.threatCooldown <= 0) {
                // Realistic Threat Display at 16–24m (~3.5s) before attacking: face intruder + warning call; back down if intruder retreats!
                if (motion.threatDisplayTimer <= 0) {
                  motion.threatDisplayTimer = 3.5;
                  RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
                } else {
                  motion.threatDisplayTimer = Math.max(0, motion.threatDisplayTimer - dt);
                  if (motion.threatDisplayTimer <= 0.05) {
                    motion.threatCooldown = 14.0;
                  }
                }
                state.behavior = 'warn_threat';
                state.currentAnimation = 'threat';
                targetSpeed = 0;
              } else if (distToPlayer > 24.5) {
                // Intruder retreated safely — stand down and reset threat display
                motion.threatDisplayTimer = 0;
                state.behavior = 'stalk';
                state.currentAnimation = 'stalk';
                targetSpeed = 2.4;
              } else if (distToPlayer < 2.35 && (state.attackCooldown ?? 0) > 0) {
                state.backUpTimer = 1.1;
                state.behavior = 'back_up';
                state.currentAnimation = 'back_up_step';
                motion.isBackingUp = true;
                targetSpeed = 3.0;
              } else if (distToPlayer <= biteReach && (state.attackCooldown ?? 0) <= 0) {
                state.behavior = 'attack';
                state.currentAnimation = 'bite_lunge';
                state.attackAnimTimer = 0.72;
                state.attackCooldown = isPackHunter ? 3.2 : 2.5;
                state.backUpTimer = 1.25;
                motion.postStrikeFeedTimer = isPackHunter ? 3.4 : 2.2;
                motion.packFlankSign = -motion.packFlankSign;
                RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
                eco?.onDustBurst?.(state.position, Math.sin(state.rotationY), Math.cos(state.rotationY), 8, 1.1);
                emitHit('bite_lunge', state.species.lengthMeters > 10 ? 32 : 22, 9.5);
                targetSpeed = 1.6;
              } else if (isPackHunter && distToPlayer >= 7.8 && distToPlayer <= 14.5) {
                // Pack Circling & Flank Hunting (aggressive surge when player is reloading `[R]` or wounded!)
                const rushFlank = !!(eco?.playerIsReloading || eco?.playerWounded);
                const orbitAngle = dirToPlayer + motion.packFlankSign * (rushFlank ? 0.65 : 1.12);
                const orbitDist = rushFlank ? 6.2 : 10.2;
                _aiFlankScratch.set(
                  playerPos.x - Math.sin(orbitAngle) * orbitDist,
                  0,
                  playerPos.z - Math.cos(orbitAngle) * orbitDist
                );
                _aiTargetScratch.set(_aiFlankScratch.x - state.position.x, 0, _aiFlankScratch.z - state.position.z);
                motion.desiredHeading = Math.atan2(_aiTargetScratch.x, _aiTargetScratch.z);
                state.behavior = 'flank';
                state.currentAnimation = 'trot';
                targetSpeed = rushFlank ? 8.4 : 6.8;
              } else if (distToPlayer < 15.0) {
                if (state.behavior !== 'ambush_sprint') {
                  RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
                }
                state.behavior = 'ambush_sprint';
                state.currentAnimation = 'trot';
                targetSpeed = (state.species.lengthMeters > 10 ? 7.2 : 7.8) * (state.isEnraged ? 1.15 : 1.0);
              } else {
                state.behavior = 'stalk';
                state.currentAnimation = 'stalk';
                targetSpeed = 2.65;
              }
            } else if (preyTarget) {
              const pd = Math.hypot(preyTarget.position.x - state.position.x, preyTarget.position.z - state.position.z);
              const allStates = allCreatures ? allCreatures.map((e) => e.state) : [state];
              const packDir = eco?.herdManager?.getPackFlankDirective(
                state,
                preyTarget.id,
                preyTarget.position.x,
                preyTarget.position.z,
                allStates
              );
              state.combatRole = packDir?.role ?? 'bait_front';

              if (preyTarget.behavior === 'defensive_ring' && pd < 10.5 && isOutnumberedByHorns) {
                motion.combatRetreatPhaseTimer = 2.2;
                state.behavior = 'defensive_retreat';
                state.currentAnimation = 'threat';
                targetSpeed = 0;
              } else if (pd < 2.35 && (state.attackCooldown ?? 0) > 0) {
                motion.desiredHeading = Math.atan2(
                  preyTarget.position.x - state.position.x,
                  preyTarget.position.z - state.position.z
                );
                state.backUpTimer = 1.1;
                state.behavior = 'back_up';
                state.currentAnimation = 'back_up_step';
                motion.isBackingUp = true;
                targetSpeed = 2.9;
              } else if (pd <= Math.max(3.2, state.species.lengthMeters * 0.36) && (state.attackCooldown ?? 0) <= 0) {
                motion.desiredHeading = Math.atan2(
                  preyTarget.position.x - state.position.x,
                  preyTarget.position.z - state.position.z
                );
                RealAudioEngine.playCreatureCall('carnivore_roar', state.species.lengthMeters, distToPlayer);
                eco?.onDustBurst?.(state.position, Math.sin(state.rotationY), Math.cos(state.rotationY), 8, 1.1);
                strikeCreatureTarget(preyTarget, 'bite_lunge', 44, 9.5, 2.3, 0.74);
                targetSpeed = 1.0;
              } else if (packDir && packDir.role !== 'bait_front' && pd > 7.2) {
                state.behavior = 'flank';
                state.currentAnimation = 'trot';
                motion.desiredHeading = Math.atan2(
                  packDir.targetX - state.position.x,
                  packDir.targetZ - state.position.z
                );
                targetSpeed = 7.4;
              } else if (pd < 16.0) {
                motion.desiredHeading = Math.atan2(
                  preyTarget.position.x - state.position.x,
                  preyTarget.position.z - state.position.z
                );
                state.behavior = 'ambush_sprint';
                state.currentAnimation =
                  (state.species.id === 'dimetrodon' ||
                    state.species.id === 'sphenacodon' ||
                    state.species.id === 'arizonasaurus') &&
                  pd > 10.5 &&
                  Math.sin(motion.glanceClock * 3.0) > 0.35
                    ? 'threat_display'
                    : 'trot';
                targetSpeed = state.species.id === 'dimetrodon' ? 6.4 : state.species.id === 'sphenacodon' ? 6.9 : 7.2;
              } else {
                motion.desiredHeading = Math.atan2(
                  preyTarget.position.x - state.position.x,
                  preyTarget.position.z - state.position.z
                );
                state.behavior = 'stalk';
                state.currentAnimation = 'stalk';
                targetSpeed = 2.55;
              }
            } else {
              // Permian/Triassic Morning Solar Basking (`sun_bask`) for Dimetrodon, Sphenacodon, Arizonasaurus & Eryops
              const todH = eco?.timeOfDayHours ?? 8.5;
              const isMorningSunWindow = todH >= 6.0 && todH <= 10.6 && !eco?.isHeavyStorm;
              const isPermianBasker =
                state.species.id === 'dimetrodon' ||
                state.species.id === 'sphenacodon' ||
                state.species.id === 'arizonasaurus' ||
                state.species.id === 'eryops';
              const curTerr = isPermianBasker ? RealTerrainDEM.sampleTerrain(state.position.x, state.position.z) : null;
              const localBaskWaterY = isPermianBasker
                ? AquaticBoundaryAI.getEffectiveWaterLevelAt(state.position.x, state.position.z)
                : WATER_LEVEL;
              const goodBaskSpot =
                !!curTerr &&
                curTerr.slope < 0.19 &&
                curTerr.y > localBaskWaterY + 0.6 &&
                (state.species.id !== 'eryops' || curTerr.distanceToRiver < 16.0);

              if (isPermianBasker && isMorningSunWindow && goodBaskSpot && motion.sunBaskCooldown <= 0 && distToPlayer > 12.0) {
                if (motion.sunBaskTimer <= 0 && state.behavior !== 'sun_bask') {
                  motion.sunBaskTimer = 13.0 + Math.random() * 8.0;
                }
                if (motion.sunBaskTimer > 0) {
                  state.behavior = 'sun_bask';
                  state.currentAnimation = 'sun_bask';
                  const sunYaw = Math.atan2(AssetCache.sunDirectionUniform.value.x, AssetCache.sunDirectionUniform.value.z);
                  motion.desiredHeading = sunYaw + Math.PI * 0.5; // Orient broadside to morning sun!
                  targetSpeed = 0;
                  if (motion.sunBaskTimer <= 0.1) {
                    motion.sunBaskCooldown = 32.0 + Math.random() * 16.0;
                  }
                }
              } else {
                if (state.behavior === 'sun_bask') {
                  motion.sunBaskCooldown = 24.0;
                }
                const packDir = eco?.herdDirective;
                if (packDir && packDir.mode === 'graze') {
                  const dxPack = packDir.targetX - state.position.x;
                  const dzPack = packDir.targetZ - state.position.z;
                  const distPack = Math.hypot(dxPack, dzPack);
                  if (distPack > 4.2) {
                    state.behavior = 'patrol';
                    state.currentAnimation = 'walk';
                    motion.desiredHeading = Math.atan2(dxPack, dzPack);
                    targetSpeed =
                      (state.species.id === 'eryops'
                        ? 1.95
                        : state.species.lengthMeters >= 7.5
                          ? 2.75
                          : 2.85) * (packDir.speedScale || 1.0);
                  } else {
                    if (state.stateTimer <= 0) {
                      state.stateTimer = 4.0 + Math.random() * 4.5;
                      state.behavior = state.behavior === 'idle' ? 'patrol' : 'idle';
                      if (Math.random() < 0.14) {
                        RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
                      }
                    }
                    targetSpeed = state.behavior === 'patrol' ? 1.25 : 0;
                    state.currentAnimation = targetSpeed > 0.1 ? 'walk' : 'idle';
                  }
                } else {
                  if (motion.hasRoamWaypoint) {
                    const rwDist = Math.hypot(motion.roamWaypointX - state.position.x, motion.roamWaypointZ - state.position.z);
                    if (rwDist < 7.5 || motion.roamCommitTimer <= 0) {
                      motion.hasRoamWaypoint = false;
                      state.behavior = 'idle';
                      state.currentAnimation = 'idle';
                      state.stateTimer = 3.5 + Math.random() * 4.5;
                    } else {
                      state.behavior = 'patrol';
                      state.currentAnimation = 'walk';
                      motion.desiredHeading = Math.atan2(
                        motion.roamWaypointX - state.position.x,
                        motion.roamWaypointZ - state.position.z
                      );
                    }
                  } else if (state.stateTimer <= 0) {
                    const patrolCfg = getCladePatrolProfile(state.species);
                    if (state.behavior === 'idle' || state.behavior === 'sun_bask' || Math.random() < 0.72) {
                      state.behavior = 'patrol';
                      state.currentAnimation = 'walk';
                      commitNextRoamWaypoint(state, motion, eco, nowSec, 'terrestrial');
                      state.stateTimer = patrolCfg.holdMin + Math.random() * (patrolCfg.holdMax - patrolCfg.holdMin);
                    } else {
                      state.behavior = 'idle';
                      state.currentAnimation = 'idle';
                      state.stateTimer = 4.0 + Math.random() * 4.5;
                    }
                    if (Math.random() < 0.16) {
                      RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
                    }
                  }
                  if (state.behavior === 'patrol') {
                    targetSpeed = state.species.id === 'eryops' ? 1.85 : state.species.lengthMeters >= 7.5 ? 2.65 : 2.55;
                    state.currentAnimation = 'walk';
                  } else {
                    targetSpeed = 0;
                  }
                }
              }
            }
          }
        }
      }
    } else if (isHerbivore) {
      // =========================================================================
      // 1B. HERBIVORE TACTICAL COMBAT AI (Never ignore hits, Herd Rally, Tail Pivot, Cornered Stomp)
      // =========================================================================
      const directive = eco?.herdDirective;

      const bondedNest =
        !state.isJuvenile && state.nestId ? eco?.herdManager?.nests.get(state.nestId) ?? null : null;
      const colonyNestNearPlayer =
        !state.isJuvenile
          ? eco?.herdManager?.findNearbyColonyNest(state.herdId, playerPos.x, playerPos.z, 12.0) ?? null
          : null;
      const activeThreatenedNest =
        bondedNest && Math.hypot(bondedNest.x - playerPos.x, bondedNest.z - playerPos.z) < 12.0
          ? bondedNest
          : colonyNestNearPlayer;
      const playerNearNest = activeThreatenedNest !== null;

      let nestPredatorIntruder: CreatureState | null = null;
      if (!state.isJuvenile && bondedNest && allCreatures) {
        let bestPredD = 12.5;
        for (const entry of allCreatures) {
          const other = entry.state;
          if (!other.isDead && other.species.diet === 'carnivore' && other.species.habitat === 'terrestrial') {
            const pd = Math.hypot(other.position.x - bondedNest.x, other.position.z - bondedNest.z);
            if (pd < bestPredD) {
              bestPredD = pd;
              nestPredatorIntruder = other;
            }
          }
        }
      }

      let playerNearJuvenile = false;
      if (!state.isJuvenile && state.herdId && allCreatures) {
        for (const entry of allCreatures) {
          const other = entry.state;
          if (other.isJuvenile && !other.isDead && other.herdId === state.herdId) {
            if (Math.hypot(other.position.x - playerPos.x, other.position.z - playerPos.z) < 8.5) {
              playerNearJuvenile = true;
              break;
            }
          }
        }
      }

      const isArthropleurid = state.species.rigTemplate === 'arthropleurid';
      const isPachy = state.species.rigTemplate === 'pachycephalosaur';
      const isShoulderGore = state.species.id === 'borealopelta' || state.species.id === 'acantholipan' || state.species.id === 'acanthopholis';
      const isIguanodontian = state.species.rigTemplate === 'iguanodontian';
      const isMammoth = state.species.rigTemplate === 'proboscidean_mammoth';
      const isBovid = state.species.rigTemplate === 'bovid_horned';
      const isWhipTailSauropod = state.species.rigTemplate === 'diplodocid_whiptail';
      const isColossalSauropod =
        state.species.rigTemplate === 'mamenchisaur' ||
        state.species.rigTemplate === 'diplodocid_whiptail' ||
        state.species.rigTemplate === 'sauropod';
      const isTerritorialClade =
        state.species.rigTemplate === 'ceratopsian' ||
        state.species.rigTemplate === 'thyreophoran' ||
        isIguanodontian ||
        isPachy ||
        isMammoth ||
        isBovid ||
        isColossalSauropod ||
        state.species.id === 'edaphosaurus' ||
        state.species.id === 'diadectes';
      const isArmoredTailFighter = state.species.rigTemplate === 'thyreophoran' || isWhipTailSauropod;
      const isCeratopsian = state.species.rigTemplate === 'ceratopsian' || isBovid;

      const isAcantholipanHunker =
        state.species.id === 'acantholipan' &&
        !state.aggroTargetId &&
        !state.isJuvenile;

      if (isArthropleurid) {
        let nearThreat = isPlayerSprinting && distToPlayer < 6.5;
        if (!nearThreat && allCreatures) {
          for (let i = 0; i < allCreatures.length; i++) {
            const other = allCreatures[i].state;
            if (!other.isDead && other.species.diet === 'carnivore' && other.species.habitat === 'terrestrial') {
              if (Math.hypot(other.position.x - state.position.x, other.position.z - state.position.z) < 9.5) {
                nearThreat = true;
                break;
              }
            }
          }
        }
        if (nearThreat && state.behavior !== 'curl_defense') {
          state.behavior = 'curl_defense';
          state.currentAnimation = 'curl_defense';
          state.stateTimer = 4.5;
        }
        if (state.behavior === 'curl_defense' && state.stateTimer > 0) {
          state.currentAnimation = 'curl_defense';
          targetSpeed = 0;
        } else {
          if (state.stateTimer <= 0) {
            state.stateTimer = 5.5 + Math.random() * 6.5;
            if (state.behavior === 'graze' || state.behavior === 'idle' || state.behavior === 'curl_defense') {
              state.behavior = 'patrol';
              state.currentAnimation = 'walk';
              motion.desiredHeading = state.rotationY + (Math.random() - 0.5) * 1.4;
            } else {
              state.behavior = 'graze';
              state.currentAnimation = Math.random() < 0.6 ? 'graze' : 'idle';
            }
          }
          targetSpeed = state.behavior === 'patrol' ? 1.45 : 0;
          if (targetSpeed > 0) state.currentAnimation = 'walk';
        }
      } else if (isAcantholipanHunker && ((isPlayerSprinting && distToPlayer < 9.5 && distToPlayer > 5.0) || state.behavior === 'curl_defense') && state.stateTimer > 0) {
        if (state.behavior !== 'curl_defense') {
          state.behavior = 'curl_defense';
          state.stateTimer = 3.2;
        }
        state.currentAnimation = 'curl_defense';
        targetSpeed = 0;
      } else {
      // Check 35m distress rally for adult ceratopsians, armored herbivores, pachycephalosaurs & Permian Edaphosaurus/Diadectes herds!
      const distressRally =
        !state.isJuvenile && !state.aggroTargetId && isTerritorialClade
          ? eco?.herdManager?.getActiveDistressRally(state, 35.0) ?? null
          : null;
      if (distressRally) {
        state.aggroTargetId = distressRally.attackerId;
        state.aggroTimer = 11.0;
      }

      const aggroCreature = findCreatureById(state.aggroTargetId);
      const fightingPlayer = state.aggroTargetId === 'player';

      const territorialAggro =
        !state.isJuvenile &&
        (playerNearNest ||
          playerNearJuvenile ||
          (isTerritorialClade && state.species.id !== 'abydosaurus' && distToPlayer < 23.0));

      if ((state.attackAnimTimer ?? 0) > 0) {
        state.behavior = 'fight_back';
        ignorePlayerObstacle = true;
        targetSpeed =
          state.currentAnimation === 'horn_thrust' ||
          state.currentAnimation === 'tusk_toss' ||
          state.currentAnimation === 'dome_ram' ||
          state.currentAnimation === 'shoulder_gore' ||
          state.currentAnimation === 'charge'
            ? 5.6
            : 0.4;
      } else if ((state.backUpTimer ?? 0) > 0 && !state.isJuvenile) {
        const tx = aggroCreature ? aggroCreature.position.x : playerPos.x;
        const tz = aggroCreature ? aggroCreature.position.z : playerPos.z;
        const distThreat = Math.hypot(tx - state.position.x, tz - state.position.z);
        const dirToThreat = Math.atan2(tx - state.position.x, tz - state.position.z);

        if (isArmoredTailFighter && !isShoulderGore) {
          // Tail-weapon pivot: keep tail aimed directly toward attacker while shuffling away slightly!
          motion.desiredHeading = dirToThreat + Math.PI;
          state.behavior = 'back_up';
          state.currentAnimation = 'walk';
          targetSpeed = distThreat < 4.5 ? 2.6 : 0;
          if (distThreat >= 4.5) state.backUpTimer = 0;
        } else {
          motion.desiredHeading = dirToThreat;
          state.behavior = 'back_up';
          state.currentAnimation = 'back_up_step';
          motion.isBackingUp = true;
          ignorePlayerObstacle = true;
          targetSpeed = distThreat < 5.0 ? 2.8 : 0;
          if (distThreat >= 5.0) state.backUpTimer = 0;
        }
      } else if ((fightingPlayer || aggroCreature) && !state.isJuvenile) {
        // Active Combat Counter-Attack (`fight_back` / `rally_backup`)!
        const tx = fightingPlayer ? playerPos.x : aggroCreature!.position.x;
        const tz = fightingPlayer ? playerPos.z : aggroCreature!.position.z;
        const dTarget = Math.hypot(tx - state.position.x, tz - state.position.z);
        const dirToThreat = Math.atan2(tx - state.position.x, tz - state.position.z);
        const strikeReach =
          Math.max(3.5, state.species.lengthMeters * 0.44) + (fightingPlayer && eco?.playerInVehicle ? 1.0 : 0);
        ignorePlayerObstacle = fightingPlayer;

        // Peaceful Hadrosaurs (Parasaurolophus, Edmontosaurus, Corythosaurus): flee first unless cornered or protecting nest/juvenile!
        if (!isTerritorialClade && !playerNearNest && !playerNearJuvenile) {
          const awayAngle = dirToThreat + Math.PI;
          const probeBack = this.evaluateWalkability(
            state.position.x + Math.sin(awayAngle) * 5.2,
            state.position.z + Math.cos(awayAngle) * 5.2,
            state.position.y,
            5.2,
            false
          );
          const blockedBehind =
            !probeBack.walkable ||
            CollisionSystem.isSpotOverlappingStatic(
              state.position.x + Math.sin(awayAngle) * 4.0,
              state.position.z + Math.cos(awayAngle) * 4.0,
              1.6
            );
          if (blockedBehind) {
            state.corneredTimer = Math.max(state.corneredTimer ?? 0, 5.0);
          }

          if ((state.corneredTimer ?? 0) > 0 && dTarget < 9.0) {
            // Cornered! Turn around, rear up, and deliver heavy foreleg stomp/kick!
            motion.desiredHeading = dirToThreat;
            if (dTarget <= strikeReach + 0.8 && (state.attackCooldown ?? 0) <= 0) {
              RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
              eco?.onDustBurst?.(state.position, Math.sin(dirToThreat), Math.cos(dirToThreat), 12, 1.5);
              if (fightingPlayer) {
                state.behavior = 'fight_back';
                state.currentAnimation = 'rear_stomp';
                state.attackAnimTimer = 0.85;
                state.attackCooldown = 2.6;
                state.backUpTimer = 0.85;
                emitHit('rear_stomp', 20, 14.0);
              } else if (aggroCreature) {
                strikeCreatureTarget(aggroCreature, 'rear_stomp', 32, 14.0, 2.6, 0.85);
              }
              targetSpeed = 0.6;
            } else {
              state.behavior = 'fight_back';
              state.currentAnimation = 'charge';
              targetSpeed = 6.2;
            }
          } else {
            // Flee first away from attacker
            state.behavior = 'flee';
            state.currentAnimation = 'trot';
            motion.desiredHeading = awayAngle;
            targetSpeed = 6.4;
          }
        } else if (isShoulderGore) {
          // Borealopelta: aggressive frontal shoulder-spike gore unless threat is directly behind!
          const frontDiff = Math.abs(shortestAngleDiff(state.rotationY, dirToThreat));
          if (frontDiff >= 1.45 && dTarget <= strikeReach + 1.2 && (state.attackCooldown ?? 0) <= 0) {
            motion.desiredHeading = dirToThreat + Math.PI;
            RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
            eco?.onDustBurst?.(state.position, -Math.sin(state.rotationY), -Math.cos(state.rotationY), 10, 1.4);
            if (fightingPlayer) {
              state.behavior = 'fight_back';
              state.currentAnimation = 'tail_whip';
              state.attackAnimTimer = 0.80;
              state.attackCooldown = 2.6;
              state.backUpTimer = 0.95;
              emitHit('tail_whip', 22, 13.0);
            } else if (aggroCreature) {
              strikeCreatureTarget(aggroCreature, 'tail_whip', 38, 13.0, 2.6, 0.80);
            }
            targetSpeed = 0.4;
          } else {
            motion.desiredHeading = dirToThreat;
            if (dTarget < 2.1 && (state.attackCooldown ?? 0) > 0) {
              state.backUpTimer = 1.05;
              state.behavior = 'back_up';
              state.currentAnimation = 'back_up_step';
              motion.isBackingUp = true;
              targetSpeed = 2.6;
            } else if (dTarget <= strikeReach + 0.5 && (state.attackCooldown ?? 0) <= 0) {
              RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
              eco?.onDustBurst?.(state.position, Math.sin(dirToThreat), Math.cos(dirToThreat), 12, 1.5);
              if (fightingPlayer) {
                state.behavior = 'fight_back';
                state.currentAnimation = 'shoulder_gore';
                state.attackAnimTimer = 0.78;
                state.attackCooldown = 2.5;
                state.backUpTimer = 1.1;
                emitHit('shoulder_gore', 30, 16.5);
              } else if (aggroCreature) {
                strikeCreatureTarget(aggroCreature, 'shoulder_gore', 50, 16.5, 2.5, 0.78);
              }
              targetSpeed = 1.2;
            } else {
              state.behavior = distressRally ? 'rally_backup' : 'fight_back';
              state.currentAnimation = 'charge';
              targetSpeed = 5.4;
            }
          }
        } else if (isArmoredTailFighter) {
          // Euoplocephalus / Ankylosaurus / Stegosaurus: turn body sideways/backward so tail club/thagomizer aims at attacker!
          motion.desiredHeading = dirToThreat + Math.PI;
          const tailAlignedDiff = Math.abs(shortestAngleDiff(state.rotationY, dirToThreat + Math.PI));

          if (dTarget < 2.2 && (state.attackCooldown ?? 0) > 0) {
            state.backUpTimer = 0.9;
            state.behavior = 'back_up';
            state.currentAnimation = 'walk';
            targetSpeed = 2.6;
          } else if (dTarget <= strikeReach + 1.4 && tailAlignedDiff < 1.15 && (state.attackCooldown ?? 0) <= 0) {
            RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
            eco?.onDustBurst?.(state.position, -Math.sin(state.rotationY), -Math.cos(state.rotationY), 12, 1.6);
            if (fightingPlayer) {
              state.behavior = 'fight_back';
              state.currentAnimation = 'tail_whip';
              state.attackAnimTimer = 0.85;
              state.attackCooldown = 2.6;
              state.backUpTimer = 1.05;
              emitHit('tail_whip', 28, 15.0);
            } else if (aggroCreature) {
              strikeCreatureTarget(aggroCreature, 'tail_whip', 48, 15.0, 2.6, 0.85);
            }
            targetSpeed = 0.4;
          } else {
            state.behavior = distressRally ? 'rally_backup' : 'fight_back';
            state.currentAnimation = 'walk';
            targetSpeed = dTarget > strikeReach + 1.0 ? 3.2 : 0.8;
          }
        } else {
          // Ceratopsians, Pachycephalosaurs & Nest-Defending Adults: Aggressive Counter-Charging Line!
          motion.desiredHeading = dirToThreat;
          if (dTarget < 2.35 && (state.attackCooldown ?? 0) > 0) {
            state.backUpTimer = 1.2;
            state.behavior = 'back_up';
            state.currentAnimation = 'back_up_step';
            motion.isBackingUp = true;
            targetSpeed = 2.9;
          } else if (dTarget <= strikeReach && (state.attackCooldown ?? 0) <= 0) {
            const attackAnim = isIguanodontian
              ? 'thumb_spike_slash'
              : isMammoth
                ? 'tusk_toss'
                : isPachy
                  ? 'dome_ram'
                  : isCeratopsian
                    ? 'horn_thrust'
                    : 'rear_stomp';
            const hitType = isIguanodontian
              ? 'thumb_spike_slash'
              : isMammoth
                ? 'tusk_toss'
                : isPachy
                  ? 'dome_ram'
                  : isCeratopsian
                    ? 'horn_thrust'
                    : 'rear_stomp';
            RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
            eco?.onDustBurst?.(state.position, Math.sin(dirToThreat), Math.cos(dirToThreat), isMammoth ? 18 : 12, isMammoth ? 2.1 : 1.5);
            if (fightingPlayer) {
              state.behavior = 'fight_back';
              state.currentAnimation = attackAnim;
              state.attackAnimTimer = isMammoth ? 0.85 : isIguanodontian ? 0.78 : 0.72;
              state.attackCooldown = 2.5;
              state.backUpTimer = 1.25;
              emitHit(
                hitType,
                isMammoth ? 34 : isIguanodontian ? 28 : isPachy ? 22 : isCeratopsian ? 26 : 20,
                isMammoth ? 19.5 : isPachy ? 18.0 : isIguanodontian ? 15.5 : 14.5
              );
            } else if (aggroCreature) {
              strikeCreatureTarget(
                aggroCreature,
                attackAnim,
                isMammoth ? 64 : isIguanodontian ? 48 : isPachy ? 34 : isCeratopsian ? 46 : 30,
                isMammoth ? 19.5 : isPachy ? 18.0 : isIguanodontian ? 15.5 : 14.5,
                2.5,
                isMammoth ? 0.85 : isIguanodontian ? 0.78 : 0.72
              );
            }
            targetSpeed = 1.4;
          } else {
            state.behavior = distressRally ? 'rally_backup' : 'fight_back';
            state.currentAnimation = isIguanodontian ? 'trot' : isMammoth ? 'tusk_toss' : isPachy ? 'dome_ram' : 'horn_thrust';
            targetSpeed = isIguanodontian ? 6.8 : isMammoth ? 6.4 : isPachy ? 7.4 : 7.6;
          }
        }
      } else if (nestPredatorIntruder && bondedNest) {
        const predDist = Math.hypot(
          nestPredatorIntruder.position.x - state.position.x,
          nestPredatorIntruder.position.z - state.position.z
        );
        const dirToPred = Math.atan2(
          nestPredatorIntruder.position.x - state.position.x,
          nestPredatorIntruder.position.z - state.position.z
        );
        motion.desiredHeading = isArmoredTailFighter ? dirToPred + Math.PI : dirToPred;
        if (predDist < 7.0) {
          state.behavior = 'fight_back';
          state.currentAnimation = isCeratopsian
            ? 'horn_thrust'
            : isArmoredTailFighter
              ? 'tail_whip'
              : 'rear_stomp';
          targetSpeed = isCeratopsian ? 6.8 : 2.6;
          if (predDist < 4.5 && (state.attackCooldown ?? 0) <= 0) {
            strikeCreatureTarget(
              nestPredatorIntruder,
              state.currentAnimation,
              isCeratopsian ? 44 : 34,
              14.0,
              2.5,
              0.75
            );
            nestPredatorIntruder.fearTimer = Math.max(nestPredatorIntruder.fearTimer ?? 0, 4.5);
            RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
          }
        } else {
          state.behavior = 'warn_threat';
          state.currentAnimation = 'threat';
          targetSpeed = 0;
          if (Math.random() < 0.02) {
            RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
          }
        }
      } else if (directive && (directive.mode === 'defensive_ring' || directive.mode === 'alarm_flee')) {
        state.warningTimer = 0;
        if (directive.mode === 'defensive_ring') {
          const slotDist = Math.hypot(directive.targetX - state.position.x, directive.targetZ - state.position.z);
          state.behavior = 'defensive_ring';
          if (slotDist > 2.2) {
            motion.desiredHeading = Math.atan2(directive.targetX - state.position.x, directive.targetZ - state.position.z);
            state.currentAnimation = 'trot';
            targetSpeed = 4.6;
          } else {
            motion.desiredHeading = Math.atan2(
              (directive.faceX ?? playerPos.x) - state.position.x,
              (directive.faceZ ?? playerPos.z) - state.position.z
            );
            state.currentAnimation = 'threat';
            targetSpeed = 0;
            if (Math.random() < 0.015) {
              RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
            }
          }
        } else {
          state.behavior = 'flee';
          state.currentAnimation = 'trot';
          motion.desiredHeading = Math.atan2(directive.targetX - state.position.x, directive.targetZ - state.position.z);
          targetSpeed = 5.6 * directive.speedScale;
        }
      } else if (territorialAggro && distToPlayer < 23.5) {
        const distPlayerToNest = activeThreatenedNest
          ? Math.hypot(activeThreatenedNest.x - playerPos.x, activeThreatenedNest.z - playerPos.z)
          : Infinity;
        const urgentIntrusion =
          (playerNearNest && distPlayerToNest < 7.2) ||
          (playerNearJuvenile && distToPlayer < 6.5) ||
          distToPlayer < 9.2;

        if ((state.warningTimer ?? 0) <= 0 && !urgentIntrusion) {
          state.warningTimer = 3.5;
          RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
        }

        if ((state.warningTimer ?? 0) > 0 && !urgentIntrusion) {
          state.warningTimer = Math.max(0.01, (state.warningTimer ?? 0) - dt);
          if ((state.warningTimer ?? 0) > 0.05 || distToPlayer >= 15.5) {
            state.behavior = 'warn_threat';
            state.currentAnimation = 'threat';
            // Armored tail fighters orient spiked/clubbed tails toward intruder; horned/ceratopsian herbivores face head-on!
            const threatHeading = Math.atan2(playerPos.x - state.position.x, playerPos.z - state.position.z);
            motion.desiredHeading = isArmoredTailFighter && !isShoulderGore ? threatHeading + Math.PI : threatHeading;
            targetSpeed = 0;
          } else {
            state.warningTimer = -1;
          }
        }

        if (urgentIntrusion || (state.warningTimer ?? 0) < 0) {
          ignorePlayerObstacle = true;
          const dirToPlayer = Math.atan2(playerPos.x - state.position.x, playerPos.z - state.position.z);
          const strikeReach = Math.max(3.4, state.species.lengthMeters * 0.42);

          if (isCeratopsian || isPachy) {
            if (distToPlayer < 2.35 && (state.attackCooldown ?? 0) > 0) {
              state.backUpTimer = 1.15;
              state.behavior = 'back_up';
              state.currentAnimation = 'back_up_step';
              motion.isBackingUp = true;
              motion.desiredHeading = dirToPlayer;
              targetSpeed = 2.9;
            } else {
              const pachyAnim = isPachy ? 'dome_ram' : 'horn_thrust';
              state.behavior = 'attack';
              state.currentAnimation = pachyAnim;
              motion.desiredHeading = dirToPlayer;
              targetSpeed = isPachy ? 7.4 : 7.6;
              if (distToPlayer <= strikeReach && (state.attackCooldown ?? 0) <= 0) {
                state.attackAnimTimer = 0.68;
                state.attackCooldown = 2.6;
                state.backUpTimer = 1.25;
                RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
                eco?.onDustBurst?.(state.position, Math.sin(dirToPlayer), Math.cos(dirToPlayer), 11, 1.4);
                emitHit(pachyAnim, isPachy ? 22 : 24, isPachy ? 18.0 : 13.5);
              }
            }
          } else if (isShoulderGore) {
            motion.desiredHeading = dirToPlayer;
            if (distToPlayer <= strikeReach + 0.45 && (state.attackCooldown ?? 0) <= 0) {
              state.behavior = 'attack';
              state.currentAnimation = 'shoulder_gore';
              state.attackAnimTimer = 0.78;
              state.attackCooldown = 2.5;
              state.backUpTimer = 1.05;
              RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
              eco?.onDustBurst?.(state.position, Math.sin(dirToPlayer), Math.cos(dirToPlayer), 11, 1.4);
              emitHit('shoulder_gore', 28, 16.5);
              targetSpeed = 1.0;
            } else {
              state.behavior = 'attack';
              state.currentAnimation = 'charge';
              targetSpeed = 5.4;
            }
          } else if (isArmoredTailFighter) {
            motion.desiredHeading = dirToPlayer + Math.PI;
            const tailAligned = Math.abs(shortestAngleDiff(state.rotationY, dirToPlayer + Math.PI)) < 1.15;
            if (distToPlayer <= strikeReach + 1.2 && tailAligned && (state.attackCooldown ?? 0) <= 0) {
              state.behavior = 'attack';
              state.currentAnimation = 'tail_whip';
              state.attackAnimTimer = 0.85;
              state.attackCooldown = 2.6;
              state.backUpTimer = 1.05;
              RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
              eco?.onDustBurst?.(state.position, -Math.sin(state.rotationY), -Math.cos(state.rotationY), 11, 1.5);
              emitHit('tail_whip', 26, 14.5);
              targetSpeed = 0.4;
            } else {
              state.behavior = 'warn_threat';
              state.currentAnimation = 'walk';
              targetSpeed = 3.0;
            }
          } else {
            if (playerNearNest || playerNearJuvenile) {
              if (distToPlayer <= strikeReach + 0.8) {
                state.behavior = 'attack';
                state.currentAnimation = 'rear_stomp';
                motion.desiredHeading = dirToPlayer;
                if ((state.attackCooldown ?? 0) <= 0) {
                  state.attackAnimTimer = 0.82;
                  state.attackCooldown = 2.6;
                  state.backUpTimer = 0.9;
                  RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
                  eco?.onDustBurst?.(state.position, Math.sin(dirToPlayer), Math.cos(dirToPlayer), 10, 1.3);
                  emitHit('rear_stomp', 20, 12.0);
                }
                targetSpeed = 0.6;
              } else {
                state.behavior = 'attack';
                state.currentAnimation = 'charge';
                motion.desiredHeading = dirToPlayer;
                targetSpeed = 6.2;
              }
            } else {
              state.behavior = 'flee';
              state.currentAnimation = 'trot';
              motion.desiredHeading = dirToPlayer + Math.PI;
              targetSpeed = 5.8;
            }
          }
        }
      } else {
        if ((state.warningTimer ?? 0) !== 0 && distToPlayer > 23.0) {
          state.warningTimer = 0;
        }

        const isSmallOrnithopod =
          state.species.clade === 'Elasmaria' ||
          (state.species.rigTemplate === 'ornithopod' && state.species.lengthMeters <= 3.5);
        if (
          !isTerritorialClade &&
          !isColossalSauropod &&
          ((isPlayerSprinting && distToPlayer < 16.5) || (isSmallOrnithopod && distToPlayer < 12.0)) &&
          !playerNearNest
        ) {
          // Cohesive Group Escape: alert nearby herd-mates so small ornithopods bolt together into ferns!
          if (state.herdId && allCreatures) {
            for (let hi = 0; hi < allCreatures.length; hi++) {
              const mate = allCreatures[hi].state;
              if (mate.id !== state.id && !mate.isDead && mate.herdId === state.herdId) {
                mate.fearTimer = Math.max(mate.fearTimer ?? 0, 4.5);
              }
            }
          }
          state.behavior = 'flee';
          state.currentAnimation = 'trot';
          const awayHeading = Math.atan2(state.position.x - playerPos.x, state.position.z - playerPos.z);
          const fernCover = isSmallOrnithopod
            ? FloraLifecycleSystem.findNearestUndergrowthCover(
                state.position.x + Math.sin(awayHeading) * 16,
                state.position.z + Math.cos(awayHeading) * 16,
                22
              )
            : null;
          motion.desiredHeading = fernCover
            ? Math.atan2(fernCover.x - state.position.x, fernCover.z - state.position.z)
            : awayHeading;
          targetSpeed = isSmallOrnithopod ? 6.4 : 5.4;
        } else {
          let lurePull: { x: number; z: number; dist: number } | null = null;
          if (eco?.activeLures && (!directive || directive.mode === 'graze')) {
            for (const l of eco.activeLures) {
              const ld = Math.hypot(l.x - state.position.x, l.z - state.position.z);
              if (ld < 45.0 && (!lurePull || ld < lurePull.dist)) {
                lurePull = { x: l.x, z: l.z, dist: ld };
              }
            }
          }

          if (lurePull && lurePull.dist > 5.0) {
            state.behavior = 'herd';
            state.currentAnimation = 'walk';
            motion.desiredHeading = Math.atan2(lurePull.x - state.position.x, lurePull.z - state.position.z);
            targetSpeed = 2.15;
          } else if (directive) {
            const distTgt = Math.hypot(directive.targetX - state.position.x, directive.targetZ - state.position.z);

            if (directive.mode === 'lookout_scan') {
              // Documentary Herd Lookout Sentinel: elevated vigilant scan around clearing!
              state.behavior = 'warn_threat';
              state.documentaryState = 'lookout_scan';
              motion.documentaryState = 'lookout_scan';
              state.currentAnimation = 'idle';
              if (distTgt > 2.4) {
                motion.desiredHeading = Math.atan2(
                  directive.targetX - state.position.x,
                  directive.targetZ - state.position.z
                );
                state.currentAnimation = 'walk';
                targetSpeed = 1.6;
              } else {
                motion.desiredHeading = Math.atan2(
                  (directive.faceX ?? playerPos.x) - state.position.x,
                  (directive.faceZ ?? playerPos.z) - state.position.z
                );
                targetSpeed = 0;
              }
            } else if (directive.mode === 'cautious_crossing') {
              // Documentary Cautious River Crossing: pause and scan water edge, then cross steadily
              state.behavior = 'migrate_water';
              state.documentaryState = 'cautious_crossing';
              motion.documentaryState = 'cautious_crossing';
              if (distTgt > 2.6) {
                motion.desiredHeading = Math.atan2(
                  directive.targetX - state.position.x,
                  directive.targetZ - state.position.z
                );
                state.currentAnimation = 'walk';
                targetSpeed = 1.75 * (directive.speedScale || 1.0);
              } else {
                state.currentAnimation = 'alert';
                targetSpeed = 0;
              }
            } else if (directive.mode === 'court') {
              state.behavior = 'court';
              state.documentaryState = 'courtship_display';
              motion.documentaryState = 'courtship_display';
              if (distTgt > 1.8) {
                motion.desiredHeading = Math.atan2(
                  directive.targetX - state.position.x,
                  directive.targetZ - state.position.z
                );
                state.currentAnimation = 'walk';
                targetSpeed = 1.65;
              } else {
                // Face mate and perform bowing / frill-flare courtship display!
                motion.desiredHeading = Math.atan2(
                  (directive.faceX ?? directive.targetX) - state.position.x,
                  (directive.faceZ ?? directive.targetZ) - state.position.z
                );
                state.currentAnimation = 'court';
                targetSpeed = 0;
              }
            } else if (directive.mode === 'tend_nest' || directive.mode === 'nest_guard') {
              // Bonded parent stays within 4–8m, periodically walks to rim, dips head/neck to turn eggs, crouches & scans!
              const isInspectingRim = directive.tendSubState === 'inspect_rim';
              const arrivalRadius = isInspectingRim ? 1.35 : 2.6;
              if (distTgt > arrivalRadius) {
                state.behavior = 'tend_nest';
                motion.desiredHeading = Math.atan2(
                  directive.targetX - state.position.x,
                  directive.targetZ - state.position.z
                );
                state.currentAnimation = 'walk';
                targetSpeed = (isInspectingRim ? 1.65 : 1.95) * directive.speedScale;
              } else if (isInspectingRim) {
                state.behavior = 'tend_nest';
                state.currentAnimation = 'tend_nest';
                // Face gently toward the eggs in the nest hollow
                motion.desiredHeading = Math.atan2(
                  (directive.nestX ?? directive.targetX) - state.position.x,
                  (directive.nestZ ?? directive.targetZ) - state.position.z
                );
                targetSpeed = 0;
              } else {
                state.behavior = 'nest_guard';
                state.currentAnimation = distToPlayer < 22 ? 'alert' : 'idle';
                if (distToPlayer < 22) {
                  motion.desiredHeading = Math.atan2(playerPos.x - state.position.x, playerPos.z - state.position.z);
                }
                targetSpeed = 0;
              }
            } else if (directive.mode === 'migrate_water') {
              state.behavior = 'migrate_water';
              if (distTgt > 3.5) {
                motion.desiredHeading = Math.atan2(
                  directive.targetX - state.position.x,
                  directive.targetZ - state.position.z
                );
                state.currentAnimation = 'walk';
                targetSpeed = (state.species.lengthMeters > 10 ? 1.9 : 2.3) * directive.speedScale;
              } else {
                state.currentAnimation = 'drink';
                targetSpeed = 0;
              }
            } else if (directive.mode === 'drink') {
              state.behavior = 'drink';
              if (distTgt > 4.2) {
                motion.desiredHeading = Math.atan2(
                  directive.targetX - state.position.x,
                  directive.targetZ - state.position.z
                );
                state.currentAnimation = 'walk';
                targetSpeed = 1.8;
              } else {
                state.currentAnimation = 'drink';
                targetSpeed = 0;
              }
            } else if (directive.mode === 'juvenile_follow') {
              state.behavior = 'herd';
              if (distTgt > 2.4) {
                motion.desiredHeading = Math.atan2(
                  directive.targetX - state.position.x,
                  directive.targetZ - state.position.z
                );
                const catchUp = distTgt > 6.5;
                state.currentAnimation = catchUp ? 'trot' : 'walk';
                targetSpeed = catchUp ? 4.4 : 2.35;
              } else {
                state.currentAnimation =
                  Math.sin(motion.glanceClock * 0.4 + motion.glanceSeed) > 0.2
                    ? isMammoth
                      ? 'trunk_sweep'
                      : 'graze'
                    : 'idle';
                targetSpeed = 0;
              }
            } else {
              // Real Prehistoric Flora Browsing (Low browsers -> Ferns/Equisetum/Cycads; High browsers -> Ginkgo/Cypress/Metasequoia)
              const browseTier = getHerbivoreBrowseTier(state.species);
              const targetNode = motion.browseTargetFloraId
                ? FloraLifecycleSystem.getNodeById(motion.browseTargetFloraId)
                : null;
              const targetRec = targetNode ? FloraLifecycleSystem.getRecord(targetNode.id) : undefined;
              const targetValid =
                !!targetNode &&
                (!targetRec || (targetRec.stage !== 'toppled' && targetRec.stage !== 'sapling' && targetRec.biomass > 0.30));

              if (!targetValid) {
                motion.browseTargetFloraId = null;
                if (distTgt <= 14.0 && browseTier !== 'none') {
                  if (isSauropod) {
                    const cands = FloraLifecycleSystem.findBrowseableFloraCandidates(
                      state.position.x,
                      state.position.z,
                      browseTier,
                      48,
                      8
                    );
                    for (const cand of cands) {
                      if (
                        CollisionSystem.validateSauropodPath(state.position.x, state.position.z, cand.x, cand.z, {
                          maxSlope: 0.28,
                          maxWaterDepth: 2.0,
                          minCorridorWidth: 6.0,
                          stopShortDist: 3.5,
                        })
                      ) {
                        motion.browseTargetFloraId = cand.id;
                        break;
                      }
                    }
                  } else {
                    const found = FloraLifecycleSystem.findNearestBrowseableFlora(
                      state.position.x,
                      state.position.z,
                      browseTier,
                      22
                    );
                    if (found) motion.browseTargetFloraId = found.id;
                  }
                }
              }

              const activePlant = motion.browseTargetFloraId
                ? FloraLifecycleSystem.getNodeById(motion.browseTargetFloraId)
                : null;

              if (activePlant && distTgt <= 18.0) {
                const pdx = activePlant.x - state.position.x;
                const pdz = activePlant.z - state.position.z;
                const pDist = Math.hypot(pdx, pdz);
                const reachDist =
                  browseTier === 'high'
                    ? THREE.MathUtils.clamp(state.species.lengthMeters * 0.34, 2.2, 4.4)
                    : THREE.MathUtils.clamp(state.species.lengthMeters * 0.30, 1.35, 2.8);

                motion.desiredHeading = Math.atan2(pdx, pdz);
                if (pDist > reachDist) {
                  state.behavior = 'patrol';
                  state.currentAnimation = 'walk';
                  targetSpeed = 2.05;
                } else {
                  // Arrived right at the plant/tree canopy — bite & visibly thin foliage!
                  state.behavior = 'graze';
                  state.currentAnimation = browseTier === 'high' ? 'browse_high' : 'graze';
                  targetSpeed = 0;
                  motion.browseBiteTimer -= dt;
                  if (motion.browseBiteTimer <= 0) {
                    motion.browseBiteTimer = 1.25 + Math.random() * 0.55;
                    const headBone = rig.bones.get('head');
                    if (headBone) {
                      headBone.group.getWorldPosition(_mouthWorldScratch);
                    } else {
                      _mouthWorldScratch.set(
                        activePlant.x,
                        activePlant.y + (browseTier === 'high' ? 3.8 : 0.9),
                        activePlant.z
                      );
                    }
                    const depleted = FloraLifecycleSystem.browseFlora(
                      activePlant.id,
                      0.32,
                      _mouthWorldScratch,
                      playerPos
                    );
                    if (depleted) {
                      motion.browseTargetFloraId = null;
                      state.stateTimer = 2.5;
                    }
                  }
                }
              } else if (distTgt > (isSauropod ? 9.5 : 5.2)) {
                state.behavior = 'herd';
                state.currentAnimation = 'walk';
                motion.desiredHeading = Math.atan2(
                  directive.targetX - state.position.x,
                  directive.targetZ - state.position.z
                );
                targetSpeed = (isSauropod ? 2.1 : 2.25) * (directive.speedScale || 1.0);
              } else {
                if (state.stateTimer <= 0) {
                  state.stateTimer = 4.5 + Math.random() * 5.0;
                  if (state.behavior === 'graze' || state.behavior === 'idle') {
                    state.behavior = 'patrol';
                    state.currentAnimation = 'walk';
                    motion.desiredHeading = state.rotationY + (Math.random() - 0.5) * 1.1;
                  } else {
                    state.behavior = 'graze';
                    state.currentAnimation = Math.random() < 0.72 ? 'graze' : 'idle';
                  }
                  if (Math.random() < 0.12) {
                    RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
                  }
                }
                targetSpeed = state.behavior === 'patrol' ? 1.25 : 0;
              }
            }
          } else {
            // Permian Morning Solar Basking (`sun_bask`) for Edaphosaurus before grazing!
            const todH = eco?.timeOfDayHours ?? 8.5;
            const isMorningSunWindow = todH >= 6.0 && todH <= 10.6 && !eco?.isHeavyStorm;
            const curTerr =
              state.species.id === 'edaphosaurus'
                ? RealTerrainDEM.sampleTerrain(state.position.x, state.position.z)
                : null;
            const edaphoWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(state.position.x, state.position.z);
            if (
              state.species.id === 'edaphosaurus' &&
              isMorningSunWindow &&
              curTerr &&
              curTerr.slope < 0.18 &&
              curTerr.y > edaphoWaterY + 1.1 &&
              motion.sunBaskCooldown <= 0 &&
              distToPlayer > 11.0
            ) {
              if (motion.sunBaskTimer <= 0 && state.behavior !== 'sun_bask') {
                motion.sunBaskTimer = 14.0 + Math.random() * 8.0;
              }
              state.behavior = 'sun_bask';
              state.currentAnimation = 'sun_bask';
              const sunYaw = Math.atan2(AssetCache.sunDirectionUniform.value.x, AssetCache.sunDirectionUniform.value.z);
              motion.desiredHeading = sunYaw + Math.PI * 0.5;
              targetSpeed = 0;
              if (motion.sunBaskTimer <= 0.1) {
                motion.sunBaskCooldown = 34.0 + Math.random() * 14.0;
              }
            } else {
              // Standalone herbivore real-plant foraging loop
              const browseTier = getHerbivoreBrowseTier(state.species);
              let activePlant = motion.browseTargetFloraId
                ? FloraLifecycleSystem.getNodeById(motion.browseTargetFloraId)
                : null;
              if (activePlant) {
                const rec = FloraLifecycleSystem.getRecord(activePlant.id);
                if (rec && (rec.stage === 'toppled' || rec.stage === 'sapling' || rec.biomass <= 0.30)) {
                  motion.browseTargetFloraId = null;
                  activePlant = null;
                }
              }
              if (!activePlant && browseTier !== 'none' && state.stateTimer <= 0) {
                if (isSauropod) {
                  const cands = FloraLifecycleSystem.findBrowseableFloraCandidates(
                    state.position.x,
                    state.position.z,
                    browseTier,
                    55,
                    8
                  );
                  for (const cand of cands) {
                    if (
                      CollisionSystem.validateSauropodPath(state.position.x, state.position.z, cand.x, cand.z, {
                        maxSlope: 0.28,
                        maxWaterDepth: 2.0,
                        minCorridorWidth: 6.0,
                        stopShortDist: 3.5,
                      })
                    ) {
                      motion.browseTargetFloraId = cand.id;
                      activePlant = cand;
                      break;
                    }
                  }
                } else {
                  const found = FloraLifecycleSystem.findNearestBrowseableFlora(
                    state.position.x,
                    state.position.z,
                    browseTier,
                    24
                  );
                  if (found) {
                    motion.browseTargetFloraId = found.id;
                    activePlant = found;
                  }
                }
              }

              if (activePlant) {
                const pdx = activePlant.x - state.position.x;
                const pdz = activePlant.z - state.position.z;
                const pDist = Math.hypot(pdx, pdz);
                const reachDist =
                  browseTier === 'high'
                    ? THREE.MathUtils.clamp(state.species.lengthMeters * 0.34, 2.2, 4.6)
                    : THREE.MathUtils.clamp(state.species.lengthMeters * 0.30, 1.35, 2.8);
                motion.desiredHeading = Math.atan2(pdx, pdz);

                if (pDist > reachDist) {
                  state.behavior = 'patrol';
                  state.currentAnimation = 'walk';
                  targetSpeed = state.species.lengthMeters > 10 ? 1.9 : 2.25;
                } else {
                  state.behavior = 'graze';
                  state.currentAnimation = browseTier === 'high' ? 'browse_high' : 'graze';
                  targetSpeed = 0;
                  motion.browseBiteTimer -= dt;
                  if (motion.browseBiteTimer <= 0) {
                    motion.browseBiteTimer = 1.25 + Math.random() * 0.55;
                    const headBone = rig.bones.get('head');
                    if (headBone) {
                      headBone.group.getWorldPosition(_mouthWorldScratch);
                    } else {
                      _mouthWorldScratch.set(
                        activePlant.x,
                        activePlant.y + (browseTier === 'high' ? 3.8 : 0.9),
                        activePlant.z
                      );
                    }
                    const depleted = FloraLifecycleSystem.browseFlora(
                      activePlant.id,
                      0.32,
                      _mouthWorldScratch,
                      playerPos
                    );
                    if (depleted) {
                      motion.browseTargetFloraId = null;
                      state.stateTimer = 3.5;
                    }
                  }
                }
              } else {
                // Acrotholus adult male dome_ram sparring in Milk River herds
                let sparringRival: CreatureState | null = null;
                if (isPachy && !state.isJuvenile && allCreatures && (state.attackCooldown ?? 0) <= 0) {
                  for (let i = 0; i < allCreatures.length; i++) {
                    const other = allCreatures[i].state;
                    if (other.id !== state.id && !other.isDead && !other.isJuvenile && other.species.id === 'acrotholus') {
                      const dr = Math.hypot(other.position.x - state.position.x, other.position.z - state.position.z);
                      if (dr < 8.5 && dr > 1.2 && (other.behavior === 'graze' || other.behavior === 'patrol' || other.behavior === 'warn_threat')) {
                        sparringRival = other;
                        break;
                      }
                    }
                  }
                }
                if (sparringRival && (state.behavior === 'warn_threat' || (state.stateTimer <= 0 && Math.random() < 0.28))) {
                  const dr = Math.hypot(sparringRival.position.x - state.position.x, sparringRival.position.z - state.position.z);
                  motion.desiredHeading = Math.atan2(sparringRival.position.x - state.position.x, sparringRival.position.z - state.position.z);
                  state.behavior = 'warn_threat';
                  state.currentAnimation = 'dome_ram';
                  targetSpeed = dr > 2.4 ? 5.0 : 0.4;
                  if (dr <= 2.55) {
                    state.attackCooldown = 4.2;
                    state.attackAnimTimer = 0.65;
                    state.backUpTimer = 0.9;
                    RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
                    eco?.onDustBurst?.(state.position, Math.sin(state.rotationY), Math.cos(state.rotationY), 8, 1.1);
                  }
                } else {
                  if (motion.hasRoamWaypoint) {
                    const rDist = Math.hypot(
                      motion.roamWaypointX - state.position.x,
                      motion.roamWaypointZ - state.position.z
                    );
                    if (rDist < 7.5 || motion.roamCommitTimer <= 0) {
                      motion.hasRoamWaypoint = false;
                      state.behavior = 'graze';
                      state.currentAnimation = Math.random() < 0.65 ? 'graze' : 'idle';
                      state.stateTimer = 4.5 + Math.random() * 5.0;
                    } else {
                      state.behavior = 'patrol';
                      state.currentAnimation = 'walk';
                      motion.desiredHeading = Math.atan2(
                        motion.roamWaypointX - state.position.x,
                        motion.roamWaypointZ - state.position.z
                      );
                    }
                  } else if (state.stateTimer <= 0) {
                    const patrolCfg = getCladePatrolProfile(state.species);
                    if (state.behavior === 'graze' || state.behavior === 'idle' || state.behavior === 'sun_bask') {
                      state.behavior = 'patrol';
                      state.currentAnimation = 'walk';
                      commitNextRoamWaypoint(state, motion, eco, nowSec, 'terrestrial');
                      state.stateTimer = patrolCfg.holdMin + Math.random() * (patrolCfg.holdMax - patrolCfg.holdMin);
                    } else {
                      state.behavior = 'graze';
                      state.currentAnimation = Math.random() < 0.65 ? 'graze' : 'idle';
                      state.stateTimer = 4.5 + Math.random() * 5.5;
                    }
                    if (Math.random() < 0.18) {
                      RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
                    }
                  }
                  targetSpeed = state.behavior === 'patrol' ? (state.species.lengthMeters > 10 ? 1.95 : 2.3) : 0;
                  if (targetSpeed > 0) state.currentAnimation = 'walk';
                }
              }
            }
          }
        }
      }
      }
    } else if (isArachnid) {
      // =========================================================================
      // PREHISTORIC ARACHNIDS (Scorpions & Spiders): Scuttle, Freeze, & Pulmonoscorpius Venom Sting
      // =========================================================================
      const isVenomousGiant = state.species.id === 'pulmonoscorpius_kirktonensis';
      if (isVenomousGiant && distToPlayer < 2.25 && !eco?.playerInVehicle && (state.attackCooldown ?? 0) <= 0) {
        state.behavior = 'attack';
        state.currentAnimation = 'bite_lunge';
        state.attackAnimTimer = 0.55;
        state.attackCooldown = 3.5;
        motion.desiredHeading = Math.atan2(playerPos.x - state.position.x, playerPos.z - state.position.z);
        emitHit('bite', 10, 4.5);
        targetSpeed = 1.1;
      } else if (isVenomousGiant && distToPlayer < 6.5 && !eco?.playerInVehicle) {
        state.behavior = 'warn_threat';
        state.currentAnimation = distToPlayer < 3.4 ? 'threat' : 'scurry';
        motion.desiredHeading = Math.atan2(playerPos.x - state.position.x, playerPos.z - state.position.z);
        targetSpeed = distToPlayer < 3.4 ? 0 : 1.75;
      } else if (!isVenomousGiant && distToPlayer < 4.8) {
        state.behavior = 'flee';
        state.currentAnimation = distToPlayer < 2.4 ? 'crouch_freeze' : 'scurry';
        motion.desiredHeading = Math.atan2(state.position.x - playerPos.x, state.position.z - playerPos.z);
        targetSpeed = distToPlayer < 2.4 ? 0 : 1.65;
      } else {
        if (state.stateTimer <= 0) {
          state.stateTimer = 3.2 + Math.random() * 4.5;
          if (state.behavior === 'idle') {
            state.behavior = 'patrol';
            motion.desiredHeading = state.rotationY + (Math.random() - 0.5) * 1.8;
          } else {
            state.behavior = 'idle';
          }
        }
        targetSpeed = state.behavior === 'patrol' ? 1.15 : 0;
        state.currentAnimation = targetSpeed > 0.1 ? 'scurry' : 'idle';
      }
    } else if (
      isAquatic &&
      (state.species.id === 'mosasaurus' ||
        state.species.id === 'prognathodon' ||
        state.species.id === 'tylosaurus_pembinensis' ||
        state.species.id === 'orthacanthus' ||
        state.species.id === 'acrophyseter' ||
        state.species.id === 'platypterygius' ||
        state.species.id === 'kronosaurus' ||
        state.species.id === 'kaikaifilu')
    ) {
      // =========================================================================
      // AAA MOSASAURUS / PROGNATHODON APEX MARINE PREDATOR AI:
      // 1. Acoustic splash detection & silent underwater V-wake stalking (Stage 1)
      // 2. Explosive breach / shoreline ambush lunge with wide-open snapping jaws (Stage 2)
      // 3. Fair dry-land boundary (thrashes/slides back to deep river after shallow lunge)
      // 4. Underwater hunting & feeding on Blockbench sea prey schools + drinking land dinos
      // =========================================================================
      motion.marineSatisfiedTimer = Math.max(0, motion.marineSatisfiedTimer - dt);
      motion.marineWakeTimer = Math.max(0, motion.marineWakeTimer - dt);
      motion.marineRetreatTimer = Math.max(0, motion.marineRetreatTimer - dt);

      const riverChannel = getRiverNearestChannel(state.position.x, state.position.z);
      const currBedY = RealTerrainDEM.getRawHeight(state.position.x, state.position.z);
      const currDepth = WATER_LEVEL - currBedY;

      // Counterplay: Signal Flare thrown near water startles Mosasaurus immediately back to deep channel!
      let flareStartled = false;
      if (eco?.activeFlares) {
        for (const f of eco.activeFlares) {
          if (Math.hypot(f.x - state.position.x, f.z - state.position.z) < 26.0) {
            flareStartled = true;
            state.fearTimer = Math.max(state.fearTimer ?? 0, 7.5);
            if (motion.marineCaughtPreyId) {
              eco.aquaticPrey?.finishSwallowedPrey(motion.marineCaughtPreyId);
              motion.marineCaughtPreyId = null;
            }
            if (motion.marinePhase !== 'retreat') {
              eco.waterEvents?.emitSprayBurst(state.position.x, state.position.z, state.rotationY, 1.35, playerPos);
              motion.marinePhase = 'retreat';
              motion.marineRetreatTimer = 3.2;
              motion.marineTargetDinoId = null;
              motion.marineTargetPreyId = null;
            }
            break;
          }
        }
      }

      // 2026 Eromanga Sea Food Chain: Platypterygius evades encroaching apex Kronosaurus!
      let kronoDanger: { x: number; z: number } | null = null;
      if (state.species.id === 'platypterygius' && allCreatures) {
        for (const e of allCreatures) {
          const other = e.state;
          if (!other.isDead && other.species.id === 'kronosaurus') {
            if (Math.hypot(other.position.x - state.position.x, other.position.z - state.position.z) < 25.0) {
              kronoDanger = { x: other.position.x, z: other.position.z };
              break;
            }
          }
        }
      }

      if (flareStartled || kronoDanger || (state.fearTimer ?? 0) > 0 || motion.marinePhase === 'retreat') {
        // Thrash & glide cleanly back into the deep central river channel (or flee Kronosaurus)
        state.behavior = 'flee';
        state.currentAnimation = motion.marineRetreatTimer > 1.8 || kronoDanger ? 'charge' : 'swim';
        if (kronoDanger) {
          motion.desiredHeading = Math.atan2(state.position.x - kronoDanger.x, state.position.z - kronoDanger.z);
          targetSpeed = 8.4;
        } else {
          const retreatSign = Math.sin(state.rotationY) * riverChannel.dirX + Math.cos(state.rotationY) * riverChannel.dirZ >= 0 ? 1 : -1;
          const retreatTargetX = riverChannel.x + riverChannel.dirX * 18 * retreatSign;
          const retreatTargetZ = riverChannel.z + riverChannel.dirZ * 18 * retreatSign;
          motion.desiredHeading = Math.atan2(retreatTargetX - state.position.x, retreatTargetZ - state.position.z);
          targetSpeed = motion.marineRetreatTimer > 1.6 ? 6.8 : 4.6;
        }

        if (motion.marineWakeTimer <= 0 && currDepth > 0.25) {
          motion.marineWakeTimer = 0.24;
          eco?.waterEvents?.emitVWake(state.position.x, state.position.z, state.rotationY, 1.45);
        }

        if (motion.marineRetreatTimer <= 0 && (state.fearTimer ?? 0) <= 0 && currDepth > 1.3) {
          motion.marinePhase = motion.marineSatisfiedTimer > 0 ? 'satisfied' : 'cruise';
        }
      } else if (motion.marinePhase === 'thrash_prey') {
        // AQUATIC JAW-SNATCH THRASH & SHAKE (1.4s): violent left-right head shake in water spray!
        motion.marineEatTimer = Math.max(0, motion.marineEatTimer - dt);
        const progress = THREE.MathUtils.clamp(1.0 - motion.marineEatTimer / 1.4, 0, 1);
        state.behavior = 'attack';
        state.currentAnimation = 'thrash_prey';
        targetSpeed = 1.85;

        if (motion.marineCaughtPreyId) {
          eco?.aquaticPrey?.updateCapturedPreyInSocket(
            motion.marineCaughtPreyId,
            'thrash',
            progress,
            performance.now() * 0.001
          );
        }

        if (motion.marineWakeTimer <= 0) {
          motion.marineWakeTimer = 0.26;
          const snoutX = state.position.x + Math.sin(state.rotationY) * 2.3;
          const snoutZ = state.position.z + Math.cos(state.rotationY) * 2.3;
          eco?.waterEvents?.emitSprayBurst(snoutX, snoutZ, state.rotationY, 1.45, playerPos);
        }

        if (motion.marineEatTimer <= 0) {
          motion.marinePhase = 'swallow_prey';
          motion.marineEatTimer = 1.2;
        }
      } else if (motion.marinePhase === 'swallow_prey') {
        // INERTIAL SWALLOWING (1.2s): surface slightly, tilt snout up 25°, snap jaws twice as prey slides down gullet!
        motion.marineEatTimer = Math.max(0, motion.marineEatTimer - dt);
        const progress = THREE.MathUtils.clamp(1.0 - motion.marineEatTimer / 1.2, 0, 1);
        state.behavior = 'feed';
        state.currentAnimation = 'swallow_prey';
        targetSpeed = 1.15;

        if (motion.marineCaughtPreyId) {
          eco?.aquaticPrey?.updateCapturedPreyInSocket(
            motion.marineCaughtPreyId,
            'swallow',
            progress,
            performance.now() * 0.001
          );
        }

        if (motion.marineWakeTimer <= 0) {
          motion.marineWakeTimer = 0.34;
          eco?.waterEvents?.emitVWake(state.position.x, state.position.z, state.rotationY, 1.2);
        }

        if (motion.marineEatTimer <= 0) {
          if (motion.marineCaughtPreyId) {
            eco?.aquaticPrey?.finishSwallowedPrey(motion.marineCaughtPreyId);
            motion.marineCaughtPreyId = null;
          }
          eco?.waterEvents?.emitVWake(state.position.x, state.position.z, state.rotationY, 1.5);
          motion.marinePhase = 'satisfied';
          motion.marineSatisfiedTimer = 9.5 + Math.random() * 4.5;
        }
      } else if (motion.marinePhase === 'lunge') {
        // STAGE 2: AAA BREACH / SHORELINE AMBUSH LUNGE!
        ignorePlayerObstacle = true;
        motion.marineLungeTimer -= dt;
        state.behavior = 'attack';
        state.currentAnimation = 'bite';
        targetSpeed = 12.6;

        // Track lunge target (wading dinosaur or player)
        let targetX = playerPos.x;
        let targetZ = playerPos.z;
        let lockedDino: CreatureState | null = null;
        if (motion.marineTargetDinoId && allCreatures) {
          for (const e of allCreatures) {
            if (e.state.id === motion.marineTargetDinoId && !e.state.isDead) {
              lockedDino = e.state;
              targetX = lockedDino.position.x;
              targetZ = lockedDino.position.z;
              break;
            }
          }
        }

        motion.desiredHeading = Math.atan2(targetX - state.position.x, targetZ - state.position.z);

        // Continuous water-spray wake during high-speed breach surge
        if (motion.marineWakeTimer <= 0) {
          motion.marineWakeTimer = 0.14;
          eco?.waterEvents?.emitVWake(state.position.x, state.position.z, state.rotationY, 2.2);
        }

        const snoutX = state.position.x + Math.sin(state.rotationY) * 2.4;
        const snoutZ = state.position.z + Math.cos(state.rotationY) * 2.4;

        if (lockedDino) {
          const dDino = Math.hypot(lockedDino.position.x - snoutX, lockedDino.position.z - snoutZ);
          if (dDino < 3.8) {
            eco?.waterEvents?.emitSprayBurst(lockedDino.position.x, lockedDino.position.z, state.rotationY, 1.85, playerPos);
            RealAudioEngine.playCreatureCall('carnivore_roar', state.species.lengthMeters, distToPlayer);
            if (distToPlayer < 26) eco?.onCameraShake?.(0.55);
            eco?.onPreyKilled?.(state, lockedDino);
            motion.marineTargetDinoId = null;
            motion.marineSatisfiedTimer = 11.0;
            motion.marinePhase = 'retreat';
            motion.marineRetreatTimer = 2.8;
          }
        } else {
          // Check bite hit against player or vehicle at water's edge / swimming
          const dPlayerSnout = Math.hypot(playerPos.x - snoutX, playerPos.z - snoutZ);
          const dPlayerCenter = distToPlayer;
          const playerGroundY = RealTerrainDEM.getRawHeight(playerPos.x, playerPos.z);
          const playerStillReachable = playerGroundY <= WATER_LEVEL + 0.95;

          if (playerStillReachable && (dPlayerSnout < 3.4 || dPlayerCenter < 4.5) && (state.attackCooldown ?? 0) <= 0) {
            state.attackCooldown = 3.2;
            const deepWaterHit = playerPos.y <= WATER_LEVEL - 0.15;
            RealAudioEngine.playCreatureCall('carnivore_roar', state.species.lengthMeters, distToPlayer);
            eco?.waterEvents?.emitSprayBurst(playerPos.x, playerPos.z, state.rotationY, 2.1, playerPos);
            eco?.onCameraShake?.(1.15);
            emitHit('bite', deepWaterHit ? 42 : 32, 13.5);
            motion.marinePhase = 'retreat';
            motion.marineRetreatTimer = 3.0;
          }
        }

        // Fair Deep-Water Boundary: never strand on shallow sandbars (Kronosaurus strictly stays in deep bay water!)
        const liveCurrDepth = AquaticBoundaryAI.getWaterDepth(state.position.x, state.position.z);
        const liveAheadDepth = AquaticBoundaryAI.getWaterDepth(
          state.position.x + Math.sin(state.rotationY) * 4.5,
          state.position.z + Math.cos(state.rotationY) * 4.5
        );
        const minLungeDepth =
          state.species.id === 'kronosaurus' ? 3.2 : state.species.id === 'platypterygius' ? 2.4 : 1.2;
        const minLungeAhead =
          state.species.id === 'kronosaurus' ? 3.0 : state.species.id === 'platypterygius' ? 2.2 : 1.0;
        if (
          motion.marinePhase === 'lunge' &&
          (motion.marineLungeTimer <= 0 || liveCurrDepth < minLungeDepth || liveAheadDepth < minLungeAhead)
        ) {
          eco?.waterEvents?.emitSprayBurst(state.position.x, state.position.z, state.rotationY, 1.55, playerPos);
          motion.marineTargetDinoId = null;
          motion.marinePhase = 'retreat';
          motion.marineRetreatTimer = 2.6;
        }
      } else if (motion.marinePhase === 'stalk_player') {
        // STAGE 1: SILENT UNDERWATER STALK WITH SHARP V-SHAPED SURFACE WAKE!
        ignorePlayerObstacle = true;
        state.behavior = 'stalk';
        state.currentAnimation = 'stalk';
        targetSpeed = 6.2;

        let targetX = playerPos.x;
        let targetZ = playerPos.z;
        let targetGroundY = RealTerrainDEM.getRawHeight(playerPos.x, playerPos.z);
        let lockedDino: CreatureState | null = null;

        if (motion.marineTargetDinoId && allCreatures) {
          for (const e of allCreatures) {
            if (e.state.id === motion.marineTargetDinoId && !e.state.isDead) {
              lockedDino = e.state;
              targetX = lockedDino.position.x;
              targetZ = lockedDino.position.z;
              targetGroundY = RealTerrainDEM.getRawHeight(targetX, targetZ);
              break;
            }
          }
          if (!lockedDino) {
            motion.marineTargetDinoId = null;
            motion.marinePhase = 'cruise';
          }
        }

        if (motion.marinePhase === 'stalk_player') {
          const distTarget = Math.hypot(targetX - state.position.x, targetZ - state.position.z);
          motion.desiredHeading = Math.atan2(targetX - state.position.x, targetZ - state.position.z);

          // Slice a visible V-shaped surface wake across the river so attentive players get a ~1.5s escape cue!
          if (motion.marineWakeTimer <= 0) {
            motion.marineWakeTimer = 0.17;
            const bowX = state.position.x + Math.sin(state.rotationY) * 2.8;
            const bowZ = state.position.z + Math.cos(state.rotationY) * 2.8;
            eco?.waterEvents?.emitVWake(bowX, bowZ, state.rotationY, 1.65);
          }

          // If target escaped onto safe dry rocks / shallow water (Kronosaurus/Platypterygius strictly stay in deep water!), abort cleanly
          const playerProtectedOnSkiff = !lockedDino && !!eco?.playerInSkiff;
          const isStrictDeepBaySpecies =
            state.species.id === 'kronosaurus' || state.species.id === 'platypterygius';
          const targetDepthWater = WATER_LEVEL - targetGroundY;
          const tooShallowForMarine = isStrictDeepBaySpecies
            ? targetDepthWater < (state.species.id === 'kronosaurus' ? 3.2 : 2.4)
            : targetGroundY > WATER_LEVEL + 1.15;
          if (playerProtectedOnSkiff || tooShallowForMarine || distTarget > 52.0) {
            motion.marineDryAbortTimer += playerProtectedOnSkiff || isStrictDeepBaySpecies ? dt * 4.0 : dt;
            if (motion.marineDryAbortTimer > 1.0) {
              motion.marineDryAbortTimer = 0;
              motion.marineTargetDinoId = null;
              motion.marinePhase = 'retreat';
              motion.marineRetreatTimer = 2.2;
            }
          } else {
            motion.marineDryAbortTimer = Math.max(0, motion.marineDryAbortTimer - dt * 2.0);
            // Trigger Stage 2 Explosive Breach / Shoreline Lunge at ~7.5m range!
            if (distTarget <= 7.8 && (state.attackCooldown ?? 0) <= 0) {
              motion.marinePhase = 'lunge';
              motion.marineLungeTimer = 1.05;
              state.behavior = 'attack';
              state.currentAnimation = 'bite';
              eco?.waterEvents?.emitSprayBurst(state.position.x, state.position.z, state.rotationY, 1.75, playerPos);
              RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
              if (distToPlayer < 22) {
                eco?.onCameraShake?.(0.65);
              }
            }
          }
        }
      } else {
        // CRUISE, SATISFIED CRUISE, OR UNDERWATER SEA-PREY HUNTING
        // A. Highest Priority: Listen for Player / Vehicle WaterSplashEvent pings OR player wading/swimming in river!
        const playerGroundY = RealTerrainDEM.getRawHeight(playerPos.x, playerPos.z);
        const playerDepth = WATER_LEVEL - playerGroundY;
        const isDeepMarineStalker =
          state.species.id === 'kronosaurus' || state.species.id === 'platypterygius';
        const playerInOrNearWater = isDeepMarineStalker
          ? !eco?.playerInSkiff &&
            playerPos.y <= WATER_LEVEL + 0.35 &&
            playerDepth >= (state.species.id === 'kronosaurus' ? 3.2 : 2.4)
          : !eco?.playerInSkiff && playerPos.y <= WATER_LEVEL + 0.65 && playerGroundY <= WATER_LEVEL + 0.85;
        const splashPing = eco?.playerInSkiff
          ? null
          : eco?.waterEvents?.findStrongestDisturbance(
              state.position.x,
              state.position.z,
              ['player', 'vehicle']
            );
        const diverStalkRange =
          isDeepMarineStalker && eco?.playerDivingFarFromSkiff ? 44.0 : 24.0;
        const canStalkSplash =
          !!splashPing &&
          (isDeepMarineStalker
            ? playerDepth >= (state.species.id === 'kronosaurus' ? 3.2 : 2.4)
            : playerGroundY <= WATER_LEVEL + 1.15);

        if (
          !eco?.playerInSkiff &&
          (state.attackCooldown ?? 0) <= 0 &&
          (canStalkSplash || (playerInOrNearWater && distToPlayer < diverStalkRange))
        ) {
          motion.marinePhase = 'stalk_player';
          motion.marineTargetDinoId = null;
          motion.marineTargetPreyId = null;
          motion.marineDryAbortTimer = 0;
          state.behavior = 'stalk';
          state.currentAnimation = 'stalk';
          targetSpeed = eco?.playerDivingFarFromSkiff && isDeepMarineStalker ? 6.6 : 5.8;
        } else if (motion.marineSatisfiedTimer <= 0 && allCreatures) {
          // B. Opportunistic Ambush on Diplocaulus/Platypterygius/low-skimming Haliskia OR Thirsty Drinking Land Dinosaurs!
          let shorelineDino: CreatureState | null = null;
          let bestDinoD = 36.0;
          const isOrthacanthus = state.species.id === 'orthacanthus';
          const isKronosaurus = state.species.id === 'kronosaurus';
          const isPlatypterygius = state.species.id === 'platypterygius';
          for (const e of allCreatures) {
            const other = e.state;
            if (other.id === state.id || other.isDead) continue;
            if (isOrthacanthus && other.species.id === 'diplocaulus') {
              const d = Math.hypot(other.position.x - state.position.x, other.position.z - state.position.z);
              if (d < bestDinoD) {
                bestDinoD = d;
                shorelineDino = other;
              }
              continue;
            }
            if (isKronosaurus && (other.species.id === 'platypterygius' || other.species.id === 'umoonasaurus')) {
              const preyDepth = AquaticBoundaryAI.getWaterDepth(other.position.x, other.position.z);
              if (preyDepth < 3.4) continue;
              const d = Math.hypot(other.position.x - state.position.x, other.position.z - state.position.z);
              const scoreDist = other.species.id === 'umoonasaurus' ? d + 4.0 : d - 6.0;
              if (d < 42.0 && scoreDist < bestDinoD) {
                bestDinoD = scoreDist;
                shorelineDino = other;
              }
              continue;
            }
            if (isPlatypterygius && other.species.id === 'haliskia') {
              const d = Math.hypot(other.position.x - state.position.x, other.position.z - state.position.z);
              const effW = AquaticBoundaryAI.getEffectiveWaterLevelAt(other.position.x, other.position.z);
              const waterUnder = AquaticBoundaryAI.getWaterDepth(other.position.x, other.position.z);
              if (waterUnder >= 2.8 && other.position.y <= effW + 2.6 && d < 28.0 && d < bestDinoD) {
                bestDinoD = d;
                shorelineDino = other;
              }
              continue;
            }
            // Kronosaurus & Platypterygius NEVER beach onto shorelines for land dinosaurs
            if (isKronosaurus || isPlatypterygius) continue;
            if (other.species.habitat !== 'terrestrial') continue;
            if (other.species.diet === 'carnivore' && !other.isJuvenile) continue;
            const d = Math.hypot(other.position.x - state.position.x, other.position.z - state.position.z);
            if (d >= bestDinoD) continue;
            const dinoGroundY = RealTerrainDEM.getRawHeight(other.position.x, other.position.z);
            if (dinoGroundY <= WATER_LEVEL + 0.72) {
              bestDinoD = d;
              shorelineDino = other;
            }
          }

          if (shorelineDino) {
            motion.marinePhase = 'stalk_player';
            motion.marineTargetDinoId = shorelineDino.id;
            motion.marineTargetPreyId = null;
            motion.marineDryAbortTimer = 0;
            state.behavior = 'stalk';
            state.currentAnimation = 'stalk';
            targetSpeed = 5.8;
          } else {
            // C. Underwater Hunting & Feeding Loop on Blockbench Sea Prey (Xiphactinus, Enchodus, Ammonites, Dolichorhynchops)
            let prey = motion.marineTargetPreyId
              ? eco?.aquaticPrey?.getPreyById(motion.marineTargetPreyId) ?? null
              : null;
            if (!prey) {
              prey = eco?.aquaticPrey?.findNearestPrey(state.position.x, state.position.z, 38.0) ?? null;
              motion.marineTargetPreyId = prey ? prey.id : null;
            }

            if (prey) {
              motion.marinePhase = 'hunt_prey';
              const distPrey = Math.hypot(prey.position.x - state.position.x, prey.position.z - state.position.z);
              motion.desiredHeading = Math.atan2(prey.position.x - state.position.x, prey.position.z - state.position.z);
              state.behavior = distPrey < 6.8 ? 'attack' : 'ambush_sprint';
              state.currentAnimation = distPrey < 6.2 ? 'bite' : 'charge';
              targetSpeed = distPrey < 7.0 ? 9.6 : 8.2;

              if (motion.marineWakeTimer <= 0) {
                motion.marineWakeTimer = 0.22;
                eco?.waterEvents?.emitVWake(state.position.x, state.position.z, state.rotationY, 1.55);
              }

              // Jaw-snatch caught prey directly into jawCatchSocket (ZERO instant despawn!)
              const snoutX = state.position.x + Math.sin(state.rotationY) * 2.1;
              const snoutZ = state.position.z + Math.cos(state.rotationY) * 2.1;
              if (Math.hypot(prey.position.x - snoutX, prey.position.z - snoutZ) < 3.3 || distPrey < 3.6) {
                const attached =
                  rig.jawCatchSocket &&
                  eco?.aquaticPrey?.attachPreyToJawSocket(
                    prey.id,
                    rig.jawCatchSocket,
                    rig.scaleFactor,
                    eco?.waterEvents,
                    playerPos,
                    state.rotationY
                  );
                motion.marineTargetPreyId = null;
                if (attached) {
                  motion.marineCaughtPreyId = prey.id;
                  motion.marinePhase = 'thrash_prey';
                  motion.marineEatTimer = 1.4;
                  state.behavior = 'attack';
                  state.currentAnimation = 'thrash_prey';
                } else {
                  eco?.aquaticPrey?.consumePrey(prey.id, state.rotationY, eco?.waterEvents, playerPos);
                  motion.marinePhase = 'satisfied';
                  motion.marineSatisfiedTimer = 8.5 + Math.random() * 4.5;
                }
              }
            } else {
              // Calm Deep-Channel / Open-Bay Patrol (with swift pair-cruising for Platypterygius!)
              motion.marinePhase = 'cruise';
              state.behavior = 'patrol';
              state.currentAnimation = 'swim';
              if (state.species.id === 'platypterygius' && allCreatures) {
                // Swift Ichthyosaur Pair-Cruising: find nearest living partner and cruise side-by-side!
                let partner: CreatureState | null = null;
                let bestPartnerD = 85.0;
                for (let i = 0; i < allCreatures.length; i++) {
                  const other = allCreatures[i].state;
                  if (other.id === state.id || other.isDead || other.species.id !== 'platypterygius') continue;
                  const d = Math.hypot(other.position.x - state.position.x, other.position.z - state.position.z);
                  if (d < bestPartnerD) {
                    bestPartnerD = d;
                    partner = other;
                  }
                }
                if (state.stateTimer <= 0) {
                  state.stateTimer = 3.2 + Math.random() * 4.5;
                  motion.desiredHeading += (Math.random() - 0.5) * 0.85;
                  if (Math.random() < 0.16) {
                    RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
                  }
                }
                if (partner) {
                  const dx = partner.position.x - state.position.x;
                  const dz = partner.position.z - state.position.z;
                  if (bestPartnerD > 11.5) {
                    const toMate = Math.atan2(dx, dz);
                    motion.desiredHeading += shortestAngleDiff(motion.desiredHeading, toMate) * Math.min(1, dt * 1.9);
                  } else if (bestPartnerD < 4.2 && bestPartnerD > 0.1) {
                    const awayMate = Math.atan2(-dx, -dz);
                    motion.desiredHeading += shortestAngleDiff(motion.desiredHeading, awayMate) * Math.min(1, dt * 1.4);
                  } else {
                    // Align swiftly side-by-side with cruising partner
                    motion.desiredHeading += shortestAngleDiff(motion.desiredHeading, partner.rotationY) * Math.min(1, dt * 1.35);
                  }
                }
                targetSpeed = 6.2;
              } else {
                const minAquaD = state.species.id === 'kronosaurus' ? 3.2 : 1.8;
                if (motion.hasRoamWaypoint) {
                  const aqDist = Math.hypot(motion.roamWaypointX - state.position.x, motion.roamWaypointZ - state.position.z);
                  if (aqDist < 10.5 || motion.roamCommitTimer <= 0) {
                    motion.hasRoamWaypoint = false;
                  } else {
                    motion.desiredHeading = Math.atan2(
                      motion.roamWaypointX - state.position.x,
                      motion.roamWaypointZ - state.position.z
                    );
                  }
                }
                if (!motion.hasRoamWaypoint && state.stateTimer <= 0) {
                  state.stateTimer = 10.0 + Math.random() * 8.0;
                  if (state.species.id === 'kronosaurus' && currDepth < 4.5) {
                    const deepDir = AquaticBoundaryAI.computeDeepWaterDirection(state.position.x, state.position.z);
                    motion.desiredHeading = Math.atan2(deepDir.dx, deepDir.dz);
                  } else if (!commitNextRoamWaypoint(state, motion, eco, nowSec, 'aquatic', minAquaD)) {
                    const toCX = riverChannel.x - state.position.x;
                    const toCZ = riverChannel.z - state.position.z;
                    if (Math.hypot(toCX, toCZ) > 20 && currDepth < 5.0) {
                      const dirSign = Math.sin(state.rotationY) * riverChannel.dirX + Math.cos(state.rotationY) * riverChannel.dirZ >= 0 ? 1 : -1;
                      motion.desiredHeading = Math.atan2(
                        toCX + riverChannel.dirX * 26 * dirSign,
                        toCZ + riverChannel.dirZ * 26 * dirSign
                      );
                    } else {
                      motion.desiredHeading += (Math.random() - 0.5) * 0.95;
                    }
                  }
                  if (state.species.id === 'kronosaurus' && Math.random() < 0.14) {
                    RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
                  }
                }
                targetSpeed = state.species.id === 'kronosaurus' ? 4.35 : 3.6;
              }
            }
          }
        } else {
          // Satisfied Cruise after eating sea prey or shoreline catch across 70-150m marine basins
          motion.marinePhase = motion.marineSatisfiedTimer > 0 ? 'satisfied' : 'cruise';
          state.behavior = 'patrol';
          state.currentAnimation = 'swim';
          const minAquaD = state.species.id === 'kronosaurus' ? 3.2 : 1.8;
          if (motion.hasRoamWaypoint) {
            const aqDist = Math.hypot(motion.roamWaypointX - state.position.x, motion.roamWaypointZ - state.position.z);
            if (aqDist < 10.5 || motion.roamCommitTimer <= 0) {
              motion.hasRoamWaypoint = false;
            } else {
              motion.desiredHeading = Math.atan2(
                motion.roamWaypointX - state.position.x,
                motion.roamWaypointZ - state.position.z
              );
            }
          }
          if (!motion.hasRoamWaypoint && state.stateTimer <= 0) {
            state.stateTimer = 10.0 + Math.random() * 8.0;
            if (state.species.id === 'kronosaurus' && currDepth < 4.5) {
              const deepDir = AquaticBoundaryAI.computeDeepWaterDirection(state.position.x, state.position.z);
              motion.desiredHeading = Math.atan2(deepDir.dx, deepDir.dz);
            } else if (!commitNextRoamWaypoint(state, motion, eco, nowSec, 'aquatic', minAquaD)) {
              const toCX = riverChannel.x - state.position.x;
              const toCZ = riverChannel.z - state.position.z;
              if (Math.hypot(toCX, toCZ) > 18 && currDepth < 5.0) {
                const dirSign = Math.sin(state.rotationY) * riverChannel.dirX + Math.cos(state.rotationY) * riverChannel.dirZ >= 0 ? 1 : -1;
                motion.desiredHeading = Math.atan2(
                  toCX + riverChannel.dirX * 26 * dirSign,
                  toCZ + riverChannel.dirZ * 26 * dirSign
                );
              } else {
                motion.desiredHeading += (Math.random() - 0.5) * 0.95;
              }
            }
          }
          targetSpeed = state.species.id === 'platypterygius' ? 5.4 : 3.4;
        }
      }
    } else if (isMicroBurrower) {
      // =========================================================================
      // 1C. MICRO BURROWING / CREVICE-BOLTING FAUNA:
      // - Adelobasileus cromptoni: Crepuscular/nocturnal insectivore (midday earth burrows, campfire moths at night)
      // - Halgaito Bolosaurid (2025/2026 Cutler discovery): Diurnal parareptile foraging roots & insects along
      //   Halgaito Mud Creeks, bolting into sandstone cliff cracks whenever Dimetrodon/Sphenacodon/Eryops or threats near!
      // =========================================================================
      if (!motion.burrowId) {
        motion.burrowId = state.homeBurrowId ?? null;
      }
      let burrow = BlockbenchBurrows.getBurrowById(motion.burrowId);
      if (!burrow) {
        burrow = BlockbenchBurrows.assignResident(state.id, state.position.x, state.position.z, 76);
        motion.burrowId = burrow ? burrow.id : null;
        state.homeBurrowId = motion.burrowId;
      }

      const tod = eco?.timeOfDayHours ?? 8.5;
      const isActiveNocturnalWindow = tod >= 18.0 || tod < 7.5;
      const isDeepNight = tod >= 19.0 || tod < 6.0;
      const isMiddayShelterWindow = tod >= 8.5 && tod <= 17.0;
      const isHeavyStorm = !!eco?.isHeavyStorm;
      const isDiurnalMicro =
        isBolosaurid ||
        state.species.id === 'euharamiyida' ||
        state.species.id === 'gondwanatheria';
      const isActiveSchedule = isDiurnalMicro ? !isDeepNight && !isHeavyStorm : isActiveNocturnalWindow;
      const shouldShelterBySchedule = isDiurnalMicro
        ? isDeepNight || isHeavyStorm
        : isMiddayShelterWindow || isHeavyStorm;

      motion.burrowPhaseTimer = Math.max(0, motion.burrowPhaseTimer - dt);
      motion.burrowPeekCooldown = Math.max(0, motion.burrowPeekCooldown - dt);

      // Threat evaluation (predators/synapsids/amphibians, active vehicle, sprinting player, or player rushing)
      let threatX = playerPos.x;
      let threatZ = playerPos.z;
      let threatDist = 999;
      let emergencyBoltThreat = false;

      if (eco?.playerInVehicle && distToPlayer < 10.5) {
        threatDist = distToPlayer;
        threatX = playerPos.x;
        threatZ = playerPos.z;
        emergencyBoltThreat = distToPlayer < 9.5;
      } else if ((isPlayerSprinting && distToPlayer < 9.0) || distToPlayer < (isBolosaurid ? 4.8 : 4.2)) {
        threatDist = distToPlayer;
        threatX = playerPos.x;
        threatZ = playerPos.z;
        emergencyBoltThreat = true;
      } else if (distToPlayer < 7.8) {
        threatDist = distToPlayer;
        threatX = playerPos.x;
        threatZ = playerPos.z;
      }

      if (allCreatures) {
        for (let i = 0; i < allCreatures.length; i++) {
          const other = allCreatures[i].state;
          if (other.id === state.id || other.isDead || other.species.habitat !== 'terrestrial') continue;
          if (
            other.species.rigTemplate === 'cynodont_mammaliaform' ||
            other.species.rigTemplate === 'parareptile_micro'
          ) {
            continue;
          }
          const d = Math.hypot(other.position.x - state.position.x, other.position.z - state.position.z);
          const triggerRadius =
            other.species.diet === 'carnivore' ? (isBolosaurid ? 15.5 : 14.0) : 9.0;
          if (d < triggerRadius) {
            emergencyBoltThreat = true;
          }
          if (d < threatDist) {
            threatDist = d;
            threatX = other.position.x;
            threatZ = other.position.z;
          }
        }
      }

      const burrowDangerClear = !emergencyBoltThreat && threatDist > 9.5;
      const placeInTunnel = (tMouth: number) => {
        if (!burrow) return;
        state.position.x = THREE.MathUtils.lerp(burrow.interiorPos.x, burrow.entrancePos.x, tMouth);
        state.position.y = THREE.MathUtils.lerp(burrow.interiorPos.y, burrow.entrancePos.y, tMouth);
        state.position.z = THREE.MathUtils.lerp(burrow.interiorPos.z, burrow.entrancePos.z, tMouth);
        state.rotationY = burrow.facingYaw;
        motion.desiredHeading = burrow.facingYaw;
      };

      const isCurrentlyInsideOrPeeking =
        motion.burrowPhase === 'hidden_inside' ||
        motion.burrowPhase === 'resting_in_burrow' ||
        motion.burrowPhase === 'peek_tunnel' ||
        motion.burrowPhase === 'emerge_pause';

      // Trigger Panic Bolt Home if danger rushes while outside or peeking
      if (emergencyBoltThreat) {
        if (isCurrentlyInsideOrPeeking && burrow) {
          if (motion.burrowPhase === 'peek_tunnel' || motion.burrowPhase === 'emerge_pause') {
            motion.burrowPhase = 'hidden_inside';
            motion.burrowWaitAfterDanger = 15.0 + Math.random() * 10.0;
          } else {
            motion.burrowWaitAfterDanger = Math.max(motion.burrowWaitAfterDanger, 15.0 + Math.random() * 10.0);
          }
        } else if (burrow) {
          if (motion.burrowPhase !== 'bolt_to_burrow') {
            motion.burrowPhase = 'bolt_to_burrow';
            state.targetPosition = { ...burrow.entrancePos };
            if (distToPlayer < 18) {
              RealAudioEngine.playCreatureCall('avian_chirp', 0.22, distToPlayer);
            }
          }
        } else {
          // Fallback cover bolt if chunk has no nearby burrow
          if ((state.fearTimer ?? 0) <= 0.4) {
            const cover = FloraLifecycleSystem.findNearestUndergrowthCover(
              state.position.x,
              state.position.z,
              18,
              threatX,
              threatZ
            );
            const log = TreeToppleSystem.findNearestFallenLogPosition(state.position.x, state.position.z, 18);
            if (cover) {
              state.targetPosition = { x: cover.x, y: cover.y, z: cover.z };
            } else if (log && Math.hypot(log.x - threatX, log.z - threatZ) > threatDist) {
              state.targetPosition = { x: log.x, y: log.y, z: log.z };
            } else {
              const awayAng = Math.atan2(state.position.x - threatX, state.position.z - threatZ) + (Math.random() - 0.5) * 0.45;
              state.targetPosition = {
                x: state.position.x + Math.sin(awayAng) * 9.0,
                y: state.position.y,
                z: state.position.z + Math.cos(awayAng) * 9.0,
              };
            }
          }
          state.fearTimer = 2.4;
        }
      }

      // Execute burrow phase state machine
      if (burrow && motion.burrowPhase === 'hidden_inside') {
        ignorePlayerObstacle = true;
        placeInTunnel(0.0);
        state.isHiddenInBurrow = true;
        state.behavior = 'hidden_inside';
        state.currentAnimation = 'crouch_freeze';
        targetSpeed = 0;
        BlockbenchBurrows.setOccupancy(burrow.id, true, false);

        if (burrowDangerClear) {
          motion.burrowWaitAfterDanger = Math.max(0, motion.burrowWaitAfterDanger - dt);
          if (motion.burrowWaitAfterDanger <= 0) {
            if (!shouldShelterBySchedule && isActiveSchedule) {
              motion.burrowPhase = 'emerge_pause';
              motion.burrowPhaseTimer = 2.0;
            } else {
              motion.burrowPhase = 'resting_in_burrow';
              motion.burrowPeekCooldown = 8.0 + Math.random() * 10.0;
            }
          }
        }
      } else if (burrow && motion.burrowPhase === 'resting_in_burrow') {
        ignorePlayerObstacle = true;
        placeInTunnel(0.0);
        state.isHiddenInBurrow = true;
        state.behavior = 'resting_in_burrow';
        state.currentAnimation = 'crouch_freeze';
        targetSpeed = 0;
        BlockbenchBurrows.setOccupancy(burrow.id, true, false);

        if (!shouldShelterBySchedule && burrowDangerClear) {
          // Dusk / dawn / storm cleared -> pause cautiously at mouth for 2s before stepping out!
          motion.burrowPhase = 'emerge_pause';
          motion.burrowPhaseTimer = 2.0;
        } else if (motion.burrowPeekCooldown <= 0 && burrowDangerClear) {
          // Midday / Storm periodic snout & bright-eye peek out of tunnel entrance
          motion.burrowPhase = 'peek_tunnel';
          motion.burrowPhaseTimer = 3.6 + Math.random() * 1.8;
        }
      } else if (burrow && (motion.burrowPhase === 'peek_tunnel' || motion.burrowPhase === 'emerge_pause')) {
        ignorePlayerObstacle = true;
        placeInTunnel(0.58); // Snout, whiskers & bright dark eyes poking cleanly out of the tunnel mouth!
        state.isHiddenInBurrow = false;
        state.behavior = 'peek_tunnel';
        state.currentAnimation = 'peek_tunnel';
        targetSpeed = 0;
        BlockbenchBurrows.setOccupancy(burrow.id, true, true);

        if (motion.burrowPhase === 'peek_tunnel') {
          if (motion.burrowPhaseTimer <= 0) {
            if (!shouldShelterBySchedule && isActiveSchedule && burrowDangerClear) {
              motion.burrowPhase = 'emerge_pause';
              motion.burrowPhaseTimer = 1.6;
            } else {
              motion.burrowPhase = 'resting_in_burrow';
              motion.burrowPeekCooldown = 14.0 + Math.random() * 14.0;
            }
          }
        } else {
          // emerge_pause: 2s sniff at mouth before stepping out to forage
          if (shouldShelterBySchedule) {
            motion.burrowPhase = 'resting_in_burrow';
            motion.burrowPeekCooldown = 14.0 + Math.random() * 14.0;
          } else if (motion.burrowPhaseTimer <= 0 && burrowDangerClear) {
            motion.burrowPhase = 'foraging';
            state.position.x = burrow.entrancePos.x + Math.sin(burrow.facingYaw) * 0.28;
            state.position.z = burrow.entrancePos.z + Math.cos(burrow.facingYaw) * 0.28;
            state.position.y = RealTerrainDEM.getFootprintHeight(state.position.x, state.position.z, 0.08);
            state.behavior = 'scurry';
            state.currentAnimation = 'scurry';
            state.stateTimer = 2.5 + Math.random() * 2.0;
            state.targetPosition = null;
            BlockbenchBurrows.setOccupancy(burrow.id, false, false);
          }
        }
      } else if (burrow && motion.burrowPhase === 'bolt_to_burrow') {
        ignorePlayerObstacle = true;
        state.isHiddenInBurrow = false;
        BlockbenchBurrows.setOccupancy(burrow.id, false, false);

        const dxB = burrow.entrancePos.x - state.position.x;
        const dzB = burrow.entrancePos.z - state.position.z;
        const distB = Math.hypot(dxB, dzB);
        if (distB <= 0.62) {
          placeInTunnel(0.0);
          state.isHiddenInBurrow = true;
          if (emergencyBoltThreat) {
            motion.burrowPhase = 'hidden_inside';
            motion.burrowWaitAfterDanger = 15.0 + Math.random() * 10.0;
            state.behavior = 'hidden_inside';
          } else {
            motion.burrowPhase = 'resting_in_burrow';
            motion.burrowPeekCooldown = 12.0 + Math.random() * 12.0;
            state.behavior = 'resting_in_burrow';
          }
          state.currentAnimation = 'crouch_freeze';
          targetSpeed = 0;
          BlockbenchBurrows.setOccupancy(burrow.id, true, false);
        } else {
          state.behavior = 'bolt_to_burrow';
          state.currentAnimation = 'scurry';
          motion.desiredHeading = Math.atan2(dxB, dzB);
          targetSpeed = emergencyBoltThreat ? 3.85 : 2.55;
        }
      } else {
        // Active outside foraging (dusk, night, dawn; or midday if no burrow exists yet)
        state.isHiddenInBurrow = false;
        if (burrow) {
          BlockbenchBurrows.setOccupancy(burrow.id, false, false);
          // Return home to sleep when bright midday or heavy monsoon storm arrives
          if (shouldShelterBySchedule) {
            motion.burrowPhase = 'bolt_to_burrow';
            state.behavior = 'bolt_to_burrow';
            state.currentAnimation = 'scurry';
            state.targetPosition = { ...burrow.entrancePos };
            motion.desiredHeading = Math.atan2(
              burrow.entrancePos.x - state.position.x,
              burrow.entrancePos.z - state.position.z
            );
            targetSpeed = 2.45;
          }
        }

        if (motion.burrowPhase !== 'bolt_to_burrow') {
          if ((state.fearTimer ?? 0) > 0) {
            ignorePlayerObstacle = true;
            state.behavior = 'freeze_and_bolt';
            state.currentAnimation = 'scurry';
            motion.desiredHeading = state.targetPosition
              ? Math.atan2(state.targetPosition.x - state.position.x, state.targetPosition.z - state.position.z)
              : Math.atan2(state.position.x - threatX, state.position.z - threatZ);
            const dCov = state.targetPosition
              ? Math.hypot(state.targetPosition.x - state.position.x, state.targetPosition.z - state.position.z)
              : 99;
            targetSpeed = dCov > 0.6 ? 3.25 : 0;
            if (dCov <= 0.6) state.fearTimer = 0;
          } else if (threatDist < (eco?.playerInVehicle ? 10.0 : 7.8)) {
            state.behavior = 'freeze_and_bolt';
            state.currentAnimation = 'crouch_freeze';
            targetSpeed = 0;
          } else {
            // Night Campfire Detail: Adelobasileus cautiously approaches 4m–6m from a placed Campfire to snap insects in firelight!
            let nearbyCampfire: { id: string; x: number; y: number; z: number } | null = null;
            if (!isBolosaurid && isDeepNight && eco?.campfires && eco.campfires.length > 0 && !isPlayerSprinting) {
              let bestFireDist = 26.0;
              for (let i = 0; i < eco.campfires.length; i++) {
                const cf = eco.campfires[i];
                const dFire = Math.hypot(cf.x - state.position.x, cf.z - state.position.z);
                if (dFire < bestFireDist) {
                  bestFireDist = dFire;
                  nearbyCampfire = cf;
                }
              }
            }

            const pickUndergrowthSpot = () => {
              if (nearbyCampfire && distToPlayer > 5.0 && Math.random() < 0.68) {
                const ang = Math.random() * Math.PI * 2;
                const rad = 4.2 + Math.random() * 1.6; // 4m–5.8m edge of campfire glow
                return {
                  x: nearbyCampfire.x + Math.sin(ang) * rad,
                  y: nearbyCampfire.y,
                  z: nearbyCampfire.z + Math.cos(ang) * rad,
                  isCampfireSpot: true,
                };
              }
              const homeX = burrow ? burrow.x : state.position.x;
              const homeZ = burrow ? burrow.z : state.position.z;
              const log =
                Math.random() < 0.35 ? TreeToppleSystem.findNearestFallenLogPosition(homeX, homeZ, 24) : null;
              if (log && Math.hypot(log.x - state.position.x, log.z - state.position.z) > 1.2) {
                return {
                  x: log.x + (Math.random() - 0.5) * 0.9,
                  y: log.y,
                  z: log.z + (Math.random() - 0.5) * 0.9,
                  isCampfireSpot: false,
                };
              }
              const flora = FloraLifecycleSystem.findNearestUndergrowthCover(homeX, homeZ, 24);
              if (flora && Math.hypot(flora.x - state.position.x, flora.z - state.position.z) > 1.2) {
                return {
                  x: flora.x + (Math.random() - 0.5) * 0.65,
                  y: flora.y,
                  z: flora.z + (Math.random() - 0.5) * 0.65,
                  isCampfireSpot: false,
                };
              }
              const ang = state.rotationY + (Math.random() - 0.5) * 2.1;
              const dist = 4.0 + Math.random() * 6.5;
              const candX = state.position.x + Math.sin(ang) * dist;
              const candZ = state.position.z + Math.cos(ang) * dist;
              if (burrow && Math.hypot(candX - burrow.x, candZ - burrow.z) > 34) {
                return {
                  x: burrow.x + (Math.random() - 0.5) * 10,
                  y: burrow.y,
                  z: burrow.z + (Math.random() - 0.5) * 10,
                  isCampfireSpot: false,
                };
              }
              return { x: candX, y: state.position.y, z: candZ, isCampfireSpot: false };
            };

            if (state.stateTimer <= 0) {
              if (state.behavior === 'scurry') {
                if (Math.random() < 0.64) {
                  state.behavior = 'forage_insects';
                  state.currentAnimation = 'forage_insects';
                  state.stateTimer = 2.4 + Math.random() * 2.0;
                } else {
                  state.behavior = 'sniff_rear';
                  state.currentAnimation = 'sniff_rear';
                  state.stateTimer = 1.6 + Math.random() * 1.4;
                }
              } else if (state.behavior === 'forage_insects') {
                if (Math.random() < 0.45) {
                  state.behavior = 'sniff_rear';
                  state.currentAnimation = 'sniff_rear';
                  state.stateTimer = 1.6 + Math.random() * 1.3;
                } else {
                  const spot = pickUndergrowthSpot();
                  motion.burrowPhase = spot.isCampfireSpot ? 'campfire_forage' : 'foraging';
                  state.behavior = 'scurry';
                  state.currentAnimation = 'scurry';
                  state.targetPosition = { x: spot.x, y: spot.y, z: spot.z };
                  state.stateTimer = 3.2 + Math.random() * 2.4;
                }
              } else {
                const spot = pickUndergrowthSpot();
                motion.burrowPhase = spot.isCampfireSpot ? 'campfire_forage' : 'foraging';
                state.behavior = 'scurry';
                state.currentAnimation = 'scurry';
                state.targetPosition = { x: spot.x, y: spot.y, z: spot.z };
                state.stateTimer = 3.2 + Math.random() * 2.4;
              }
              if (distToPlayer < 20 && Math.random() < 0.24) {
                RealAudioEngine.playCreatureCall('avian_chirp', 0.22, distToPlayer);
              }
            }

            if (state.behavior === 'scurry') {
              if (!state.targetPosition) {
                const spot = pickUndergrowthSpot();
                motion.burrowPhase = spot.isCampfireSpot ? 'campfire_forage' : 'foraging';
                state.targetPosition = { x: spot.x, y: spot.y, z: spot.z };
              }
              const dxT = state.targetPosition.x - state.position.x;
              const dzT = state.targetPosition.z - state.position.z;
              const dT = Math.hypot(dxT, dzT);
              if (dT > 0.55) {
                motion.desiredHeading = Math.atan2(dxT, dzT);
                state.currentAnimation = 'scurry';
                targetSpeed = motion.burrowPhase === 'campfire_forage' ? 1.85 : 2.15;
              } else {
                state.behavior = 'forage_insects';
                state.currentAnimation = 'forage_insects';
                state.stateTimer = 2.4 + Math.random() * 1.8;
                targetSpeed = 0;
              }
            } else if (state.behavior === 'forage_insects') {
              state.currentAnimation = 'forage_insects';
              targetSpeed = 0;
            } else {
              state.currentAnimation = 'sniff_rear';
              targetSpeed = 0;
            }
          }
        }
      }
    } else if (isRhamphorhynchid && isCoastalPterosaur) {
      // =====================================================================
      // 1D. CAMPYLOGNATHOIDES & COASTAL PTEROSAUR 4-STATE SHORE-TO-SHORE AI
      //     (Transit Shore-to-Shore, Coastal Patrol, Approach & Perch, Flocking)
      // =====================================================================
      ignorePlayerObstacle = true;
      motion.aerialPhaseTimer = Math.max(0, motion.aerialPhaseTimer - dt);
      motion.aerialSplashCooldown = Math.max(0, motion.aerialSplashCooldown - dt);
      motion.flightSkimTimer = Math.max(0, motion.flightSkimTimer - dt);
      motion.flightSkimCooldown = Math.max(0, motion.flightSkimCooldown - dt);

      const effLocalWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(state.position.x, state.position.z);
      const todHours = eco?.timeOfDayHours ?? 18.0;
      const isTwilightActive = todHours < 7.0 || todHours >= 17.5;
      const maxCruiseSpeed = state.species.id === 'campylognathoides' ? 10.6 : 9.4;
      const SLOWING_RADIUS = 18.0;

      // Ensure sparse coastal waypoint graph is ready & acquire an initial destination if unset
      CoastalFlightNetwork.ensureGraphNear(state.position.x, state.position.z);
      let activeNode = CoastalFlightNetwork.getNodeById(motion.flightWaypointId);
      if (!activeNode) {
        activeNode = CoastalFlightNetwork.pickShoreToShoreDestination(
          state.position.x,
          state.position.z,
          null,
          true
        );
        motion.flightWaypointId = activeNode ? activeNode.id : null;
      }

      // A. Evade breaching marine predators or startling proximity while perched
      let breachDangerX = 0;
      let breachDangerZ = 0;
      let hasBreachDanger = false;
      if (allCreatures) {
        for (let i = 0; i < allCreatures.length; i++) {
          const other = allCreatures[i].state;
          if (other.id === state.id || other.isDead) continue;
          if (
            other.species.id === 'mosasaurus' ||
            other.species.id === 'prognathodon' ||
            other.species.id === 'platypterygius' ||
            other.species.id === 'kronosaurus' ||
            other.species.id === 'taniwhasaurus' ||
            other.species.id === 'moanasaurus'
          ) {
            const otherMotion = getMotionById(other.id);
            const surfacing =
              otherMotion?.marinePhase === 'lunge' ||
              otherMotion?.marinePhase === 'thrash_prey' ||
              other.behavior === 'attack' ||
              other.position.y > effLocalWaterY - 1.3;
            const dPred = Math.hypot(other.position.x - state.position.x, other.position.z - state.position.z);
            if (surfacing && dPred < 20.0 && state.position.y < effLocalWaterY + 6.5) {
              hasBreachDanger = true;
              breachDangerX = other.position.x;
              breachDangerZ = other.position.z;
              break;
            }
          }
        }
      }

      const startleDist = eco?.playerInVehicle ? 8.0 : 4.6;
      const isPerchedStatic =
        motion.flightState === 'approach_perch' &&
        motion.flightPerchTarget !== null &&
        Math.hypot(motion.flightPerchTarget.x - state.position.x, motion.flightPerchTarget.z - state.position.z) <= 0.75;
      const playerStartle = isPerchedStatic && distToPlayer < startleDist;

      if (hasBreachDanger || playerStartle) {
        const threatX = hasBreachDanger ? breachDangerX : playerPos.x;
        const threatZ = hasBreachDanger ? breachDangerZ : playerPos.z;
        motion.flightState = 'transit_shore_to_shore';
        motion.flightPerchTarget = null;
        motion.flightSkimTimer = 0;
        motion.aerialPhase = 'evade_breach';
        motion.aerialPhaseTimer = 2.4;
        const nextWp = CoastalFlightNetwork.pickShoreToShoreDestination(
          state.position.x,
          state.position.z,
          motion.flightWaypointId,
          true
        );
        motion.flightWaypointId = nextWp ? nextWp.id : motion.flightWaypointId;
        motion.desiredHeading = Math.atan2(state.position.x - threatX, state.position.z - threatZ);
        if (distToPlayer < 34) {
          RealAudioEngine.playCreatureCall(state.species.soundType || 'avian_chirp', 0.34, distToPlayer);
        }
      } else if (motion.aerialPhase === 'evade_breach' && motion.aerialPhaseTimer <= 0) {
        motion.aerialPhase = 'flutter_glide';
      }

      // B. Gather Reynolds Boids neighbors (Separation, Alignment, Cohesion)
      _steerSepScratch.set(0, 0);
      _steerAlignScratch.set(0, 0);
      _steerCohScratch.set(0, 0);
      let flockCount = 0;
      let flockPosSumX = 0;
      let flockPosSumZ = 0;
      let flockVelSumX = 0;
      let flockVelSumZ = 0;
      if (allCreatures) {
        for (let i = 0; i < allCreatures.length; i++) {
          const mate = allCreatures[i].state;
          if (mate.id === state.id || mate.isDead) continue;
          if (
            mate.species.id !== state.species.id &&
            mate.species.rigTemplate !== 'rhamphorhynchid_pterosaur'
          ) {
            continue;
          }
          const dx = mate.position.x - state.position.x;
          const dz = mate.position.z - state.position.z;
          const d = Math.hypot(dx, dz);
          if (d < 46.0) {
            flockCount++;
            flockPosSumX += mate.position.x;
            flockPosSumZ += mate.position.z;
            const mateSpd = Math.hypot(mate.velocity.x, mate.velocity.z);
            if (mateSpd > 0.2) {
              flockVelSumX += mate.velocity.x / mateSpd;
              flockVelSumZ += mate.velocity.z / mateSpd;
            } else {
              flockVelSumX += Math.sin(mate.rotationY);
              flockVelSumZ += Math.cos(mate.rotationY);
            }
            if (d > 0.05 && d < 5.5) {
              const push = (5.5 - d) / 5.5;
              _steerSepScratch.x -= (dx / d) * push;
              _steerSepScratch.y -= (dz / d) * push;
            }
          }
        }
      }
      if (flockCount > 0) {
        const avgX = flockPosSumX / flockCount - state.position.x;
        const avgZ = flockPosSumZ / flockCount - state.position.z;
        const avgLen = Math.hypot(avgX, avgZ);
        if (avgLen > 8.0) {
          _steerCohScratch.set(avgX / avgLen, avgZ / avgLen);
        }
        const velLen = Math.hypot(flockVelSumX, flockVelSumZ);
        if (velLen > 0.05) {
          _steerAlignScratch.set(flockVelSumX / velLen, flockVelSumZ / velLen);
        }
      }

      // C. Helper to pick a cliff ledge, boulder, fallen log, or tree roost near target shore node
      const pickCoastalPerchSpot = (anchorX: number, anchorZ: number): { x: number; y: number; z: number } | null => {
        const waterRef = AquaticBoundaryAI.getEffectiveWaterLevelAt(anchorX, anchorZ);
        const statics = CollisionSystem.queryNearbyStatic(anchorX, anchorZ, 38);
        for (let i = 0; i < statics.length; i++) {
          const c = statics[i];
          if (c.kind === 'boulder' && c.radius >= 0.7 && c.radius <= 4.0) {
            const topY = RealTerrainDEM.getRawHeight(c.x, c.z) + THREE.MathUtils.clamp(c.radius * 0.72, 0.45, 1.5);
            if (topY > waterRef + 0.45) {
              return { x: c.x, y: topY, z: c.z };
            }
          }
        }
        const tree = FloraLifecycleSystem.findNearestPerchOrSkimFlora(anchorX, anchorZ, 36, 'perch');
        if (tree && tree.y > waterRef + 0.2) {
          return { x: tree.x, y: tree.y + 3.8 * tree.scale, z: tree.z };
        }
        const dem = RealTerrainDEM.sampleTerrain(anchorX, anchorZ);
        if (dem.y > waterRef + 0.6) {
          return { x: anchorX, y: dem.y + 0.28, z: anchorZ };
        }
        return null;
      };

      // D. State transitions across the 4 flight states
      if (motion.aerialPhase !== 'evade_breach') {
        const distToNode = activeNode
          ? Math.hypot(activeNode.x - state.position.x, activeNode.z - state.position.z)
          : 999;

        if (motion.flightState === 'transit_shore_to_shore' || motion.flightState === 'flocking') {
          if (!activeNode || distToNode < SLOWING_RADIUS) {
            const shouldPerch =
              activeNode &&
              !activeNode.overWater &&
              (activeNode.kind === 'cliff_roost' || Math.random() < 0.42);
            if (shouldPerch && activeNode) {
              const roost = pickCoastalPerchSpot(activeNode.x, activeNode.z);
              if (roost) {
                motion.flightState = 'approach_perch';
                motion.flightPerchTarget = roost;
                motion.aerialPhaseTimer = 7.0 + Math.random() * 5.0;
              } else {
                motion.flightState = 'coastal_patrol';
                motion.aerialPhaseTimer = 8.0 + Math.random() * 6.0;
              }
            } else {
              motion.flightState = 'coastal_patrol';
              motion.aerialPhaseTimer = 8.0 + Math.random() * 7.0;
            }
          } else if (motion.flightState === 'transit_shore_to_shore' && flockCount >= 1 && distToNode > 34) {
            motion.flightState = 'flocking';
          } else if (motion.flightState === 'flocking' && flockCount === 0) {
            motion.flightState = 'transit_shore_to_shore';
          }
        } else if (motion.flightState === 'coastal_patrol') {
          // Dusk/night twilight bias triggers brief shallow water-skimming passes over water margins
          if (
            motion.flightSkimTimer <= 0 &&
            motion.flightSkimCooldown <= 0 &&
            (isTwilightActive ? Math.random() < 0.72 : Math.random() < 0.34)
          ) {
            const surfNow = AquaticBoundaryAI.classifySurfaceMedium(state.position.x, state.position.z);
            if (surfNow.medium === 'OCEAN' || surfNow.isCoastalMargin) {
              motion.flightSkimTimer = 2.6 + Math.random() * 1.4;
              motion.flightSkimCooldown = isTwilightActive ? 4.2 : 7.5;
            }
          }
          if (motion.aerialPhaseTimer <= 0 && motion.flightSkimTimer <= 0) {
            const nextWp = CoastalFlightNetwork.pickShoreToShoreDestination(
              state.position.x,
              state.position.z,
              motion.flightWaypointId,
              true
            );
            if (nextWp) {
              motion.flightWaypointId = nextWp.id;
              activeNode = nextWp;
              motion.flightState = flockCount >= 1 ? 'flocking' : 'transit_shore_to_shore';
              motion.aerialPhaseTimer = 14.0 + Math.random() * 8.0;
              motion.aerialCruiseAlt = 7.2 + Math.random() * 4.2;
            } else {
              motion.aerialPhaseTimer = 8.0;
            }
          }
        } else if (motion.flightState === 'approach_perch') {
          if (!motion.flightPerchTarget) {
            motion.flightState = 'coastal_patrol';
            motion.aerialPhaseTimer = 6.0;
          } else if (motion.aerialPhaseTimer <= 0) {
            // Take off again toward another island margin or shore!
            motion.flightPerchTarget = null;
            const nextWp = CoastalFlightNetwork.pickShoreToShoreDestination(
              state.position.x,
              state.position.z,
              motion.flightWaypointId,
              true
            );
            if (nextWp) {
              motion.flightWaypointId = nextWp.id;
              activeNode = nextWp;
            }
            motion.flightState = flockCount >= 1 ? 'flocking' : 'transit_shore_to_shore';
            motion.aerialPhaseTimer = 12.0 + Math.random() * 6.0;
            motion.aerialCruiseAlt = 7.5 + Math.random() * 4.0;
            if (distToPlayer < 28 && Math.random() < 0.4) {
              RealAudioEngine.playCreatureCall(state.species.soundType || 'avian_chirp', 0.28, distToPlayer);
            }
          }
        }
      }

      // E. Compute Craig Reynolds weighted steering forces
      // 1. Seek vector (toward waypoint or patrol anchor)
      _steerSeekScratch.set(0, 0);
      if (motion.flightState === 'approach_perch' && motion.flightPerchTarget) {
        const dx = motion.flightPerchTarget.x - state.position.x;
        const dz = motion.flightPerchTarget.z - state.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.05) {
          _steerSeekScratch.set(dx / d, dz / d);
        }
      } else if (activeNode) {
        const dx = activeNode.x - state.position.x;
        const dz = activeNode.z - state.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.5) {
          _steerSeekScratch.set(dx / d, dz / d);
        }
      }

      // 2. Gentle Wander arc (sinusoidal drift added to Seek/Patrol so flight paths arc organically)
      motion.flightWanderAngle += (Math.sin(state.animationTime * 0.8 + Number(state.id) * 1.7) * 0.9 + (Math.random() - 0.5) * 0.6) * dt;
      const patrolBaseAngle =
        motion.flightState === 'coastal_patrol' && activeNode
          ? Math.atan2(activeNode.x - state.position.x, activeNode.z - state.position.z) +
            Math.sin(state.animationTime * 0.45 + Number(state.id) * 2.1) * 1.15
          : state.rotationY + Math.sin(motion.flightWanderAngle) * 0.55;
      _steerWanderScratch.set(Math.sin(patrolBaseAngle), Math.cos(patrolBaseAngle));

      // 3. Three-ray Obstacle Avoidance (terrain cliff spires, peaks & tall canopy)
      _steerAvoidScratch.set(0, 0);
      const fwdX = Math.sin(state.rotationY);
      const fwdZ = Math.cos(state.rotationY);
      const probeSpecs: [number, number][] = [
        [0, 14.0],
        [-0.44, 12.0],
        [0.44, 12.0],
      ];
      for (let r = 0; r < probeSpecs.length; r++) {
        const ang = state.rotationY + probeSpecs[r][0];
        const distProbe = probeSpecs[r][1];
        const px = state.position.x + Math.sin(ang) * distProbe;
        const pz = state.position.z + Math.cos(ang) * distProbe;
        const terrY = RealTerrainDEM.getRawHeight(px, pz);
        if (terrY > state.position.y - 2.4) {
          // Turn away from rising cliff face or ridge
          const pushAngle = probeSpecs[r][0] === 0 ? state.rotationY + 1.15 : state.rotationY - Math.sign(probeSpecs[r][0]) * 1.1;
          _steerAvoidScratch.x += Math.sin(pushAngle) * 1.4;
          _steerAvoidScratch.y += Math.cos(pushAngle) * 1.4;
        }
      }
      const nearObs = CollisionSystem.queryNearbyStatic(state.position.x + fwdX * 6.0, state.position.z + fwdZ * 6.0, 6.5);
      for (let i = 0; i < nearObs.length; i++) {
        const ob = nearObs[i];
        const ox = state.position.x - ob.x;
        const oz = state.position.z - ob.z;
        const od = Math.hypot(ox, oz);
        const minClear = ob.radius + 2.4;
        if (od > 0.05 && od < minClear && state.position.y < RealTerrainDEM.getRawHeight(ob.x, ob.z) + 5.5) {
          const strength = (minClear - od) / minClear;
          _steerAvoidScratch.x += (ox / od) * strength * 1.5;
          _steerAvoidScratch.y += (oz / od) * strength * 1.5;
        }
      }

      // F. Combine weighted steering forces per active state & clamp to maxCruiseSpeed
      _steerSumScratch.set(0, 0);
      if (motion.aerialPhase === 'evade_breach') {
        state.behavior = 'evade_breach';
        state.currentAnimation = 'fly';
        targetSpeed = maxCruiseSpeed * 1.12;
      } else if (motion.flightState === 'approach_perch' && motion.flightPerchTarget) {
        const dPerch = Math.hypot(
          motion.flightPerchTarget.x - state.position.x,
          motion.flightPerchTarget.z - state.position.z
        );
        state.behavior = 'perch_idle';
        if (dPerch <= 0.55) {
          state.currentAnimation = 'perch_idle';
          targetSpeed = 0;
        } else {
          // Reynolds Arrival: smoothly taper speed inside SLOWING_RADIUS (18m)
          const arrivalRatio = THREE.MathUtils.clamp(dPerch / SLOWING_RADIUS, 0.14, 1.0);
          _steerSumScratch
            .copy(_steerSeekScratch)
            .multiplyScalar(1.35)
            .addScaledVector(_steerAvoidScratch, 1.2);
          state.currentAnimation = dPerch > 4.0 ? 'glide' : 'fly';
          targetSpeed = maxCruiseSpeed * arrivalRatio * 0.78;
        }
      } else if (motion.flightState === 'transit_shore_to_shore') {
        state.behavior = 'flutter_glide';
        const cycleWave = Math.sin(state.animationTime * 1.25 + Number(state.id) * 1.7);
        state.currentAnimation = cycleWave > 0.05 ? 'glide' : 'fly';
        _steerSumScratch
          .addScaledVector(_steerSeekScratch, 1.25)
          .addScaledVector(_steerAvoidScratch, 1.55)
          .addScaledVector(_steerWanderScratch, 0.28)
          .addScaledVector(_steerSepScratch, 0.85);
        targetSpeed = cycleWave > 0.05 ? maxCruiseSpeed * 0.94 : maxCruiseSpeed;
      } else if (motion.flightState === 'flocking') {
        state.behavior = 'flutter_glide';
        const cycleWave = Math.sin(state.animationTime * 1.2 + Number(state.id) * 1.4);
        state.currentAnimation = cycleWave > 0.1 ? 'glide' : 'fly';
        _steerSumScratch
          .addScaledVector(_steerSeekScratch, 0.95)
          .addScaledVector(_steerAvoidScratch, 1.5)
          .addScaledVector(_steerSepScratch, 1.35)
          .addScaledVector(_steerAlignScratch, 0.75)
          .addScaledVector(_steerCohScratch, 0.55)
          .addScaledVector(_steerWanderScratch, 0.2);
        targetSpeed = maxCruiseSpeed * (cycleWave > 0.1 ? 0.9 : 0.98);
      } else {
        // Coastal Patrol / Foraging (shallow belemnoid surface-dipping loops)
        if (motion.flightSkimTimer > 0) {
          state.behavior = 'river_swoop';
          state.currentAnimation = 'swoop_skim';
          targetSpeed = maxCruiseSpeed * 0.86;
          if (
            eco?.waterEvents &&
            motion.aerialSplashCooldown <= 0 &&
            effLocalWaterY - RealTerrainDEM.getRawHeight(state.position.x, state.position.z) >= 0.35 &&
            state.position.y <= effLocalWaterY + 1.5
          ) {
            eco.waterEvents.emitSplash(state.position.x, state.position.z, 0.35, 'prey', playerPos, state.id);
            motion.aerialSplashCooldown = 1.35;
          }
        } else {
          state.behavior = 'flutter_glide';
          const cycleWave = Math.sin(state.animationTime * 1.3 + Number(state.id) * 1.9);
          state.currentAnimation = cycleWave > 0.15 ? 'glide' : 'fly';
          targetSpeed = maxCruiseSpeed * (isTwilightActive ? 0.8 : 0.74);
        }
        _steerSumScratch
          .addScaledVector(_steerWanderScratch, 1.05)
          .addScaledVector(_steerSeekScratch, 0.48)
          .addScaledVector(_steerAvoidScratch, 1.55)
          .addScaledVector(_steerSepScratch, 1.05)
          .addScaledVector(_steerCohScratch, 0.35);
      }

      if (motion.aerialPhase !== 'evade_breach' && targetSpeed > 0.05 && _steerSumScratch.lengthSq() > 0.001) {
        motion.desiredHeading = Math.atan2(_steerSumScratch.x, _steerSumScratch.y);
      }
    } else if (isRhamphorhynchid) {
      // =====================================================================
      // 1E. BELLUBRUNNUS ROTHGAENGERI (River-Skimming, Waterfall & Perching AI)
      // =====================================================================
      ignorePlayerObstacle = true;
      motion.aerialPhaseTimer = Math.max(0, motion.aerialPhaseTimer - dt);
      motion.aerialSplashCooldown = Math.max(0, motion.aerialSplashCooldown - dt);

      const isBat = state.species.rigTemplate === 'eocene_bat';
      const effLocalWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(state.position.x, state.position.z);
      const riverEval = CustomRiverSystem.evaluateRiverGeometry(state.position.x, state.position.z);
      const isLostBasin = getActiveRegion() === 'lost_basin';
      const localWaterY =
        !isLostBasin || isBat
          ? effLocalWaterY
          : riverEval.isUpperCascade
            ? VALLEY_WATER_Y + 14.0
            : VALLEY_WATER_Y;

      // 1. Check for breaching marine predators (Mosasaurus / Prognathodon) nearby -> evade upward!
      let breachDangerX = 0;
      let breachDangerZ = 0;
      let hasBreachDanger = false;
      if (allCreatures) {
        for (let i = 0; i < allCreatures.length; i++) {
          const other = allCreatures[i].state;
          if (other.id === state.id || other.isDead) continue;
          if (
            other.species.id === 'mosasaurus' ||
            other.species.id === 'prognathodon' ||
            other.species.id === 'platypterygius' ||
            other.species.id === 'kronosaurus'
          ) {
            const otherMotion = getMotionById(other.id);
            const isSurfacingOrLunging =
              otherMotion?.marinePhase === 'lunge' ||
              otherMotion?.marinePhase === 'thrash_prey' ||
              otherMotion?.marinePhase === 'swallow_prey' ||
              other.behavior === 'attack' ||
              other.behavior === 'ambush_sprint' ||
              other.position.y > localWaterY - 1.35;
            const dMosa = Math.hypot(other.position.x - state.position.x, other.position.z - state.position.z);
            if (isSurfacingOrLunging && dMosa < 19.0 && state.position.y < localWaterY + 6.5) {
              hasBreachDanger = true;
              breachDangerX = other.position.x;
              breachDangerZ = other.position.z;
              break;
            }
          }
        }
      }

      // Startle off perch if explorer or vehicle rushes close
      const playerStartle =
        motion.aerialPhase === 'perch_idle' &&
        distToPlayer < (eco?.playerInVehicle ? 7.5 : 4.2);

      if (hasBreachDanger || playerStartle) {
        if (motion.aerialPhase !== 'evade_breach') {
          motion.aerialPhase = 'evade_breach';
          motion.aerialPhaseTimer = hasBreachDanger ? 2.6 : 2.1;
          motion.aerialPerchSpot = null;
          motion.aerialSwoopTarget = null;
          const threatX = hasBreachDanger ? breachDangerX : playerPos.x;
          const threatZ = hasBreachDanger ? breachDangerZ : playerPos.z;
          motion.desiredHeading = Math.atan2(state.position.x - threatX, state.position.z - threatZ);
          if (distToPlayer < 32) {
            RealAudioEngine.playCreatureCall(state.species.soundType || 'avian_chirp', 0.32, distToPlayer);
          }
        }
      }

      // 2. Compute flock cohesion & soft separation with nearby flockmates
      let flockCount = 0;
      let flockSumX = 0;
      let flockSumZ = 0;
      let sepX = 0;
      let sepZ = 0;
      if (allCreatures) {
        for (let i = 0; i < allCreatures.length; i++) {
          const mate = allCreatures[i].state;
          if (mate.id === state.id || mate.isDead) continue;
          if (
            mate.species.rigTemplate !== 'rhamphorhynchid_pterosaur' &&
            mate.species.rigTemplate !== state.species.rigTemplate
          )
            continue;
          const dx = mate.position.x - state.position.x;
          const dz = mate.position.z - state.position.z;
          const d = Math.hypot(dx, dz);
          if (d < 44.0) {
            flockCount++;
            flockSumX += mate.position.x;
            flockSumZ += mate.position.z;
            if (d > 0.05 && d < 2.2) {
              const push = (2.2 - d) / 2.2;
              sepX -= (dx / d) * push;
              sepZ -= (dz / d) * push;
            }
          }
        }
      }

      // 3. Pick a clean riverside/mangrove perch (boulder, fallen timber log, or riverside tree/mangrove branch)
      const pickPerchSpot = (): { x: number; y: number; z: number; yaw: number } | null => {
        const candidates: { x: number; y: number; z: number; yaw: number }[] = [];
        const waterRef = Math.max(VALLEY_WATER_Y, effLocalWaterY);

        const statics = CollisionSystem.queryNearbyStatic(state.position.x, state.position.z, 34);
        for (let i = 0; i < statics.length; i++) {
          const c = statics[i];
          if (c.kind === 'boulder' && c.radius >= 0.65 && c.radius <= 3.6) {
            const topY = RealTerrainDEM.getRawHeight(c.x, c.z) + THREE.MathUtils.clamp(c.radius * 0.72, 0.38, 1.35);
            const cWater = AquaticBoundaryAI.getEffectiveWaterLevelAt(c.x, c.z);
            if (topY > Math.max(waterRef, cWater) + 0.35) {
              const rev = CustomRiverSystem.evaluateRiverGeometry(c.x, c.z);
              candidates.push({
                x: c.x,
                y: topY,
                z: c.z,
                yaw: Math.atan2(rev.nearestX - c.x, rev.nearestZ - c.z),
              });
            }
          }
        }

        const log = TreeToppleSystem.findNearestFallenLogPosition(state.position.x, state.position.z, 34);
        if (log && log.y > Math.max(waterRef, AquaticBoundaryAI.getEffectiveWaterLevelAt(log.x, log.z)) + 0.25) {
          const rev = CustomRiverSystem.evaluateRiverGeometry(log.x, log.z);
          candidates.push({
            x: log.x,
            y: log.y + 0.34,
            z: log.z,
            yaw: Math.atan2(rev.nearestX - log.x, rev.nearestZ - log.z),
          });
        }

        const tree = FloraLifecycleSystem.findNearestPerchOrSkimFlora(state.position.x, state.position.z, 36, 'perch');
        if (tree && tree.y > Math.max(waterRef, AquaticBoundaryAI.getEffectiveWaterLevelAt(tree.x, tree.z)) + 0.15) {
          const rev = CustomRiverSystem.evaluateRiverGeometry(tree.x, tree.z);
          const toWaterYaw = Math.atan2(rev.nearestX - tree.x, rev.nearestZ - tree.z);
          const branchOff = 0.95 * tree.scale;
          candidates.push({
            x: tree.x + Math.sin(toWaterYaw) * branchOff,
            y: tree.y + (isBat ? 3.35 : 4.15) * tree.scale,
            z: tree.z + Math.cos(toWaterYaw) * branchOff,
            yaw: toWaterYaw,
          });
        }

        if (candidates.length === 0) return null;
        return candidates[Math.floor(Math.random() * candidates.length)];
      };

      // 4. Phase transitions (also check for nearby dragonflies/insects to snatch mid-air!)
      const nearestDragonfly =
        !hasBreachDanger && !playerStartle
          ? (eco?.dragonflySwarms?.findNearestActive(state.position.x, state.position.z, 17.5) ?? null)
          : null;
      const todHours = eco?.timeOfDayHours ?? 18.0;
      const isTwilightActive = isBat && (todHours < 7.5 || todHours >= 16.5);

      if (nearestDragonfly && motion.aerialPhase !== 'evade_breach') {
        motion.aerialPhase = 'river_swoop';
        motion.aerialPhaseTimer = Math.max(motion.aerialPhaseTimer, 2.4);
        motion.aerialPerchSpot = null;
        motion.aerialSwoopTarget = {
          x: nearestDragonfly.position.x,
          y: nearestDragonfly.position.y,
          z: nearestDragonfly.position.z,
        };
      } else if (motion.aerialPhaseTimer <= 0) {
        if (motion.aerialPhase === 'evade_breach') {
          motion.aerialPhase = 'flutter_glide';
          motion.aerialPhaseTimer = 4.5 + Math.random() * 4.0;
          motion.aerialCruiseAlt = 4.0 + Math.random() * 2.5;
        } else if (motion.aerialPhase === 'river_swoop') {
          motion.aerialSwoopTarget = null;
          const perchChance = isBat ? (isTwilightActive ? 0.28 : 0.56) : 0.36;
          if (Math.random() < perchChance) {
            const spot = pickPerchSpot();
            if (spot) {
              motion.aerialPhase = 'perch_idle';
              motion.aerialPerchSpot = spot;
              motion.aerialPhaseTimer = (isBat && !isTwilightActive ? 9.5 : 7.0) + Math.random() * 5.0;
            } else {
              motion.aerialPhase = 'flutter_glide';
              motion.aerialPhaseTimer = 5.0 + Math.random() * 4.5;
            }
          } else {
            motion.aerialPhase = 'flutter_glide';
            motion.aerialPhaseTimer = 4.5 + Math.random() * 5.0;
            motion.aerialCruiseAlt = 3.2 + Math.random() * 2.8;
          }
        } else if (motion.aerialPhase === 'perch_idle') {
          motion.aerialPerchSpot = null;
          motion.aerialPhase = isBat && isTwilightActive ? 'river_swoop' : 'flutter_glide';
          motion.aerialPhaseTimer = isBat && isTwilightActive ? 3.5 + Math.random() * 2.5 : 5.0 + Math.random() * 4.5;
          motion.aerialCruiseAlt = 3.6 + Math.random() * 2.4;
          if (distToPlayer < 26 && Math.random() < 0.35) {
            RealAudioEngine.playCreatureCall(state.species.soundType || 'avian_chirp', 0.32, distToPlayer);
          }
        } else {
          // From flutter_glide -> periodic river_swoop or perch_idle
          const roll = Math.random();
          const swoopThreshold = isBat ? (isTwilightActive ? 0.68 : 0.36) : 0.54;
          const perchThreshold = isBat ? (isTwilightActive ? 0.84 : 0.80) : 0.78;
          if (roll < swoopThreshold) {
            motion.aerialPhase = 'river_swoop';
            motion.aerialPhaseTimer = 3.2 + Math.random() * 2.2;
            const skimFlora = Math.random() < 0.42
              ? FloraLifecycleSystem.findNearestPerchOrSkimFlora(state.position.x, state.position.z, 38, 'skim')
              : null;
            if (skimFlora) {
              motion.aerialSwoopTarget = {
                x: skimFlora.x,
                y: Math.max(skimFlora.y, isBat ? effLocalWaterY : VALLEY_WATER_Y) + 1.25,
                z: skimFlora.z,
              };
            } else {
              const alongStep = 14.0 + Math.random() * 14.0;
              const latOffset = (Math.random() - 0.5) * riverEval.channelHalfWidth * 0.9;
              const tx = riverEval.nearestX + riverEval.dirX * alongStep - riverEval.dirZ * latOffset;
              const tz = riverEval.nearestZ + riverEval.dirZ * alongStep + riverEval.dirX * latOffset;
              const txGround = RealTerrainDEM.sampleTerrain(tx, tz).y;
              const txWater = AquaticBoundaryAI.getEffectiveWaterLevelAt(tx, tz);
              motion.aerialSwoopTarget = { x: tx, y: Math.max(txGround, txWater) + 1.45, z: tz };
            }
          } else if (roll < perchThreshold) {
            const spot = pickPerchSpot();
            if (spot) {
              motion.aerialPhase = 'perch_idle';
              motion.aerialPerchSpot = spot;
              motion.aerialPhaseTimer = 6.5 + Math.random() * 5.0;
            } else {
              motion.aerialPhaseTimer = 4.5 + Math.random() * 4.0;
            }
          } else {
            motion.aerialPhaseTimer = 4.5 + Math.random() * 4.5;
            motion.aerialCruiseAlt = 3.2 + Math.random() * 2.8;
          }
        }
      }

      // 5. Execute active Bellubrunnus / Aegyptonycteris phase
      if (motion.aerialPhase === 'evade_breach') {
        state.behavior = 'evade_breach';
        state.currentAnimation = 'fly';
        targetSpeed = 11.4;
      } else if (motion.aerialPhase === 'perch_idle' && motion.aerialPerchSpot) {
        const sp = motion.aerialPerchSpot;
        const dx = sp.x - state.position.x;
        const dz = sp.z - state.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.45) {
          state.behavior = 'perch_idle';
          state.currentAnimation = d > 3.0 ? 'glide' : 'fly';
          motion.desiredHeading = Math.atan2(dx, dz);
          targetSpeed = THREE.MathUtils.clamp(d * 1.45, 2.2, 6.2);
        } else {
          state.behavior = 'perch_idle';
          state.currentAnimation = 'perch_idle';
          motion.desiredHeading = sp.yaw;
          targetSpeed = 0;
        }
      } else if (motion.aerialPhase === 'river_swoop') {
        state.behavior = 'river_swoop';
        state.currentAnimation = 'swoop_skim';
        if (motion.aerialSwoopTarget) {
          const dx = motion.aerialSwoopTarget.x - state.position.x;
          const dy = motion.aerialSwoopTarget.y - state.position.y;
          const dz = motion.aerialSwoopTarget.z - state.position.z;
          const d = Math.hypot(dx, dz);
          const d3 = Math.hypot(dx, dy, dz);
          if (nearestDragonfly && d3 < 1.55) {
            // Snatch live dragonfly mid-air!
            eco?.dragonflySwarms?.catchDragonfly(nearestDragonfly.id);
            state.attackAnimTimer = 0.35;
            motion.aerialSwoopTarget = null;
            motion.aerialPhase = 'flutter_glide';
            motion.aerialPhaseTimer = 3.8 + Math.random() * 3.0;
            motion.aerialCruiseAlt = 3.6 + Math.random() * 2.2;
            motion.desiredHeading = Math.atan2(riverEval.dirX, riverEval.dirZ);
            if (distToPlayer < 28) {
              RealAudioEngine.playCreatureCall(state.species.soundType || 'avian_chirp', 0.24, distToPlayer);
            }
          } else if (d < 2.2 && !nearestDragonfly) {
            // Pull back out along downstream river vector after skimming
            motion.aerialSwoopTarget = null;
            motion.desiredHeading = Math.atan2(riverEval.dirX, riverEval.dirZ);
          } else {
            motion.desiredHeading = Math.atan2(dx, dz);
          }
        } else {
          motion.desiredHeading = Math.atan2(riverEval.dirX, riverEval.dirZ);
        }
        targetSpeed = nearestDragonfly ? 9.4 : 8.4;

        // Skimming close over open river emits subtle water ripple rings
        if (
          eco?.waterEvents &&
          motion.aerialSplashCooldown <= 0 &&
          riverEval.distToWaterEdge <= 0.4 &&
          state.position.y <= localWaterY + 1.55
        ) {
          eco.waterEvents.emitSplash(state.position.x, state.position.z, 0.32, 'prey', playerPos, state.id);
          motion.aerialSplashCooldown = 1.45;
        }
      } else {
        // Default: fast flutter-glide patrol hugging river, cascade plunge pool (lost_basin) & mangrove/bank edges
        state.behavior = 'flutter_glide';
        const cycleWave = Math.sin(state.animationTime * 1.35 + Number(state.id) * 1.9);
        state.currentAnimation = isBat
          ? cycleWave > 0.45 ? 'glide' : 'fly'
          : cycleWave > 0.15 ? 'glide' : 'fly';
        targetSpeed = isBat ? (cycleWave > 0.45 ? 5.8 : 6.9) : cycleWave > 0.15 ? 6.8 : 7.6;

        // Wide 90-200m thermal & coastal soaring loops over cliffs, craters & shores (removing tight 22m tether!)
        const dCascade = isBat
          ? 9999
          : Math.hypot(
              state.position.x - CASCADE_PLUNGE_POOL.x,
              state.position.z - CASCADE_PLUNGE_POOL.z
            );
        if (motion.hasRoamWaypoint) {
          const dWing = Math.hypot(motion.roamWaypointX - state.position.x, motion.roamWaypointZ - state.position.z);
          if (dWing < 12.0 || motion.roamCommitTimer <= 0) {
            motion.hasRoamWaypoint = false;
          }
        }
        if (!motion.hasRoamWaypoint) {
          commitNextRoamWaypoint(state, motion, eco, nowSec, 'aerial');
        }
        let aimX = motion.roamWaypointX - state.position.x;
        let aimZ = motion.roamWaypointZ - state.position.z;
        const aimLen = Math.hypot(aimX, aimZ) || 1;
        aimX /= aimLen;
        aimZ /= aimLen;

        if (dCascade < 52.0 && Math.sin(state.animationTime * 0.14 + Number(state.id)) > 0.3) {
          const dxC = CASCADE_PLUNGE_POOL.x - state.position.x;
          const dzC = CASCADE_PLUNGE_POOL.z - state.position.z;
          const orbitSign = Number(state.id) % 2 === 0 ? 1 : -1;
          aimX = (-dzC * orbitSign + dxC * 0.25) / 60.0;
          aimZ = (dxC * orbitSign + dzC * 0.25) / 60.0;
        }

        if (flockCount > 0) {
          const cx = flockSumX / flockCount - state.position.x;
          const cz = flockSumZ / flockCount - state.position.z;
          const cLen = Math.hypot(cx, cz);
          if (cLen > 14.0) {
            aimX += (cx / cLen) * 0.45;
            aimZ += (cz / cLen) * 0.45;
          }
          aimX += sepX * 0.85;
          aimZ += sepZ * 0.85;
        }

        motion.desiredHeading = Math.atan2(aimX, aimZ);
      }
    } else if (isSemiAquaticAmp) {
      // =====================================================================
      // SEMI-AQUATIC AMBUSH PREDATORS & CHORISTODERES / TEMNOSPONDYLS:
      // - Deinosuchus schwimmeri (Aguja Brackish Bayou & Saltwater Coves):
      //   Lurks motionless at the waterline, explodes onto shore with bite_lunge + tail_sweep
      //   against Gryposaurus & careless explorers, and fiercely guards grounded sandbank nests!
      // - Bageherpeton longignathus (Pangaean Siltstone Bayou):
      //   Patrols ash-spring tarns, hunts Branchiosaurus, basks on mudbars & darts into water!
      // - Champsosaurus, Eocyclotosaurus & Hesperornis
      // =====================================================================
      if (isSteropodon) {
        // =====================================================================
        // STEROPODON GALMANI (Lightning Ridge Semi-Aquatic Monotreme Forager):
        // 1. Waddles clumsily along muddy creek banks & fern thickets near water lilies
        // 2. Dives smoothly into shallow coves to probe sandy bottom for freshwater snails/invertebrates
        // 3. Surfaces onto shoreline rocks/banks to rest & groom; slips into water if startled!
        // =====================================================================
        const curTerr = RealTerrainDEM.sampleTerrain(state.position.x, state.position.z);
        const localWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(state.position.x, state.position.z);
        const depthNow = localWaterY - curTerr.y;
        const inWater = depthNow > 0.20;
        const cycleSec = (state.animationTime + Number(state.id) * 11.7) % 36.0;
        // 0..15s: Shallow cove dive & sandy-bottom snail probing | 15..26s: Muddy creek-bank & fern waddle | 26..36s: Shoreline rock haul-out rest
        const wantWaterDive = cycleSec < 15.0;
        const wantShoreRest = cycleSec >= 26.0;

        if (distToPlayer < 5.0) {
          // Timid monotreme slips swiftly toward nearest shallow water cove if approached too closely
          const fleeWater = AquaticBoundaryAI.findStrictDeepWaterPoint(
            state.position.x,
            state.position.z,
            24,
            0.45,
            0.85
          );
          if (fleeWater) {
            motion.desiredHeading = Math.atan2(fleeWater.x - state.position.x, fleeWater.z - state.position.z);
          } else {
            motion.desiredHeading = Math.atan2(state.position.x - playerPos.x, state.position.z - playerPos.z);
          }
          state.behavior = 'flee';
          state.currentAnimation = inWater ? 'swim' : 'walk';
          targetSpeed = inWater ? 2.25 : 1.55;
          if (!inWater && depthNow > 0.08 && eco?.waterEvents && motion.marineWakeTimer <= 0) {
            motion.marineWakeTimer = 1.4;
            eco.waterEvents.emitSplash(state.position.x, state.position.z, 0.35, 'dinosaur', playerPos, state.id);
          }
        } else if (wantWaterDive) {
          // Dive & probe shallow cove sandy bottom for freshwater snails & aquatic insects!
          if (!inWater) {
            const covePt = AquaticBoundaryAI.findStrictDeepWaterPoint(
              state.position.x,
              state.position.z,
              28,
              0.42,
              0.95
            );
            if (covePt) {
              motion.desiredHeading = Math.atan2(covePt.x - state.position.x, covePt.z - state.position.z);
            } else if (state.stateTimer <= 0) {
              state.stateTimer = 3.2;
              motion.desiredHeading += (Math.random() - 0.5) * 1.4;
            }
            state.behavior = 'patrol';
            state.currentAnimation = 'walk';
            targetSpeed = 1.05;
          } else {
            if (state.stateTimer <= 0) {
              state.stateTimer = 2.6 + Math.random() * 2.8;
              if (depthNow > 2.4) {
                // Steer back toward gentle shallow cove edges (0.4m..2.2m)
                motion.desiredHeading += Math.PI * 0.65 + (Math.random() - 0.5) * 0.7;
              } else {
                motion.desiredHeading += (Math.random() - 0.5) * 1.5;
              }
              if (Math.random() < 0.25 && distToPlayer < 26) {
                RealAudioEngine.playCreatureCall('monotreme_growl', 0.48, distToPlayer);
              }
            }
            state.behavior = 'patrol';
            state.currentAnimation = 'swim';
            targetSpeed = 1.45;
            if (eco?.waterEvents && motion.marineWakeTimer <= 0 && cycleSec < 1.2) {
              motion.marineWakeTimer = 1.8;
              eco.waterEvents.emitSplash(state.position.x, state.position.z, 0.28, 'dinosaur', playerPos, state.id);
            }
          }
        } else if (wantShoreRest && !inWater && curTerr.slope <= 0.28) {
          // Haul out onto shoreline rocks / flat muddy creek bank to groom & rest
          state.behavior = 'sun_bask';
          state.currentAnimation = 'idle';
          targetSpeed = 0;
        } else {
          // Waddle clumsily along muddy creek banks and fern thickets near water lilies!
          if (inWater) {
            // Surface and paddle smoothly onto nearest dry creek bank / shoreline rock
            let bestBankAng: number | null = null;
            let bestBankDist = 24;
            for (let r = 0; r < 8; r++) {
              const ang = (r / 8) * Math.PI * 2;
              for (const dist of [4, 9, 15, 21]) {
                if (dist >= bestBankDist) break;
                const tx = state.position.x + Math.sin(ang) * dist;
                const tz = state.position.z + Math.cos(ang) * dist;
                const ts = RealTerrainDEM.sampleTerrain(tx, tz);
                const twy = AquaticBoundaryAI.getEffectiveWaterLevelAt(tx, tz);
                if (ts.y > twy + 0.12 && ts.slope <= 0.34) {
                  bestBankDist = dist;
                  bestBankAng = ang;
                  break;
                }
              }
            }
            if (bestBankAng !== null) {
              motion.desiredHeading = bestBankAng;
            }
            state.behavior = 'patrol';
            state.currentAnimation = 'swim';
            targetSpeed = 1.35;
          } else {
            if (state.stateTimer <= 0) {
              state.stateTimer = 2.8 + Math.random() * 3.2;
              const bankFlora = FloraLifecycleSystem.findNearbyFloraByKinds(
                state.position.x,
                state.position.z,
                16,
                new Set(['ground_fern', 'equisetum', 'water_lily', 'blossom_understory']),
                6
              );
              if (bankFlora.length > 0 && Math.random() < 0.65) {
                const targetFlora = bankFlora[Math.floor(Math.random() * bankFlora.length)];
                motion.desiredHeading = Math.atan2(
                  targetFlora.x - state.position.x,
                  targetFlora.z - state.position.z
                );
                state.behavior = 'graze';
              } else {
                motion.desiredHeading += (Math.random() - 0.5) * 1.6;
                state.behavior = Math.random() < 0.45 ? 'graze' : 'patrol';
              }
              if (Math.random() < 0.28 && distToPlayer < 24) {
                RealAudioEngine.playCreatureCall('monotreme_growl', 0.48, distToPlayer);
              }
            }
            const probingBank = state.behavior === 'graze' && state.stateTimer < 1.6;
            state.currentAnimation = probingBank ? 'forage_insects' : 'walk';
            targetSpeed = probingBank ? 0.12 : 0.92;
          }
        }
      } else if (isGiantCroc) {
        const curTerr = RealTerrainDEM.sampleTerrain(state.position.x, state.position.z);
        const localWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(state.position.x, state.position.z);
        const depthNow = localWaterY - curTerr.y;
        const inWater = depthNow > 0.35;

        // Check bonded sandbank/riverbank nest clutch (22m fierce territorial defense!)
        const guardedNest = state.nestId ? eco?.herdManager?.nests.get(state.nestId) ?? null : null;
        const playerNearNest =
          guardedNest !== null && Math.hypot(guardedNest.x - playerPos.x, guardedNest.z - playerPos.z) < 22.0;

        // Scan for shoreline terrestrial prey within 28m; Aegisuchus ALSO lurks in Kem Kem channels for Onchopristis sawfish & contests bends vs Spinosaurus!
        let shorePrey: CreatureState | null = null;
        let bestPreyD = 28.0;
        if (!isMourasuchus && allCreatures) {
          for (let i = 0; i < allCreatures.length; i++) {
            const other = allCreatures[i].state;
            if (other.id === state.id || other.isDead) continue;
            const d = Math.hypot(other.position.x - state.position.x, other.position.z - state.position.z);
            const isAegiChannelTarget =
              isAegisuchus &&
              (other.species.id === 'onchopristis' || (other.species.id === 'spinosaurus' && d < 18.5));
            const isShoreHerbivore =
              other.species.habitat === 'terrestrial' && other.species.diet === 'herbivore';
            if (isAegiChannelTarget) {
              const score = other.species.id === 'onchopristis' ? d - 4.0 : d;
              if (score < bestPreyD) {
                bestPreyD = score;
                shorePrey = other;
              }
            } else if (isShoreHerbivore) {
              const otherWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(other.position.x, other.position.z);
              const otherGround = RealTerrainDEM.getRawHeight(other.position.x, other.position.z);
              // Prefer shoreline / sandbar prey near water
              if (d < bestPreyD && otherGround < otherWaterY + 5.5) {
                bestPreyD = d;
                shorePrey = other;
              }
            }
          }
        }

        const gatorLen = state.species.lengthMeters;
        const gatorScale = isAlligator ? THREE.MathUtils.clamp(gatorLen / 4.2, 0.36, 1.0) : 1.0;
        const playerGroundY = RealTerrainDEM.getRawHeight(playerPos.x, playerPos.z);
        const shoreTriggerDist = isAlligator
          ? 7.5 + gatorLen * 2.2
          : isRhamphosuchus
            ? 20.0
            : isAegisuchus
              ? 21.0
              : 24.0;
        const playerNearShoreOrWading =
          !isMourasuchus &&
          (!isAlligator || gatorLen >= 2.6) &&
          distToPlayer < shoreTriggerDist &&
          playerGroundY <= localWaterY + (isAlligator ? 2.8 : 4.8);
        const closeTriggerDist = isAlligator
          ? gatorLen < 2.2
            ? 4.2
            : 7.5
          : isAegisuchus
            ? 11.5
            : 13.5;
        const aggroPlayer = isMourasuchus
          ? playerNearNest || state.aggroTargetId === 'player' || distToPlayer < 6.2
          : playerNearNest ||
            playerNearShoreOrWading ||
            state.aggroTargetId === 'player' ||
            distToPlayer < closeTriggerDist;

        const biteReach = isAlligator ? THREE.MathUtils.clamp(1.6 + gatorLen * 0.55, 2.2, 4.0) : 4.8;
        const biteDamage = isAlligator
          ? Math.round(THREE.MathUtils.clamp(11 + gatorLen * 4.5, 16, 30))
          : isRhamphosuchus || isAegisuchus
            ? 32
            : 38;
        const tailDamage = isAlligator
          ? Math.round(THREE.MathUtils.clamp(9 + gatorLen * 3.5, 13, 24))
          : isMourasuchus
            ? 26
            : 30;
        const sprintSwimSpeed = isAlligator ? THREE.MathUtils.clamp(3.2 + gatorLen * 0.65, 3.8, 5.8) : 6.6;
        const sprintLandSpeed = isAlligator ? THREE.MathUtils.clamp(2.4 + gatorLen * 0.52, 2.9, 4.5) : 5.4;

        if ((state.attackAnimTimer ?? 0) > 0) {
          state.behavior = 'attack';
          targetSpeed = isAlligator ? 1.05 : 1.4;
        } else if (aggroPlayer) {
          ignorePlayerObstacle = true;
          motion.sunBaskTimer = 0;
          const dxP = playerPos.x - state.position.x;
          const dzP = playerPos.z - state.position.z;
          const aimYaw = Math.atan2(dxP, dzP);
          motion.desiredHeading = aimYaw;
          const relYaw = Math.abs(shortestAngleDiff(state.rotationY, aimYaw));

          if (distToPlayer <= biteReach && (state.attackCooldown ?? 0) <= 0) {
            // Mourasuchus defends with sweeping tail_whip; Deinosuchus/Rhamphosuchus/Aegisuchus/Alligators unleash jaw-snap bite lunge!
            const useTailSweep = isMourasuchus || relYaw > 1.35;
            state.behavior = 'attack';
            state.currentAnimation = useTailSweep ? 'tail_strike' : 'bite_lunge';
            state.attackAnimTimer = 0.72;
            state.attackCooldown = isAlligator ? 2.1 : 2.35;
            RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
            eco?.onDustBurst?.(state.position, Math.sin(state.rotationY), Math.cos(state.rotationY), isAlligator ? 7 : 12, isAlligator ? 0.9 : 1.4);
            emitHit(
              useTailSweep ? 'tail_whip' : 'bite_lunge',
              useTailSweep ? tailDamage : biteDamage,
              useTailSweep ? (isAlligator ? 7.5 * gatorScale : 14.0) : isAlligator ? 6.5 * gatorScale : 11.0
            );
            targetSpeed = isAlligator ? 1.15 : 1.5;
          } else if (distToPlayer < (isAlligator ? 10.5 + gatorLen * 1.4 : 17.0) || playerNearNest) {
            if (state.behavior !== 'ambush_sprint') {
              RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
              if (inWater && eco?.waterEvents) {
                eco.waterEvents.emitSplash(state.position.x, state.position.z, isAlligator ? 0.75 + gatorScale * 0.45 : 1.35, 'dinosaur', playerPos, state.id);
              }
            }
            state.behavior = 'ambush_sprint';
            state.currentAnimation = inWater ? 'swim' : 'charge';
            targetSpeed = inWater ? sprintSwimSpeed : sprintLandSpeed;
          } else {
            // Motionless waterline stalk — eyes & nostrils peeking above surface!
            state.behavior = 'stalk';
            state.currentAnimation = inWater ? 'swim' : 'stalk';
            targetSpeed = isAegisuchus && inWater ? 0.42 : inWater ? (isAlligator ? 1.15 : 1.45) : 0.75;
          }
        } else if (shorePrey && (!isAlligator || shorePrey.species.lengthMeters <= gatorLen * 1.35)) {
          const pd = Math.hypot(shorePrey.position.x - state.position.x, shorePrey.position.z - state.position.z);
          motion.desiredHeading = Math.atan2(
            shorePrey.position.x - state.position.x,
            shorePrey.position.z - state.position.z
          );
          if (pd <= biteReach && (state.attackCooldown ?? 0) <= 0) {
            RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
            strikeCreatureTarget(shorePrey, 'bite_lunge', isAlligator ? biteDamage * 1.4 : 68, isAlligator ? 7.0 : 12.0, 2.5, 0.78);
            targetSpeed = 1.1;
          } else if (pd < (isAlligator ? 12.0 : 15.5)) {
            state.behavior = 'ambush_sprint';
            state.currentAnimation = inWater ? 'swim' : 'charge';
            targetSpeed = inWater ? sprintSwimSpeed * 0.95 : sprintLandSpeed * 0.92;
          } else {
            state.behavior = 'stalk';
            state.currentAnimation = inWater ? 'swim' : 'stalk';
            targetSpeed = isAegisuchus && inWater ? 0.38 : inWater ? (isAlligator ? 1.15 : 1.5) : 0.92;
          }
        } else if (guardedNest && Math.hypot(guardedNest.x - state.position.x, guardedNest.z - state.position.z) > 26.0) {
          // Return near grounded sandbank clutch
          state.behavior = 'patrol';
          state.currentAnimation = inWater ? 'swim' : 'walk';
          motion.desiredHeading = Math.atan2(guardedNest.x - state.position.x, guardedNest.z - state.position.z);
          targetSpeed = inWater ? (isAlligator ? 2.1 : 2.6) : isAlligator ? 1.45 : 1.85;
        } else if (motion.sunBaskTimer > 0) {
          if (inWater || curTerr.slope > 0.24) {
            // Haul out cleanly toward dry shoreline/bank (opposite of deep-water vector when in water)
            if (inWater && !guardedNest) {
              const deepDir = AquaticBoundaryAI.computeDeepWaterDirection(state.position.x, state.position.z);
              motion.desiredHeading = Math.atan2(-deepDir.dx, -deepDir.dz);
            } else {
              const targetX = guardedNest ? guardedNest.x : state.position.x + Math.sin(motion.desiredHeading) * 6.0;
              const targetZ = guardedNest ? guardedNest.z : state.position.z + Math.cos(motion.desiredHeading) * 6.0;
              motion.desiredHeading = Math.atan2(targetX - state.position.x, targetZ - state.position.z);
            }
            state.behavior = 'patrol';
            state.currentAnimation = inWater ? 'swim' : 'walk';
            targetSpeed = isAlligator ? 1.35 : 1.8;
          } else {
            state.behavior = 'sun_bask';
            state.currentAnimation = 'sun_bask';
            targetSpeed = 0;
            if (motion.sunBaskTimer <= 0.1) {
              motion.sunBaskCooldown = isAlligator ? 20.0 + Math.random() * 12.0 : 28.0 + Math.random() * 14.0;
            }
          }
        } else {
          if (
            !eco?.isHeavyStorm &&
            motion.sunBaskCooldown <= 0 &&
            state.stateTimer <= 0 &&
            distToPlayer > (isAlligator ? 11.0 : 16.0) &&
            Math.random() < (isAlligator ? 0.44 : 0.34)
          ) {
            motion.sunBaskTimer = (isAlligator ? 16.0 : 14.0) + Math.random() * 10.0;
            state.stateTimer = 5.0;
          } else if (state.stateTimer <= 0) {
            state.stateTimer = 5.0 + Math.random() * 6.0;
            if (!inWater) {
              const deepDir = AquaticBoundaryAI.computeDeepWaterDirection(state.position.x, state.position.z);
              motion.desiredHeading = Math.atan2(deepDir.dx, deepDir.dz) + (Math.random() - 0.5) * 0.8;
            } else {
              motion.desiredHeading += (Math.random() - 0.5) * 1.4;
            }
          }
          // Motionless waterline fish-trap lurk for Shieldcroc or smooth undulating river/cove swimming
          const lurkPause = inWater && (isAegisuchus || (!isAlligator && Math.sin(motion.glanceClock * 0.25 + Number(state.id)) > 0.35));
          state.behavior = lurkPause ? 'stalk' : 'patrol';
          state.currentAnimation = inWater ? 'swim' : 'walk';
          targetSpeed = lurkPause ? (isAegisuchus ? 0.14 : 0.22) : inWater ? (isAlligator ? 1.35 + gatorScale * 0.65 : 2.1) : isAlligator ? 1.1 + gatorScale * 0.35 : 1.55;
        }
      } else {
        const elev = CustomRiverSystem.evaluateElevatedWater(state.position.x, state.position.z);
        let pondX = elev ? elev.centerX : -1445.0;
        let pondZ = elev ? elev.centerZ : -1355.0;
        let pondSurfY = elev ? elev.surfaceY : 823.4 - 798.0;
        if (!elev && state.species.id === 'eocyclotosaurus') {
          let bestD = Infinity;
          for (const p of MOENKOPI_TIDAL_POOLS) {
            const dp = Math.hypot(p.centerX - state.position.x, p.centerZ - state.position.z);
            if (dp < bestD) {
              bestD = dp;
              pondX = p.centerX;
              pondZ = p.centerZ;
              pondSurfY = p.surfaceASL - CUTLER_ORIGIN_ELEVATION_ASL;
            }
          }
        } else if (isKoolasuchus) {
          const rev = CustomRiverSystem.evaluateRiverGeometry(state.position.x, state.position.z);
          pondX = rev.nearestX;
          pondZ = rev.nearestZ;
          pondSurfY = AquaticBoundaryAI.getEffectiveWaterLevelAt(state.position.x, state.position.z);
        } else if (
          !elev &&
          (state.species.id === 'paracyclotosaurus' ||
            state.species.id === 'acanthostega' ||
            state.species.id === 'actinodon' ||
            state.species.id === 'acerastia' ||
            state.species.id === 'abiadisaurus' ||
            getActiveRegion() === 'triassic_hawkesbury')
        ) {
          const effWater = AquaticBoundaryAI.getEffectiveWaterLevelAt(state.position.x, state.position.z);
          pondSurfY = effWater;
          const curH = RealTerrainDEM.getTerrainHeight(state.position.x, state.position.z);
          if (effWater - curH > 0.35) {
            pondX = state.position.x;
            pondZ = state.position.z;
          } else {
            const deepDir = AquaticBoundaryAI.computeDeepWaterDirection(state.position.x, state.position.z);
            pondX = state.position.x + deepDir.dx * 16.0;
            pondZ = state.position.z + deepDir.dz * 16.0;
          }
        } else if (!elev && isBageherpeton) {
          let bestD = Infinity;
          for (const p of PANGAEAN_BAYOU_TARNS) {
            const dp = Math.hypot(p.centerX - state.position.x, p.centerZ - state.position.z);
            if (dp < bestD) {
              bestD = dp;
              pondX = p.centerX;
              pondZ = p.centerZ;
              pondSurfY = p.surfaceASL - CUTLER_ORIGIN_ELEVATION_ASL;
            }
          }
        }

        const curTerr = RealTerrainDEM.sampleTerrain(state.position.x, state.position.z);
        const depthNow = pondSurfY - curTerr.y;
        const inWater = depthNow > 0.22;
        const distCenter = Math.hypot(state.position.x - pondX, state.position.z - pondZ);

        // Bageherpeton actively hunts small Branchiosaurus amphibians inside Pangaean Bayou tarns!
        let branchioPrey: CreatureState | null = null;
        if (isBageherpeton && allCreatures) {
          let bestBD = 16.0;
          for (let i = 0; i < allCreatures.length; i++) {
            const other = allCreatures[i].state;
            if (!other.isDead && other.species.id === 'branchiosaurus') {
              const bd = Math.hypot(other.position.x - state.position.x, other.position.z - state.position.z);
              if (bd < bestBD) {
                bestBD = bd;
                branchioPrey = other;
              }
            }
          }
        }

        const playerGroundY = RealTerrainDEM.getRawHeight(playerPos.x, playerPos.z);
        const playerWadingPond = distToPlayer < 13.5 && playerGroundY <= pondSurfY + 0.45;
        const threatNearShore = distToPlayer < 7.5 && !inWater;

        if ((state.attackAnimTimer ?? 0) > 0) {
          state.behavior = 'attack';
          state.currentAnimation = 'bite_lunge';
          targetSpeed = 1.2;
        } else if (playerWadingPond || distToPlayer < 4.5) {
          ignorePlayerObstacle = true;
          motion.sunBaskTimer = 0;
          motion.desiredHeading = Math.atan2(playerPos.x - state.position.x, playerPos.z - state.position.z);
          if (distToPlayer <= 2.85 && (state.attackCooldown ?? 0) <= 0) {
            state.behavior = 'attack';
            state.currentAnimation = 'bite_lunge';
            state.attackAnimTimer = 0.65;
            state.attackCooldown = 2.6;
            RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
            emitHit('bite_lunge', state.species.id === 'champsosaurus' ? 14 : isBageherpeton ? 15 : 12, 6.5);
            targetSpeed = 1.2;
          } else {
            state.behavior = 'attack';
            state.currentAnimation = inWater ? 'swim' : 'charge';
            targetSpeed = inWater ? 4.2 : 3.0;
          }
        } else if (threatNearShore) {
          // Startled on bank -> dash straight back into pond water!
          motion.sunBaskTimer = 0;
          motion.sunBaskCooldown = 18.0;
          state.behavior = 'flee';
          state.currentAnimation = inWater ? 'swim' : 'trot';
          motion.desiredHeading = Math.atan2(pondX - state.position.x, pondZ - state.position.z);
          targetSpeed = 3.8;
        } else if (branchioPrey && inWater) {
          const bd = Math.hypot(branchioPrey.position.x - state.position.x, branchioPrey.position.z - state.position.z);
          motion.desiredHeading = Math.atan2(
            branchioPrey.position.x - state.position.x,
            branchioPrey.position.z - state.position.z
          );
          if (bd <= 2.2 && (state.attackCooldown ?? 0) <= 0) {
            strikeCreatureTarget(branchioPrey, 'bite_lunge', 18, 4.0, 2.4, 0.55);
            targetSpeed = 1.4;
          } else {
            state.behavior = 'ambush_sprint';
            state.currentAnimation = 'swim';
            targetSpeed = 3.6;
          }
        } else if (motion.sunBaskTimer > 0) {
          if (inWater || curTerr.slope > 0.25) {
            // Walk smoothly out onto flat sunny shore bank
            const outAng = Math.atan2(state.position.x - pondX, state.position.z - pondZ);
            state.behavior = 'patrol';
            state.currentAnimation = inWater ? 'swim' : 'walk';
            motion.desiredHeading = outAng;
            targetSpeed = 1.9;
          } else {
            state.behavior = 'sun_bask';
            state.currentAnimation = 'sun_bask';
            targetSpeed = 0;
            if (motion.sunBaskTimer <= 0.1) {
              motion.sunBaskCooldown = 26.0 + Math.random() * 14.0;
            }
          }
        } else {
          // Calm pond swim patrol (periodically haul out to sun_bask when not storming)
          if (
            !eco?.isHeavyStorm &&
            motion.sunBaskCooldown <= 0 &&
            state.stateTimer <= 0 &&
            distToPlayer > 10.0 &&
            Math.random() < 0.28
          ) {
            motion.sunBaskTimer = 11.0 + Math.random() * 6.0;
            state.stateTimer = 4.0;
          } else if (state.stateTimer <= 0) {
            state.stateTimer = 4.0 + Math.random() * 5.0;
            if (distCenter > 15.0 || depthNow < 0.45) {
              motion.desiredHeading = Math.atan2(pondX - state.position.x, pondZ - state.position.z) + (Math.random() - 0.5) * 0.6;
            } else {
              motion.desiredHeading += (Math.random() - 0.5) * 1.5;
            }
          }
          state.behavior = 'patrol';
          state.currentAnimation = inWater ? 'swim' : 'walk';
          targetSpeed = inWater ? 2.15 : 1.75;
        }
      }
    } else if (isAzhdarchid) {
      // =====================================================================
      // ZHEJIANGOPTERUS LINHAIENSIS (Coastal Stork-Like Quadrupedal Stride + Startle Soaring Glides!)
      // =====================================================================
      motion.aerialPhaseTimer = Math.max(0, motion.aerialPhaseTimer - dt);
      const localWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(state.position.x, state.position.z);
      const curGround = RealTerrainDEM.sampleTerrain(state.position.x, state.position.z);
      const onDryFlat = curGround.y > localWaterY + 0.4 && curGround.slope <= 0.24;

      const startled = distToPlayer < (isPlayerSprinting ? 18.0 : 13.5) || (state.aggroTimer ?? 0) > 0;
      if (motion.aerialPhase !== 'flutter_glide' && motion.aerialPhase !== 'perch_idle') {
        motion.aerialPhase = onDryFlat ? 'perch_idle' : 'flutter_glide';
        motion.aerialPhaseTimer = 7.5 + Math.random() * 6.0;
      }

      if (motion.aerialPhase === 'perch_idle') {
        // Walking stork-like on folded wings across coastal flats & sandbars!
        if (startled || !onDryFlat || motion.aerialPhaseTimer <= 0) {
          motion.aerialPhase = 'flutter_glide';
          motion.aerialPhaseTimer = 11.0 + Math.random() * 8.0;
          motion.aerialCruiseAlt = 11.0 + Math.random() * 8.0;
          if (startled) {
            motion.desiredHeading = Math.atan2(state.position.x - playerPos.x, state.position.z - playerPos.z);
            RealAudioEngine.playCreatureCall('avian_chirp', 2.4, distToPlayer);
          } else {
            motion.desiredHeading += (Math.random() - 0.5) * 1.6;
          }
          state.behavior = 'patrol';
          state.currentAnimation = 'fly';
          targetSpeed = 9.2;
          ignorePlayerObstacle = true;
        } else {
          if (state.stateTimer <= 0) {
            state.stateTimer = 3.2 + Math.random() * 3.8;
            if (state.behavior === 'patrol') {
              state.behavior = 'graze';
              state.currentAnimation = 'idle';
            } else {
              state.behavior = 'patrol';
              state.currentAnimation = 'walk';
              motion.desiredHeading = state.rotationY + (Math.random() - 0.5) * 1.4;
            }
          }
          targetSpeed = state.behavior === 'patrol' ? 2.15 : 0;
          state.currentAnimation = targetSpeed > 0.1 ? 'walk' : 'idle';
        }
      } else {
        // Unfolded soaring thermal glide across 90-200m coastal cliffs & craters!
        ignorePlayerObstacle = true;
        state.behavior = 'patrol';
        state.currentAnimation = 'fly';
        targetSpeed = 9.4;
        if (motion.hasRoamWaypoint) {
          const dFly = Math.hypot(motion.roamWaypointX - state.position.x, motion.roamWaypointZ - state.position.z);
          if (dFly < 14.0 || motion.roamCommitTimer <= 0) {
            motion.hasRoamWaypoint = false;
          } else {
            motion.desiredHeading = Math.atan2(
              motion.roamWaypointX - state.position.x,
              motion.roamWaypointZ - state.position.z
            );
          }
        }
        if (!motion.hasRoamWaypoint) {
          commitNextRoamWaypoint(state, motion, eco, nowSec, 'aerial');
        }
        if (motion.aerialPhaseTimer <= 0 && onDryFlat && distToPlayer > 18.0) {
          motion.aerialPhase = 'perch_idle';
          motion.aerialPhaseTimer = 10.0 + Math.random() * 9.0;
          state.behavior = 'patrol';
          state.currentAnimation = 'walk';
          targetSpeed = 2.0;
        }
      }
    } else {
      // Aerial (Large Pterosaurs), Non-Apex Aquatic (Plesiosaurus, Diplocaulus, Branchiosaurus, Mesolimulus, Onchopristis), Insectivore (Seymouria), & Omnivore (Ornithomimus)
      let diploPredThreat: CreatureState | null = null;
      if (
        (state.species.id === 'diplocaulus' ||
          state.species.id === 'branchiosaurus' ||
          state.species.id === 'onchopristis') &&
        allCreatures
      ) {
        let bestThreatD = state.species.id === 'onchopristis' ? 24.0 : 16.0;
        for (let i = 0; i < allCreatures.length; i++) {
          const other = allCreatures[i].state;
          if (other.id === state.id || other.isDead) continue;
          const isThreat =
            state.species.id === 'onchopristis'
              ? other.species.id === 'spinosaurus'
              : other.species.id === 'orthacanthus' ||
                other.species.id === 'eryops' ||
                other.species.id === 'bageherpeton';
          if (isThreat) {
            const d = Math.hypot(other.position.x - state.position.x, other.position.z - state.position.z);
            if (d < bestThreatD) {
              bestThreatD = d;
              diploPredThreat = other;
            }
          }
        }
      }

      if (state.species.id === 'umoonasaurus') {
        // =========================================================================
        // UMOONASAURUS DEMOSCYLLUS (Cold-Water Three-Crested Eromanga Plesiosaur):
        // - Swims in agile coastal schools through shallow Eromanga bays & channels
        // - Hunts schooling fish, dives periodically to shallow gravel shoals to swallow gastroliths
        // - Flees rapidly into shallow reefs whenever 10m Kronosaurus patrols nearby
        // =========================================================================
        motion.gastrolithTimer = Math.max(0, motion.gastrolithTimer - dt);
        motion.gastrolithCooldown = Math.max(0, motion.gastrolithCooldown - dt);

        let kronoDanger: { x: number; z: number } | null = null;
        let schoolCount = 0;
        let schoolSumX = 0;
        let schoolSumZ = 0;
        let sepX = 0;
        let sepZ = 0;
        if (allCreatures) {
          let bestKronoD = 38.0;
          for (let i = 0; i < allCreatures.length; i++) {
            const other = allCreatures[i].state;
            if (other.id === state.id || other.isDead) continue;
            const dx = other.position.x - state.position.x;
            const dz = other.position.z - state.position.z;
            const d = Math.hypot(dx, dz);
            if (other.species.id === 'kronosaurus' && d < bestKronoD) {
              bestKronoD = d;
              kronoDanger = { x: other.position.x, z: other.position.z };
            } else if (other.species.id === 'umoonasaurus' && d < 28.0) {
              schoolCount++;
              schoolSumX += other.position.x;
              schoolSumZ += other.position.z;
              if (d > 0.05 && d < 2.6) {
                const push = (2.6 - d) / 2.6;
                sepX -= (dx / d) * push;
                sepZ -= (dz / d) * push;
              }
            }
          }
        }

        if (kronoDanger || (state.fearTimer ?? 0) > 0) {
          motion.gastrolithTimer = 0;
          state.behavior = 'flee';
          state.currentAnimation = 'charge';
          // Seek shallow coastal reef escape route away from encroaching Kronosaurus!
          const awayHeading = kronoDanger
            ? Math.atan2(state.position.x - kronoDanger.x, state.position.z - kronoDanger.z)
            : state.rotationY;
          let bestEscape = awayHeading;
          let bestScore = -999;
          for (const offset of [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35]) {
            const h = awayHeading + offset;
            const tx = state.position.x + Math.sin(h) * 14.0;
            const tz = state.position.z + Math.cos(h) * 14.0;
            const depth = AquaticBoundaryAI.getWaterDepth(tx, tz);
            if (depth >= 0.78) {
              // Prefer shallower reef channels (0.85m..2.1m) where Kronosaurus struggles to pursue
              const shallowBonus = depth <= 2.1 ? 2.4 - Math.abs(depth - 1.35) : -0.4 * (depth - 2.1);
              const alignScore = Math.cos(offset) * 1.4;
              const score = shallowBonus + alignScore;
              if (score > bestScore) {
                bestScore = score;
                bestEscape = h;
              }
            }
          }
          motion.desiredHeading = bestEscape;
          targetSpeed = 8.6;
        } else {
          const localDepth = AquaticBoundaryAI.getWaterDepth(state.position.x, state.position.z);
          if (motion.gastrolithTimer <= 0 && motion.gastrolithCooldown <= 0 && localDepth >= 0.95 && localDepth <= 3.8) {
            motion.gastrolithTimer = 3.2;
            motion.gastrolithCooldown = 28.0 + Math.random() * 16.0;
          }

          if (motion.gastrolithTimer > 0) {
            // Diving briefly to shallow gravel seafloor to swallow gastroliths
            state.behavior = 'graze';
            state.currentAnimation = 'swim';
            targetSpeed = 0.65;
          } else {
            const fishPrey = eco?.aquaticPrey?.findNearestPrey(state.position.x, state.position.z, 24.0) ?? null;
            if (fishPrey) {
              const distFish = Math.hypot(fishPrey.position.x - state.position.x, fishPrey.position.z - state.position.z);
              motion.desiredHeading = Math.atan2(fishPrey.position.x - state.position.x, fishPrey.position.z - state.position.z);
              state.behavior = 'attack';
              state.currentAnimation = distFish < 3.6 ? 'bite' : 'charge';
              targetSpeed = distFish < 4.5 ? 6.8 : 5.8;
              if (distFish < 2.2) {
                eco?.aquaticPrey?.consumePrey(fishPrey.id, state.rotationY, eco?.waterEvents, playerPos);
                state.stateTimer = 3.5;
              }
            } else {
              state.behavior = 'patrol';
              state.currentAnimation = 'swim';
              if (state.stateTimer <= 0) {
                state.stateTimer = 3.5 + Math.random() * 4.5;
                if (schoolCount > 0) {
                  const avgX = schoolSumX / schoolCount;
                  const avgZ = schoolSumZ / schoolCount;
                  const toSchoolDist = Math.hypot(avgX - state.position.x, avgZ - state.position.z);
                  const baseH =
                    toSchoolDist > 12.0
                      ? Math.atan2(avgX - state.position.x, avgZ - state.position.z)
                      : motion.desiredHeading + (Math.random() - 0.5) * 1.1;
                  const blendX = Math.sin(baseH) + sepX * 1.3;
                  const blendZ = Math.cos(baseH) + sepZ * 1.3;
                  motion.desiredHeading = Math.atan2(blendX, blendZ);
                } else {
                  motion.desiredHeading += (Math.random() - 0.5) * 1.4;
                }
                if (Math.random() < 0.14) {
                  RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
                }
              }
              targetSpeed = 4.2;
            }
          }
        }
      } else if (diploPredThreat) {
        state.behavior = 'flee';
        state.currentAnimation = 'swim';
        motion.desiredHeading = Math.atan2(
          state.position.x - diploPredThreat.position.x,
          state.position.z - diploPredThreat.position.z
        );
        targetSpeed = state.species.id === 'onchopristis' ? 5.6 : 4.6;
      } else if (state.species.id === 'branchiosaurus' && distToPlayer < 8.0) {
        state.behavior = 'flee';
        state.currentAnimation = 'swim';
        motion.desiredHeading = Math.atan2(state.position.x - playerPos.x, state.position.z - playerPos.z);
        targetSpeed = 3.2;
      } else if (state.species.diet === 'insectivore' && distToPlayer < 10.5 && isPlayerSprinting) {
        state.behavior = 'flee';
        state.currentAnimation = 'trot';
        motion.desiredHeading = Math.atan2(state.position.x - playerPos.x, state.position.z - playerPos.z);
        targetSpeed = 4.2;
      } else if (
        eco?.herdDirective &&
        (eco.herdDirective.mode === 'tend_nest' || eco.herdDirective.mode === 'nest_guard')
      ) {
        // Oviraptorid brooding parents (Citipati, Chirostenotes, Citipes — diet: 'omnivore')
        const directive = eco.herdDirective;
        const distTgt = Math.hypot(directive.targetX - state.position.x, directive.targetZ - state.position.z);
        const isBrooding = directive.documentaryState === 'brooding_nest' || directive.tendSubState === 'inspect_rim';
        if (distTgt > (isBrooding ? 0.85 : 2.2)) {
          state.behavior = 'tend_nest';
          state.currentAnimation = 'walk';
          motion.desiredHeading = Math.atan2(directive.targetX - state.position.x, directive.targetZ - state.position.z);
          targetSpeed = 1.9;
        } else {
          state.behavior = isBrooding ? 'tend_nest' : 'nest_guard';
          state.currentAnimation = isBrooding ? 'tend_nest' : 'alert';
          motion.desiredHeading = Math.atan2(
            (directive.nestX ?? directive.targetX) - state.position.x,
            (directive.nestZ ?? directive.targetZ) - state.position.z
          );
          targetSpeed = 0;
        }
      } else {
        if (isAerial) {
          state.behavior = 'patrol';
          state.currentAnimation = 'fly';
          if (motion.hasRoamWaypoint) {
            const dWing = Math.hypot(motion.roamWaypointX - state.position.x, motion.roamWaypointZ - state.position.z);
            if (dWing < 14.0 || motion.roamCommitTimer <= 0) {
              motion.hasRoamWaypoint = false;
            } else {
              motion.desiredHeading = Math.atan2(
                motion.roamWaypointX - state.position.x,
                motion.roamWaypointZ - state.position.z
              );
            }
          }
          if (!motion.hasRoamWaypoint) {
            commitNextRoamWaypoint(state, motion, eco, nowSec, 'aerial');
            if (Math.random() < 0.18) {
              RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
            }
          }
          targetSpeed = 7.8;
        } else if (isAquatic) {
          const isCephSchooler =
            state.species.id === 'eromanga_ammonite' ||
            state.species.id === 'eromanga_belemnite' ||
            state.species.id === 'png_belemnite';
          if (motion.hasRoamWaypoint && !isCephSchooler) {
            const dAq = Math.hypot(motion.roamWaypointX - state.position.x, motion.roamWaypointZ - state.position.z);
            if (dAq < 9.5 || motion.roamCommitTimer <= 0) {
              motion.hasRoamWaypoint = false;
            } else {
              motion.desiredHeading = Math.atan2(
                motion.roamWaypointX - state.position.x,
                motion.roamWaypointZ - state.position.z
              );
            }
          }
          if (state.stateTimer <= 0 || (!motion.hasRoamWaypoint && !isCephSchooler)) {
            state.stateTimer = 8.0 + Math.random() * 7.0;
            if (isCephSchooler && allCreatures) {
              let sCount = 0;
              let sX = 0;
              let sZ = 0;
              let sepX = 0;
              let sepZ = 0;
              for (let i = 0; i < allCreatures.length; i++) {
                const other = allCreatures[i].state;
                if (other.id === state.id || other.isDead || other.species.id !== state.species.id) continue;
                const dx = other.position.x - state.position.x;
                const dz = other.position.z - state.position.z;
                const d = Math.hypot(dx, dz);
                if (d < 22.0) {
                  sCount++;
                  sX += other.position.x;
                  sZ += other.position.z;
                  if (d > 0.05 && d < 2.1) {
                    const push = (2.1 - d) / 2.1;
                    sepX -= (dx / d) * push;
                    sepZ -= (dz / d) * push;
                  }
                }
              }
              state.behavior = 'patrol';
              state.currentAnimation = 'swim';
              if (sCount > 0) {
                const avgX = sX / sCount;
                const avgZ = sZ / sCount;
                const distToCenter = Math.hypot(avgX - state.position.x, avgZ - state.position.z);
                const baseH =
                  distToCenter > 8.5
                    ? Math.atan2(avgX - state.position.x, avgZ - state.position.z)
                    : motion.desiredHeading + (Math.random() - 0.5) * 1.15;
                motion.desiredHeading = Math.atan2(Math.sin(baseH) + sepX * 1.4, Math.cos(baseH) + sepZ * 1.4);
              } else {
                commitNextRoamWaypoint(state, motion, eco, nowSec, 'aquatic', 1.1);
              }
            } else if (
              (state.species.id === 'diplocaulus' ||
                state.species.id === 'branchiosaurus' ||
                state.species.id === 'mesolimulus') &&
              state.behavior === 'patrol' &&
              Math.random() < 0.35
            ) {
              state.behavior = 'idle';
              state.currentAnimation = 'swim';
              motion.hasRoamWaypoint = false;
            } else {
              state.behavior = 'patrol';
              state.currentAnimation = 'swim';
              commitNextRoamWaypoint(state, motion, eco, nowSec, 'aquatic', 1.5);
            }
          }
        } else {
          if (motion.hasRoamWaypoint) {
            const rwDist = Math.hypot(motion.roamWaypointX - state.position.x, motion.roamWaypointZ - state.position.z);
            if (rwDist < 6.5 || motion.roamCommitTimer <= 0) {
              motion.hasRoamWaypoint = false;
              state.behavior = 'graze';
              state.currentAnimation = Math.random() < 0.6 ? 'graze' : 'idle';
              state.stateTimer = 4.0 + Math.random() * 4.5;
            } else {
              state.behavior = 'patrol';
              state.currentAnimation = 'walk';
              motion.desiredHeading = Math.atan2(
                motion.roamWaypointX - state.position.x,
                motion.roamWaypointZ - state.position.z
              );
            }
          } else if (state.stateTimer <= 0) {
            const patrolCfg = getCladePatrolProfile(state.species);
            if (state.behavior === 'graze' || state.behavior === 'idle') {
              state.behavior = 'patrol';
              state.currentAnimation = 'walk';
              commitNextRoamWaypoint(state, motion, eco, nowSec, 'terrestrial');
              state.stateTimer = patrolCfg.holdMin + Math.random() * (patrolCfg.holdMax - patrolCfg.holdMin);
            } else {
              state.behavior = 'graze';
              state.currentAnimation = Math.random() < 0.6 ? 'graze' : 'idle';
              state.stateTimer = 4.0 + Math.random() * 5.0;
            }
            if (Math.random() < 0.18) {
              RealAudioEngine.playCreatureCall(state.species.soundType, state.species.lengthMeters, distToPlayer);
            }
          }
        }

        if (isAerial) {
          targetSpeed = 7.8;
          state.currentAnimation = 'fly';
        } else if (isAquatic) {
          if (state.species.id === 'eromanga_belemnite' || state.species.id === 'png_belemnite') {
            // Rhythmic darting jet-propulsion bursts across the shallow-to-mid Eromanga bay!
            const burstPhase = Math.sin(state.animationTime * 1.85 + Number(state.id) * 1.7);
            const darting = burstPhase > 0.35;
            if (distToPlayer < 6.5 && isPlayerSprinting) {
              motion.desiredHeading = Math.atan2(state.position.x - playerPos.x, state.position.z - playerPos.z);
              targetSpeed = 5.4;
            } else {
              targetSpeed = darting ? 4.35 : 1.65;
            }
          } else if (state.species.id === 'eromanga_ammonite') {
            // Gentle pulsing drift in small bay schools
            targetSpeed = 1.05 + Math.max(0, Math.sin(state.animationTime * 1.2 + Number(state.id))) * 0.65;
          } else {
            targetSpeed =
              state.species.id === 'mesolimulus'
                ? state.behavior === 'idle'
                  ? 0.15
                  : 1.15
                : state.species.id === 'branchiosaurus'
                  ? state.behavior === 'idle'
                    ? 0.25
                    : 1.85
                  : state.species.id === 'onchopristis'
                    ? 2.65
                    : state.species.id === 'diplocaulus' && state.behavior === 'idle'
                      ? 0.35
                      : 3.2;
          }
          state.currentAnimation = 'swim';
        } else if (state.behavior === 'patrol') {
          targetSpeed = state.species.id === 'seymouria' ? 2.1 : 2.6;
          state.currentAnimation = 'walk';
        } else {
          targetSpeed = 0;
        }
      }
    }

    // =========================================================================
    // 2. CLIFF-EDGE & STEEP WALL AVOIDANCE + SAUROPOD 5-RAY WHISKERS & WATCHDOG
    // =========================================================================
    const isAirborneNow = isAerial || (isAzhdarchid && motion.aerialPhase === 'flutter_glide');
    const isSemiAmpLand =
      isSemiAquaticAmp &&
      RealTerrainDEM.getRawHeight(state.position.x, state.position.z) >
        AquaticBoundaryAI.getEffectiveWaterLevelAt(state.position.x, state.position.z) - 0.35;

    let steerHeading = motion.desiredHeading;
    if (isSauropod && !isAirborneNow && !isAquatic) {
      // Active anti-stuck recovery sequence (2m smooth back-up if nose-blocked -> pivot toward clearest 15m ray)
      if (motion.sauropodBackUpDistRemaining > 0) {
        motion.isBackingUp = true;
        motion.desiredHeading = motion.sauropodRecoveryHeading;
        steerHeading = motion.sauropodRecoveryHeading;
        state.behavior = 'back_up';
        state.currentAnimation = 'back_up_step';
        targetSpeed = 1.45;
      } else if (motion.sauropodRecoveryPivotTimer > 0) {
        motion.sauropodRecoveryPivotTimer = Math.max(0, motion.sauropodRecoveryPivotTimer - dt);
        motion.desiredHeading = motion.sauropodRecoveryHeading;
        steerHeading = motion.sauropodRecoveryHeading;
        targetSpeed = 1.65;
      } else if (targetSpeed > 0.05 && !motion.isBackingUp) {
        // Track real-world (x, z) displacement every 1.5s; trigger recovery if < 0.6m moved in 2.0s
        motion.sauropodWatchdogTimer += dt;
        motion.sauropodWatchdogWindow += dt;
        if (motion.sauropodWatchdogTimer >= 1.5 && motion.sauropodWatchdogWindow >= 2.0) {
          const movedWindow = Math.hypot(
            state.position.x - motion.sauropodLastCheckX,
            state.position.z - motion.sauropodLastCheckZ
          );
          motion.sauropodLastCheckX = state.position.x;
          motion.sauropodLastCheckZ = state.position.z;
          motion.sauropodWatchdogTimer = 0;
          motion.sauropodWatchdogWindow = 0;

          if (movedWindow < 0.6) {
            // Clear blocked targets & blacklist blocked heading for 10s
            motion.browseTargetFloraId = null;
            motion.sauropodRoamTarget = null;
            motion.sauropodAvoidDirs.push({
              heading: state.rotationY,
              expiresAt: nowSec + 10.0,
            });
            const openScan = CollisionSystem.findBestOpenSauropodDirection(
              state.position.x,
              state.position.z,
              state.rotationY,
              motion.sauropodAvoidDirs,
              nowSec,
              15.0
            );
            const wp = CollisionSystem.findValidatedSauropodWaypoint(
              state.position.x,
              state.position.z,
              40,
              100,
              {
                preferHeading: openScan.heading,
                avoidDirs: motion.sauropodAvoidDirs,
                nowSec,
              }
            );
            motion.sauropodRoamTarget = wp;
            motion.sauropodRecoveryHeading = wp
              ? Math.atan2(wp.x - state.position.x, wp.z - state.position.z)
              : openScan.heading;
            motion.desiredHeading = motion.sauropodRecoveryHeading;
            motion.sauropodTurnBias =
              Math.sign(shortestAngleDiff(state.rotationY, motion.sauropodRecoveryHeading)) || 1;
            motion.sauropodTurnCommitTimer = 2.4;
            if (openScan.noseBlocked) {
              motion.sauropodBackUpDistRemaining = 2.0;
            } else {
              motion.sauropodRecoveryPivotTimer = 2.2;
            }
          }
        }

        // 5-Ray Forward Whiskers (-60°, -30°, 0°, +30°, +60° out to 12m–18m) with committed turn hysteresis
        const whisker = CollisionSystem.computeSauropodWhiskerSteering(
          state,
          motion.desiredHeading,
          motion.sauropodTurnBias,
          motion.sauropodTurnCommitTimer,
          motion.sauropodAvoidDirs,
          nowSec,
          allCreatures ?? [],
          playerPos,
          state.behavior === 'drink' || state.behavior === 'migrate_water',
          ignorePlayerObstacle
        );
        motion.sauropodTurnBias = whisker.nextTurnBias;
        motion.sauropodTurnCommitTimer = whisker.nextTurnCommitTimer;
        steerHeading = whisker.steerHeading;
        targetSpeed *= whisker.speedScale;
        if (whisker.allBlocked) {
          const openScan = CollisionSystem.findBestOpenSauropodDirection(
            state.position.x,
            state.position.z,
            state.rotationY,
            motion.sauropodAvoidDirs,
            nowSec,
            15.0
          );
          motion.sauropodRecoveryHeading = openScan.heading;
          motion.desiredHeading = openScan.heading;
          steerHeading = openScan.heading;
          motion.sauropodRecoveryPivotTimer = 1.6;
        }
      } else {
        motion.sauropodWatchdogTimer = 0;
        motion.sauropodWatchdogWindow = 0;
        motion.sauropodLastCheckX = state.position.x;
        motion.sauropodLastCheckZ = state.position.z;
      }
    } else if (!isAirborneNow && (!isAquatic && (!isSemiAquaticAmp || isSemiAmpLand)) && targetSpeed > 0.05) {
      const lenScale = state.isJuvenile ? 0.55 : 1.0;
      const probeDist = isMicroBurrower
        ? 0.9
        : THREE.MathUtils.clamp(state.species.lengthMeters * lenScale * 0.68, 2.4, 7.2);
      const nearDist = isMicroBurrower ? 0.45 : Math.min(2.0, probeDist * 0.45);
      const currSample = RealTerrainDEM.sampleTerrain(state.position.x, state.position.z);

      const allowShallowEdge =
        state.behavior === 'drink' || state.behavior === 'migrate_water' || isSemiAquaticAmp || isSpinosaurus;
      const moveHeading = motion.isBackingUp ? motion.desiredHeading + Math.PI : motion.desiredHeading;
      const ahead = this.evaluateWalkability(
        state.position.x + Math.sin(moveHeading) * probeDist,
        state.position.z + Math.cos(moveHeading) * probeDist,
        currSample.y,
        probeDist,
        allowShallowEdge
      );
      const nearAhead = this.evaluateWalkability(
        state.position.x + Math.sin(moveHeading) * nearDist,
        state.position.z + Math.cos(moveHeading) * nearDist,
        currSample.y,
        nearDist,
        allowShallowEdge
      );

      if (!ahead.walkable || !nearAhead.walkable) {
        if (motion.isBackingUp) {
          // Backing against a canyon cliff wall: halt reverse step immediately & trigger cornered counter!
          targetSpeed = 0;
          state.backUpTimer = 0;
          state.corneredTimer = Math.max(state.corneredTimer ?? 0, 4.5);
        } else {
          const candidates = [0.65, -0.65, 1.35, -1.35, Math.PI];
          let bestAngle: number | null = null;
          let bestScore = Infinity;

          for (const offset of candidates) {
            const testH = moveHeading + offset;
            const resFar = this.evaluateWalkability(
              state.position.x + Math.sin(testH) * probeDist,
              state.position.z + Math.cos(testH) * probeDist,
              currSample.y,
              probeDist,
              allowShallowEdge
            );
            const resNear = this.evaluateWalkability(
              state.position.x + Math.sin(testH) * nearDist,
              state.position.z + Math.cos(testH) * nearDist,
              currSample.y,
              nearDist,
              allowShallowEdge
            );
            if (resFar.walkable && resNear.walkable && resFar.score < bestScore) {
              bestScore = resFar.score;
              bestAngle = testH;
            }
          }

          if (bestAngle !== null) {
            motion.desiredHeading = bestAngle;
            targetSpeed *= 0.55;
          } else {
            targetSpeed = 0;
            if (state.behavior === 'flee' && state.aggroTargetId) {
              state.corneredTimer = Math.max(state.corneredTimer ?? 0, 5.0);
            } else {
              state.behavior = 'idle';
              state.currentAnimation = 'idle';
              state.stateTimer = 3.0;
            }
          }
        }
      }
      steerHeading = motion.desiredHeading;
    }

    // 2B. AI Obstacle Avoidance Steering (staggered every 3rd frame per creature to eliminate O(N^2) spikes)
    if (!isSauropod && !isAirborneNow && !isAquatic && (!isSemiAquaticAmp || isSemiAmpLand) && targetSpeed > 0.05 && !motion.isBackingUp) {
      if (motion.avoidCheckCounter++ % 3 === 0) {
        const avoid = CollisionSystem.computeAvoidanceSteering(
          state,
          motion.desiredHeading,
          allCreatures ?? [],
          playerPos,
          ignorePlayerObstacle ||
            state.behavior === 'stalk' ||
            state.behavior === 'ambush_sprint' ||
            state.behavior === 'attack' ||
            state.behavior === 'fight_back'
        );
        motion.avoidSteerOffset = avoid.steerOffset;
        motion.avoidSpeedScale = avoid.speedScale;
      }
      steerHeading = motion.desiredHeading + motion.avoidSteerOffset;
      targetSpeed *= motion.avoidSpeedScale;
    } else if (isAquatic || (isSemiAquaticAmp && motion.sunBaskTimer <= 0 && !isSemiAmpLand)) {
      const isMosa =
        state.species.id === 'mosasaurus' ||
        state.species.id === 'prognathodon' ||
        state.species.id === 'acrophyseter' ||
        state.species.id === 'platypterygius' ||
        state.species.id === 'acamptonectes' ||
        state.species.id === 'kronosaurus' ||
        state.species.id === 'kaikaifilu';
      const isUmoona = state.species.id === 'umoonasaurus' || state.species.id === 'aeolodon';
      const isShallowAmphibSwimmer =
        state.species.id === 'acherontiscus' ||
        state.species.id === 'adelogyrinus' ||
        state.species.id === 'acroplous';
      const isKrono = state.species.id === 'kronosaurus';
      const isPlaty = state.species.id === 'platypterygius';
      const probeDist = isKrono ? 8.5 : isPlaty ? 6.5 : isMosa ? 4.2 : AquaticBoundaryAI.LOOKAHEAD_PROBE_DIST;
      const minD = isSemiAquaticAmp
        ? 0.58
        : isShallowAmphibSwimmer
          ? 0.45
          : isKrono
            ? 3.2
            : isPlaty
              ? 2.5
              : isUmoona
                ? 0.72
                : AquaticBoundaryAI.MIN_WATER_DEPTH;
      const lookD = isSemiAquaticAmp
        ? 0.46
        : isShallowAmphibSwimmer
          ? 0.35
          : isKrono
            ? 3.5
            : isPlaty
              ? 2.7
              : isUmoona
                ? 0.65
                : AquaticBoundaryAI.LOOKAHEAD_MIN_DEPTH;
      const boundary = AquaticBoundaryAI.evaluateBoundary(
        state.position.x,
        state.position.z,
        motion.desiredHeading,
        probeDist,
        minD,
        lookD
      );
      if (boundary.needsSteer) {
        motion.desiredHeading = boundary.safeHeading;
        steerHeading = boundary.safeHeading;
        if (isMosa && motion.marinePhase === 'lunge') {
          motion.marinePhase = 'retreat';
          motion.marineRetreatTimer = 2.4;
          eco?.waterEvents?.emitSprayBurst(state.position.x, state.position.z, state.rotationY, 1.4, playerPos);
        }
      }
    }

    // =========================================================================
    // 3. SMOOTH HEADING ROTATION + ANGULAR TURN VELOCITY TRACKING
    // =========================================================================
    const angleDiff = shortestAngleDiff(state.rotationY, steerHeading);
    const rawTurnRate = THREE.MathUtils.clamp(angleDiff, -1.0, 1.0);
    motion.turnRate = THREE.MathUtils.damp(motion.turnRate, rawTurnRate, 6.2, dt);

    const isUrgent =
      state.behavior === 'attack' ||
      state.behavior === 'fight_back' ||
      state.behavior === 'back_up' ||
      state.behavior === 'flank' ||
      state.behavior === 'rally_backup' ||
      state.behavior === 'defensive_retreat' ||
      state.behavior === 'ambush_sprint' ||
      state.behavior === 'warn_threat' ||
      state.behavior === 'guard_kill' ||
      state.behavior === 'defensive_ring';
    const maxYawRate = isRhamphorhynchid
      ? 3.8
      : isAerial
        ? 1.8
        : isMicroBurrower
          ? 5.8
          : isSauropod
            ? 0.92
            : isUrgent
              ? 3.8
              : state.species.lengthMeters > 10
                ? 1.55
                : 2.35;
    state.rotationY += THREE.MathUtils.clamp(angleDiff, -maxYawRate * dt, maxYawRate * dt);

    const turnPenalty = motion.isBackingUp
      ? 1.0
      : THREE.MathUtils.clamp(1.0 - Math.abs(angleDiff) * 0.45, 0.2, 1.0);
    const commandedSpeed = targetSpeed * turnPenalty;

    // =========================================================================
    // 4. APPLY HORIZONTAL DISPLACEMENT (CLIFF BLOCKING > 0.65 & 3-PASS STATIC PUSH-OUT)
    // =========================================================================
    const oldX = state.position.x;
    const oldZ = state.position.z;

    const moveSign = motion.isBackingUp ? -1 : 1;
    const nextX = oldX + Math.sin(state.rotationY) * commandedSpeed * moveSign * dt;
    const nextZ = oldZ + Math.cos(state.rotationY) * commandedSpeed * moveSign * dt;

    if (!isAirborneNow && !isAquatic && (!isSemiAquaticAmp || isSemiAmpLand || motion.sunBaskTimer > 0) && commandedSpeed > 0.01) {
      const nextSample = RealTerrainDEM.sampleTerrain(nextX, nextZ);
      const currSample = RealTerrainDEM.sampleTerrain(oldX, oldZ);
      const nextWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(nextX, nextZ);
      const stepSlope = Math.max(nextSample.slope, Math.abs(nextSample.y - currSample.y) / Math.max(0.2, commandedSpeed * dt));
      const minAllowY =
        isSpinosaurus
          ? nextWaterY - 1.45
          : isSemiAquaticAmp
            ? nextWaterY - 2.0
            : isSauropod
              ? nextWaterY - 0.55
              : state.behavior === 'drink' || state.behavior === 'migrate_water'
                ? nextWaterY - 0.35
                : isMicroBurrower
                  ? nextWaterY + 0.45
                  : nextWaterY + 1.2;
      const maxSlopeHere = isMicroBurrower
        ? MAX_WALKABLE_SLOPE + 0.14
        : isSauropod
          ? 0.30
          : MAX_WALKABLE_SLOPE + 0.04;
      if (nextSample.y > minAllowY && stepSlope <= maxSlopeHere) {
        state.position.x = nextX;
        state.position.z = nextZ;
      } else if (motion.isBackingUp) {
        if (isSauropod) {
          motion.sauropodBackUpDistRemaining = 0;
          motion.sauropodRecoveryPivotTimer = 1.6;
        } else {
          state.backUpTimer = 0;
          state.corneredTimer = Math.max(state.corneredTimer ?? 0, 4.5);
        }
      } else if (isSauropod) {
        // Gentle recovery instead of sudden 135° ping-pong flip
        motion.sauropodAvoidDirs.push({ heading: state.rotationY, expiresAt: nowSec + 10.0 });
        const openScan = CollisionSystem.findBestOpenSauropodDirection(
          state.position.x,
          state.position.z,
          state.rotationY,
          motion.sauropodAvoidDirs,
          nowSec,
          15.0
        );
        motion.sauropodRecoveryHeading = openScan.heading;
        motion.desiredHeading = openScan.heading;
        motion.sauropodRecoveryPivotTimer = 1.6;
      } else {
        motion.desiredHeading = state.rotationY + Math.PI * 0.75;
        if (isMicroBurrower) state.targetPosition = null;
      }

      CollisionSystem.resolveTerrainCliffBlocking(oldX, oldZ, state.position, 0.65);
      const bodyRadius = CollisionSystem.computeCreatureDualCircles(state).frontR;
      const hitStatic = CollisionSystem.resolveStaticCollisions(
        state.position,
        bodyRadius,
        3,
        undefined,
        undefined,
        { ignoreSmallFoliage: true, includeFoundations: true }
      );
      if (hitStatic && !motion.isBackingUp && !isSauropod) {
        const pushAngle = Math.atan2(state.position.x - oldX, state.position.z - oldZ);
        if (Math.hypot(state.position.x - oldX, state.position.z - oldZ) > 0.01) {
          motion.desiredHeading = pushAngle;
        }
      }
      if (isSauropod && motion.sauropodBackUpDistRemaining > 0) {
        motion.sauropodBackUpDistRemaining = Math.max(
          0,
          motion.sauropodBackUpDistRemaining - Math.hypot(state.position.x - oldX, state.position.z - oldZ)
        );
      }
    } else if (!isAirborneNow && !isAquatic && !isSemiAquaticAmp) {
      const inBurrowThreshold =
        isMicroBurrower &&
        (state.behavior === 'hidden_inside' ||
          state.behavior === 'resting_in_burrow' ||
          state.behavior === 'peek_tunnel');
      if (!inBurrowThreshold) {
        const bodyRadius = CollisionSystem.computeCreatureDualCircles(state).frontR;
        CollisionSystem.resolveStaticCollisions(
          state.position,
          bodyRadius,
          2,
          undefined,
          undefined,
          { ignoreSmallFoliage: true, includeFoundations: true }
        );
      }
    } else if (isAquatic || isSemiAquaticAmp) {
      const isMosa =
        state.species.id === 'mosasaurus' ||
        state.species.id === 'prognathodon' ||
        state.species.id === 'orthacanthus' ||
        state.species.id === 'acrophyseter' ||
        state.species.id === 'platypterygius' ||
        state.species.id === 'kronosaurus' ||
        state.species.id === 'kaikaifilu';
      const isLungingShore = isMosa && motion.marinePhase === 'lunge';
      const minDepthAquatic = isSemiAquaticAmp
        ? 0.45
        : state.species.id === 'acherontiscus' ||
            state.species.id === 'adelogyrinus' ||
            state.species.id === 'acroplous'
          ? 0.40
          : state.species.id === 'kronosaurus'
            ? 3.1
            : state.species.id === 'platypterygius'
              ? 2.4
              : state.species.id === 'eromanga_ammonite' || state.species.id === 'eromanga_belemnite'
                ? 1.05
                : state.species.id === 'umoonasaurus' || state.species.id === 'aeolodon'
                  ? 0.70
                  : state.species.id === 'onchopristis'
                    ? 0.85
                    : state.species.id === 'diplocaulus'
                      ? 1.05
                      : AquaticBoundaryAI.MIN_WATER_DEPTH;

      if (AquaticBoundaryAI.isStepAllowed(oldX, oldZ, nextX, nextZ, minDepthAquatic)) {
        state.position.x = nextX;
        state.position.z = nextZ;
      } else {
        const { dx: deepX, dz: deepZ } = AquaticBoundaryAI.computeDeepWaterDirection(oldX, oldZ);
        const recSpeed = Math.max(commandedSpeed, 2.8);
        const recX = oldX + deepX * recSpeed * dt;
        const recZ = oldZ + deepZ * recSpeed * dt;
        if (AquaticBoundaryAI.isStepAllowed(oldX, oldZ, recX, recZ, minDepthAquatic)) {
          state.position.x = recX;
          state.position.z = recZ;
        }
        motion.desiredHeading = Math.atan2(deepX, deepZ);
        if (isLungingShore) {
          motion.marinePhase = 'retreat';
          motion.marineRetreatTimer = 2.4;
          eco?.waterEvents?.emitSprayBurst(state.position.x, state.position.z, state.rotationY, 1.4, playerPos);
        }
      }
    } else {
      if (
        isCoastalPterosaur &&
        motion.flightState === 'approach_perch' &&
        motion.flightPerchTarget &&
        commandedSpeed <= 0.05
      ) {
        state.position.x = THREE.MathUtils.damp(state.position.x, motion.flightPerchTarget.x, 10.0, dt);
        state.position.z = THREE.MathUtils.damp(state.position.z, motion.flightPerchTarget.z, 10.0, dt);
      } else if (isRhamphorhynchid && motion.aerialPhase === 'perch_idle' && motion.aerialPerchSpot && commandedSpeed <= 0.05) {
        state.position.x = THREE.MathUtils.damp(state.position.x, motion.aerialPerchSpot.x, 10.0, dt);
        state.position.z = THREE.MathUtils.damp(state.position.z, motion.aerialPerchSpot.z, 10.0, dt);
      } else {
        state.position.x = nextX;
        state.position.z = nextZ;
      }
    }

    // Dynamic Water Splashes & Acoustic Disturbance from terrestrial dinosaurs stepping/wading in water!
    if (!isAerial && !isAquatic && !isMicroBurrower && eco?.waterEvents) {
      const dinoBedY = RealTerrainDEM.getTerrainHeight(state.position.x, state.position.z);
      const localSplashWaterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(state.position.x, state.position.z);
      const inWaterNow = isSauropod
        ? dinoBedY <= localSplashWaterY - 0.08 && state.position.y <= localSplashWaterY + 0.05
        : dinoBedY <= localSplashWaterY + 0.04;
      motion.waterSplashTimer = Math.max(0, motion.waterSplashTimer - dt);
      if (inWaterNow) {
        const stepSpeed = Math.hypot(state.position.x - oldX, state.position.z - oldZ) / Math.max(dt, 0.001);
        if (!motion.wasInWater || (stepSpeed > 0.45 && motion.waterSplashTimer <= 0)) {
          const splashStrength = THREE.MathUtils.clamp(
            (stepSpeed > 4.2 ? 1.15 : 0.42) * (state.isJuvenile ? 0.65 : 1.0),
            0.3,
            1.65
          );
          eco.waterEvents.emitSplash(
            state.position.x,
            state.position.z,
            splashStrength,
            'dinosaur',
            playerPos,
            state.id
          );
          motion.waterSplashTimer = stepSpeed > 4.2 ? 0.28 : 0.55;
        }
      }
      motion.wasInWater = inWaterNow;
    }

    // =========================================================================
    // 5. DISTANCE-LOCKED STRIDE PHASE (Supports Reverse Walk Leg Cycle!)
    // =========================================================================
    const movedDist = Math.hypot(state.position.x - oldX, state.position.z - oldZ);
    const actualSpeed = movedDist / Math.max(dt, 0.0001);
    motion.horizontalSpeed = THREE.MathUtils.damp(motion.horizontalSpeed, actualSpeed, 10.0, dt);

    state.velocity.x = (state.position.x - oldX) / Math.max(dt, 0.0001);
    state.velocity.z = (state.position.z - oldZ) / Math.max(dt, 0.0001);

    const effLen = isMicroBurrower
      ? isBolosaurid
        ? 0.42
        : 0.22
      : Math.max(1.0, state.species.lengthMeters * (state.isJuvenile ? 0.48 : 1.0));
    const legScale = isMicroBurrower ? (isBolosaurid ? 0.34 : 0.26) : Math.max(0.55, Math.sqrt(effLen * 0.45));
    const strideFactor = 3.1 / legScale;
    const prevStrideStep = Math.floor(motion.stridePhase / Math.PI);
    motion.stridePhase += (motion.isBackingUp ? -1 : 1) * movedDist * strideFactor;
    const currStrideStep = Math.floor(motion.stridePhase / Math.PI);

    // Colossal Jurassic & Cretaceous sauropod seismic ground-shake footsteps (Mamenchisaurus, Supersaurus & Rebbachisaurus)!
    if (
      !state.isJuvenile &&
      (state.species.rigTemplate === 'mamenchisaur' ||
        state.species.rigTemplate === 'diplodocid_whiptail' ||
        state.species.rigTemplate === 'rebbachisaur_arch') &&
      currStrideStep !== prevStrideStep &&
      motion.horizontalSpeed > 0.45 &&
      distToPlayer < 42.0
    ) {
      const shakeAmt = THREE.MathUtils.clamp((1.0 - distToPlayer / 42.0) * 0.34, 0.04, 0.34);
      eco?.onCameraShake?.(shakeAmt);
      eco?.onDustBurst?.(state.position, Math.sin(state.rotationY), Math.cos(state.rotationY), 6, 1.45);
    }

    const isMovingNow = motion.horizontalSpeed > 0.12;
    motion.blendToWalk = THREE.MathUtils.damp(motion.blendToWalk, isMovingNow ? 1.0 : 0.0, 7.5, dt);

    if (
      !isAerial &&
      !isAquatic &&
      !isMovingNow &&
      (state.currentAnimation === 'walk' ||
        state.currentAnimation === 'trot' ||
        state.currentAnimation === 'scurry' ||
        state.currentAnimation === 'back_up_step')
    ) {
      state.currentAnimation = isMicroBurrower ? 'sniff_rear' : 'idle';
    }

    // =========================================================================
    // 6. 2-POINT FRONT & BACK GROUND PITCHING + GENTLE ROLL
    // =========================================================================
    const centerSample = RealTerrainDEM.sampleTerrain(state.position.x, state.position.z);
    rig.rootGroup.rotation.order = 'YXZ';

    if (isAzhdarchid && motion.aerialPhase === 'flutter_glide') {
      const floorY = Math.max(centerSample.y, AquaticBoundaryAI.getEffectiveWaterLevelAt(state.position.x, state.position.z));
      const targetY =
        floorY + motion.aerialCruiseAlt + Math.sin(performance.now() * 0.0018 + Number(state.id)) * 1.4;
      state.position.y = THREE.MathUtils.damp(state.position.y, targetY, 2.8, dt);
      motion.smoothedPitch = THREE.MathUtils.damp(motion.smoothedPitch, -0.05, 4.5, dt);
      motion.smoothedRoll = THREE.MathUtils.damp(
        motion.smoothedRoll,
        -THREE.MathUtils.clamp(angleDiff * 0.65, -0.42, 0.42),
        4.5,
        dt
      );
    } else if (isAerial) {
      if (isCoastalPterosaur) {
        const effWaterHere = AquaticBoundaryAI.getEffectiveWaterLevelAt(state.position.x, state.position.z);
        const floorY = Math.max(centerSample.y, effWaterHere);
        const aheadX = state.position.x + Math.sin(state.rotationY) * 14.0;
        const aheadZ = state.position.z + Math.cos(state.rotationY) * 14.0;
        const aheadFloorY = Math.max(
          RealTerrainDEM.getRawHeight(aheadX, aheadZ),
          AquaticBoundaryAI.getEffectiveWaterLevelAt(aheadX, aheadZ)
        );
        const clearanceFloorY = Math.max(floorY, aheadFloorY);

        let targetY =
          clearanceFloorY + motion.aerialCruiseAlt + Math.sin(state.animationTime * 1.45 + Number(state.id)) * 0.55;
        let targetPitch = -0.04;
        let targetRoll = -THREE.MathUtils.clamp(angleDiff * 0.78, -0.58, 0.58);

        if (motion.aerialPhase === 'evade_breach') {
          targetY = clearanceFloorY + 12.0;
          targetPitch = -0.34;
        } else if (motion.flightState === 'approach_perch' && motion.flightPerchTarget) {
          const sp = motion.flightPerchTarget;
          const dPerch = Math.hypot(sp.x - state.position.x, sp.z - state.position.z);
          if (dPerch <= 0.55) {
            targetY = sp.y;
            targetPitch = 0.0;
            targetRoll = 0.0;
          } else {
            const blend = THREE.MathUtils.clamp(1.0 - dPerch / 18.0, 0, 1);
            targetY = Math.max(floorY + 0.35, THREE.MathUtils.lerp(clearanceFloorY + 4.5, sp.y + 0.12, blend));
            targetPitch = state.position.y > targetY + 0.4 ? 0.16 : -0.06;
          }
        } else if (motion.flightState === 'coastal_patrol' && motion.flightSkimTimer > 0) {
          targetY = Math.max(centerSample.y + 1.05, effWaterHere + 1.05) + Math.sin(state.animationTime * 3.2) * 0.18;
          targetPitch = state.position.y > targetY + 0.3 ? 0.2 : -0.05;
        } else if (motion.flightState === 'transit_shore_to_shore' || motion.flightState === 'flocking') {
          const wp = CoastalFlightNetwork.getNodeById(motion.flightWaypointId);
          const transitAlt = wp ? Math.max(clearanceFloorY + 7.2, wp.y + 2.2) : clearanceFloorY + 8.5;
          targetY = transitAlt + Math.sin(state.animationTime * 0.9 + Number(state.id) * 1.3) * 0.65;
          const vertDelta = targetY - state.position.y;
          targetPitch = THREE.MathUtils.clamp(-vertDelta * 0.08, -0.32, 0.24);
        }

        const altLambda =
          motion.aerialPhase === 'evade_breach'
            ? 6.0
            : motion.flightState === 'approach_perch'
              ? 6.5
              : motion.flightSkimTimer > 0
                ? 5.2
                : 3.4;
        state.position.y = THREE.MathUtils.damp(state.position.y, targetY, altLambda, dt);
        motion.smoothedPitch = THREE.MathUtils.damp(motion.smoothedPitch, targetPitch, 5.2, dt);
        motion.smoothedRoll = THREE.MathUtils.damp(motion.smoothedRoll, targetRoll, 5.5, dt);
      } else if (isRhamphorhynchid) {
        const floorY = Math.max(
          centerSample.y,
          AquaticBoundaryAI.getEffectiveWaterLevelAt(state.position.x, state.position.z)
        );
        let targetY = floorY + motion.aerialCruiseAlt + Math.sin(performance.now() * 0.0028 + Number(state.id)) * 0.42;
        let targetPitch = -0.04;
        let targetRoll = -THREE.MathUtils.clamp(angleDiff * 0.72, -0.52, 0.52);

        if (motion.aerialPhase === 'perch_idle' && motion.aerialPerchSpot) {
          const sp = motion.aerialPerchSpot;
          const dPerch = Math.hypot(sp.x - state.position.x, sp.z - state.position.z);
          if (dPerch <= 0.45) {
            targetY = Math.max(sp.y, floorY + 0.05);
            targetPitch = 0.0;
            targetRoll = 0.0;
          } else {
            const blend = THREE.MathUtils.clamp(1.0 - dPerch / 9.0, 0, 1);
            targetY = Math.max(floorY + 0.35, THREE.MathUtils.lerp(floorY + 3.0, sp.y + 0.15, blend));
            targetPitch = dPerch > 2.5 ? 0.14 : -0.06;
          }
        } else if (motion.aerialPhase === 'evade_breach') {
          targetY = floorY + 10.5;
          targetPitch = -0.36;
          targetRoll = -THREE.MathUtils.clamp(angleDiff * 0.8, -0.55, 0.55);
        } else if (motion.aerialPhase === 'river_swoop') {
          const swoopY = motion.aerialSwoopTarget ? motion.aerialSwoopTarget.y : floorY + 1.3;
          targetY = Math.max(floorY + 0.95, swoopY) + Math.sin(performance.now() * 0.004 + Number(state.id)) * 0.16;
          targetPitch = state.position.y > targetY + 0.35 ? 0.24 : -0.06;
          targetRoll = -THREE.MathUtils.clamp(angleDiff * 0.78, -0.56, 0.56);
        }

        const altLambda =
          motion.aerialPhase === 'evade_breach'
            ? 6.2
            : motion.aerialPhase === 'perch_idle'
              ? 6.8
              : motion.aerialPhase === 'river_swoop'
                ? 5.0
                : 3.4;
        state.position.y = THREE.MathUtils.damp(state.position.y, targetY, altLambda, dt);
        motion.smoothedPitch = THREE.MathUtils.damp(motion.smoothedPitch, targetPitch, 5.5, dt);
        motion.smoothedRoll = THREE.MathUtils.damp(motion.smoothedRoll, targetRoll, 5.5, dt);
      } else {
        const targetY = centerSample.y + 28.0 + Math.sin(performance.now() * 0.001 + Number(state.id)) * 3.2;
        state.position.y = THREE.MathUtils.damp(state.position.y, targetY, 3.0, dt);
        motion.smoothedPitch = THREE.MathUtils.damp(motion.smoothedPitch, 0.0, 4.0, dt);
        motion.smoothedRoll = THREE.MathUtils.damp(motion.smoothedRoll, -THREE.MathUtils.clamp(angleDiff * 0.6, -0.35, 0.35), 4.0, dt);
      }
    } else if (
      isSpinosaurus &&
      RealTerrainDEM.getRawHeight(state.position.x, state.position.z) <=
        AquaticBoundaryAI.getEffectiveWaterLevelAt(state.position.x, state.position.z) - 0.45
    ) {
      // Shallow-bar / shoreline / lagoon wading Spinosaurus keeps feet grounded on sandbars while tail/sail cleave surface
      const waterLevel = AquaticBoundaryAI.getEffectiveWaterLevelAt(state.position.x, state.position.z);
      const barFloorY = Math.max(centerSample.y, waterLevel - 1.45);
      const targetY = barFloorY + 0.04;
      state.position.y = THREE.MathUtils.damp(state.position.y, targetY, 6.0, dt);
      if ((state.attackAnimTimer ?? 0) <= 0) {
        state.currentAnimation =
          state.velocity.x * state.velocity.x + state.velocity.z * state.velocity.z > 0.25 ? 'walk' : 'idle';
      }
      motion.smoothedPitch = THREE.MathUtils.damp(motion.smoothedPitch, -0.02, 5.2, dt);
      motion.smoothedRoll = THREE.MathUtils.damp(motion.smoothedRoll, -THREE.MathUtils.clamp(angleDiff * 0.14, -0.10, 0.10), 4.8, dt);
    } else if (
      isAquatic ||
      (isSemiAquaticAmp &&
        RealTerrainDEM.getRawHeight(state.position.x, state.position.z) <=
          AquaticBoundaryAI.getEffectiveWaterLevelAt(state.position.x, state.position.z) - 0.35)
    ) {
      const id = state.species.id;
      const isMosa =
        id === 'mosasaurus' ||
        id === 'prognathodon' ||
        id === 'orthacanthus' ||
        id === 'acrophyseter' ||
        id === 'platypterygius' ||
        id === 'kronosaurus' ||
        id === 'kaikaifilu';
      const isPlesio = id === 'plesiosaurus' || id === 'nichollsia' || id === 'umoonasaurus';
      const isDiplo = id === 'diplocaulus';
      const isFinSwimmer = id === 'ichthyosaurus' || id === 'dunkleosteus';
      const swimPhase = state.animationTime * 1.45 + Number(state.id) * 1.3;
      const heave = Math.sin(swimPhase) * (isMosa ? 0.075 : isDiplo ? 0.03 : 0.05);
      const waterLevel = AquaticBoundaryAI.getEffectiveWaterLevelAt(state.position.x, state.position.z);

      let targetY: number;
      if (id === 'orthacanthus') {
        targetY =
          motion.marinePhase === 'lunge'
            ? waterLevel - 0.42
            : waterLevel - Math.max(0.75, rig.scaleFactor * 0.92) + heave;
      } else if (id === 'onchopristis') {
        // Sawfish cruises smoothly along riverbeds probing silt for fish
        targetY = Math.min(waterLevel - 0.52, Math.max(centerSample.y + 0.34, waterLevel - 1.35)) + heave * 0.45;
      } else if (isDiplo || id === 'branchiosaurus' || id === 'mesolimulus') {
        const bottomOffset = id === 'mesolimulus' ? 0.12 : 0.22;
        const mudBedRest = state.behavior === 'idle' || id === 'mesolimulus' ? centerSample.y + bottomOffset : waterLevel - 0.95;
        targetY = Math.min(waterLevel - 0.38, Math.max(centerSample.y + bottomOffset, mudBedRest)) + heave * 0.45;
      } else if (isHesperornis) {
        // Hesperornis periodically dives beneath the surface chasing fish, then surfaces smoothly to breathe!
        const diveCycle = Math.sin(state.animationTime * 0.42 + Number(state.id) * 1.9);
        const isDiving = diveCycle < -0.15;
        const diveTarget = isDiving ? waterLevel - 0.88 : waterLevel - 0.16;
        targetY = Math.max(centerSample.y + 0.24, diveTarget) + heave * 0.55;
      } else if (isGiantCroc) {
        // Giant crocodylians & Alligatoridae lurk/swim smoothly right along the waterline proportional to body size!
        if (isAlligator) {
          const gatorDraft = THREE.MathUtils.clamp(state.species.lengthMeters * 0.085, 0.14, 0.40);
          const gatorSurface =
            state.behavior === 'ambush_sprint' || state.behavior === 'attack'
              ? waterLevel - gatorDraft * 0.72
              : waterLevel - gatorDraft;
          targetY = Math.max(centerSample.y + 0.10, gatorSurface) + heave * 0.24;
        } else {
          const ambushSurface =
            state.behavior === 'ambush_sprint' || state.behavior === 'attack'
              ? waterLevel - 0.48
              : isMourasuchus
                ? waterLevel - 0.56
                : waterLevel - 0.78;
          targetY = Math.max(centerSample.y + 0.28, ambushSurface) + heave * 0.32;
        }
      } else if (
        id === 'holaster_urchin' ||
        id === 'lamellibranch_bivalve' ||
        id === 'inoceramus_clam' ||
        id === 'rudist_bivalve' ||
        id === 'hoploparia_lobster'
      ) {
        // Strictly benthic Cretaceous seafloor echinoids, chalk clams, rudists & lobsters resting flush on reef/chalk beds
        targetY = Math.min(waterLevel - 0.52, centerSample.y + 0.04);
      } else if (
        id === 'eromanga_ammonite' ||
        id === 'chimbuites_ammonite' ||
        id === 'turonian_ammonite' ||
        id === 'miria_ammonite'
      ) {
        // Coiled & heteromorph Ammonites drift gently through shallow-to-mid bay (-1.5m to -7.5m)
        const localDepth = Math.max(0.8, waterLevel - centerSample.y);
        const preferredDepth = THREE.MathUtils.clamp(localDepth * 0.56, 1.55, 7.2);
        const waveDrift = Math.sin(swimPhase * 0.42 + Number(state.id) * 0.7) * 0.45;
        targetY = Math.min(waterLevel - 0.65, Math.max(centerSample.y + 0.55, waterLevel - preferredDepth + waveDrift));
      } else if (
        id === 'eromanga_belemnite' ||
        id === 'png_shelf_fish' ||
        id === 'png_belemnite' ||
        id === 'gosfordia' ||
        id === 'brookvalia'
      ) {
        // Schooling Belemnites & Triassic/Cretaceous river/shelf fish dart smoothly inside shallow-to-mid pools
        const localDepth = Math.max(0.45, waterLevel - centerSample.y);
        const preferredDepth =
          id === 'gosfordia' || id === 'brookvalia'
            ? THREE.MathUtils.clamp(localDepth * 0.52, 0.45, 2.6)
            : THREE.MathUtils.clamp(localDepth * 0.48, 1.45, 6.8);
        const dartBob = Math.sin(swimPhase * 0.68 + Number(state.id) * 1.1) * (id === 'brookvalia' ? 0.16 : 0.34);
        targetY = Math.min(waterLevel - 0.34, Math.max(centerSample.y + 0.24, waterLevel - preferredDepth + dartBob));
      } else if (
        id === 'radiolarian_bloom' ||
        id === 'coccolithophore_bloom' ||
        id === 'foraminifera_cluster' ||
        id === 'diatom_silicoflagellate'
      ) {
        // Pelagic marine plankton & microfauna drift gently in sunlit upper-to-mid water column
        const planktonLayer = id === 'coccolithophore_bloom' || id === 'diatom_silicoflagellate' ? 1.15 : 2.15;
        targetY =
          Math.min(waterLevel - 0.42, Math.max(centerSample.y + 0.55, waterLevel - planktonLayer)) +
          Math.sin(swimPhase * 0.65) * 0.16;
      } else if (id === 'steropodon') {
        // Steropodon dives smoothly into shallow coves to probe sandy bottoms for freshwater snails, then surfaces!
        const localDepth = Math.max(0.25, waterLevel - centerSample.y);
        const diveCycle = (state.animationTime + Number(state.id) * 5.3) % 14.0;
        const isBottomProbing = diveCycle >= 2.2 && diveCycle <= 10.6 && localDepth >= 0.45;
        if (isBottomProbing) {
          // Smooth bottom-skimming dive near sandy cove floor
          const probeFloorY = Math.min(waterLevel - 0.22, centerSample.y + 0.14);
          targetY = probeFloorY + Math.sin(swimPhase * 0.9) * 0.04;
        } else {
          // Surface glide with bill & eyes skimming the creek waterline
          targetY = Math.max(centerSample.y + 0.13, waterLevel - 0.09) + heave * 0.20;
        }
      } else if (id === 'acherontiscus' || id === 'adelogyrinus' || id === 'acroplous') {
        const localDepth = Math.max(0.35, waterLevel - centerSample.y);
        const preferredDepth = id === 'acherontiscus' ? 0.28 : id === 'adelogyrinus' ? 0.44 : THREE.MathUtils.clamp(localDepth * 0.45, 0.35, 1.35);
        targetY = Math.min(waterLevel - 0.22, Math.max(centerSample.y + 0.14, waterLevel - preferredDepth)) + heave * 0.38;
      } else if (id === 'aeolodon') {
        const breathArc = Math.max(0, Math.sin(state.animationTime * 0.32 + Number(state.id) * 2.1)) * 0.45;
        targetY = Math.max(centerSample.y + 0.32, waterLevel - 0.92 + breathArc) + heave * 0.42;
      } else if (isSemiAquaticAmp) {
        const shallowOffset = id === 'acanthostega' || id === 'acerastia' ? 0.34 : 0.52;
        const floorClear = id === 'acanthostega' ? 0.14 : 0.22;
        targetY = Math.max(centerSample.y + floorClear, waterLevel - shallowOffset) + heave * 0.45;
      } else if (id === 'kronosaurus') {
        // KRONOSAURUS: Patrols deeper open Eromanga bay (-4m to -15m) & surfaces briefly to breathe (~28s cycle)
        const localDepth = Math.max(2.0, waterLevel - centerSample.y);
        const breathCycle = (state.animationTime + Number(state.id) * 7.3) % 28.0;
        const isSurfacingToBreathe = breathCycle < 5.6 && motion.marinePhase !== 'lunge';
        if (motion.marinePhase === 'lunge') {
          targetY = Math.max(centerSample.y + 1.5, waterLevel - 1.45) + heave * 0.4;
        } else if (isSurfacingToBreathe) {
          // Smooth ascent to water surface (snout breaks waterline for breath) then dive back down
          const p = breathCycle / 5.6;
          const arc = Math.sin(p * Math.PI);
          const cruiseDepth = THREE.MathUtils.clamp(localDepth * 0.55, 4.2, 13.5);
          const submerge = THREE.MathUtils.lerp(cruiseDepth, 0.48, arc);
          targetY = Math.max(centerSample.y + 1.45, waterLevel - submerge);
          if (p > 0.44 && p < 0.56 && motion.marineWakeTimer <= 0) {
            motion.marineWakeTimer = 1.6;
            eco?.waterEvents?.emitSprayBurst(state.position.x, state.position.z, state.rotationY, 1.05, playerPos);
          }
        } else {
          const cruiseDepth =
            THREE.MathUtils.clamp(localDepth * 0.58, 4.2, 14.2) +
            Math.sin(state.animationTime * 0.22 + Number(state.id)) * 1.15;
          targetY = Math.max(centerSample.y + 1.5, waterLevel - cruiseDepth) + heave * 0.6;
        }
      } else if (id === 'platypterygius') {
        // PLATYPTERYGIUS: Cruises swiftly at mid-to-deep bay (-3m to -11m), occasionally breaching near surface for air!
        const localDepth = Math.max(1.8, waterLevel - centerSample.y);
        const breachCycle = (state.animationTime + Number(state.id) * 6.1) % 21.0;
        const canBreach = localDepth >= 3.2 && motion.marinePhase !== 'lunge';
        const isBreachingAir = canBreach && breachCycle < 3.4;
        if (isBreachingAir) {
          const p = breachCycle / 3.4;
          const arc = Math.sin(p * Math.PI);
          const cruiseDepth = THREE.MathUtils.clamp(localDepth * 0.45, 3.2, 9.5);
          // Smooth arc breaking the surface slightly (+0.16m) for air before diving back down!
          const surfaceOffset = THREE.MathUtils.lerp(-cruiseDepth, 0.16, arc);
          targetY = Math.max(centerSample.y + 0.9, waterLevel + surfaceOffset);
          if (p > 0.36 && p < 0.62 && motion.marineWakeTimer <= 0) {
            motion.marineWakeTimer = 1.3;
            eco?.waterEvents?.emitSprayBurst(state.position.x, state.position.z, state.rotationY, 1.35, playerPos);
          }
        } else {
          const cruiseDepth =
            THREE.MathUtils.clamp(localDepth * 0.48, 3.0, 10.5) +
            Math.sin(state.animationTime * 0.38 + Number(state.id)) * 0.85;
          targetY = Math.max(centerSample.y + 0.95, waterLevel - cruiseDepth) + heave * 0.55;
        }
      } else if (isMosa) {
        if (motion.marinePhase === 'stalk_player') {
          targetY = waterLevel - rig.scaleFactor * 1.44 + heave * 0.45;
        } else if (motion.marinePhase === 'lunge') {
          targetY = waterLevel - Math.max(0.45, rig.scaleFactor * 0.95) + heave * 0.4;
        } else if (motion.marinePhase === 'thrash_prey') {
          targetY = waterLevel - Math.max(0.55, rig.scaleFactor * 1.16) + heave * 0.6;
        } else if (motion.marinePhase === 'swallow_prey') {
          // Surface slightly during 1.2s inertial swallow before diving back down!
          const swallowP = THREE.MathUtils.clamp(1.0 - motion.marineEatTimer / 1.2, 0, 1);
          const surfaceArc = Math.sin(swallowP * Math.PI);
          targetY = waterLevel - Math.max(0.42, rig.scaleFactor * (1.28 - surfaceArc * 0.28));
        } else if (motion.marinePhase === 'hunt_prey') {
          targetY = waterLevel - rig.scaleFactor * 1.42 + heave;
        } else {
          targetY = waterLevel - rig.scaleFactor * 1.31 + heave;
        }
      } else if (id === 'umoonasaurus') {
        targetY =
          motion.gastrolithTimer > 0
            ? Math.min(waterLevel - 0.42, centerSample.y + 0.34) + heave * 0.3
            : Math.max(centerSample.y + 0.36, waterLevel - rig.scaleFactor * 0.85) + heave;
      } else if (isPlesio) {
        targetY = waterLevel - rig.scaleFactor * 0.94 + heave;
      } else if (isFinSwimmer) {
        targetY = waterLevel - rig.scaleFactor * 1.24 + heave;
      } else {
        targetY = Math.min(waterLevel - rig.scaleFactor * 0.85, Math.max(centerSample.y + 0.35, waterLevel - 1.5)) + heave;
      }

      // Hard underwater Y clamp (allow Platypterygius brief surface breach arc in deep water!)
      const platyBreachingNow =
        id === 'platypterygius' &&
        waterLevel - centerSample.y >= 3.2 &&
        (state.animationTime + Number(state.id) * 6.1) % 21.0 < 3.4;
      const minSubmerge =
        platyBreachingNow ? -0.22 : id === 'steropodon' ? 0.08 : AquaticBoundaryAI.MIN_SUBMERGE_BELOW_SURFACE;
      const clampedTargetY = platyBreachingNow
        ? Math.max(centerSample.y + 0.85, Math.min(waterLevel + 0.22, targetY))
        : AquaticBoundaryAI.clampUnderwaterY(
            targetY,
            state.position.x,
            state.position.z,
            id === 'kronosaurus' ? 1.35 : id === 'steropodon' ? 0.12 : 0.24,
            minSubmerge
          );

      const depthDamp =
        platyBreachingNow || (isMosa && (motion.marinePhase === 'lunge' || motion.marinePhase === 'swallow_prey'))
          ? 7.8
          : 4.5;
      const prevY = state.position.y;
      state.position.y = THREE.MathUtils.damp(state.position.y, clampedTargetY, depthDamp, dt);
      state.position.y = Math.min(state.position.y, waterLevel - minSubmerge);
      const vertVel = (state.position.y - prevY) / Math.max(dt, 0.001);

      let targetSwimPitch = 0.0;
      if (id === 'steropodon') {
        const diveCycle = (state.animationTime + Number(state.id) * 5.3) % 14.0;
        const isBottomProbing = diveCycle >= 2.2 && diveCycle <= 10.6 && waterLevel - centerSample.y >= 0.45;
        targetSwimPitch = isBottomProbing
          ? 0.22 + Math.sin(swimPhase * 1.4) * 0.05
          : THREE.MathUtils.clamp(-vertVel * 0.18, -0.26, 0.26);
      } else if (id === 'umoonasaurus' && motion.gastrolithTimer > 0) {
        targetSwimPitch = 0.24;
      } else if (id === 'kronosaurus') {
        targetSwimPitch = THREE.MathUtils.clamp(-vertVel * 0.14, -0.24, 0.24);
      } else if (id === 'platypterygius') {
        targetSwimPitch = THREE.MathUtils.clamp(-vertVel * 0.16, -0.36, 0.32);
      } else if (isMosa) {
        if (motion.marinePhase === 'lunge') {
          targetSwimPitch = -0.15;
        } else if (motion.marinePhase === 'swallow_prey') {
          // Tilt snout upward 25° (-0.4363 rad) during inertial swallowing, then level out to dive smoothly!
          const swallowP = THREE.MathUtils.clamp(1.0 - motion.marineEatTimer / 1.2, 0, 1);
          const tiltCurve = Math.sin(Math.min(1, swallowP * 1.12) * Math.PI * 0.88);
          targetSwimPitch = -0.4363 * tiltCurve;
        } else if (motion.marinePhase === 'thrash_prey') {
          targetSwimPitch = -0.09 + Math.sin(performance.now() * 0.018) * 0.05;
        } else if (motion.marinePhase === 'stalk_player') {
          targetSwimPitch = 0.015;
        } else {
          targetSwimPitch = -0.025 + Math.cos(swimPhase) * 0.018;
        }
      }
      const targetSwimRoll = isMosa
        ? motion.marinePhase === 'thrash_prey'
          ? Math.sin(performance.now() * 0.024) * 0.24
          : THREE.MathUtils.clamp(-angleDiff * (motion.marinePhase === 'lunge' ? 0.32 : 0.22), -0.18, 0.18)
        : id === 'umoonasaurus'
          ? THREE.MathUtils.clamp(-angleDiff * 0.22, -0.20, 0.20)
          : 0.0;
      motion.smoothedPitch = THREE.MathUtils.damp(motion.smoothedPitch, targetSwimPitch, 6.2, dt);
      motion.smoothedRoll = THREE.MathUtils.damp(motion.smoothedRoll, targetSwimRoll, 5.2, dt);
    } else if (
      isMicroBurrower &&
      (state.behavior === 'hidden_inside' ||
        state.behavior === 'resting_in_burrow' ||
        state.behavior === 'peek_tunnel')
    ) {
      motion.smoothedPitch = THREE.MathUtils.damp(motion.smoothedPitch, 0.0, 10.0, dt);
      motion.smoothedRoll = THREE.MathUtils.damp(motion.smoothedRoll, 0.0, 10.0, dt);
    } else if (isSauropod) {
      const gDx = state.position.x - motion.lastGroundX;
      const gDz = state.position.z - motion.lastGroundZ;
      const needGroundSample =
        !Number.isFinite(motion.lastGroundX) ||
        gDx * gDx + gDz * gDz >= 0.04 ||
        Math.abs(state.rotationY - motion.lastGroundRotY) > 0.08;

      if (needGroundSample) {
        // Exact 4-Foot Ground Contact (Front-Left, Front-Right, Rear-Left, Rear-Right) — ZERO floating front legs on slopes!
        const shoulderHalfSpan = THREE.MathUtils.clamp(effLen * 0.19, 2.2, 4.8);
        const halfWidth = THREE.MathUtils.clamp(shoulderHalfSpan * 0.38, 0.9, 1.9);
        const fwdX = Math.sin(state.rotationY);
        const fwdZ = Math.cos(state.rotationY);
        const rightX = Math.cos(state.rotationY);
        const rightZ = -Math.sin(state.rotationY);

        const frontCenterX = state.position.x + fwdX * shoulderHalfSpan;
        const frontCenterZ = state.position.z + fwdZ * shoulderHalfSpan;
        const rearCenterX = state.position.x - fwdX * shoulderHalfSpan;
        const rearCenterZ = state.position.z - fwdZ * shoulderHalfSpan;

        const flY = RealTerrainDEM.getTerrainHeight(frontCenterX - rightX * halfWidth, frontCenterZ - rightZ * halfWidth);
        const frY = RealTerrainDEM.getTerrainHeight(frontCenterX + rightX * halfWidth, frontCenterZ + rightZ * halfWidth);
        const rlY = RealTerrainDEM.getTerrainHeight(rearCenterX - rightX * halfWidth, rearCenterZ - rightZ * halfWidth);
        const rrY = RealTerrainDEM.getTerrainHeight(rearCenterX + rightX * halfWidth, rearCenterZ + rightZ * halfWidth);

        const frontMinY = Math.min(flY, frY);
        const backMinY = Math.min(rlY, rrY);
        const frontY = frontMinY * 0.65 + (flY + frY) * 0.5 * 0.35;
        const backY = backMinY * 0.65 + (rlY + rrY) * 0.5 * 0.35;

        const rawPitch = -Math.atan2(frontY - backY, shoulderHalfSpan * 2.0);
        motion.lastGroundPitch = THREE.MathUtils.clamp(rawPitch, -0.314, 0.314);

        const leftAvgY = (flY + rlY) * 0.5;
        const rightAvgY = (frY + rrY) * 0.5;
        const rawRoll = Math.atan2(rightAvgY - leftAvgY, halfWidth * 2.0);
        motion.lastGroundRoll = THREE.MathUtils.clamp(rawRoll, -0.14, 0.14);

        const sinP = Math.sin(motion.smoothedPitch);
        const rootForFront = frontMinY + sinP * shoulderHalfSpan;
        const rootForBack = backMinY - sinP * shoulderHalfSpan;
        const avgFrontBackY = (frontY + backY) * 0.5;
        const flushRootY = Math.min(rootForFront, rootForBack);
        motion.lastGroundY = THREE.MathUtils.clamp(flushRootY, avgFrontBackY - 0.55, avgFrontBackY + 0.12);
        motion.lastGroundX = state.position.x;
        motion.lastGroundZ = state.position.z;
        motion.lastGroundRotY = state.rotationY;
      }

      motion.smoothedPitch = THREE.MathUtils.damp(motion.smoothedPitch, motion.lastGroundPitch, 6.2, dt);
      motion.smoothedRoll = THREE.MathUtils.damp(motion.smoothedRoll, motion.lastGroundRoll, 5.5, dt);
      state.position.y = THREE.MathUtils.damp(state.position.y, motion.lastGroundY, 10.5, dt);
    } else {
      const gDx = state.position.x - motion.lastGroundX;
      const gDz = state.position.z - motion.lastGroundZ;
      const needGroundSample =
        !Number.isFinite(motion.lastGroundX) ||
        gDx * gDx + gDz * gDz >= 0.04 ||
        Math.abs(state.rotationY - motion.lastGroundRotY) > 0.08;

      if (needGroundSample) {
        const halfSpan = isMicroBurrower ? (isBolosaurid ? 0.20 : 0.12) : THREE.MathUtils.clamp(effLen * 0.24, 0.45, 3.2);
        const fwdX = Math.sin(state.rotationY);
        const fwdZ = Math.cos(state.rotationY);
        const rightX = Math.cos(state.rotationY);
        const rightZ = -Math.sin(state.rotationY);

        const hFront = RealTerrainDEM.getTerrainHeight(state.position.x + fwdX * halfSpan, state.position.z + fwdZ * halfSpan);
        const hBack = RealTerrainDEM.getTerrainHeight(state.position.x - fwdX * halfSpan, state.position.z - fwdZ * halfSpan);
        const rawPitch = -Math.atan2(hFront - hBack, halfSpan * 2.0);
        motion.lastGroundPitch = THREE.MathUtils.clamp(rawPitch, -0.38, 0.38);

        const halfWidth = isMicroBurrower ? (isBolosaurid ? 0.14 : 0.09) : Math.max(0.45, halfSpan * 0.45);
        const hRight = RealTerrainDEM.getTerrainHeight(state.position.x + rightX * halfWidth, state.position.z + rightZ * halfWidth);
        const hLeft = RealTerrainDEM.getTerrainHeight(state.position.x - rightX * halfWidth, state.position.z - rightZ * halfWidth);
        const rawRoll = Math.atan2(hRight - hLeft, halfWidth * 2.0);
        motion.lastGroundRoll = THREE.MathUtils.clamp(rawRoll, -0.22, 0.22);

        const footRadius = isMicroBurrower ? (isBolosaurid ? 0.12 : 0.08) : THREE.MathUtils.clamp(halfWidth * 0.45, 0.25, 0.85);
        const footprintY = RealTerrainDEM.getFootprintHeight(state.position.x, state.position.z, footRadius);
        const avgSpanY = (hFront + hBack) * 0.5;
        motion.lastGroundY = Math.max(footprintY, avgSpanY * 0.65 + footprintY * 0.35);
        motion.lastGroundX = state.position.x;
        motion.lastGroundZ = state.position.z;
        motion.lastGroundRotY = state.rotationY;
      }

      motion.smoothedPitch = THREE.MathUtils.damp(motion.smoothedPitch, motion.lastGroundPitch, 8.0, dt);
      motion.smoothedRoll = THREE.MathUtils.damp(motion.smoothedRoll, motion.lastGroundRoll, 8.0, dt);
      const groundedY = motion.lastGroundY;

      // Startled upland forest birds (Palintropus) & shore waders (Cimolopteryx) burst into brief low fluttering flight!
      const startledBurstFlight =
        isSmallTerrestrialBird &&
        (state.behavior === 'flee' || (distToPlayer < (isPlayerSprinting ? 12.0 : 6.2) && motion.horizontalSpeed > 1.8));
      if (startledBurstFlight) {
        state.currentAnimation = 'fly';
        const flutterAlt =
          (state.species.rigTemplate === 'avian_wader' ? 2.4 : 1.75) +
          Math.sin(performance.now() * 0.008 + Number(state.id)) * 0.42;
        state.position.y = THREE.MathUtils.damp(state.position.y, groundedY + flutterAlt, 6.5, dt);
        motion.smoothedPitch = THREE.MathUtils.damp(motion.smoothedPitch, -0.12, 6.0, dt);
        motion.smoothedRoll = THREE.MathUtils.damp(
          motion.smoothedRoll,
          -THREE.MathUtils.clamp(angleDiff * 0.6, -0.42, 0.42),
          6.0,
          dt
        );
      } else {
        state.position.y = THREE.MathUtils.damp(state.position.y, groundedY, 16.0, dt);
      }
    }

    rig.rootGroup.position.set(state.position.x, state.position.y, state.position.z);
    rig.rootGroup.rotation.y = state.rotationY;
    rig.rootGroup.rotation.x = motion.smoothedPitch;
    rig.rootGroup.rotation.z = motion.smoothedRoll;

    // 7. Natural Head/Neck Turn-Leading, Organic Glances, 15m/140° Explorer Awareness & Tail Counterbalance
    this.updateHeadAndTailDynamics(state, motion, dt, playerPos, attentionTargets);
  }

  private static updateHeadAndTailDynamics(
    state: CreatureState,
    motion: CreatureMotionData,
    dt: number,
    playerPos: THREE.Vector3,
    attentionTargets?: CreatureAttentionTarget[]
  ) {
    const limits = getCladeLookLimits(state.species);

    // A. Turn-Leading Head Yaw (leads into the steering direction BEFORE torso finishes turning)
    const turnLeadYaw = THREE.MathUtils.clamp(
      motion.turnRate * limits.maxTotalYaw * 1.18,
      -limits.maxTotalYaw,
      limits.maxTotalYaw
    );

    // B. Organic Periodic Scanning Glance while walking straight or resting
    // Smoothed multi-harmonic low-frequency waves with gentle forward-gaze dwell plateaus
    const t = motion.glanceClock + motion.glanceSeed;
    const rawWave =
      Math.sin(t * 0.31) * 0.54 +
      Math.sin(t * 0.73 + 1.4) * 0.31 +
      Math.sin(t * 0.17 + 2.8) * 0.15;
    // Cubic shaping creates natural pauses looking ahead punctuated by distinct left/right checks
    const shapedGlance = Math.sign(rawWave) * Math.pow(Math.abs(rawWave), 1.45);
    const turnAttenuation = THREE.MathUtils.clamp(1.0 - Math.abs(motion.turnRate) * 1.35, 0.0, 1.0);
    const glanceScale = state.behavior === 'flee' ? 0.14 : 0.56;
    const glanceYaw = shapedGlance * limits.maxTotalYaw * glanceScale * turnAttenuation;
    const glancePitch = Math.sin(t * 0.44 + 0.9) * 0.075 * turnAttenuation;

    // C. Explorer & Moving Vehicle Awareness (within 15m inside front 140° FOV)
    let bestTarget: { relYaw: number; pitch: number; dist: number; isMovingVehicle: boolean } | null = null;

    const headHeightEst =
      state.species.rigTemplate === 'cynodont_mammaliaform' ||
      state.species.rigTemplate === 'gondwanan_mammal' ||
      state.species.rigTemplate === 'parareptile_micro' ||
      state.species.rigTemplate === 'rhamphorhynchid_pterosaur' ||
      state.species.rigTemplate === 'eocene_bat' ||
      state.species.rigTemplate === 'archaeopteryx' ||
      state.species.rigTemplate === 'horseshoe_crab' ||
      state.species.rigTemplate === 'gilled_amphibian'
        ? 0.16
        : state.species.rigTemplate === 'sauropod'
          ? Math.max(3.5, state.species.heightMeters * 0.82)
          : Math.max(1.15, state.species.heightMeters * 0.72);
    const creatureHeadY = state.position.y + headHeightEst;

    const evaluateCandidate = (pos: THREE.Vector3, eyeHeight: number, speed: number, isVehicle: boolean) => {
      const dx = pos.x - state.position.x;
      const dz = pos.z - state.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > ATTENTION_RADIUS_METERS || dist < 0.8) return;

      const worldYawToTarget = Math.atan2(dx, dz);
      const relYaw = shortestAngleDiff(state.rotationY, worldYawToTarget);
      if (Math.abs(relYaw) > ATTENTION_HALF_FOV_RAD) return;

      const targetY = pos.y + eyeHeight;
      // Negative rotation.x looks UP, positive looks DOWN
      const pitch = -Math.atan2(targetY - creatureHeadY, Math.max(1.8, dist));
      const isMovingVehicle = isVehicle && speed > 1.2;

      if (
        !bestTarget ||
        (isMovingVehicle && !bestTarget.isMovingVehicle) ||
        (isMovingVehicle === bestTarget.isMovingVehicle && dist < bestTarget.dist)
      ) {
        bestTarget = { relYaw, pitch, dist, isMovingVehicle };
      }
    };

    if (attentionTargets && attentionTargets.length > 0) {
      for (const tgt of attentionTargets) {
        evaluateCandidate(tgt.position, tgt.eyeHeight, tgt.speed, tgt.isVehicle);
      }
    } else {
      evaluateCandidate(playerPos, 1.55, 0, false);
    }

    const isStalkingOrThreat =
      state.behavior === 'stalk' ||
      state.behavior === 'ambush_sprint' ||
      state.behavior === 'attack' ||
      state.behavior === 'warn_threat' ||
      state.behavior === 'guard_kill' ||
      state.behavior === 'defensive_ring' ||
      state.currentAnimation === 'threat';
    motion.isAlertGlare = isStalkingOrThreat && bestTarget !== null;

    if (motion.lookAtCooldown > 0) {
      motion.lookAtCooldown = Math.max(0, motion.lookAtCooldown - dt);
    }

    let desiredLookAtWeight = 0;
    let targetLookYaw = 0;
    let targetLookPitch = 0;

    if (bestTarget !== null) {
      const tgt = bestTarget as { relYaw: number; pitch: number; dist: number; isMovingVehicle: boolean };
      targetLookYaw = THREE.MathUtils.clamp(tgt.relYaw, -limits.maxTotalYaw, limits.maxTotalYaw);
      targetLookPitch = THREE.MathUtils.clamp(
        tgt.pitch + (isStalkingOrThreat ? 0.08 : -0.02),
        limits.maxPitchUp,
        limits.maxPitchDown
      );

      if (isStalkingOrThreat) {
        // Predator stalk or ceratopsian threat: sustained tense glare
        motion.lookAtHoldTimer = 2.0;
        motion.lookAtCooldown = 0;
        desiredLookAtWeight = 1.0;
      } else if (state.behavior === 'flee') {
        // Brief startled glance, then eyes forward on escape path
        desiredLookAtWeight = 0.25;
      } else {
        // Alert curiosity look for 3.2s - 4.8s when explorer or moving vehicle passes within 15m
        if (motion.lookAtHoldTimer <= 0 && motion.lookAtCooldown <= 0) {
          motion.lookAtHoldTimer = 3.2 + (motion.glanceSeed % 1.6);
        } else if (tgt.isMovingVehicle && motion.lookAtHoldTimer < 2.2) {
          // Moving dirtbike/rover naturally keeps their attention longer
          motion.lookAtHoldTimer = 2.6;
          motion.lookAtCooldown = 0;
        }

        if (motion.lookAtHoldTimer > 0) {
          motion.lookAtHoldTimer -= dt;
          desiredLookAtWeight = 1.0;
          if (motion.lookAtHoldTimer <= 0) {
            motion.lookAtCooldown = 2.6; // Brief break before glancing back if player stays still
          }
        }
      }
    } else {
      motion.lookAtHoldTimer = Math.max(0, motion.lookAtHoldTimer - dt * 1.5);
    }

    motion.lookAtWeight = THREE.MathUtils.damp(
      motion.lookAtWeight,
      desiredLookAtWeight,
      desiredLookAtWeight > motion.lookAtWeight ? 5.2 : 3.2,
      dt
    );

    // Combine turn-leading + organic walking glance, then smoothly bias toward explorer/vehicle awareness
    const baseYaw = THREE.MathUtils.clamp(
      turnLeadYaw + glanceYaw,
      -limits.maxTotalYaw,
      limits.maxTotalYaw
    );
    const targetYaw = THREE.MathUtils.clamp(
      THREE.MathUtils.lerp(baseYaw, targetLookYaw, motion.lookAtWeight),
      -limits.maxTotalYaw,
      limits.maxTotalYaw
    );

    const targetPitch = THREE.MathUtils.clamp(
      THREE.MathUtils.lerp(glancePitch, targetLookPitch, motion.lookAtWeight),
      limits.maxPitchUp,
      limits.maxPitchDown
    );

    // Subtle natural head tilt (head.rotation.z roll) paired with turn & curious gaze
    const curiosityTiltBoost = motion.lookAtWeight > 0.35 && !isStalkingOrThreat ? 1.35 : 1.0;
    const targetRoll = THREE.MathUtils.clamp(
      -targetYaw * 0.24 * curiosityTiltBoost,
      -limits.maxRoll,
      limits.maxRoll
    );

    // Silky-smooth frame-rate-independent damping via THREE.MathUtils.damp
    const headLambda = isStalkingOrThreat ? 7.5 : 5.4;
    motion.headYaw = THREE.MathUtils.damp(motion.headYaw, targetYaw, headLambda, dt);
    motion.headPitch = THREE.MathUtils.damp(motion.headPitch, targetPitch, 5.0, dt);
    motion.headRoll = THREE.MathUtils.damp(motion.headRoll, targetRoll, 4.8, dt);
    // Slightly slower follow-through for frills/crests so they trail organically behind the skull turn
    motion.frillFollow = THREE.MathUtils.damp(motion.frillFollow, motion.headYaw, 3.4, dt);

    // D. Counter-Balanced Tail Follow-Through (tail_01..tail_05) with cascaded delayed spring lag
    // Each segment damps toward the previous segment with progressively lower lambda for real weight & whip!
    const lagLambdas = [5.0, 4.2, 3.5, 2.9, 2.35];
    let prev = motion.turnRate;
    for (let i = 0; i < 5; i++) {
      motion.tailTurnLag[i] = THREE.MathUtils.damp(motion.tailTurnLag[i], prev, lagLambdas[i], dt);
      prev = motion.tailTurnLag[i];
    }
  }
}
