export type EraCategoryId =
  | 'CENOZOIC'
  | 'CRETACEOUS'
  | 'JURASSIC'
  | 'TRIASSIC'
  | 'PERMIAN'
  | 'EDIACARAN';

export type ExpeditionRegionId =
  | 'costa_rica_sanctuary'
  | 'pleistocene_ice_age'
  | 'pleistocene_australia'
  | 'tesuque_savanna'
  | 'pisco_coast'
  | 'pebas_basin'
  | 'siwalik_foothills'
  | 'fayum_coast'
  | 'eocene_tingamarra'
  | 'lost_basin'
  | 'tremp_basin'
  | 'aguja_bayou'
  | 'kem_kem'
  | 'clearwater_coast'
  | 'flat_rocks_victoria'
  | 'eromanga_winton'
  | 'suncarved_canyons'
  | 'zealandia'
  | 'solomon_islands'
  | 'patagonia_neuquen'
  | 'anacleto_patagonia'
  | 'laramidia_cedar_mountain'
  | 'folkestone_chalk_uk'
  | 'two_medicine_landslide_butte'
  | 'two_medicine_bynum'
  | 'hell_creek_garfield'
  | 'antlers_atoka_ok'
  | 'paso_cordova_argentina'
  | 'burkhant_dornogovi_mn'
  | 'abdrant_nuru_gobi'
  | 'antarctica_james_ross'
  | 'wa_gingin_miria'
  | 'tasman_rift_92ma'
  | 'north_panthalassa_beringia'
  | 'golmayo_basin'
  | 'morrison_split_mountain'
  | 'shaximiao_sichuan'
  | 'solnhofen_lagoons'
  | 'jurassic_walloon_talbragar'
  | 'chinle_painted_desert'
  | 'triassic_hawkesbury'
  | 'cutler_permian'
  | 'rio_do_rasto_brazil'
  | 'ediacaran_nilpena';

export type PermianStrataEraId =
  | 'honaker_trail'
  | 'halgaito'
  | 'cedar_mesa'
  | 'organ_rock'
  | 'kaibab_white_rim'
  | 'pangaean_bayou'
  | 'end_permian_252'
  | 'moenkopi_triassic';

export type AlbertaStrataEraId =
  | 'clearwater'
  | 'milk_river'
  | 'oldman'
  | 'dinosaur_park'
  | 'bearpaw'
  | 'horseshoe_canyon'
  | 'scollard_kpg';

export type IceAgeZoneId =
  | 'wallys_beach_flats'
  | 'mammoth_steppe'
  | 'boreal_kettle_ponds'
  | 'laurentide_glacier';

export type KemKemZoneId =
  | 'taouz_oasis_flats'
  | 'gara_sbaa_delta'
  | 'hamada_red_cliffs'
  | 'tethys_delta_mouth';

export type StrataEraId =
  | PermianStrataEraId
  | AlbertaStrataEraId
  | IceAgeZoneId
  | KemKemZoneId;

export interface StrataEraSpec<TId extends string = string> {
  id: TId;
  order: number; // 0 (oldest/bottom) -> 6 (youngest/top)
  name: string;
  shortName: string;
  ageLabel: string;
  stageLabel: string;
  tagline: string;
  elevationRangeLabel: string;
  minASL: number;
  maxASL: number;
  hexColor: string;
  accentColor: string;
  specimenName: string;
  specimenDescription: string;
  specimenXP: number;
  targetX: number;
  targetZ: number;
  targetASL: number;
  landmarkName: string;
  discoveryBannerLabel?: string;
}

export type PermianEraSpec = StrataEraSpec<PermianStrataEraId>;
export type AlbertaEraSpec = StrataEraSpec<AlbertaStrataEraId>;
export type IceAgeZoneSpec = StrataEraSpec<IceAgeZoneId>;
export type KemKemZoneSpec = StrataEraSpec<KemKemZoneId>;

export type EraId = 'modern' | 'pleistocene' | 'miocene' | 'oligocene' | 'eocene' | 'cretaceous' | 'jurassic' | 'triassic' | 'permian' | 'paleozoic' | 'ediacaran';

export type HabitatType = 'terrestrial' | 'aquatic' | 'aerial';

export type DietType = 'herbivore' | 'carnivore' | 'piscivore' | 'insectivore' | 'omnivore' | 'filter_feeder';

export type CladeType = 
  | 'Theropoda' 
  | 'Herrerasauridae'
  | 'Tyrannosauroidea'
  | 'Caenagnathidae'
  | 'Oviraptoridae'
  | 'Sauropodomorpha' 
  | 'Macronaria'
  | 'Ceratopsia' 
  | 'Ornithopoda' 
  | 'Thyreophora' 
  | 'Stegosauridae'
  | 'Pterosauria'
  | 'Dimorphodontidae'
  | 'Azhdarchoidea'
  | 'Azhdarchidae'
  | 'Boreopteridae'
  | 'Tapejaridae'
  | 'Lanceodontia'
  | 'Rhamphorhynchidae'
  | 'Rhamphorhynchinae'
  | 'Sauropterygia' 
  | 'Mosasauridae' 
  | 'Placodermi' 
  | 'Radiodonta' 
  | 'Trilobita' 
  | 'Cephalopoda' 
  | 'Eurypterida' 
  | 'Synapsida'
  | 'Sphenacodontidae'
  | 'Edaphosauridae'
  | 'Temnospondyli'
  | 'Diplocaulidae'
  | 'Xenacanthiformes'
  | 'Lamniformes'
  | 'Seymouriamorpha'
  | 'Diadectomorpha'
  | 'Cynodontia'
  | 'Mammaliamorpha'
  | 'Mammaliaformes'
  | 'Dromaeosauridae'
  | 'Bolosauridae'
  | 'Protorothyrididae'
  | 'Protostegidae'
  | 'Protosuchidae'
  | 'Tritheledontidae'
  | 'Sphenodontia'
  | 'Polycotylidae'
  | 'Vampyromorphida'
  | 'Odonata'
  | 'Pachycephalosauria'
  | 'Arthropleurida'
  | 'Choristodera'
  | 'Multituberculata'
  | 'Poposauridae'
  | 'Proboscidea'
  | 'Machairodontinae'
  | 'Bovidae'
  | 'Camelidae'
  | 'Equidae'
  | 'Ursidae'
  | 'Hesperornithiformes'
  | 'Ichthyornithiformes'
  | 'Ornithurae'
  | 'Charadriiformes'
  | 'Enantiornithes'
  | 'Archegosauridae'
  | 'Branchiosauridae'
  | 'Avialae'
  | 'Ausktribosphenida'
  | 'Eusuchia'
  | 'Xiphosura'
  | 'Elasmaria'
  | 'Gavialidae'
  | 'Caimaninae'
  | 'Physeteroidea'
  | 'Mamenchisauridae'
  | 'Diplodocidae'
  | 'Azhdarchidae'
  | 'Spinosauridae'
  | 'Carcharodontosauridae'
  | 'Sclerorhynchidae'
  | 'Rebbachisauridae'
  | 'Camarasauridae'
  | 'Coelophysidae'
  | 'Rauisuchidae'
  | 'Aetosauria'
  | 'Aegisuchidae'
  | 'Iguanodontia'
  | 'Hadrosauridae'
  | 'Aegyptonycteridae'
  | 'Canidae'
  | 'Megaraptoridae'
  | 'Ichthyosauria'
  | 'Pliosauridae'
  | 'Leptocleididae'
  | 'Titanosauria'
  | 'Anhangueria'
  | 'Ankylosauria'
  | 'Monotremata'
  | 'Ammonoidea'
  | 'Elasmosauridae'
  | 'Echinoidea'
  | 'Bivalvia'
  | 'Actinopterygii'
  | 'Radiolaria'
  | 'Haptophyta'
  | 'Foraminifera'
  | 'Bacillariophyta'
  | 'Decapoda'
  | 'Belemnitida'
  | 'Albanerpetontidae'
  | 'Notosuchia'
  | 'Parankylosauria'
  | 'Insecta'
  | 'Ediacaran'
  | 'Fungi'
  | 'Eutheria'
  | 'Metatheria'
  | 'Proterosuchidae'
  | 'Mekosuchinae'
  | 'Diprotodontidae'
  | 'Thylacoleonidae'
  | 'Macropodidae'
  | 'Varanidae'
  | 'Dromornithidae'
  | 'Trionychidae'
  | 'Vespertilioniformes'
  | 'Dipnoi'
  | 'Nodosauridae'
  | 'Ceratopsidae'
  | 'Alvarezsauridae'
  | 'Paraves'
  | 'Anura'
  | 'Urodela'
  | 'Morganucodonta'
  | 'Anthozoa'
  | 'Crinoidea'
  | 'Conodonta'
  | 'Sebecidae'
  | 'Crocodylidae'
  | 'Therizinosauridae'
  | 'Protoceratopsidae'
  | 'Haramiyida'
  | 'Pseudosuchia'
  | 'Dyrosauridae'
  | 'Shartegosuchidae'
  | 'Gondwanatheria'
  | 'Teleosauridae'
  | 'Ichthyostegalia'
  | 'Adelospondyli'
  | 'Arachnida'
  | 'Alligatoridae'
  | 'Cryptoclididae'
  | 'Metriorhynchidae'
  | 'Sirenia'
  | 'Rodentia'
  | 'Hybodontiformes'
  | 'Polypteridae';

export type RigTemplate = 
  | 'theropod'
  | 'sauropod'
  | 'ceratopsian'
  | 'ornithopod'
  | 'thyreophoran'
  | 'pterosaur'
  | 'rhamphorhynchid_pterosaur'
  | 'marine_reptile'
  | 'marine_invertebrate'
  | 'cynodont_mammaliaform'
  | 'parareptile_micro'
  | 'prehistoric_insect'
  | 'prehistoric_arachnid'
  | 'sailback_synapsid'
  | 'giant_amphibian'
  | 'boomerang_amphibian'
  | 'freshwater_shark'
  | 'pachycephalosaur'
  | 'arthropleurid'
  | 'proboscidean_mammoth'
  | 'sabertooth_felid'
  | 'bovid_horned'
  | 'camelid_browser'
  | 'equid_grazer'
  | 'ursid_bear'
  | 'avian_diver'
  | 'avian_seabird'
  | 'avian_forest'
  | 'avian_wader'
  | 'avian_enantiornithine'
  | 'archegosaur_gharial'
  | 'gilled_amphibian'
  | 'archaeopteryx'
  | 'gondwanan_mammal'
  | 'terror_croc'
  | 'horseshoe_crab'
  | 'giant_gharial'
  | 'pancake_caiman'
  | 'killer_sperm_whale'
  | 'mamenchisaur'
  | 'diplodocid_whiptail'
  | 'azhdarchid_pterosaur'
  | 'spinosaur_sail'
  | 'carcharodontosaur'
  | 'sawfish_rostrum'
  | 'rebbachisaur_arch'
  | 'shieldcroc'
  | 'iguanodontian'
  | 'eocene_bat'
  | 'bone_crushing_canid'
  | 'megaraptorid';

export interface ColorPalette {
  primary: string;
  secondary: string;
  accent: string;
  underbelly: string;
  specular: string;
  eye: string;
}

export interface AnatomicalTraits {
  hasFrill?: boolean;
  frillShape?: 'heart' | 'spiked' | 'broad';
  nasalHorn?: number; // length in meters
  browHorns?: number;
  cranialCrest?: 'tube' | 'helmet' | 'ridge' | 'none';
  dorsalPlates?: boolean;
  tailClub?: boolean;
  tailSpikes?: boolean;
  tailQuills?: boolean;
  neckLengthRatio?: number; // relative to body
  tailLengthRatio?: number;
  dorsalRidge?: boolean;
  thumbSpike?: boolean;
  tentacleCount?: number;
  segmentedBody?: boolean;
  feathered?: boolean;
  sailHeightRatio?: number;
  sailCrossbars?: boolean;
  hasSail?: boolean;
  fangTeeth?: boolean;
  crossbarSpines?: boolean;
  headSpine?: boolean;
  ribbonFin?: boolean;
  boomerangHead?: boolean;
  cephalicSpine?: boolean;
  lacrimalHorns?: boolean;
  sickleClaw?: boolean;
  archedNasals?: boolean;
  lowJaggedCrest?: boolean;
  shoulderSpikes?: boolean;
  skullDome?: boolean;
  armoredCarapace?: boolean;
  shaggyFur?: boolean;
  curvedTusks?: boolean;
  scimitarFangs?: boolean;
  hornBoss?: boolean;
  wideSweepHorns?: boolean;
  shoulderHump?: boolean;
  spottedCoat?: boolean;
  sailHeight?: number;
  biteForce?: number;
  finSpan?: number;
  wingspanMeters?: number;
  slenderForelimbs?: boolean;
  vestigialForelimbs?: boolean;
  nasalArchCrest?: boolean;
  lateralFlankSpikes?: boolean;
  bossCeratopsid?: boolean;
  uncrestedFlatSkull?: boolean;
  stubbySingleClawForelimb?: boolean;
  highNeuralSail?: boolean;
  caudalVertebralRidge?: boolean;
  forwardCaudalSpines?: boolean;
  reducedSickleClaw?: boolean;
  emergingParasaurolophinCrest?: boolean;
  doubleSickleClaw?: boolean;
  bulbousSnoutCrest?: boolean;
  crestlessToothedJaw?: boolean;
  longLeggedParavian?: boolean;
  ophthalmosaurEye?: boolean;
  frogBody?: boolean;
  salamanderBody?: boolean;
  shortBroadSnoutCroc?: boolean;
  nocturnalNotosuchian?: boolean;
  flatArmoredCroc?: boolean;
  swordNosedFish?: boolean;
  hornedDevilFrog?: boolean;
  spoonBillSnout?: boolean;
  tallRidgedCrest?: boolean;
  prosauropodBeak?: boolean;
  moroccanStegoPlates?: boolean;
  conodontEelBody?: boolean;
  terrestrialCroc?: boolean;
  frogMouthPterosaur?: boolean;
  forkedTailFan?: boolean;
  toothlessBeak?: boolean;
  basalMonofenestratan?: boolean;
  anhanguerianKeelCrest?: boolean;
  shrewTwitchSnout?: boolean;
  robustMorganucodontJaw?: boolean;
  bushySquirrelTail?: boolean;
  spikedPseudosuchianArmor?: boolean;
  upturnedAetosaurSnout?: boolean;
  dyrosaurSnout?: boolean;
  hornedCaimanSkull?: boolean;
  narrowArchedAetosaurPlates?: boolean;
  shartegosuchidMarsh?: boolean;
  glidingPatagium?: boolean;
  marmotChunkyBody?: boolean;
  gracileAetosaurLegs?: boolean;
  longAetosaurTail?: boolean;
  bluntAetosaurSnout?: boolean;
  teleosaurSnout?: boolean;
  acanthostegaPaddle?: boolean;
  eelTetrapodBody?: boolean;
  rhytidosteidTriangleSkull?: boolean;
  capitosaurFlatSkull?: boolean;
  trematopidWalker?: boolean;
  cochleosaurWalker?: boolean;
  dvinosaurParabolicSkull?: boolean;
  eryopidSturdy?: boolean;
  plumpBurrowerCynodont?: boolean;
  sleekShrewTritheledont?: boolean;
  alligatorSnoutProfile?:
    | 'ancestral_medium'
    | 'narrower'
    | 'compact_short_broad'
    | 'heavy_broad'
    | 'asian_early'
    | 'transitional_american'
    | 'short_deep_crushing'
    | 'giant_heavy'
    | 'sinensis_upturned'
    | 'classic_u_broad';
  extraVentralArmor?: boolean;
  flankBellyBands?: boolean;
  metriorhynchidMarineCroc?: boolean;
  sirenianDugong?: boolean;
  caribbeanIslandRodent?: boolean;
  coastalGharial?: boolean;
  oxfordianRhamphorhynchid?: boolean;
  tailWhipForce?: number;
  lungfishAirBreather?: boolean;
  dorsalFinSpine?: boolean;
  ganoidDorsalFinlets?: boolean;
}

export type SocialStructureType = 'pack' | 'herd' | 'pair' | 'solitary';

export interface Species {
  id: string;
  name: string;
  scientificName: string;
  era: EraId;
  timePeriod: string; // e.g. "Late Cretaceous (76-72 Ma)"
  clade: CladeType;
  habitat: HabitatType;
  diet: DietType;
  socialStructure?: SocialStructureType;
  lengthMeters: number;
  heightMeters: number;
  weightTonnes: number;
  rigTemplate: RigTemplate;
  colorPalette: ColorPalette;
  traits: AnatomicalTraits;
  drumhellerNative: boolean; // found in Alberta / Dinosaur Park Formation
  discoveredFossilLocation: string;
  formation: string;
  description: string;
  paleoNotes: string;
  unlockedByDefault: boolean;
  soundType: 'deep_rumble' | 'bellow' | 'brass_honk' | 'carnivore_roar' | 'avian_chirp' | 'croc_growl' | 'marine_click' | 'invertebrate_scrape' | 'mammoth_trumpet' | 'canid_howl' | 'pliosaur_call' | 'ichthyosaur_call' | 'cephalopod_pulse' | 'monotreme_growl' | 'cretaceous_insects' | 'water_splash';
  regionId?: ExpeditionRegionId;
  coordinates?: { lat: number; lon: number };
  isNewResearch?: boolean;
  researchBadgeLabel?: string;
  cladeDisplayLabel?: string;
}

export interface ScannedSpeciesData {
  speciesId: string;
  scannedAt: number;
  scanDistance: number;
  photoCount: number;
}

export interface FossilNode {
  id: string;
  x: number;
  z: number;
  y: number;
  rewardSpeciesId: string;
  rewardXP: number;
  excavated: boolean;
  strataDepth: string;
  fossilName: string;
  permianEraId?: PermianStrataEraId;
  albertaEraId?: AlbertaStrataEraId;
  iceAgeZoneId?: IceAgeZoneId;
  kemKemZoneId?: KemKemZoneId;
  specimenName?: string;
  specimenDescription?: string;
  /** 0 = buried overburden, 1 = cracked, 2 = matrix chipped, 3 = exposed slab ready for [5] Bio-Scanner extraction */
  excavationStage?: number;
  /** True once exposed with [1] Hammer and extracted with [5] Scan into Museum Specimens */
  isMuseumSpecimen?: boolean;
}

export interface ResearchUpgrades {
  scoutBoots: boolean;     // +40% sprint & move speed
  longRangeScanner: boolean; // +100% scan distance (12m -> 25m)
  acousticLure: boolean;   // attracts nearby peaceful species
  droneCamera: boolean;    // high altitude aerial view
}

export type AnimationState =
  | 'idle'
  | 'walk'
  | 'trot'
  | 'graze'
  | 'browse_high'
  | 'drink'
  | 'alert'
  | 'threat'
  | 'threat_display'
  | 'sun_bask'
  | 'roar'
  | 'sleep'
  | 'swim'
  | 'fly'
  | 'glide'
  | 'swoop_skim'
  | 'perch_idle'
  | 'stalk'
  | 'bite'
  | 'bite_lunge'
  | 'charge'
  | 'horn_thrust'
  | 'tail_strike'
  | 'tail_whip'
  | 'stomp'
  | 'rear_stomp'
  | 'back_up_step'
  | 'flinch_stagger'
  | 'court'
  | 'tend_nest'
  | 'feed'
  | 'thrash_prey'
  | 'swallow_prey'
  | 'scurry'
  | 'sniff_rear'
  | 'forage_insects'
  | 'crouch_freeze'
  | 'peek_tunnel'
  | 'dome_ram'
  | 'shoulder_gore'
  | 'curl_defense'
  | 'trunk_sweep'
  | 'tusk_toss'
  | 'thumb_spike_slash';

export type AIBehavior =
  | 'idle'
  | 'patrol'
  | 'graze'
  | 'herd'
  | 'migrate_water'
  | 'drink'
  | 'sun_bask'
  | 'defensive_ring'
  | 'court'
  | 'nest_guard'
  | 'tend_nest'
  | 'warn_threat'
  | 'stalk'
  | 'ambush_sprint'
  | 'attack'
  | 'fight_back'
  | 'back_up'
  | 'flank'
  | 'rally_backup'
  | 'defensive_retreat'
  | 'stagger'
  | 'feed'
  | 'guard_kill'
  | 'flee'
  | 'scurry'
  | 'sniff_rear'
  | 'forage_insects'
  | 'crouch_freeze'
  | 'freeze_and_bolt'
  | 'resting_in_burrow'
  | 'peek_tunnel'
  | 'bolt_to_burrow'
  | 'hidden_inside'
  | 'flutter_glide'
  | 'river_swoop'
  | 'perch_idle'
  | 'evade_breach'
  | 'curl_defense'
  | 'tranquilized'
  | 'dead';

export type WeaponType = 'bite_lunge' | 'horn_charge' | 'tail_sweep' | 'kick_shove' | 'dome_ram' | 'shoulder_gore' | 'tusk_toss' | 'thumb_spike_slash';

export type DocumentaryBehaviorKind =
  | 'brooding_nest'
  | 'lookout_scan'
  | 'phalanx_defense'
  | 'courtship_display'
  | 'cautious_crossing';

export interface CreatureState {
  id: string;
  species: Species;
  position: { x: number; y: number; z: number };
  rotationY: number;
  velocity: { x: number; y: number; z: number };
  behavior: AIBehavior;
  currentAnimation: AnimationState;
  animationTime: number;
  targetPosition: { x: number; y: number; z: number } | null;
  targetCreatureId: string | null;
  stateTimer: number;
  health: number;
  maxHealth: number;
  weaponType: WeaponType;
  isJuvenile?: boolean;
  herdId?: string | null;
  isHerdLeader?: boolean;
  mateId?: string | null;
  nestId?: string | null;
  carcassId?: string | null;
  warningTimer?: number;
  attackCooldown?: number;
  attackAnimTimer?: number;
  staggerTimer?: number;
  backUpTimer?: number;
  aggroTargetId?: string | null;
  aggroTimer?: number;
  combatRole?: 'bait_front' | 'flank_left' | 'flank_right' | 'horn_line' | 'none';
  distressCooldown?: number;
  corneredTimer?: number;
  fearTimer?: number;
  homeBurrowId?: string | null;
  isHiddenInBurrow?: boolean;
  torpor?: number;
  maxTorpor?: number;
  tranquilizedTimer?: number;
  customNickname?: string;
  isSanctuaryResident?: boolean;
  sanctuaryAnimalId?: string;
  isEnraged?: boolean;
  isWindup?: boolean;
  windupTimer?: number;
  windupType?: string | null;
  isArmored?: boolean;
  isAmbushStalker?: boolean;
  ambushGoal?: 'stalk_prey' | 'stalk_player';
  ambushMode?: 'stalk_prey' | 'stalk_player';
  ambushSpotTimer?: number;
  ambushHesitateTimer?: number;
  ambushAudioTimer?: number;
  documentaryState?: DocumentaryBehaviorKind | null;
  isTamed?: boolean;
  tameProgress?: number;
  saddleType?: 'sauropod_platform' | 'theropod_saddle' | 'flyer_harness' | null;
  driverRider?: 'p1' | null;
  gunnerRider?: 'p2' | null;
  isDead?: boolean;
  deadTimer?: number;
  meshRef?: any;
}

export interface CapturedSpecimen {
  id: string;
  speciesId: string;
  speciesName: string;
  scientificName: string;
  originRegionId: ExpeditionRegionId;
  originRegionName: string;
  isJuvenile: boolean;
  capturedAt: number;
  xpBonus: number;
}

export interface SanctuaryAnimal {
  id: string;
  speciesId: string;
  customNickname?: string;
  originRegionId: ExpeditionRegionId;
  isJuvenile: boolean;
  x: number;
  z: number;
  releasedAt: number;
}

export type QuestObjectiveKind =
  | 'scan_species'
  | 'sample_outcrop'
  | 'explore_landmark'
  | 'tranq_capture'
  | 'release_sanctuary'
  | 'build_enclosure'
  | 'milestone';

export type QuestLineTabId = 'homestead_fort' | 'survival_chef' | 'cretaceous_survey';

export interface QuestSpec {
  id: string;
  regionId: ExpeditionRegionId;
  title: string;
  description: string;
  objectiveKind: QuestObjectiveKind;
  targetIds: string[]; // speciesIds, outcrop/landmark ids, or ['*'] for any
  targetCount: number;
  rewardXP: number;
  rewardDarts: number;
  rewardTimber: number;
  rewardStone: number;
  badgeId?: string;
  badgeTitle?: string;
  questLineTab?: QuestLineTabId;
  stepLabels?: Record<string, string>;
}

export interface QuestProgressState {
  progressByQuestId: Record<string, number>;
  completedQuestIds: string[];
  unlockedBadgeIds: string[];
}

export interface PlayerStats {
  xp: number;
  level: number;
  scannedCount: number;
  totalSpeciesCount: number;
  stamina: number;
  maxStamina: number;
  activeEra: EraId;
  upgrades: ResearchUpgrades;
  discoveredSpeciesIds: Set<string>;
  excavatedNodeIds: Set<string>;
}
