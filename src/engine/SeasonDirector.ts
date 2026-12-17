import { RealWeatherService } from './RealWeatherService';
import { PaleoWeatherDirector } from './PaleoWeatherDirector';

export type SeasonNestingMode =
  | 'live'
  | 'spring_nesting'
  | 'summer_hatching'
  | 'autumn_migration';

export type EffectiveSeason = 'winter' | 'spring' | 'summer' | 'autumn';

export interface SeasonEcologyProfile {
  mode: SeasonNestingMode;
  effectiveSeason: EffectiveSeason;
  label: string;
  description: string;
  /** True when warm enough for open colonial valley nests (>= 6°C or Spring/Summer mode) */
  allowOpenColonialNests: boolean;
  /** True in cold/stormy weather: sheltered compost mounds inside protected valley groves */
  allowShelteredCompostNests: boolean;
  /** True when herds prioritize sheltered valley cottonwood/spruce groves with grown juveniles */
  preferShelteredValleyGroves: boolean;
  /** True when nests can actively hatch cute juveniles */
  hatchingActive: boolean;
  /** Multiplier on courtship ritual frequency */
  courtshipRateMultiplier: number;
  /** Target nests per nesting colony (2–3 in Spring/Summer) */
  colonyNestsPerHerd: number;
  /** Global active nest cap */
  maxActiveNests: number;
}

/**
 * SeasonDirector.ts
 * Coordinates temperature- & season-reasonable dinosaur nesting ecology:
 * - Default Late Cretaceous Paleoclimate (75 Ma):
 *   - Spring Nesting & Humid Dawn (19–24°C): peak courtship & colonial nesting (3 nests/colony).
 *   - Summer Dry Season (25–31°C): active egg hatching & valley colonies, high predator activity.
 *   - Coastal Monsoon / Flood (18–23°C): herds shelter inside cottonwood/spruce valley groves; sheltered nests only.
 *   - Mild Coastal Cool Season (10–15°C): authentic mild Cretaceous winter — herds migrate along riverbanks with grown juveniles (no snow).
 * - Optional Live Modern Alberta Weather (Open-Meteo): temperature-driven nesting & winter sheltering below 4°C.
 */
class SeasonDirectorService {
  private mode: SeasonNestingMode = 'live';
  private listeners: Set<(mode: SeasonNestingMode) => void> = new Set();

  public getMode(): SeasonNestingMode {
    return this.mode;
  }

  public setMode(nextMode: SeasonNestingMode): void {
    if (this.mode === nextMode) return;
    this.mode = nextMode;
    this.listeners.forEach((cb) => cb(nextMode));
  }

  public subscribe(listener: (mode: SeasonNestingMode) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getProfile(temperatureC?: number): SeasonEcologyProfile {
    if (this.mode === 'spring_nesting') {
      return {
        mode: this.mode,
        effectiveSeason: 'spring',
        label: 'Spring Nesting Colony',
        description: 'Peak courtship displays & 2–3 nest colonies across sheltered valley clearings.',
        allowOpenColonialNests: true,
        allowShelteredCompostNests: true,
        preferShelteredValleyGroves: false,
        hatchingActive: false,
        courtshipRateMultiplier: 2.0,
        colonyNestsPerHerd: 3,
        maxActiveNests: 7,
      };
    }

    if (this.mode === 'summer_hatching') {
      return {
        mode: this.mode,
        effectiveSeason: 'summer',
        label: 'Summer Hatching',
        description: 'Warm valley nesting colonies actively incubating & hatching juveniles.',
        allowOpenColonialNests: true,
        allowShelteredCompostNests: true,
        preferShelteredValleyGroves: false,
        hatchingActive: true,
        courtshipRateMultiplier: 1.25,
        colonyNestsPerHerd: 2,
        maxActiveNests: 6,
      };
    }

    if (this.mode === 'autumn_migration') {
      return {
        mode: this.mode,
        effectiveSeason: 'autumn',
        label: 'Autumn Migration',
        description: 'Post-nesting season — herds migrate along river terraces with grown juveniles.',
        allowOpenColonialNests: false,
        allowShelteredCompostNests: false,
        preferShelteredValleyGroves: true,
        hatchingActive: false,
        courtshipRateMultiplier: 0.12,
        colonyNestsPerHerd: 0,
        maxActiveNests: 0,
      };
    }

    // Auto Season Mode: follows Cretaceous Paleoclimate (75 Ma) by default, or Live Modern Alberta if toggled
    if (PaleoWeatherDirector.getClimateSource() === 'paleo') {
      const season = PaleoWeatherDirector.getSeason();
      const paleoTemp = temperatureC ?? PaleoWeatherDirector.currentWeather.temperatureC;

      if (season === 'spring') {
        return {
          mode: 'live',
          effectiveSeason: 'spring',
          label: `75 Ma Spring Nesting (${paleoTemp.toFixed(1)}°C)`,
          description:
            'Warm humid Cretaceous spring: peak courtship displays and 2–3 nest colonies across dry sheltered valley clearings.',
          allowOpenColonialNests: true,
          allowShelteredCompostNests: true,
          preferShelteredValleyGroves: false,
          hatchingActive: false,
          courtshipRateMultiplier: 2.2,
          colonyNestsPerHerd: 3,
          maxActiveNests: 7,
        };
      }

      if (season === 'summer') {
        return {
          mode: 'live',
          effectiveSeason: 'summer',
          label: `75 Ma Summer Hatching (${paleoTemp.toFixed(1)}°C)`,
          description:
            'Warm dry Cretaceous summer: active incubation & juvenile hatching across sunlit valley clearings.',
          allowOpenColonialNests: true,
          allowShelteredCompostNests: true,
          preferShelteredValleyGroves: false,
          hatchingActive: true,
          courtshipRateMultiplier: 1.3,
          colonyNestsPerHerd: 2,
          maxActiveNests: 6,
        };
      }

      if (season === 'monsoon') {
        return {
          mode: 'live',
          effectiveSeason: 'autumn',
          label: `75 Ma Monsoon Sheltering (${paleoTemp.toFixed(1)}°C)`,
          description:
            'Coastal Bearpaw Sea monsoon gales: herds shelter inside valley cottonwood & spruce groves; insulated nests only.',
          allowOpenColonialNests: false,
          allowShelteredCompostNests: true,
          preferShelteredValleyGroves: true,
          hatchingActive: false,
          courtshipRateMultiplier: 0.35,
          colonyNestsPerHerd: 1,
          maxActiveNests: 3,
        };
      }

      // cool_wet: authentic mild Cretaceous winter (10–15°C, no freezing snow)
      return {
        mode: 'live',
        effectiveSeason: 'autumn',
        label: `75 Ma Cool Coastal Migration (${paleoTemp.toFixed(1)}°C)`,
        description:
          'Mild Cretaceous cool wet season (10–15°C): herds migrate along foggy cottonwood riverbanks guarding grown juveniles.',
        allowOpenColonialNests: false,
        allowShelteredCompostNests: true,
        preferShelteredValleyGroves: true,
        hatchingActive: false,
        courtshipRateMultiplier: 0.25,
        colonyNestsPerHerd: 1,
        maxActiveNests: 2,
      };
    }

    // Live Modern Alberta Weather (Open-Meteo): driven directly by real Drumheller temperature
    const temp = temperatureC ?? RealWeatherService.currentWeather.temperatureC;

    if (temp < 4.0) {
      return {
        mode: 'live',
        effectiveSeason: 'winter',
        label: `Modern Winter Sheltering (${temp.toFixed(1)}°C)`,
        description:
          'Sub-4°C modern Alberta cold: no exposed hilltop eggs. Herds shelter in cottonwood/spruce valley groves guarding grown juveniles; rare insulated compost mounds only.',
        allowOpenColonialNests: false,
        allowShelteredCompostNests: true,
        preferShelteredValleyGroves: true,
        hatchingActive: false,
        courtshipRateMultiplier: 0.08,
        colonyNestsPerHerd: 1,
        maxActiveNests: 1,
      };
    }

    if (temp < 6.0) {
      return {
        mode: 'live',
        effectiveSeason: 'autumn',
        label: `Cool Migration (${temp.toFixed(1)}°C)`,
        description: 'Cool transition weather: herds migrate along valley groves with grown juveniles.',
        allowOpenColonialNests: false,
        allowShelteredCompostNests: true,
        preferShelteredValleyGroves: true,
        hatchingActive: false,
        courtshipRateMultiplier: 0.2,
        colonyNestsPerHerd: 1,
        maxActiveNests: 1,
      };
    }

    if (temp < 18.0) {
      return {
        mode: 'live',
        effectiveSeason: 'spring',
        label: `Live Spring Nesting (${temp.toFixed(1)}°C)`,
        description: 'Mild weather (>= 6°C): full courtship & sheltered valley nesting colonies active.',
        allowOpenColonialNests: true,
        allowShelteredCompostNests: true,
        preferShelteredValleyGroves: false,
        hatchingActive: false,
        courtshipRateMultiplier: 1.6,
        colonyNestsPerHerd: 2,
        maxActiveNests: 6,
      };
    }

    return {
      mode: 'live',
      effectiveSeason: 'summer',
      label: `Live Summer Hatching (${temp.toFixed(1)}°C)`,
      description: 'Warm Drumheller summer: active valley nesting colonies & hatching juveniles.',
      allowOpenColonialNests: true,
      allowShelteredCompostNests: true,
      preferShelteredValleyGroves: false,
      hatchingActive: true,
      courtshipRateMultiplier: 1.2,
      colonyNestsPerHerd: 2,
      maxActiveNests: 6,
    };
  }
}

export const SeasonDirector = new SeasonDirectorService();
