import * as THREE from 'three';
import {
  WeatherData,
  RealWeatherService,
  AmbientParticleKind,
  ClimateSourceMode,
} from './RealWeatherService';
import { getActiveRegion } from './PermianCutlerBiome';
import { getEraWorldSpec } from './EraWorldRegistry';
import { WorldCalendar } from './WorldCalendar';
import {
  classifyUnifiedContinentRegion,
  getUnifiedCretaceousSectorAt,
} from './EromangaBiome';

export type PaleoSeasonId = 'spring' | 'summer' | 'monsoon' | 'cool_wet';

interface WeatherPhaseSpec {
  label: string;
  tempC: number;
  humidity: number;
  cloudCover: number;       // 0..100
  windSpeedKmh: number;
  windDirDeg: number;
  rainIntensity: number;    // 0..1
  snowIntensity?: number;   // 0..1 (Pleistocene Ice Age snow flurries & blizzards)
  snowCoverage?: number;    // 0..1 ground snow mantle accumulation
  fogDensity: number;       // Three.js FogExp2 density
  wetness: number;          // 0..1
  isStormy: boolean;
  isFoggy: boolean;
  durationSec: number;
}

export interface PaleoSeasonSpec {
  id: PaleoSeasonId;
  name: string;
  shortName: string;
  tempRangeLabel: string;
  windRangeLabel: string;
  summary: string;
  particleKind: AmbientParticleKind;
  riverLevelOffset: number;
  waterClarity: number;
  phases: WeatherPhaseSpec[];
}

export const PALEO_SEASONS: Record<PaleoSeasonId, PaleoSeasonSpec> = {
  spring: {
    id: 'spring',
    name: 'Spring Nesting & Humid Dawn',
    shortName: 'Spring',
    tempRangeLabel: '19–24°C',
    windRangeLabel: '12–20 km/h',
    summary:
      'Warm misty river mornings, drifting fern spores, light warm showers, gentle tree sway, and peak dinosaur courtship & valley nesting colonies.',
    particleKind: 'spores',
    riverLevelOffset: 0.04,
    waterClarity: 0.72,
    phases: [
      {
        label: 'Humid Dawn Mist',
        tempC: 20.5,
        humidity: 82,
        cloudCover: 34,
        windSpeedKmh: 13,
        windDirDeg: 145,
        rainIntensity: 0.0,
        fogDensity: 0.0024,
        wetness: 0.28,
        isStormy: false,
        isFoggy: true,
        durationSec: 52,
      },
      {
        label: 'Warm Sunbreaks',
        tempC: 23.5,
        humidity: 66,
        cloudCover: 22,
        windSpeedKmh: 16,
        windDirDeg: 162,
        rainIntensity: 0.0,
        fogDensity: 0.00115,
        wetness: 0.08,
        isStormy: false,
        isFoggy: false,
        durationSec: 64,
      },
      {
        label: 'Light Warm Shower',
        tempC: 21.0,
        humidity: 88,
        cloudCover: 74,
        windSpeedKmh: 19,
        windDirDeg: 135,
        rainIntensity: 0.42,
        fogDensity: 0.0021,
        wetness: 0.85,
        isStormy: false,
        isFoggy: false,
        durationSec: 46,
      },
      {
        label: 'Clearing River Mist',
        tempC: 22.0,
        humidity: 78,
        cloudCover: 40,
        windSpeedKmh: 14,
        windDirDeg: 150,
        rainIntensity: 0.0,
        fogDensity: 0.0018,
        wetness: 0.45,
        isStormy: false,
        isFoggy: false,
        durationSec: 48,
      },
    ],
  },
  summer: {
    id: 'summer',
    name: 'Summer Dry Season',
    shortName: 'Summer',
    tempRangeLabel: '25–31°C',
    windRangeLabel: '10–26 km/h',
    summary:
      'Bright golden skies, dusty canyon gusts, crisp low river clarity, high predator activity, and occasional sudden dry-season lightning squalls.',
    particleKind: 'dust',
    riverLevelOffset: -0.18,
    waterClarity: 0.96,
    phases: [
      {
        label: 'Golden Dry Sun',
        tempC: 29.0,
        humidity: 36,
        cloudCover: 12,
        windSpeedKmh: 12,
        windDirDeg: 235,
        rainIntensity: 0.0,
        fogDensity: 0.00095,
        wetness: 0.0,
        isStormy: false,
        isFoggy: false,
        durationSec: 62,
      },
      {
        label: 'Dusty Canyon Gusts',
        tempC: 31.0,
        humidity: 32,
        cloudCover: 28,
        windSpeedKmh: 22,
        windDirDeg: 250,
        rainIntensity: 0.0,
        fogDensity: 0.00145,
        wetness: 0.0,
        isStormy: false,
        isFoggy: false,
        durationSec: 48,
      },
      {
        label: 'Dry-Season Thunder',
        tempC: 25.5,
        humidity: 68,
        cloudCover: 88,
        windSpeedKmh: 26,
        windDirDeg: 215,
        rainIntensity: 0.62,
        fogDensity: 0.0022,
        wetness: 0.88,
        isStormy: true,
        isFoggy: false,
        durationSec: 44,
      },
      {
        label: 'Warm Amber Clearing',
        tempC: 27.5,
        humidity: 48,
        cloudCover: 24,
        windSpeedKmh: 14,
        windDirDeg: 240,
        rainIntensity: 0.0,
        fogDensity: 0.0011,
        wetness: 0.25,
        isStormy: false,
        isFoggy: false,
        durationSec: 52,
      },
    ],
  },
  monsoon: {
    id: 'monsoon',
    name: 'Coastal Monsoon / Flood',
    shortName: 'Monsoon',
    tempRangeLabel: '18–23°C',
    windRangeLabel: '28–48 km/h',
    summary:
      'Dark Bearpaw Sea storm clouds, fierce gale gusts visibly bending cottonwoods and spruces, heavy slanted rain sheets, lightning flashes, glossy wet hides, and swollen river levels.',
    particleKind: 'leaves',
    riverLevelOffset: 0.36,
    waterClarity: 0.34,
    phases: [
      {
        label: 'Coastal Squall',
        tempC: 20.5,
        humidity: 94,
        cloudCover: 92,
        windSpeedKmh: 38,
        windDirDeg: 118,
        rainIntensity: 0.86,
        fogDensity: 0.0027,
        wetness: 1.0,
        isStormy: true,
        isFoggy: false,
        durationSec: 56,
      },
      {
        label: 'Bearpaw Monsoon Gale',
        tempC: 18.5,
        humidity: 97,
        cloudCover: 98,
        windSpeedKmh: 46,
        windDirDeg: 108,
        rainIntensity: 1.0,
        fogDensity: 0.0033,
        wetness: 1.0,
        isStormy: true,
        isFoggy: false,
        durationSec: 52,
      },
      {
        label: 'Clearing Storm Mist',
        tempC: 22.5,
        humidity: 90,
        cloudCover: 72,
        windSpeedKmh: 29,
        windDirDeg: 128,
        rainIntensity: 0.24,
        fogDensity: 0.0029,
        wetness: 0.92,
        isStormy: false,
        isFoggy: true,
        durationSec: 44,
      },
      {
        label: 'Gathering Sea Clouds',
        tempC: 21.5,
        humidity: 88,
        cloudCover: 84,
        windSpeedKmh: 33,
        windDirDeg: 122,
        rainIntensity: 0.38,
        fogDensity: 0.0022,
        wetness: 0.82,
        isStormy: false,
        isFoggy: false,
        durationSec: 46,
      },
    ],
  },
  cool_wet: {
    id: 'cool_wet',
    name: 'Mild Coastal Cool Season',
    shortName: 'Cool Wet',
    tempRangeLabel: '10–15°C',
    windRangeLabel: '16–32 km/h',
    summary:
      'Authentic mild Cretaceous winter bordering the warm Bearpaw Sea (no freezing snow): crisp cool overcast skies, dense rolling valley fog, steady coastal drizzle, and wind-blown leaves.',
    particleKind: 'leaves',
    riverLevelOffset: 0.10,
    waterClarity: 0.62,
    phases: [
      {
        label: 'Rolling Valley Fog',
        tempC: 11.5,
        humidity: 92,
        cloudCover: 82,
        windSpeedKmh: 18,
        windDirDeg: 85,
        rainIntensity: 0.12,
        fogDensity: 0.0048,
        wetness: 0.68,
        isStormy: false,
        isFoggy: true,
        durationSec: 54,
      },
      {
        label: 'Coastal Drizzle',
        tempC: 12.5,
        humidity: 90,
        cloudCover: 88,
        windSpeedKmh: 24,
        windDirDeg: 74,
        rainIntensity: 0.46,
        fogDensity: 0.0032,
        wetness: 0.92,
        isStormy: false,
        isFoggy: false,
        durationSec: 54,
      },
      {
        label: 'Brisk Sea Wind',
        tempC: 14.0,
        humidity: 78,
        cloudCover: 74,
        windSpeedKmh: 31,
        windDirDeg: 66,
        rainIntensity: 0.15,
        fogDensity: 0.0022,
        wetness: 0.62,
        isStormy: false,
        isFoggy: false,
        durationSec: 48,
      },
      {
        label: 'Cool Overcast Break',
        tempC: 14.5,
        humidity: 74,
        cloudCover: 64,
        windSpeedKmh: 19,
        windDirDeg: 92,
        rainIntensity: 0.0,
        fogDensity: 0.0019,
        wetness: 0.40,
        isStormy: false,
        isFoggy: false,
        durationSec: 46,
      },
    ],
  },
};

export const PERMIAN_SEASONS: Record<PaleoSeasonId, PaleoSeasonSpec> = {
  spring: {
    id: 'spring',
    name: 'Pangaean Dry Mornings & Sun-Bask',
    shortName: 'Dry Sun',
    tempRangeLabel: '26–33°C · 11–14°C night',
    windRangeLabel: '12–26 km/h',
    summary:
      'Warm semi-arid Pangaean mornings ideal for sail-backed synapsids sun-basking on sandstone slabs, dry red-dust breezes, and crisp starry desert nights.',
    particleKind: 'dust',
    riverLevelOffset: -0.04,
    waterClarity: 0.78,
    phases: [
      {
        label: 'Crisp Sun-Bask Morning',
        tempC: 27.5,
        humidity: 32,
        cloudCover: 12,
        windSpeedKmh: 12,
        windDirDeg: 215,
        rainIntensity: 0.0,
        fogDensity: 0.00095,
        wetness: 0.0,
        isStormy: false,
        isFoggy: false,
        durationSec: 58,
      },
      {
        label: 'Hot Terracotta Noon',
        tempC: 33.5,
        humidity: 24,
        cloudCover: 16,
        windSpeedKmh: 18,
        windDirDeg: 232,
        rainIntensity: 0.0,
        fogDensity: 0.00105,
        wetness: 0.0,
        isStormy: false,
        isFoggy: false,
        durationSec: 60,
      },
      {
        label: 'Red-Dust Gusts',
        tempC: 31.5,
        humidity: 26,
        cloudCover: 34,
        windSpeedKmh: 28,
        windDirDeg: 248,
        rainIntensity: 0.0,
        fogDensity: 0.00185,
        wetness: 0.0,
        isStormy: false,
        isFoggy: false,
        durationSec: 44,
      },
      {
        label: 'Clear Canyon Dusk',
        tempC: 26.5,
        humidity: 35,
        cloudCover: 14,
        windSpeedKmh: 13,
        windDirDeg: 220,
        rainIntensity: 0.0,
        fogDensity: 0.0009,
        wetness: 0.0,
        isStormy: false,
        isFoggy: false,
        durationSec: 50,
      },
    ],
  },
  summer: {
    id: 'summer',
    name: 'Arid Scorch & Red-Dust Squalls',
    shortName: 'Dust Squall',
    tempRangeLabel: '30–37°C · 12–15°C night',
    windRangeLabel: '18–42 km/h',
    summary:
      'Blistering 37°C Pangaean midday heat, salt-crusted dry Lime Creek Wash, and sudden iron-oxide red-dust squalls sweeping across Valley of the Gods mesas.',
    particleKind: 'dust',
    riverLevelOffset: -0.18,
    waterClarity: 0.86,
    phases: [
      {
        label: 'Blistering Red-Bed Sun',
        tempC: 35.5,
        humidity: 18,
        cloudCover: 8,
        windSpeedKmh: 17,
        windDirDeg: 240,
        rainIntensity: 0.0,
        fogDensity: 0.0010,
        wetness: 0.0,
        isStormy: false,
        isFoggy: false,
        durationSec: 58,
      },
      {
        label: 'Iron-Oxide Dust Squall',
        tempC: 37.0,
        humidity: 22,
        cloudCover: 56,
        windSpeedKmh: 40,
        windDirDeg: 258,
        rainIntensity: 0.0,
        fogDensity: 0.0029,
        wetness: 0.0,
        isStormy: false,
        isFoggy: true,
        durationSec: 48,
      },
      {
        label: 'Dry Lightning Heat-Front',
        tempC: 32.0,
        humidity: 34,
        cloudCover: 74,
        windSpeedKmh: 34,
        windDirDeg: 228,
        rainIntensity: 0.14,
        fogDensity: 0.0021,
        wetness: 0.25,
        isStormy: true,
        isFoggy: false,
        durationSec: 38,
      },
      {
        label: 'Golden Siltstone Haze',
        tempC: 31.0,
        humidity: 26,
        cloudCover: 18,
        windSpeedKmh: 16,
        windDirDeg: 235,
        rainIntensity: 0.0,
        fogDensity: 0.0012,
        wetness: 0.0,
        isStormy: false,
        isFoggy: false,
        durationSec: 50,
      },
    ],
  },
  monsoon: {
    id: 'monsoon',
    name: 'Pangaean Flash-Rain Monsoon',
    shortName: 'Flash Monsoon',
    tempRangeLabel: '24–30°C · 11–14°C night',
    windRangeLabel: '26–48 km/h',
    summary:
      'Dramatic Permian monsoonal cloudbursts that swell rivers +0.72m and turn dry Lime Creek Wash into a rushing terracotta-mud flash-flood stream!',
    particleKind: 'dust',
    riverLevelOffset: 0.72,
    waterClarity: 0.18,
    phases: [
      {
        label: 'Red-Dust Squall Front',
        tempC: 30.0,
        humidity: 54,
        cloudCover: 84,
        windSpeedKmh: 38,
        windDirDeg: 185,
        rainIntensity: 0.22,
        fogDensity: 0.0025,
        wetness: 0.42,
        isStormy: true,
        isFoggy: false,
        durationSec: 34,
      },
      {
        label: 'Monsoonal Flash-Cloudburst',
        tempC: 25.0,
        humidity: 92,
        cloudCover: 98,
        windSpeedKmh: 46,
        windDirDeg: 170,
        rainIntensity: 1.0,
        fogDensity: 0.0030,
        wetness: 1.0,
        isStormy: true,
        isFoggy: false,
        durationSec: 60,
      },
      {
        label: 'Muddy Wash Surge',
        tempC: 26.5,
        humidity: 88,
        cloudCover: 78,
        windSpeedKmh: 28,
        windDirDeg: 195,
        rainIntensity: 0.56,
        fogDensity: 0.0022,
        wetness: 0.92,
        isStormy: false,
        isFoggy: false,
        durationSec: 54,
      },
      {
        label: 'Steaming Red-Bed Clearing',
        tempC: 28.5,
        humidity: 72,
        cloudCover: 42,
        windSpeedKmh: 18,
        windDirDeg: 210,
        rainIntensity: 0.0,
        fogDensity: 0.0016,
        wetness: 0.65,
        isStormy: false,
        isFoggy: false,
        durationSec: 46,
      },
    ],
  },
  cool_wet: {
    id: 'cool_wet',
    name: 'Starry Desert Night & Oasis Breezes',
    shortName: 'Oasis Breeze',
    tempRangeLabel: '22–28°C · 10–14°C night',
    windRangeLabel: '10–24 km/h',
    summary:
      'Mild post-monsoon oasis breeze with occasional passing desert showers and crystal-clear starry nights cooling to 10–15°C.',
    particleKind: 'spores',
    riverLevelOffset: 0.14,
    waterClarity: 0.62,
    phases: [
      {
        label: 'Warm Canyon Breeze',
        tempC: 26.5,
        humidity: 46,
        cloudCover: 24,
        windSpeedKmh: 16,
        windDirDeg: 190,
        rainIntensity: 0.0,
        fogDensity: 0.0010,
        wetness: 0.12,
        isStormy: false,
        isFoggy: false,
        durationSec: 58,
      },
      {
        label: 'Passing Desert Shower',
        tempC: 23.0,
        humidity: 78,
        cloudCover: 68,
        windSpeedKmh: 22,
        windDirDeg: 175,
        rainIntensity: 0.45,
        fogDensity: 0.0019,
        wetness: 0.82,
        isStormy: false,
        isFoggy: false,
        durationSec: 42,
      },
      {
        label: 'Clear Oasis Sun',
        tempC: 27.5,
        humidity: 42,
        cloudCover: 15,
        windSpeedKmh: 12,
        windDirDeg: 205,
        rainIntensity: 0.0,
        fogDensity: 0.0009,
        wetness: 0.18,
        isStormy: false,
        isFoggy: false,
        durationSec: 56,
      },
      {
        label: 'Cool Sandstone Dusk',
        tempC: 22.5,
        humidity: 48,
        cloudCover: 12,
        windSpeedKmh: 11,
        windDirDeg: 215,
        rainIntensity: 0.0,
        fogDensity: 0.00085,
        wetness: 0.05,
        isStormy: false,
        isFoggy: false,
        durationSec: 50,
      },
    ],
  },
};

export const ICE_AGE_SEASONS: Record<PaleoSeasonId, PaleoSeasonSpec> = {
  spring: {
    id: 'spring',
    name: 'Crisp Glacial Sun & Meltwater',
    shortName: 'Glacial Sun',
    tempRangeLabel: '-6°C to +2°C',
    windRangeLabel: '12–24 km/h',
    summary:
      'Crisp cold sunny Ice Age days across the St. Mary Glacial Corridor, shimmering green-teal Aurora Borealis across clear starry nights, and light drifting glacier snow flurries.',
    particleKind: 'snow',
    riverLevelOffset: 0.08,
    waterClarity: 0.84,
    phases: [
      {
        label: 'Crisp Glacial Sun',
        tempC: -1.5,
        humidity: 54,
        cloudCover: 14,
        windSpeedKmh: 14,
        windDirDeg: 325,
        rainIntensity: 0.0,
        snowIntensity: 0.0,
        snowCoverage: 0.34,
        fogDensity: 0.00095,
        wetness: 0.08,
        isStormy: false,
        isFoggy: false,
        durationSec: 64,
      },
      {
        label: 'Bright Steppe Thaw',
        tempC: 1.8,
        humidity: 48,
        cloudCover: 18,
        windSpeedKmh: 18,
        windDirDeg: 305,
        rainIntensity: 0.0,
        snowIntensity: 0.0,
        snowCoverage: 0.26,
        fogDensity: 0.0010,
        wetness: 0.14,
        isStormy: false,
        isFoggy: false,
        durationSec: 58,
      },
      {
        label: 'Glacier Drift Flurries',
        tempC: -4.2,
        humidity: 72,
        cloudCover: 64,
        windSpeedKmh: 24,
        windDirDeg: 345,
        rainIntensity: 0.0,
        snowIntensity: 0.42,
        snowCoverage: 0.56,
        fogDensity: 0.0021,
        wetness: 0.10,
        isStormy: false,
        isFoggy: false,
        durationSec: 44,
      },
      {
        label: 'Clear Arctic Sky',
        tempC: -5.5,
        humidity: 50,
        cloudCover: 10,
        windSpeedKmh: 12,
        windDirDeg: 330,
        rainIntensity: 0.0,
        snowIntensity: 0.0,
        snowCoverage: 0.40,
        fogDensity: 0.00088,
        wetness: 0.05,
        isStormy: false,
        isFoggy: false,
        durationSec: 56,
      },
    ],
  },
  summer: {
    id: 'summer',
    name: 'Steppe Chinook & Loess Wind',
    shortName: 'Steppe Sun',
    tempRangeLabel: '-2°C to +2°C',
    windRangeLabel: '14–28 km/h',
    summary:
      'Golden frost-dusted Mammoth Steppe grasslands under crisp pale sunshine, rushing turquoise St. Mary meltwater braids, and clear starry Aurora skies.',
    particleKind: 'dust',
    riverLevelOffset: 0.24,
    waterClarity: 0.68,
    phases: [
      {
        label: 'Golden Mammoth Steppe Sun',
        tempC: 2.0,
        humidity: 44,
        cloudCover: 12,
        windSpeedKmh: 15,
        windDirDeg: 270,
        rainIntensity: 0.0,
        snowIntensity: 0.0,
        snowCoverage: 0.20,
        fogDensity: 0.0009,
        wetness: 0.12,
        isStormy: false,
        isFoggy: false,
        durationSec: 64,
      },
      {
        label: 'Chinook Loess Breeze',
        tempC: 1.2,
        humidity: 42,
        cloudCover: 24,
        windSpeedKmh: 26,
        windDirDeg: 255,
        rainIntensity: 0.0,
        snowIntensity: 0.0,
        snowCoverage: 0.18,
        fogDensity: 0.0013,
        wetness: 0.10,
        isStormy: false,
        isFoggy: false,
        durationSec: 52,
      },
      {
        label: 'Laurentide Squall Gust',
        tempC: -3.2,
        humidity: 74,
        cloudCover: 72,
        windSpeedKmh: 30,
        windDirDeg: 350,
        rainIntensity: 0.0,
        snowIntensity: 0.52,
        snowCoverage: 0.52,
        fogDensity: 0.0024,
        wetness: 0.12,
        isStormy: false,
        isFoggy: false,
        durationSec: 40,
      },
      {
        label: 'Crisp Foothills Dusk',
        tempC: -1.8,
        humidity: 50,
        cloudCover: 14,
        windSpeedKmh: 14,
        windDirDeg: 290,
        rainIntensity: 0.0,
        snowIntensity: 0.0,
        snowCoverage: 0.24,
        fogDensity: 0.00095,
        wetness: 0.08,
        isStormy: false,
        isFoggy: false,
        durationSec: 54,
      },
    ],
  },
  monsoon: {
    id: 'monsoon',
    name: 'Whiteout Glacial Blizzard',
    shortName: 'Blizzard',
    tempRangeLabel: '-14°C to -8°C',
    windRangeLabel: '34–54 km/h',
    summary:
      'Howling katabatic snowstorms roaring off the Laurentide Ice Sheet: dense BoxGeometry snow blizzards, whiteout visibility, and biting cold that chills stamina regen away from campfires or vehicles!',
    particleKind: 'snow',
    riverLevelOffset: -0.14,
    waterClarity: 0.90,
    phases: [
      {
        label: 'Katabatic Snow Squall',
        tempC: -9.5,
        humidity: 86,
        cloudCover: 92,
        windSpeedKmh: 38,
        windDirDeg: 355,
        rainIntensity: 0.0,
        snowIntensity: 0.82,
        snowCoverage: 0.84,
        fogDensity: 0.0046,
        wetness: 0.05,
        isStormy: true,
        isFoggy: true,
        durationSec: 52,
      },
      {
        label: 'Whiteout Glacial Blizzard',
        tempC: -13.5,
        humidity: 92,
        cloudCover: 98,
        windSpeedKmh: 50,
        windDirDeg: 5,
        rainIntensity: 0.0,
        snowIntensity: 1.0,
        snowCoverage: 0.96,
        fogDensity: 0.0064,
        wetness: 0.0,
        isStormy: true,
        isFoggy: true,
        durationSec: 58,
      },
      {
        label: 'Blowing Snow Drift',
        tempC: -10.5,
        humidity: 82,
        cloudCover: 80,
        windSpeedKmh: 36,
        windDirDeg: 342,
        rainIntensity: 0.0,
        snowIntensity: 0.58,
        snowCoverage: 0.88,
        fogDensity: 0.0038,
        wetness: 0.02,
        isStormy: false,
        isFoggy: true,
        durationSec: 42,
      },
      {
        label: 'Freezing Overcast Lull',
        tempC: -8.2,
        humidity: 76,
        cloudCover: 74,
        windSpeedKmh: 26,
        windDirDeg: 335,
        rainIntensity: 0.0,
        snowIntensity: 0.28,
        snowCoverage: 0.78,
        fogDensity: 0.0026,
        wetness: 0.02,
        isStormy: false,
        isFoggy: false,
        durationSec: 38,
      },
    ],
  },
  cool_wet: {
    id: 'cool_wet',
    name: 'Polar Aurora Freeze',
    shortName: 'Aurora Freeze',
    tempRangeLabel: '-12°C to -6°C',
    windRangeLabel: '10–26 km/h',
    summary:
      'Razor-sharp sub-zero clear skies showcasing vibrant green-teal Aurora Borealis curtains across starry Pleistocene nights, punctuated by crisp diamond-dust flurries.',
    particleKind: 'snow',
    riverLevelOffset: -0.10,
    waterClarity: 0.92,
    phases: [
      {
        label: 'Crystal Aurora Clear',
        tempC: -8.5,
        humidity: 48,
        cloudCover: 8,
        windSpeedKmh: 12,
        windDirDeg: 15,
        rainIntensity: 0.0,
        snowIntensity: 0.0,
        snowCoverage: 0.68,
        fogDensity: 0.00088,
        wetness: 0.0,
        isStormy: false,
        isFoggy: false,
        durationSec: 68,
      },
      {
        label: 'Diamond-Dust Flurries',
        tempC: -10.8,
        humidity: 66,
        cloudCover: 34,
        windSpeedKmh: 22,
        windDirDeg: 358,
        rainIntensity: 0.0,
        snowIntensity: 0.36,
        snowCoverage: 0.76,
        fogDensity: 0.0018,
        wetness: 0.0,
        isStormy: false,
        isFoggy: false,
        durationSec: 46,
      },
      {
        label: 'Sub-Zero Calm Sky',
        tempC: -11.5,
        humidity: 44,
        cloudCover: 6,
        windSpeedKmh: 10,
        windDirDeg: 10,
        rainIntensity: 0.0,
        snowIntensity: 0.0,
        snowCoverage: 0.72,
        fogDensity: 0.00085,
        wetness: 0.0,
        isStormy: false,
        isFoggy: false,
        durationSec: 64,
      },
      {
        label: 'Pale Sun & Frost Wind',
        tempC: -6.5,
        humidity: 54,
        cloudCover: 22,
        windSpeedKmh: 18,
        windDirDeg: 340,
        rainIntensity: 0.0,
        snowIntensity: 0.14,
        snowCoverage: 0.66,
        fogDensity: 0.00125,
        wetness: 0.0,
        isStormy: false,
        isFoggy: false,
        durationSec: 48,
      },
    ],
  },
};

export const EROMANGA_SEASONS: Record<PaleoSeasonId, PaleoSeasonSpec> = {
  spring: {
    id: 'spring',
    name: 'Winton Floodplain Sunbreaks & Billabong Mist',
    shortName: 'Billabong Spring',
    tempRangeLabel: '18–26°C · warm floodplains',
    windRangeLabel: '9–22 km/h',
    summary:
      'Subtropical Cretaceous dawn billabong mists along winding Eromanga river channels, bright Warm Sunbreaks across Austrosequoia floodplains, and refreshing afternoon showers.',
    particleKind: 'spores',
    riverLevelOffset: 0.06,
    waterClarity: 0.84,
    phases: [
      {
        label: 'Billabong Morning Mist',
        tempC: 18.5,
        humidity: 86,
        cloudCover: 38,
        windSpeedKmh: 10,
        windDirDeg: 130,
        rainIntensity: 0.0,
        fogDensity: 0.0036,
        wetness: 0.30,
        isStormy: false,
        isFoggy: true,
        durationSec: 52,
      },
      {
        label: 'Warm Sunbreaks',
        tempC: 24.5,
        humidity: 64,
        cloudCover: 24,
        windSpeedKmh: 15,
        windDirDeg: 148,
        rainIntensity: 0.0,
        fogDensity: 0.00105,
        wetness: 0.08,
        isStormy: false,
        isFoggy: false,
        durationSec: 64,
      },
      {
        label: 'Outback Convection Rainburst',
        tempC: 21.0,
        humidity: 90,
        cloudCover: 78,
        windSpeedKmh: 22,
        windDirDeg: 118,
        rainIntensity: 0.56,
        fogDensity: 0.0022,
        wetness: 0.84,
        isStormy: false,
        isFoggy: false,
        durationSec: 46,
      },
      {
        label: 'Whitsunday Ash-Haze Dusk',
        tempC: 20.0,
        humidity: 72,
        cloudCover: 36,
        windSpeedKmh: 12,
        windDirDeg: 95,
        rainIntensity: 0.0,
        fogDensity: 0.00175,
        wetness: 0.22,
        isStormy: false,
        isFoggy: false,
        durationSec: 44,
      },
    ],
  },
  summer: {
    id: 'summer',
    name: 'Winton Greenhouse Sunbreaks & Convection Squalls',
    shortName: 'Warm Sunbreaks',
    tempRangeLabel: '22–29°C · subtropical',
    windRangeLabel: '10–28 km/h',
    summary:
      'Radiant subtropical greenhouse light over Austrosequoia floodplains punctuated by warm afternoon Outback Convection Rainbursts and distant eastern Whitsunday ash-haze glows.',
    particleKind: 'leaves',
    riverLevelOffset: 0.02,
    waterClarity: 0.86,
    phases: [
      {
        label: 'Warm Sunbreaks',
        tempC: 27.5,
        humidity: 60,
        cloudCover: 20,
        windSpeedKmh: 12,
        windDirDeg: 142,
        rainIntensity: 0.0,
        fogDensity: 0.00095,
        wetness: 0.06,
        isStormy: false,
        isFoggy: false,
        durationSec: 64,
      },
      {
        label: 'Whitsunday Ash-Haze Dusk',
        tempC: 25.0,
        humidity: 66,
        cloudCover: 34,
        windSpeedKmh: 14,
        windDirDeg: 98,
        rainIntensity: 0.0,
        fogDensity: 0.00155,
        wetness: 0.10,
        isStormy: false,
        isFoggy: false,
        durationSec: 48,
      },
      {
        label: 'Outback Convection Rainburst',
        tempC: 22.0,
        humidity: 89,
        cloudCover: 84,
        windSpeedKmh: 26,
        windDirDeg: 158,
        rainIntensity: 0.66,
        fogDensity: 0.0024,
        wetness: 0.88,
        isStormy: false,
        isFoggy: false,
        durationSec: 44,
      },
    ],
  },
  monsoon: {
    id: 'monsoon',
    name: 'Outback Convection Rainburst & Distant Squalls',
    shortName: 'Outback Squall',
    tempRangeLabel: '17–23°C · convection rain',
    windRangeLabel: '18–40 km/h',
    summary:
      'Warm afternoon Outback Convection Rainbursts and rolling distant squalls with low thunder, swelling billabong fish activity (+40% bite rate) and filling catchment barrels.',
    particleKind: 'leaves',
    riverLevelOffset: 0.22,
    waterClarity: 0.56,
    phases: [
      {
        label: 'Outback Convection Rainburst',
        tempC: 21.5,
        humidity: 90,
        cloudCover: 84,
        windSpeedKmh: 25,
        windDirDeg: 146,
        rainIntensity: 0.58,
        fogDensity: 0.0026,
        wetness: 0.84,
        isStormy: false,
        isFoggy: false,
        durationSec: 48,
      },
      {
        label: 'Distant Outback Squall',
        tempC: 18.5,
        humidity: 95,
        cloudCover: 94,
        windSpeedKmh: 38,
        windDirDeg: 165,
        rainIntensity: 0.88,
        fogDensity: 0.0034,
        wetness: 0.96,
        isStormy: true,
        isFoggy: false,
        durationSec: 48,
      },
      {
        label: 'Warm Sunbreaks',
        tempC: 22.5,
        humidity: 76,
        cloudCover: 42,
        windSpeedKmh: 16,
        windDirDeg: 132,
        rainIntensity: 0.08,
        fogDensity: 0.0018,
        wetness: 0.48,
        isStormy: false,
        isFoggy: false,
        durationSec: 46,
      },
    ],
  },
  cool_wet: {
    id: 'cool_wet',
    name: 'Cold Eromanga Winter',
    shortName: 'Cold Winter',
    tempRangeLabel: '1–6°C · coastal frost',
    windRangeLabel: '14–32 km/h',
    summary:
      'Cool-to-near-freezing Eromanga winter: dense misty sea fog, 1°C–6°C coastal air, shoreline frost rims, floating ice-rafted debris, and cold glendonite tidal flats.',
    particleKind: 'leaves',
    riverLevelOffset: 0.10,
    waterClarity: 0.76,
    phases: [
      {
        label: 'Misty Sea Fog & Frost',
        tempC: 2.2,
        humidity: 94,
        cloudCover: 90,
        windSpeedKmh: 16,
        windDirDeg: 160,
        rainIntensity: 0.0,
        fogDensity: 0.0052,
        wetness: 0.62,
        isStormy: false,
        isFoggy: true,
        durationSec: 58,
      },
      {
        label: 'Near-Freezing Sea Chill',
        tempC: 1.4,
        humidity: 92,
        cloudCover: 84,
        windSpeedKmh: 26,
        windDirDeg: 175,
        rainIntensity: 0.12,
        fogDensity: 0.0048,
        wetness: 0.70,
        isStormy: false,
        isFoggy: true,
        durationSec: 52,
      },
      {
        label: 'Crisp Glendonite Tide',
        tempC: 4.8,
        humidity: 86,
        cloudCover: 72,
        windSpeedKmh: 18,
        windDirDeg: 148,
        rainIntensity: 0.0,
        fogDensity: 0.0044,
        wetness: 0.48,
        isStormy: false,
        isFoggy: true,
        durationSec: 54,
      },
      {
        label: 'Pale Polar-Margin Break',
        tempC: 5.8,
        humidity: 80,
        cloudCover: 64,
        windSpeedKmh: 21,
        windDirDeg: 132,
        rainIntensity: 0.0,
        fogDensity: 0.0036,
        wetness: 0.38,
        isStormy: false,
        isFoggy: true,
        durationSec: 46,
      },
    ],
  },
};

const DESERT_CANYONS_SEASONS: Record<PaleoSeasonId, PaleoSeasonSpec> = {
  spring: {
    id: 'spring',
    name: 'Sun-Baked Desert Dawn',
    shortName: 'Dry Dawn',
    tempRangeLabel: '26–33°C',
    windRangeLabel: '10–18 km/h',
    summary: 'Crystal-clear desert skies, warm canyon breezes, wind-rippled dune haze, and ZERO rain.',
    particleKind: 'dust',
    riverLevelOffset: 0.0,
    waterClarity: 0.96,
    phases: [
      {
        label: 'Crisp Sun-Baked Dawn',
        tempC: 27.0,
        humidity: 20,
        cloudCover: 6,
        windSpeedKmh: 12,
        windDirDeg: 110,
        rainIntensity: 0.0,
        fogDensity: 0.00055,
        wetness: 0.0,
        isStormy: false,
        isFoggy: false,
        durationSec: 65,
      },
      {
        label: 'Golden Canyon Sun',
        tempC: 33.0,
        humidity: 15,
        cloudCover: 4,
        windSpeedKmh: 15,
        windDirDeg: 135,
        rainIntensity: 0.0,
        fogDensity: 0.00048,
        wetness: 0.0,
        isStormy: false,
        isFoggy: false,
        durationSec: 75,
      },
    ],
  },
  summer: {
    id: 'summer',
    name: 'Suncarved High Heat',
    shortName: 'Scorched Sun',
    tempRangeLabel: '33–39°C',
    windRangeLabel: '12–24 km/h',
    summary: 'Blazing golden desert afternoon, dry thermal updrafts, shimmering basalt gorges, and zero precipitation.',
    particleKind: 'dust',
    riverLevelOffset: 0.0,
    waterClarity: 0.96,
    phases: [
      {
        label: 'Blazing Dune Sun',
        tempC: 36.5,
        humidity: 12,
        cloudCover: 3,
        windSpeedKmh: 14,
        windDirDeg: 220,
        rainIntensity: 0.0,
        fogDensity: 0.00052,
        wetness: 0.0,
        isStormy: false,
        isFoggy: false,
        durationSec: 70,
      },
      {
        label: 'Dry Canyon Breeze',
        tempC: 35.0,
        humidity: 16,
        cloudCover: 8,
        windSpeedKmh: 21,
        windDirDeg: 240,
        rainIntensity: 0.0,
        fogDensity: 0.00068,
        wetness: 0.0,
        isStormy: false,
        isFoggy: false,
        durationSec: 60,
      },
    ],
  },
  monsoon: {
    id: 'monsoon',
    name: 'Dry Sirocco Dust Swell',
    shortName: 'Dry Wind',
    tempRangeLabel: '30–35°C',
    windRangeLabel: '18–26 km/h',
    summary: 'Warm arid desert gusts sweeping golden dune crests—strictly dry with zero rain.',
    particleKind: 'dust',
    riverLevelOffset: 0.0,
    waterClarity: 0.94,
    phases: [
      {
        label: 'Warm Desert Gusts',
        tempC: 32.5,
        humidity: 19,
        cloudCover: 14,
        windSpeedKmh: 22,
        windDirDeg: 185,
        rainIntensity: 0.0,
        fogDensity: 0.00075,
        wetness: 0.0,
        isStormy: false,
        isFoggy: false,
        durationSec: 65,
      },
      {
        label: 'Amber Horizon Calm',
        tempC: 30.5,
        humidity: 21,
        cloudCover: 9,
        windSpeedKmh: 14,
        windDirDeg: 170,
        rainIntensity: 0.0,
        fogDensity: 0.00058,
        wetness: 0.0,
        isStormy: false,
        isFoggy: false,
        durationSec: 65,
      },
    ],
  },
  cool_wet: {
    id: 'cool_wet',
    name: 'Crisp Desert Equinox',
    shortName: 'Desert Cool',
    tempRangeLabel: '20–28°C',
    windRangeLabel: '9–16 km/h',
    summary: 'Clear desert skies, cool nights under sharp stars, and completely rain-free stratified canyons.',
    particleKind: 'dust',
    riverLevelOffset: 0.0,
    waterClarity: 0.97,
    phases: [
      {
        label: 'Clear Desert Morning',
        tempC: 24.5,
        humidity: 22,
        cloudCover: 5,
        windSpeedKmh: 11,
        windDirDeg: 95,
        rainIntensity: 0.0,
        fogDensity: 0.00046,
        wetness: 0.0,
        isStormy: false,
        isFoggy: false,
        durationSec: 70,
      },
      {
        label: 'Dry Golden Afternoon',
        tempC: 27.5,
        humidity: 18,
        cloudCover: 4,
        windSpeedKmh: 13,
        windDirDeg: 115,
        rainIntensity: 0.0,
        fogDensity: 0.00048,
        wetness: 0.0,
        isStormy: false,
        isFoggy: false,
        durationSec: 70,
      },
    ],
  },
};

const DESERT_OASIS_SECTOR_IDS = new Set<string>([
  'goio_ere_caiua_br',
  'nugget_sandstone_utah_usa',
  'djadokhta_ukhaa_tolgod_mn',
  'hermiin_tsav_gobi_mn',
  'abdrant_nuru_gobi',
  'candeleros_la_buitrera_ar',
]);

const DESERT_OASIS_SEASONS: Record<PaleoSeasonId, PaleoSeasonSpec> = {
  spring: {
    id: 'spring',
    name: 'Oasis Morning Mist & Sunlit Dunes',
    shortName: 'Oasis Spring',
    tempRangeLabel: '24–32°C · dry dunes & oasis ponds',
    windRangeLabel: '10–20 km/h',
    summary:
      'Cool dawn mist lingering over shallow interdune oasis pools before giving way to dry aeolian breezes and warm Dune Heat Haze.',
    particleKind: 'dust',
    riverLevelOffset: 0.0,
    waterClarity: 0.92,
    phases: [
      {
        label: 'Oasis Morning Mist',
        tempC: 24.0,
        humidity: 46,
        cloudCover: 14,
        windSpeedKmh: 11,
        windDirDeg: 118,
        rainIntensity: 0.0,
        fogDensity: 0.0016,
        wetness: 0.04,
        isStormy: false,
        isFoggy: false,
        durationSec: 54,
      },
      {
        label: 'Dune Heat Haze',
        tempC: 31.5,
        humidity: 22,
        cloudCover: 8,
        windSpeedKmh: 16,
        windDirDeg: 142,
        rainIntensity: 0.0,
        fogDensity: 0.00072,
        wetness: 0.0,
        isStormy: false,
        isFoggy: false,
        durationSec: 68,
      },
      {
        label: 'Aeolian Sandstone Breeze',
        tempC: 29.0,
        humidity: 25,
        cloudCover: 12,
        windSpeedKmh: 19,
        windDirDeg: 165,
        rainIntensity: 0.0,
        fogDensity: 0.00085,
        wetness: 0.0,
        isStormy: false,
        isFoggy: false,
        durationSec: 58,
      },
      {
        label: 'Desert Horizon Dusk',
        tempC: 25.5,
        humidity: 30,
        cloudCover: 16,
        windSpeedKmh: 12,
        windDirDeg: 132,
        rainIntensity: 0.0,
        fogDensity: 0.0011,
        wetness: 0.0,
        isStormy: false,
        isFoggy: false,
        durationSec: 46,
      },
    ],
  },
  summer: {
    id: 'summer',
    name: 'Dune Heat Haze & Dry Trades',
    shortName: 'Dune Heat',
    tempRangeLabel: '29–37°C · arid dunes',
    windRangeLabel: '12–24 km/h',
    summary:
      'Radiant desert heat shimmering across aeolian sandstone dunes while shallow freshwater oasis basins sustain colonial pterosaur flocks.',
    particleKind: 'dust',
    riverLevelOffset: -0.02,
    waterClarity: 0.94,
    phases: [
      {
        label: 'Dune Heat Haze',
        tempC: 35.5,
        humidity: 16,
        cloudCover: 6,
        windSpeedKmh: 14,
        windDirDeg: 148,
        rainIntensity: 0.0,
        fogDensity: 0.00068,
        wetness: 0.0,
        isStormy: false,
        isFoggy: false,
        durationSec: 70,
      },
      {
        label: 'Dry Interdune Gusts',
        tempC: 33.5,
        humidity: 18,
        cloudCover: 10,
        windSpeedKmh: 22,
        windDirDeg: 175,
        rainIntensity: 0.0,
        fogDensity: 0.00082,
        wetness: 0.0,
        isStormy: false,
        isFoggy: false,
        durationSec: 56,
      },
      {
        label: 'Desert Horizon Dusk',
        tempC: 28.5,
        humidity: 24,
        cloudCover: 12,
        windSpeedKmh: 12,
        windDirDeg: 138,
        rainIntensity: 0.0,
        fogDensity: 0.00095,
        wetness: 0.0,
        isStormy: false,
        isFoggy: false,
        durationSec: 48,
      },
    ],
  },
  monsoon: {
    id: 'monsoon',
    name: 'Brief Oasis Shower & Desert Gusts',
    shortName: 'Oasis Shower',
    tempRangeLabel: '25–33°C · ephemeral rain',
    windRangeLabel: '16–28 km/h',
    summary:
      'Rare warm convection clouds sweeping across desert dunes, briefly replenishing shallow braided wadi channels and interdune oasis ponds.',
    particleKind: 'dust',
    riverLevelOffset: 0.05,
    waterClarity: 0.82,
    phases: [
      {
        label: 'Dune Heat Haze',
        tempC: 32.0,
        humidity: 32,
        cloudCover: 28,
        windSpeedKmh: 18,
        windDirDeg: 155,
        rainIntensity: 0.0,
        fogDensity: 0.0009,
        wetness: 0.04,
        isStormy: false,
        isFoggy: false,
        durationSec: 56,
      },
      {
        label: 'Warm Oasis Sprinkle',
        tempC: 26.5,
        humidity: 68,
        cloudCover: 64,
        windSpeedKmh: 24,
        windDirDeg: 172,
        rainIntensity: 0.32,
        fogDensity: 0.00145,
        wetness: 0.52,
        isStormy: false,
        isFoggy: false,
        durationSec: 36,
      },
      {
        label: 'Clearing Oasis Breeze',
        tempC: 28.0,
        humidity: 42,
        cloudCover: 22,
        windSpeedKmh: 14,
        windDirDeg: 140,
        rainIntensity: 0.0,
        fogDensity: 0.00095,
        wetness: 0.14,
        isStormy: false,
        isFoggy: false,
        durationSec: 54,
      },
    ],
  },
  cool_wet: {
    id: 'cool_wet',
    name: 'Crisp Desert Season',
    shortName: 'Desert Cool',
    tempRangeLabel: '18–27°C · mild desert air',
    windRangeLabel: '10–18 km/h',
    summary:
      'Mild, crisp desert days with light Oasis Morning Mist over shallow pools and clear starry interdune nights.',
    particleKind: 'dust',
    riverLevelOffset: 0.0,
    waterClarity: 0.94,
    phases: [
      {
        label: 'Oasis Morning Mist',
        tempC: 19.5,
        humidity: 52,
        cloudCover: 16,
        windSpeedKmh: 10,
        windDirDeg: 115,
        rainIntensity: 0.0,
        fogDensity: 0.0015,
        wetness: 0.05,
        isStormy: false,
        isFoggy: false,
        durationSec: 56,
      },
      {
        label: 'Dry Golden Dunes',
        tempC: 26.5,
        humidity: 26,
        cloudCover: 10,
        windSpeedKmh: 15,
        windDirDeg: 136,
        rainIntensity: 0.0,
        fogDensity: 0.00068,
        wetness: 0.0,
        isStormy: false,
        isFoggy: false,
        durationSec: 64,
      },
      {
        label: 'Desert Horizon Dusk',
        tempC: 22.0,
        humidity: 34,
        cloudCover: 14,
        windSpeedKmh: 11,
        windDirDeg: 124,
        rainIntensity: 0.0,
        fogDensity: 0.00092,
        wetness: 0.0,
        isStormy: false,
        isFoggy: false,
        durationSec: 48,
      },
    ],
  },
};

const CONTINENTAL_CRETACEOUS_SEASONS: Record<PaleoSeasonId, PaleoSeasonSpec> = {
  spring: {
    id: 'spring',
    name: 'Continental Riverbank Spring',
    shortName: 'Spring',
    tempRangeLabel: '18–25°C',
    windRangeLabel: '10–22 km/h',
    summary:
      'Mild river morning mist, warm sunbreaks across Mesozoic floodplains and coastal plains, and refreshing afternoon showers.',
    particleKind: 'spores',
    riverLevelOffset: 0.04,
    waterClarity: 0.80,
    phases: [
      {
        label: 'Riverbank Morning Mist',
        tempC: 18.5,
        humidity: 82,
        cloudCover: 34,
        windSpeedKmh: 11,
        windDirDeg: 134,
        rainIntensity: 0.0,
        fogDensity: 0.0026,
        wetness: 0.26,
        isStormy: false,
        isFoggy: true,
        durationSec: 52,
      },
      {
        label: 'Warm Sunbreaks',
        tempC: 24.0,
        humidity: 62,
        cloudCover: 22,
        windSpeedKmh: 15,
        windDirDeg: 148,
        rainIntensity: 0.0,
        fogDensity: 0.00105,
        wetness: 0.06,
        isStormy: false,
        isFoggy: false,
        durationSec: 64,
      },
      {
        label: 'Light Warm Shower',
        tempC: 21.0,
        humidity: 86,
        cloudCover: 74,
        windSpeedKmh: 20,
        windDirDeg: 122,
        rainIntensity: 0.45,
        fogDensity: 0.0020,
        wetness: 0.78,
        isStormy: false,
        isFoggy: false,
        durationSec: 44,
      },
      {
        label: 'Warm Horizon Dusk',
        tempC: 20.0,
        humidity: 70,
        cloudCover: 30,
        windSpeedKmh: 12,
        windDirDeg: 112,
        rainIntensity: 0.0,
        fogDensity: 0.00145,
        wetness: 0.18,
        isStormy: false,
        isFoggy: false,
        durationSec: 44,
      },
    ],
  },
  summer: {
    id: 'summer',
    name: 'Mesozoic Greenhouse Sun',
    shortName: 'Warm Sunbreaks',
    tempRangeLabel: '23–30°C',
    windRangeLabel: '10–26 km/h',
    summary:
      'Bright greenhouse sunbreaks across continental basins punctuated by brief afternoon convection showers and amber dusk skies.',
    particleKind: 'leaves',
    riverLevelOffset: 0.0,
    waterClarity: 0.84,
    phases: [
      {
        label: 'Warm Sunbreaks',
        tempC: 28.0,
        humidity: 56,
        cloudCover: 18,
        windSpeedKmh: 12,
        windDirDeg: 144,
        rainIntensity: 0.0,
        fogDensity: 0.00092,
        wetness: 0.04,
        isStormy: false,
        isFoggy: false,
        durationSec: 64,
      },
      {
        label: 'Warm Horizon Dusk',
        tempC: 25.0,
        humidity: 62,
        cloudCover: 28,
        windSpeedKmh: 14,
        windDirDeg: 110,
        rainIntensity: 0.0,
        fogDensity: 0.00135,
        wetness: 0.08,
        isStormy: false,
        isFoggy: false,
        durationSec: 48,
      },
      {
        label: 'Afternoon Convection Shower',
        tempC: 23.0,
        humidity: 86,
        cloudCover: 80,
        windSpeedKmh: 24,
        windDirDeg: 158,
        rainIntensity: 0.58,
        fogDensity: 0.0022,
        wetness: 0.82,
        isStormy: false,
        isFoggy: false,
        durationSec: 44,
      },
    ],
  },
  monsoon: {
    id: 'monsoon',
    name: 'Continental Storm & Convection Squalls',
    shortName: 'Passing Squall',
    tempRangeLabel: '19–24°C',
    windRangeLabel: '18–36 km/h',
    summary:
      'Warm convective rain showers and passing continental squalls replenishing inland floodplains and rivers.',
    particleKind: 'leaves',
    riverLevelOffset: 0.16,
    waterClarity: 0.60,
    phases: [
      {
        label: 'Afternoon Convection Shower',
        tempC: 22.0,
        humidity: 88,
        cloudCover: 82,
        windSpeedKmh: 24,
        windDirDeg: 146,
        rainIntensity: 0.56,
        fogDensity: 0.0024,
        wetness: 0.82,
        isStormy: false,
        isFoggy: false,
        durationSec: 48,
      },
      {
        label: 'Passing Cretaceous Squall',
        tempC: 19.5,
        humidity: 93,
        cloudCover: 92,
        windSpeedKmh: 34,
        windDirDeg: 162,
        rainIntensity: 0.82,
        fogDensity: 0.0031,
        wetness: 0.94,
        isStormy: true,
        isFoggy: false,
        durationSec: 46,
      },
      {
        label: 'Warm Sunbreaks',
        tempC: 23.0,
        humidity: 72,
        cloudCover: 38,
        windSpeedKmh: 15,
        windDirDeg: 130,
        rainIntensity: 0.04,
        fogDensity: 0.0016,
        wetness: 0.40,
        isStormy: false,
        isFoggy: false,
        durationSec: 48,
      },
    ],
  },
  cool_wet: {
    id: 'cool_wet',
    name: 'Cool High-Latitude Season',
    shortName: 'Cool Season',
    tempRangeLabel: '4–12°C',
    windRangeLabel: '14–30 km/h',
    summary:
      'Crisp cool air, drifting morning fog along northern and high-latitude basins, and calm overcast breaks.',
    particleKind: 'leaves',
    riverLevelOffset: 0.08,
    waterClarity: 0.78,
    phases: [
      {
        label: 'Cool Morning Fog',
        tempC: 6.5,
        humidity: 90,
        cloudCover: 82,
        windSpeedKmh: 15,
        windDirDeg: 158,
        rainIntensity: 0.0,
        fogDensity: 0.0042,
        wetness: 0.48,
        isStormy: false,
        isFoggy: true,
        durationSec: 56,
      },
      {
        label: 'Crisp Overcast Break',
        tempC: 10.5,
        humidity: 74,
        cloudCover: 56,
        windSpeedKmh: 18,
        windDirDeg: 136,
        rainIntensity: 0.0,
        fogDensity: 0.0022,
        wetness: 0.24,
        isStormy: false,
        isFoggy: false,
        durationSec: 58,
      },
    ],
  },
};

type WeatherClimateProfile =
  | 'default'
  | 'ice_age'
  | 'desert_canyons'
  | 'desert_oasis'
  | 'australia_er'
  | 'continental_er'
  | 'permian_arid';

function resolveWeatherClimateProfile(region: ReturnType<typeof getActiveRegion>, worldX: number, worldZ: number): WeatherClimateProfile {
  const spec = getEraWorldSpec(region);
  if (spec.climate.snowEnabled) return 'ice_age';
  if (region === 'suncarved_canyons') return 'desert_canyons';
  if (region === 'eromanga_winton') {
    const sec = getUnifiedCretaceousSectorAt(worldX, worldZ);
    if (sec && DESERT_OASIS_SECTOR_IDS.has(sec.id)) {
      return 'desert_oasis';
    }
    const continent = classifyUnifiedContinentRegion(worldX, worldZ);
    return continent === 'australia_png' ? 'australia_er' : 'continental_er';
  }
  if (
    region === 'cutler_permian' ||
    region === 'kem_kem' ||
    region === 'chinle_painted_desert' ||
    region === 'morrison_split_mountain' ||
    region === 'pisco_coast'
  ) {
    return 'permian_arid';
  }
  return 'default';
}

let _activeWeatherWorldX = 0;
let _activeWeatherWorldZ = 0;

export function getRegionSeasons(worldX = _activeWeatherWorldX, worldZ = _activeWeatherWorldZ): Record<PaleoSeasonId, PaleoSeasonSpec> {
  const region = getActiveRegion();
  const profile = resolveWeatherClimateProfile(region, worldX, worldZ);
  if (profile === 'ice_age') return ICE_AGE_SEASONS;
  if (profile === 'desert_canyons') return DESERT_CANYONS_SEASONS;
  if (profile === 'desert_oasis') return DESERT_OASIS_SEASONS;
  if (profile === 'australia_er') return EROMANGA_SEASONS;
  if (profile === 'continental_er') return CONTINENTAL_CRETACEOUS_SEASONS;
  if (profile === 'permian_arid') return PERMIAN_SEASONS;
  return PALEO_SEASONS;
}

/**
 * PaleoWeatherDirector.ts
 * Scientifically accurate paleoclimate engine:
 * - Lost Basin (75 Ma Late Cretaceous): warm coastal plain bordering Bearpaw Sea.
 * - Cutler Red-Beds (~299–272 Ma Early Permian): semi-arid Pangaean monsoonal desert (26–37°C days,
 *   red-dust squalls, flash-rainstorms flooding Lime Creek Wash, crisp 10–15°C starry desert nights).
 * - Wally's Beach (~13–11 ka Pleistocene Ice Age): crisp cold sunny days (-8°C to +2°C),
 *   katabatic whiteout snow blizzards (-14°C to -8°C), and shimmering Aurora Borealis nights.
 */
class PaleoWeatherDirectorService {
  private climateSource: ClimateSourceMode = 'paleo';
  private activeSeason: PaleoSeasonId = 'spring';
  private phaseIndex = 0;
  private phaseTimer = 0;
  private simTime = 0;

  // Smoothly damped continuous atmospheric values
  private curTempC = 21.5;
  private curHumidity = 76;
  private curCloudCover = 32;
  private curBaseWindKmh = 15;
  private curWindDirDeg = 148;
  private curRainIntensity = 0.0;
  private curSnowIntensity = 0.0;
  private curSnowCoverage = 0.0;
  private curFogDensity = 0.0016;
  private curWetness = 0.22;
  private curRiverOffset = 0.04;
  private curWaterClarity = 0.72;

  // Lightning flash state for monsoon & dry-season storms
  private lightningFlash = 0;
  private nextLightningIn = 7.0;

  // Paleo Earth Globe geological atmosphere/temperature sync override
  private geoTempOffsetC = 0;
  private geoFogTintHex: number | null = null;
  private geoSunWarmthHex: number | null = null;
  private geoAtmosphereLabel: string | null = null;
  private activeWorldX = 0;
  private activeWorldZ = 0;
  private lastClimateProfile: WeatherClimateProfile = 'default';

  public currentWeather: WeatherData = this.buildSnapshot(15);

  private listeners: Set<() => void> = new Set();

  public setActiveCoords(worldX: number, worldZ: number): void {
    const prevProfile = resolveWeatherClimateProfile(getActiveRegion(), this.activeWorldX, this.activeWorldZ);
    this.activeWorldX = worldX;
    this.activeWorldZ = worldZ;
    _activeWeatherWorldX = worldX;
    _activeWeatherWorldZ = worldZ;
    const nextProfile = resolveWeatherClimateProfile(getActiveRegion(), worldX, worldZ);
    this.lastClimateProfile = nextProfile;
    if (prevProfile !== nextProfile) {
      const seasonSpec = getRegionSeasons(worldX, worldZ)[this.activeSeason];
      this.phaseIndex = this.phaseIndex % seasonSpec.phases.length;
      const p = seasonSpec.phases[this.phaseIndex];
      this.curTempC = p.tempC;
      this.curHumidity = p.humidity;
      this.curCloudCover = p.cloudCover;
      this.curBaseWindKmh = p.windSpeedKmh;
      this.curWindDirDeg = p.windDirDeg;
      this.curRainIntensity = p.rainIntensity;
      this.curSnowIntensity = p.snowIntensity ?? 0;
      this.curSnowCoverage = p.snowCoverage ?? 0;
      this.curFogDensity = p.fogDensity;
      this.curWetness = p.wetness;
      this.curRiverOffset = seasonSpec.riverLevelOffset;
      this.curWaterClarity = seasonSpec.waterClarity;
      this.currentWeather = this.buildSnapshot(this.curBaseWindKmh);
      this.listeners.forEach((cb) => cb());
    }
  }

  public setGeologicalClimateOverride(opts: {
    targetTempC: number;
    fogTintHex: number;
    sunWarmthHex: number;
    label: string;
  }): void {
    const spec = getEraWorldSpec(getActiveRegion());
    this.geoTempOffsetC = THREE.MathUtils.clamp(opts.targetTempC - spec.climate.baseTempC, -12, 12);
    this.geoFogTintHex = opts.fogTintHex;
    this.geoSunWarmthHex = opts.sunWarmthHex;
    this.geoAtmosphereLabel = opts.label;
    this.curTempC = THREE.MathUtils.lerp(this.curTempC, spec.climate.baseTempC + this.geoTempOffsetC, 0.75);
    this.currentWeather = this.buildSnapshot(this.curBaseWindKmh);
    this.listeners.forEach((cb) => cb());
  }

  public clearGeologicalClimateOverride(): void {
    this.geoTempOffsetC = 0;
    this.geoFogTintHex = null;
    this.geoSunWarmthHex = null;
    this.geoAtmosphereLabel = null;
    this.listeners.forEach((cb) => cb());
  }

  public getGeologicalAtmosphereTint(): {
    fogTintHex: number | null;
    sunWarmthHex: number | null;
    label: string | null;
    tempOffsetC: number;
  } {
    return {
      fogTintHex: this.geoFogTintHex,
      sunWarmthHex: this.geoSunWarmthHex,
      label: this.geoAtmosphereLabel,
      tempOffsetC: this.geoTempOffsetC,
    };
  }

  public getClimateSource(): ClimateSourceMode {
    return this.climateSource;
  }

  public setClimateSource(source: ClimateSourceMode): void {
    if (this.climateSource === source) return;
    this.climateSource = source;
    if (source === 'live_modern') {
      const spec = getEraWorldSpec(getActiveRegion());
      RealWeatherService.updateWeatherForGPS(spec.originLat, spec.originLon);
    }
    this.listeners.forEach((cb) => cb());
  }

  public getSeason(): PaleoSeasonId {
    return this.activeSeason;
  }

  public setSeason(season: PaleoSeasonId): void {
    const changed = this.activeSeason !== season;
    this.activeSeason = season;
    this.climateSource = 'paleo';
    this.phaseIndex = 0;
    this.phaseTimer = 0;

    // Immediately pull targets cleanly halfway so switching in Settings gives instant visual feedback
    // while still retaining silky transition smoothing!
    const spec = getRegionSeasons(this.activeWorldX, this.activeWorldZ)[season];
    const p = spec.phases[0];
    this.curTempC = THREE.MathUtils.lerp(this.curTempC, p.tempC, 0.72);
    this.curHumidity = THREE.MathUtils.lerp(this.curHumidity, p.humidity, 0.72);
    this.curCloudCover = THREE.MathUtils.lerp(this.curCloudCover, p.cloudCover, 0.72);
    this.curBaseWindKmh = THREE.MathUtils.lerp(this.curBaseWindKmh, p.windSpeedKmh, 0.72);
    this.curWindDirDeg = p.windDirDeg;
    this.curRainIntensity = THREE.MathUtils.lerp(this.curRainIntensity, p.rainIntensity, 0.75);
    this.curSnowIntensity = THREE.MathUtils.lerp(this.curSnowIntensity, p.snowIntensity ?? 0, 0.78);
    this.curSnowCoverage = THREE.MathUtils.lerp(this.curSnowCoverage, p.snowCoverage ?? 0, 0.75);
    this.curFogDensity = THREE.MathUtils.lerp(this.curFogDensity, p.fogDensity, 0.75);
    this.curWetness = THREE.MathUtils.lerp(this.curWetness, p.wetness, 0.75);
    this.curRiverOffset = THREE.MathUtils.lerp(this.curRiverOffset, spec.riverLevelOffset, 0.65);
    this.curWaterClarity = THREE.MathUtils.lerp(this.curWaterClarity, spec.waterClarity, 0.65);
    this.nextLightningIn = p.isStormy ? 2.8 : 9.0;
    this.currentWeather = this.buildSnapshot(this.curBaseWindKmh);

    if (changed) {
      this.listeners.forEach((cb) => cb());
    }
  }

  /**
   * Immediately snap climate state when flying into a new expedition region
   */
  public syncForRegionChange(worldX = 0, worldZ = 0): void {
    this.activeWorldX = worldX;
    this.activeWorldZ = worldZ;
    _activeWeatherWorldX = worldX;
    _activeWeatherWorldZ = worldZ;
    this.lastClimateProfile = resolveWeatherClimateProfile(getActiveRegion(), worldX, worldZ);
    const spec = getRegionSeasons(worldX, worldZ)[this.activeSeason];
    const p = spec.phases[0];
    this.phaseIndex = 0;
    this.phaseTimer = 0;
    // Clear stale geological overrides when warping cleanly to a new region's native climate
    this.geoTempOffsetC = 0;
    this.geoFogTintHex = null;
    this.geoSunWarmthHex = null;
    this.geoAtmosphereLabel = null;
    this.curTempC = p.tempC;
    this.curHumidity = p.humidity;
    this.curCloudCover = p.cloudCover;
    this.curBaseWindKmh = p.windSpeedKmh;
    this.curWindDirDeg = p.windDirDeg;
    this.curRainIntensity = p.rainIntensity;
    this.curSnowIntensity = p.snowIntensity ?? 0;
    this.curSnowCoverage = p.snowCoverage ?? 0;
    this.curFogDensity = p.fogDensity;
    this.curWetness = p.wetness;
    this.curRiverOffset = spec.riverLevelOffset;
    this.curWaterClarity = spec.waterClarity;
    this.currentWeather = this.buildSnapshot(this.curBaseWindKmh);
    this.listeners.forEach((cb) => cb());
  }

  /**
   * Manually step to the next weather phase within the active season (optional convenience)
   */
  public advanceWeatherPhase(): void {
    const phases = getRegionSeasons(this.activeWorldX, this.activeWorldZ)[this.activeSeason].phases;
    this.phaseIndex = (this.phaseIndex + 1) % phases.length;
    this.phaseTimer = 0;
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Advance the active climate simulation and return the unified WeatherData snapshot
   */
  public update(delta: number, worldX?: number, worldZ?: number): WeatherData {
    const dt = Math.min(delta, 0.05);
    this.simTime += dt;
    if (typeof worldX === 'number' && typeof worldZ === 'number') {
      this.activeWorldX = worldX;
      this.activeWorldZ = worldZ;
      _activeWeatherWorldX = worldX;
      _activeWeatherWorldZ = worldZ;
    }
    const region = getActiveRegion();
    const spec = getEraWorldSpec(region);
    const profile = resolveWeatherClimateProfile(region, this.activeWorldX, this.activeWorldZ);
    if (profile !== this.lastClimateProfile) {
      this.lastClimateProfile = profile;
      const newSeasons = getRegionSeasons(this.activeWorldX, this.activeWorldZ);
      const newSpec = newSeasons[this.activeSeason];
      this.phaseIndex = this.phaseIndex % newSpec.phases.length;
      const np = newSpec.phases[this.phaseIndex];
      this.curTempC = THREE.MathUtils.lerp(this.curTempC, np.tempC, 0.65);
      this.curHumidity = np.humidity;
      this.curCloudCover = np.cloudCover;
      this.curRainIntensity = np.rainIntensity;
      this.curFogDensity = np.fogDensity;
      this.curWetness = np.wetness;
    }

    const isIceAge = profile === 'ice_age';
    const isZeroRainDesert = profile === 'desert_canyons';
    const isDesertOasis = profile === 'desert_oasis';
    const isAridHot = isZeroRainDesert || isDesertOasis || profile === 'permian_arid';

    if (this.climateSource === 'live_modern' && !isZeroRainDesert) {
      const live = RealWeatherService.currentWeather;
      // Add subtle live wind gusts & storm lightning when live modern mode is chosen
      const gustWave = Math.sin(this.simTime * 0.42) * 0.14 + Math.sin(this.simTime * 1.15) * 0.08;
      const gustSpeed = Math.max(2, Math.round(live.windSpeedKmh * (1.0 + gustWave)));

      if (live.isStormy) {
        this.nextLightningIn -= dt;
        if (this.nextLightningIn <= 0) {
          this.lightningFlash = 0.95;
          this.nextLightningIn = 6.0 + Math.random() * 10.0;
        }
      }
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 4.5);

      const rainIntensity = live.isStormy ? 0.92 : live.isRaining ? 0.55 : 0.0;
      const fogDensity = live.isFoggy
        ? 0.0054
        : live.isStormy
          ? 0.0026
          : live.isRaining || live.isSnowing
            ? 0.002
            : 0.0011;

      this.currentWeather = {
        ...live,
        windSpeedKmh: gustSpeed,
        climateSource: 'live_modern',
        seasonLabel: `Modern ${spec.shortName} (Open-Meteo)`,
        rainIntensity,
        wetness: live.isRaining || live.isStormy ? 0.95 : 0.0,
        fogDensity,
        lightningFlash: this.lightningFlash,
        riverLevelOffset: 0.0,
        waterClarity: isIceAge
          ? 0.82
          : isAridHot
            ? 0.65
            : region === 'solnhofen_lagoons'
              ? 0.90
              : 0.74,
        ambientParticleKind: isIceAge
          ? live.isSnowing || live.temperatureC <= 1
            ? 'snow'
            : 'dust'
          : isAridHot
            ? 'dust'
            : live.temperatureC > 18
              ? 'spores'
              : 'leaves',
      };
      return this.currentWeather;
    }

    // Active regional paleoclimate
    const seasonSpec = getRegionSeasons(this.activeWorldX, this.activeWorldZ)[this.activeSeason];
    this.phaseIndex = this.phaseIndex % seasonSpec.phases.length;
    const phase = seasonSpec.phases[this.phaseIndex];

    this.phaseTimer += dt;
    if (this.phaseTimer >= phase.durationSec) {
      this.phaseTimer = 0;
      this.phaseIndex = (this.phaseIndex + 1) % seasonSpec.phases.length;
    }

    const target = seasonSpec.phases[this.phaseIndex];
    const smoothLambda = 0.42; // Smooth multi-second atmospheric transitions

    // Diurnal temperature drop on clear desert or sub-zero Ice Age nights
    let targetTempC = target.tempC;
    const hour = WorldCalendar.getTimeOfDayHours();
    const nightFactor =
      hour >= 19.5 || hour <= 5.5
        ? 1.0
        : hour > 5.5 && hour < 9.5
          ? 1.0 - (hour - 5.5) / 4.0
          : hour > 16.5 && hour < 19.5
            ? (hour - 16.5) / 3.0
            : 0.0;

    if (isAridHot) {
      const desertNightTemp = isDesertOasis
        ? this.activeSeason === 'cool_wet'
          ? 13.5
          : 16.5
        : this.activeSeason === 'cool_wet'
          ? 10.5
          : this.activeSeason === 'monsoon'
            ? 14.5
            : 12.2;
      targetTempC = THREE.MathUtils.lerp(target.tempC, desertNightTemp, nightFactor * 0.92);
    } else if (isIceAge) {
      // Clear starry Ice Age nights radiate heat sharply (-4°C colder under Aurora skies)
      const radiativeDrop = target.cloudCover < 40 ? 4.5 : 1.8;
      targetTempC = target.tempC - radiativeDrop * nightFactor;
    } else if (region === 'eromanga_winton') {
      const nightDrop = this.activeSeason === 'cool_wet' ? 1.2 : 3.2;
      targetTempC = Math.max(this.activeSeason === 'cool_wet' ? 1.0 : 5.0, target.tempC - nightDrop * nightFactor);
    } else {
      const mildSwing = spec.climate.tempSwingC * 0.5;
      targetTempC = THREE.MathUtils.lerp(spec.climate.baseTempC, target.tempC, 0.6) - mildSwing * nightFactor;
    }

    targetTempC += this.geoTempOffsetC;

    const effectiveFogTarget =
      profile === 'australia_er' &&
      hour >= 5.5 &&
      hour <= 8.5 &&
      target.rainIntensity < 0.35
        ? Math.max(target.fogDensity, 0.0037)
        : profile === 'desert_oasis' &&
            hour >= 5.5 &&
            hour <= 8.5 &&
            target.rainIntensity < 0.25
          ? Math.max(target.fogDensity, 0.0017)
          : target.fogDensity;

    this.curTempC = THREE.MathUtils.damp(this.curTempC, targetTempC, smoothLambda, dt);
    this.curHumidity = THREE.MathUtils.damp(this.curHumidity, target.humidity, smoothLambda, dt);
    this.curCloudCover = THREE.MathUtils.damp(this.curCloudCover, target.cloudCover, smoothLambda * 1.1, dt);
    this.curBaseWindKmh = THREE.MathUtils.damp(this.curBaseWindKmh, target.windSpeedKmh, smoothLambda * 1.2, dt);
    this.curRainIntensity = THREE.MathUtils.damp(this.curRainIntensity, target.rainIntensity, smoothLambda * 1.25, dt);
    this.curSnowIntensity = THREE.MathUtils.damp(this.curSnowIntensity, target.snowIntensity ?? 0, smoothLambda * 1.2, dt);
    this.curSnowCoverage = THREE.MathUtils.damp(this.curSnowCoverage, target.snowCoverage ?? 0, smoothLambda * 0.65, dt);
    this.curFogDensity = THREE.MathUtils.damp(this.curFogDensity, effectiveFogTarget, smoothLambda * 1.0, dt);
    this.curWetness = THREE.MathUtils.damp(this.curWetness, target.wetness, smoothLambda * 0.9, dt);
    this.curRiverOffset = THREE.MathUtils.damp(this.curRiverOffset, seasonSpec.riverLevelOffset, 0.35, dt);
    this.curWaterClarity = THREE.MathUtils.damp(this.curWaterClarity, seasonSpec.waterClarity, 0.35, dt);

    // Smooth shortest-angle wind direction shift with slow meandering breeze
    const dirDiff = ((target.windDirDeg - this.curWindDirDeg + 540) % 360) - 180;
    this.curWindDirDeg = (this.curWindDirDeg + dirDiff * Math.min(1, dt * 0.35) + 360) % 360;

    // Organic multi-frequency gust envelope (stronger gusts during Blizzards / Monsoon / Dust-Squalls)
    const gustAmp = target.isStormy ? 0.28 : this.activeSeason === 'monsoon' ? 0.22 : isAridHot || isIceAge ? 0.18 : 0.14;
    const gustWave =
      Math.sin(this.simTime * 0.37) * 0.52 +
      Math.sin(this.simTime * 0.89 + 1.4) * 0.33 +
      Math.sin(this.simTime * 1.73 + 2.7) * 0.15;
    const liveWindKmh = THREE.MathUtils.clamp(
      this.curBaseWindKmh * (1.0 + gustWave * gustAmp),
      6.0,
      62.0
    );

    // Lightning flashes & distant thunder during Monsoon storms, Winton Convection Rainbursts & Dry Squalls
    const allowStormThunder =
      !isIceAge &&
      !isDesertOasis &&
      (target.isStormy ||
        this.curRainIntensity > 0.72 ||
        (profile === 'australia_er' && this.curRainIntensity > 0.42));
    if (allowStormThunder) {
      this.nextLightningIn -= dt;
      if (this.nextLightningIn <= 0) {
        this.lightningFlash = 0.85 + Math.random() * 0.25;
        this.nextLightningIn =
          this.activeSeason === 'monsoon' ? 4.5 + Math.random() * 7.5 : 7.5 + Math.random() * 11.0;
      }
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 5.2);

    this.currentWeather = this.buildSnapshot(liveWindKmh);
    return this.currentWeather;
  }

  private buildSnapshot(liveWindKmh: number): WeatherData {
    const region = getActiveRegion();
    const profile = resolveWeatherClimateProfile(region, this.activeWorldX, this.activeWorldZ);
    const isIceAge = profile === 'ice_age';
    const isZeroRainDesert = profile === 'desert_canyons';
    const isDesertOasis = profile === 'desert_oasis';
    const isAridNight = isZeroRainDesert || isDesertOasis || profile === 'permian_arid';
    const seasonSpec = getRegionSeasons(this.activeWorldX, this.activeWorldZ)[this.activeSeason];
    const phase = seasonSpec.phases[this.phaseIndex % seasonSpec.phases.length];
    const isRaining = !isIceAge && !isZeroRainDesert && this.curRainIntensity > 0.1;
    const isSnowing = isIceAge && this.curSnowIntensity > 0.08;
    const hour = WorldCalendar.getTimeOfDayHours();
    const isNightWindow = hour >= 19.8 || hour < 5.4;
    const isStarryDesertNight = isAridNight && isNightWindow && this.curCloudCover < 42 && !isRaining;
    const isAuroraNight = isIceAge && isNightWindow && this.curCloudCover < 55 && !isSnowing;

    const isWintonMorningMist =
      profile === 'australia_er' &&
      !phase.isStormy &&
      this.curRainIntensity < 0.25 &&
      hour >= 5.5 &&
      hour <= 8.5;
    const isWhitsundayAshDusk =
      profile === 'australia_er' &&
      !phase.isStormy &&
      this.curRainIntensity < 0.25 &&
      hour >= 17.25 &&
      hour <= 19.25;

    const isOasisMorningMist =
      isDesertOasis &&
      !phase.isStormy &&
      this.curRainIntensity < 0.25 &&
      hour >= 5.5 &&
      hour <= 8.5;
    const isOasisDusk =
      isDesertOasis &&
      !phase.isStormy &&
      this.curRainIntensity < 0.25 &&
      hour >= 17.25 &&
      hour <= 19.25;
    const isContinentalMorningMist =
      profile === 'continental_er' &&
      !phase.isStormy &&
      this.curRainIntensity < 0.25 &&
      hour >= 5.5 &&
      hour <= 8.5;
    const isContinentalDusk =
      profile === 'continental_er' &&
      !phase.isStormy &&
      this.curRainIntensity < 0.25 &&
      hour >= 17.25 &&
      hour <= 19.25;

    const description = isAuroraNight
      ? 'Aurora Borealis Night'
      : isStarryDesertNight
        ? 'Crisp Starry Desert Night'
        : isWintonMorningMist
          ? 'Billabong Morning Mist'
          : isWhitsundayAshDusk
            ? 'Whitsunday Ash-Haze Dusk'
            : isOasisMorningMist
              ? 'Oasis Morning Mist'
              : isOasisDusk
                ? 'Desert Horizon Dusk'
                : isContinentalMorningMist
                  ? 'Riverbank Morning Mist'
                  : isContinentalDusk
                    ? 'Warm Horizon Dusk'
                    : phase.label;

    return {
      temperatureC: Math.round(this.curTempC * 10) / 10,
      relativeHumidity: Math.round(this.curHumidity),
      precipitation: isZeroRainDesert ? 0 : Math.round((isIceAge ? this.curSnowIntensity * 12 : this.curRainIntensity * 14) * 10) / 10,
      rain: isIceAge || isZeroRainDesert ? 0 : Math.round(this.curRainIntensity * 14 * 10) / 10,
      snowfall: isIceAge ? Math.round(this.curSnowIntensity * 12 * 10) / 10 : 0,
      weatherCode: isSnowing
        ? phase.isStormy ? 75 : 71
        : phase.isStormy && !isZeroRainDesert
          ? 95
          : isRaining
            ? 61
            : phase.isFoggy || isWintonMorningMist || isContinentalMorningMist
              ? 45
              : this.curCloudCover > 60
                ? 3
                : 1,
      cloudCover: Math.round(this.curCloudCover),
      windSpeedKmh: Math.round(liveWindKmh),
      windDirectionDeg: Math.round(this.curWindDirDeg),
      conditionDescription: description,
      isRaining,
      isSnowing,
      isFoggy: phase.isFoggy || isWintonMorningMist || isContinentalMorningMist || this.curFogDensity > 0.0032,
      isStormy: isZeroRainDesert ? false : phase.isStormy,
      snowCoverage: isIceAge ? this.curSnowCoverage : 0,
      frostAmount: isIceAge
        ? THREE.MathUtils.clamp(0.18 + this.curSnowCoverage * 0.2, 0.15, 0.35)
        : profile === 'australia_er' && this.curTempC <= 7.5
          ? THREE.MathUtils.clamp(0.20 + (7.5 - this.curTempC) * 0.04, 0.16, 0.42)
          : 0,
      lastUpdated: Date.now(),
      isLive: false,
      climateSource: 'paleo',
      seasonId: this.activeSeason,
      seasonLabel: seasonSpec.shortName,
      rainIntensity: isIceAge || isZeroRainDesert ? 0 : this.curRainIntensity,
      wetness: isZeroRainDesert ? 0 : this.curWetness,
      fogDensity: this.curFogDensity,
      lightningFlash: isZeroRainDesert ? 0 : this.lightningFlash,
      riverLevelOffset: this.curRiverOffset,
      waterClarity: this.curWaterClarity,
      ambientParticleKind: isSnowing ? 'snow' : seasonSpec.particleKind,
    };
  }
}

export interface WintonWeatherFishingInfo {
  isMorningMist: boolean;
  isRainburstOrSquall: boolean;
  isWhitsundayAshDusk: boolean;
  fishingBiteMultiplier: number;
}

export function getWintonWeatherFishingInfo(
  region: string,
  weather: WeatherData,
  hourOfDay: number
): WintonWeatherFishingInfo {
  const desc = (weather.conditionDescription || '').toLowerCase();
  const isWinton = region === 'eromanga_winton';
  const isRainburstOrSquall =
    weather.isRaining ||
    weather.isStormy ||
    (weather.rainIntensity ?? 0) >= 0.22 ||
    desc.includes('rainburst') ||
    desc.includes('squall');
  const isMorningMist =
    isWinton &&
    !isRainburstOrSquall &&
    ((hourOfDay >= 5.5 && hourOfDay <= 8.5) ||
      desc.includes('billabong morning mist') ||
      desc.includes('oasis morning mist') ||
      desc.includes('riverbank morning mist'));
  const isWhitsundayAshDusk =
    isWinton &&
    !isRainburstOrSquall &&
    desc.includes('whitsunday ash-haze');
  const fishingBiteMultiplier = (isRainburstOrSquall ? 1.40 : 1.0) * (isMorningMist ? 1.25 : 1.0);
  return {
    isMorningMist,
    isRainburstOrSquall,
    isWhitsundayAshDusk,
    fishingBiteMultiplier,
  };
}

export const PaleoWeatherDirector = new PaleoWeatherDirectorService();
