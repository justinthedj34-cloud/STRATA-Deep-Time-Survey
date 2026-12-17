/**
 * RealWeatherService.ts
 * Real-world live weather streaming for Drumheller, Alberta via Open-Meteo API.
 * Drives 3D wind vectors, cloud cover, sky turbidity, canyon fog, rain streaks,
 * subtle plateau frost/snow dusting (NEVER whiteout on clear cold days), and wet surface roughness.
 */

import { getActiveRegion, EXPEDITION_REGIONS } from './PermianCutlerBiome';

export type AmbientParticleKind = 'spores' | 'dust' | 'leaves' | 'snow';
export type ClimateSourceMode = 'paleo' | 'live_modern';

export interface WeatherData {
  temperatureC: number;
  relativeHumidity: number;
  precipitation: number;
  rain: number;
  snowfall: number;
  weatherCode: number;
  cloudCover: number;
  windSpeedKmh: number;
  windDirectionDeg: number;
  conditionDescription: string;
  isRaining: boolean;
  isSnowing: boolean;
  isFoggy: boolean;
  isStormy: boolean;
  snowCoverage: number; // 0.0 to 1.0 (ONLY > 0 when actual snowfall > 0.2)
  frostAmount: number;  // 0.0 to 0.35 (gentle flat-ground frost patches when temp <= 0)
  lastUpdated: number;
  isLive: boolean;
  // Enhanced Late Cretaceous Paleoclimate & Physical Atmosphere telemetry
  climateSource?: ClimateSourceMode;
  seasonId?: 'spring' | 'summer' | 'monsoon' | 'cool_wet';
  seasonLabel?: string;
  rainIntensity?: number;       // 0.0 to 1.0 continuous rain density
  wetness?: number;             // 0.0 to 1.0 surface & dinosaur hide glossy sheen
  fogDensity?: number;          // 0.0009 to 0.0075 atmospheric canyon fog
  lightningFlash?: number;      // 0.0 to 1.0 active lightning burst
  riverLevelOffset?: number;    // -0.2m (summer dry) to +0.38m (monsoon flood)
  waterClarity?: number;        // 0.0 (silty flood) to 1.0 (crisp summer clarity)
  ambientParticleKind?: AmbientParticleKind;
}

export type ManualWeatherPreset = 'live' | 'clear' | 'rain' | 'snow' | 'fog' | 'storm';

class RealWeatherServiceManager {
  private cache: Map<string, WeatherData> = new Map();
  private lastFetchLat = 0;
  private lastFetchLon = 0;
  private lastFetchTime = 0;
  private currentMode: ManualWeatherPreset = 'live';

  public currentWeather: WeatherData = {
    temperatureC: 16.5,
    relativeHumidity: 44,
    precipitation: 0,
    rain: 0,
    snowfall: 0,
    weatherCode: 1,
    cloudCover: 18,
    windSpeedKmh: 14,
    windDirectionDeg: 270,
    conditionDescription: 'Mainly Sunny (Drumheller Badlands)',
    isRaining: false,
    isSnowing: false,
    isFoggy: false,
    isStormy: false,
    snowCoverage: 0,
    frostAmount: 0,
    lastUpdated: Date.now(),
    isLive: false,
  };

  /**
   * Fetch live weather from Open-Meteo API for current player GPS
   */
  public async updateWeatherForGPS(lat: number, lon: number): Promise<WeatherData> {
    if (this.currentMode !== 'live') {
      return this.currentWeather;
    }

    const gridKey = `${lat.toFixed(2)}_${lon.toFixed(2)}`;
    const now = Date.now();

    if (this.cache.has(gridKey)) {
      const cached = this.cache.get(gridKey)!;
      if (now - cached.lastUpdated < 10 * 60 * 1000) {
        this.currentWeather = cached;
        return cached;
      }
    }

    const distMeters = Math.hypot((lat - this.lastFetchLat) * 111000, (lon - this.lastFetchLon) * 70000);
    if (now - this.lastFetchTime < 30000 && distMeters < 1500 && this.currentWeather.isLive) {
      return this.currentWeather;
    }

    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&current=temperature_2m,relative_humidity_2m,precipitation,rain,snowfall,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Weather fetch failed: ${res.status}`);

      const data = await res.json();
      const current = data.current;

      const code = current.weather_code ?? 0;
      const tempC = current.temperature_2m ?? 12;
      const snowfall = current.snowfall ?? 0;
      const rain = current.rain ?? 0;

      const isRaining = rain > 0.1 || (code >= 51 && code <= 67) || (code >= 80 && code <= 82);
      // NEVER trigger whiteout snow just because temperature <= 0°C! Require actual snowfall > 0.2 or active snow WMO code.
      const isSnowing = snowfall > 0.2 || (code >= 71 && code <= 77) || (code >= 85 && code <= 86);
      const isFoggy = code === 45 || code === 48;
      const isStormy = code >= 95 && code <= 99;

      // Snow dusting ONLY when actual snowfall is active — ZERO frost washout on dry sunny cold days!
      const snowCoverage = isSnowing ? Math.min(0.82, 0.35 + snowfall * 0.2) : 0.0;
      const frostAmount = isSnowing ? 0.18 : 0.0;

      const weather: WeatherData = {
        temperatureC: Math.round(tempC * 10) / 10,
        relativeHumidity: current.relative_humidity_2m ?? 50,
        precipitation: current.precipitation ?? 0,
        rain,
        snowfall,
        weatherCode: code,
        cloudCover: current.cloud_cover ?? 20,
        windSpeedKmh: Math.round(current.wind_speed_10m ?? 12),
        windDirectionDeg: current.wind_direction_10m ?? 270,
        conditionDescription: this.getWMODescription(code, tempC),
        isRaining,
        isSnowing,
        isFoggy,
        isStormy,
        snowCoverage,
        frostAmount,
        lastUpdated: now,
        isLive: true,
      };

      this.cache.set(gridKey, weather);
      this.lastFetchLat = lat;
      this.lastFetchLon = lon;
      this.lastFetchTime = now;
      this.currentWeather = weather;
      return weather;
    } catch {
      return this.currentWeather;
    }
  }

  /**
   * Set manual weather override for preview testing in Settings
   */
  public setManualPreset(preset: ManualWeatherPreset) {
    this.currentMode = preset;
    if (preset === 'live') {
      const origin = EXPEDITION_REGIONS[getActiveRegion()];
      this.updateWeatherForGPS(origin.originLat, origin.originLon);
      return;
    }

    const base = { ...this.currentWeather, isLive: false, lastUpdated: Date.now() };

    switch (preset) {
      case 'clear':
        this.currentWeather = {
          ...base,
          temperatureC: 21.0,
          cloudCover: 12,
          windSpeedKmh: 12,
          windDirectionDeg: 260,
          isRaining: false,
          isSnowing: false,
          isFoggy: false,
          isStormy: false,
          snowCoverage: 0,
          frostAmount: 0,
          conditionDescription: 'Crisp Badlands Sun',
        };
        break;
      case 'rain':
        this.currentWeather = {
          ...base,
          temperatureC: 14.5,
          cloudCover: 85,
          windSpeedKmh: 24,
          windDirectionDeg: 310,
          isRaining: true,
          isSnowing: false,
          isFoggy: false,
          isStormy: false,
          snowCoverage: 0,
          frostAmount: 0,
          precipitation: 4.2,
          rain: 4.2,
          conditionDescription: 'Valley Rain & Wet Sheen',
        };
        break;
      case 'snow':
        this.currentWeather = {
          ...base,
          temperatureC: -4.0,
          cloudCover: 78,
          windSpeedKmh: 18,
          windDirectionDeg: 340,
          isRaining: false,
          isSnowing: true,
          isFoggy: false,
          isStormy: false,
          snowCoverage: 0.72,
          frostAmount: 0.25,
          snowfall: 3.5,
          conditionDescription: 'Prairie Snow Dusting',
        };
        break;
      case 'fog':
        this.currentWeather = {
          ...base,
          temperatureC: 11.0,
          cloudCover: 75,
          windSpeedKmh: 6,
          windDirectionDeg: 180,
          isRaining: false,
          isSnowing: false,
          isFoggy: true,
          isStormy: false,
          snowCoverage: 0,
          frostAmount: 0,
          conditionDescription: 'Canyon Valley Mist',
        };
        break;
      case 'storm':
        this.currentWeather = {
          ...base,
          temperatureC: 16.0,
          cloudCover: 98,
          windSpeedKmh: 42,
          windDirectionDeg: 280,
          isRaining: true,
          isSnowing: false,
          isFoggy: false,
          isStormy: true,
          snowCoverage: 0,
          frostAmount: 0,
          precipitation: 12.0,
          conditionDescription: 'Severe Badlands Thunderstorm',
        };
        break;
    }
  }

  public getManualMode(): ManualWeatherPreset {
    return this.currentMode;
  }

  private getWMODescription(code: number, tempC: number): string {
    if (code === 0) return 'Clear Sky';
    if (code === 1) return 'Mainly Sunny';
    if (code === 2) return 'Partly Cloudy';
    if (code === 3) return 'Overcast';
    if (code === 45 || code === 48) return 'Canyon Fog';
    if (code >= 51 && code <= 55) return 'Light Drizzle';
    if (code >= 61 && code <= 65) return 'Valley Rain';
    if (code >= 71 && code <= 75) return 'Prairie Snowfall';
    if (code >= 80 && code <= 82) return 'Passing Rain Showers';
    if (code >= 85 && code <= 86) return 'Snow Flurries';
    if (code >= 95) return 'Summer Thunderstorm';
    return tempC <= 0 ? 'Crisp Sunny Badlands' : 'Mild Badlands Breeze';
  }
}

export const RealWeatherService = new RealWeatherServiceManager();
