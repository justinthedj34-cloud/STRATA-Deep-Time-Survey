/**
 * BetaFeatures.ts
 * Persisted opt-in BETA LAB feature toggles ([Esc] -> BETA LAB Tab).
 * Each experimental feature can be toggled ON / OFF independently.
 */

export type BetaFeatureKey =
  | 'flyableBushPlane'
  | 'predatorPreyAI'
  | 'dayNightAuroras'
  | 'sanctuaryBreeding'
  | 'cinematicPhotoMode'
  | 'dnaSequencerBench'
  | 'seismicSonarPing'
  | 'kineticCliffGrapple'
  | 'thermalNightVisor'
  | 'microReconDrone';

export interface BetaFeaturesConfig {
  flyableBushPlane: boolean;
  predatorPreyAI: boolean;
  dayNightAuroras: boolean;
  sanctuaryBreeding: boolean;
  cinematicPhotoMode: boolean;
  dnaSequencerBench: boolean;
  seismicSonarPing: boolean;
  kineticCliffGrapple: boolean;
  thermalNightVisor: boolean;
  microReconDrone: boolean;
}

export interface BetaFeatureMeta {
  key: BetaFeatureKey;
  title: string;
  hotkey?: string;
  description: string;
  tag: string;
}

export const BETA_FEATURE_META: BetaFeatureMeta[] = [
  {
    key: 'flyableBushPlane',
    title: 'Flyable Camp Bush Plane',
    hotkey: '[V]',
    tag: 'AVIATION',
    description:
      'Makes the camp propeller bush plane boardable ([V]) across 6000m–9200m continental maps: W/S throttle, A/D bank & turn, Space climb, Ctrl descend, smooth landing gear touchdown.',
  },
  {
    key: 'predatorPreyAI',
    title: 'Live Predator-Prey Ecosystem AI',
    tag: 'ECOSYSTEM',
    description:
      'Enables autonomous wild hunting & scavenging: Spinosaurus catching Onchopristis, Kronosaurus stalking Platypterygius, and Megaraptorids hunting ornithopods at dusk.',
  },
  {
    key: 'dayNightAuroras',
    title: 'Full Day/Night Cycle & Polar Auroras',
    tag: 'ATMOSPHERE',
    description:
      'Accelerated sunrise/sunset/starry night cycle, shimmering emerald-violet Southern Auroras in polar Victoria, Tasmania, Antarctica & Ice Age, plus nocturnal eye-shine & campfire glow.',
  },
  {
    key: 'sanctuaryBreeding',
    title: 'Costa Rica Sanctuary Breeding',
    tag: 'SANCTUARY',
    description:
      'Rescued species pairs fed at Feeding Troughs on your 77 km² Costa Rica island periodically produce juvenile calves (mammals/marine) or grounded egg clutches (dinosaurs/pterosaurs/birds) that hatch.',
  },
  {
    key: 'cinematicPhotoMode',
    title: 'Cinematic Photo Mode',
    hotkey: '[P]',
    tag: 'CAMERA',
    description:
      'Press [P] to pause movement, hide all HUD cleanly, unlock smooth free-cam orbit + FOV zoom, and capture crisp PNG screenshots directly to your device.',
  },
  {
    key: 'dnaSequencerBench',
    title: 'Field DNA Sequencer Workbench',
    hotkey: '[B] / [E]',
    tag: 'BETA v1.2',
    description:
      'Craft & place the DNA Sequencer Workbench ([B]) and press [E] to sequence Amber Resin, Fossil Bone & Venom/Chitin into Bio-Taming Kibble & Apex Scent Lures (2× faster taming & calming).',
  },
  {
    key: 'seismicSonarPing',
    title: 'Seismic & Acoustic Sonar Ping Pod',
    tag: 'BETA v1.2',
    description:
      'Activates a compact corner radar ring tracking nearby ambush predators, grounded nests, rare mineral outcrops (≤90m) and incoming storm alerts when crafted or tested.',
  },
  {
    key: 'kineticCliffGrapple',
    title: 'Kinetic Cliff Grapple Hook',
    hotkey: '[9]',
    tag: 'BETA v1.2',
    description:
      'Equips a Blockbench kinetic grapple launcher ([9]) firing a 32m anchor tether onto cliffs, canyon rims & towers to zip cleanly upward.',
  },
  {
    key: 'thermalNightVisor',
    title: 'Thermal Night-Vision Visor',
    hotkey: '[N]',
    tag: 'BETA v1.2',
    description:
      'Press [N] to engage emerald/amber thermal contrast goggles that highlight warm wildlife signatures & rare crystal veins in storms, caves, or night.',
  },
  {
    key: 'microReconDrone',
    title: 'Micro Recon Scout Drone',
    hotkey: '[Y]',
    tag: 'BETA v1.2',
    description:
      'Press [Y] to launch or recall a compact 3-part Blockbench quad-scout drone (≤150m tether) to recon canyons & remotely trigger [5] Bio-Scans.',
  },
];

const BETA_STORAGE_KEY = 'strata_beta_features_v1';

const DEFAULT_BETA_CONFIG: BetaFeaturesConfig = {
  flyableBushPlane: false,
  predatorPreyAI: false,
  dayNightAuroras: false,
  sanctuaryBreeding: false,
  cinematicPhotoMode: false,
  dnaSequencerBench: false,
  seismicSonarPing: false,
  kineticCliffGrapple: false,
  thermalNightVisor: false,
  microReconDrone: false,
};

class BetaFeatureManagerService {
  private config: BetaFeaturesConfig;
  private listeners: Set<(cfg: BetaFeaturesConfig) => void> = new Set();

  constructor() {
    this.config = this.load();
  }

  private load(): BetaFeaturesConfig {
    try {
      const raw = window.localStorage.getItem(BETA_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<BetaFeaturesConfig>;
        return {
          flyableBushPlane: Boolean(parsed.flyableBushPlane),
          predatorPreyAI: Boolean(parsed.predatorPreyAI),
          dayNightAuroras: Boolean(parsed.dayNightAuroras),
          sanctuaryBreeding: Boolean(parsed.sanctuaryBreeding),
          cinematicPhotoMode: Boolean(parsed.cinematicPhotoMode),
          dnaSequencerBench: Boolean(parsed.dnaSequencerBench),
          seismicSonarPing: Boolean(parsed.seismicSonarPing),
          kineticCliffGrapple: Boolean(parsed.kineticCliffGrapple),
          thermalNightVisor: Boolean(parsed.thermalNightVisor),
          microReconDrone: Boolean(parsed.microReconDrone),
        };
      }
    } catch {
      // Ignore storage errors
    }
    return { ...DEFAULT_BETA_CONFIG };
  }

  private save(): void {
    try {
      window.localStorage.setItem(BETA_STORAGE_KEY, JSON.stringify(this.config));
    } catch {
      // Ignore quota errors
    }
    const snap = this.getConfig();
    this.listeners.forEach((cb) => cb(snap));
  }

  public getConfig(): BetaFeaturesConfig {
    return { ...this.config };
  }

  public isEnabled(key: BetaFeatureKey): boolean {
    return this.config[key];
  }

  public getActiveCount(): number {
    let count = 0;
    for (const k of Object.keys(this.config) as BetaFeatureKey[]) {
      if (this.config[k]) count++;
    }
    return count;
  }

  public hasAnyActive(): boolean {
    return this.getActiveCount() > 0;
  }

  public setEnabled(key: BetaFeatureKey, enabled: boolean): BetaFeaturesConfig {
    if (this.config[key] === enabled) return this.getConfig();
    this.config[key] = enabled;
    this.save();
    return this.getConfig();
  }

  public toggle(key: BetaFeatureKey): BetaFeaturesConfig {
    return this.setEnabled(key, !this.config[key]);
  }

  public setAll(next: Partial<BetaFeaturesConfig>): BetaFeaturesConfig {
    this.config = {
      ...this.config,
      ...next,
    };
    this.save();
    return this.getConfig();
  }

  public subscribe(cb: (cfg: BetaFeaturesConfig) => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }
}

export const BetaFeatureManager = new BetaFeatureManagerService();
