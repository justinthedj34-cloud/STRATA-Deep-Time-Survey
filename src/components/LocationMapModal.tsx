import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { RealLocality, GeoProjection } from '../engine/GeoProjection';
import { PrehistoricEarthPuzzleMap } from './PrehistoricEarthPuzzleMap';
import {
  ExpeditionRegionId,
  EraCategoryId,
  PermianStrataEraId,
  AlbertaStrataEraId,
  IceAgeZoneId,
  KemKemZoneId,
  StrataEraSpec,
} from '../types/paleo';
import { LOST_BASIN_LOCALITIES } from '../data/drumhellerLocalities';
import {
  CUTLER_LOCALITIES,
  PERMIAN_STRATA_ERAS,
  PERMIAN_STRATA_BY_ID,
  PANGAEAN_BAYOU_TARNS,
  classifyCutlerStrataEra,
  getLimeCreekWashFactor,
  getActiveRealLocationSector,
  getRealLocationSectorIndex,
  isRealDemRegion,
} from '../engine/PermianCutlerBiome';
import {
  ALBERTA_STRATA_ERAS,
  ALBERTA_STRATA_BY_ID,
  classifyAlbertaStrataEra,
  evaluateBearpawBay,
} from '../engine/AlbertaCanyonBiome';
import {
  ICE_AGE_LOCALITIES,
  ICE_AGE_ZONES,
  ICE_AGE_ZONE_BY_ID,
  ICE_AGE_KETTLE_PONDS,
  classifyIceAgeZone,
  evaluateLaurentideIceMask,
  evaluateIceAgeKettlePonds,
} from '../engine/IceAgeBiome';
import {
  KEM_KEM_LOCALITIES,
  KEM_KEM_ZONES,
  KEM_KEM_ZONE_BY_ID,
  classifyKemKemZone,
  evaluateTethysDeltaMouthWeight,
  getActiveKemKemSector,
  getKemKemSectorIndex,
} from '../engine/KemKemBiome';
import {
  ERA_CATEGORY_META,
  ERA_WORLD_ORDER,
  getEraWorldSpec,
  getWorldsByEraCategory,
  normalizeExpeditionRegionId,
} from '../engine/EraWorldRegistry';
import {
  classifyEromangaState,
  classifyQldSubBasin,
  classifyUnifiedContinentRegion,
  classifyWaSubBasin,
  EROMANGA_ATLAS_BOUNDS,
  EROMANGA_STATES,
  EROMANGA_TIME_SLICES,
  EromangaSliceId,
  evaluateCaiuaOasisTerrainAndWater,
  evaluateEromangaContinentalOffset,
  evaluateWhitsundayVolcanicArc,
  getEromangaSectorHasOceanAt,
  getEromangaSlice,
  getObsidianCalderaWaterZoneAt,
  OBSIDIAN_CALDERA_CONFIG,
  REDSTONE_PLATEAU_CONFIG,
  UNIFIED_CRETACEOUS_SECTORS,
} from '../engine/EromangaBiome';
import {
  ZEALANDIA_TIME_SLICES,
  ZealandiaTimeSliceId,
  getZealandiaSlice,
} from '../engine/ZealandiaBiome';
import {
  LARAMIDIA_SLICES,
  LARAMIDIA_SLICE_ORDER,
  LaramidiaSliceId,
  getLaramidiaSlice,
} from '../engine/LaramidiaBiome';
import { GLOBAL_CRETACEOUS_SECTOR_IDS } from '../data/cretaceousUniverseRoster';
import { classifySolomonTerrane } from '../engine/SolomonIslandsBiome';
import { RealTerrainDEM, DEMStatusInfo } from '../engine/RealTerrainDEM';
import { evaluateSuncarvedCanyonsPoint } from '../engine/SuncarvedCanyonsTerrain';
import { CustomRiverSystem, SplineMapPoint } from '../engine/CustomRiverSystem';
import {
  MapPin,
  Compass,
  X,
  Mountain,
  Flag,
  Radio,
  Crosshair,
  Plus,
  Minus,
  Maximize2,
  Plane,
  Layers,
  Check,
  Hammer,
  RefreshCw,
  Globe,
  Home,
  AlertTriangle,
  Info,
} from 'lucide-react';
import { DemAttributionModal } from './DemAttributionModal';

export interface PlayerOutpostPin {
  id: string;
  name: string;
  x: number;
  z: number;
  sheltered: boolean;
}

interface LocationMapModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeRegion: ExpeditionRegionId;
  onCharterFlight?: (destRegion: ExpeditionRegionId, targetX?: number, targetZ?: number) => void;
  onGenerateNewSector?: () => void;
  onOpenPaleoGlobe?: () => void;
  playerPos: { x: number; z: number; y: number };
  playerHeading: number;
  activeBeaconId: string | null;
  onSetBeacon: (locality: RealLocality) => void;
  onFastTravel?: (worldX: number, worldZ: number) => void;
  discoveredPermianEras?: Set<PermianStrataEraId>;
  collectedPermianSpecimens?: Set<PermianStrataEraId>;
  discoveredAlbertaEras?: Set<AlbertaStrataEraId>;
  collectedAlbertaSpecimens?: Set<AlbertaStrataEraId>;
  discoveredIceAgeZones?: Set<IceAgeZoneId>;
  collectedIceAgeSpecimens?: Set<IceAgeZoneId>;
  discoveredKemKemZones?: Set<KemKemZoneId>;
  collectedKemKemSpecimens?: Set<KemKemZoneId>;
  eromangaSlice?: EromangaSliceId;
  onChangeEromangaSlice?: (slice: EromangaSliceId) => void;
  zealandiaSlice?: ZealandiaTimeSliceId;
  onChangeZealandiaSlice?: (slice: ZealandiaTimeSliceId) => void;
  laramidiaSlice?: LaramidiaSliceId;
  onChangeLaramidiaSlice?: (slice: LaramidiaSliceId) => void;
  playerOutposts?: PlayerOutpostPin[];
}

interface CachedTopoMap {
  canvas: HTMLCanvasElement;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  width: number;
  height: number;
  dataVersion: number;
  region: ExpeditionRegionId;
  realSectorIdx: number;
  eromangaSlice: EromangaSliceId;
  zealandiaSlice: ZealandiaTimeSliceId;
  laramidiaSlice: LaramidiaSliceId;
}

let cachedTopoMap: CachedTopoMap | null = null;

function getTopoBounds(region: ExpeditionRegionId) {
  const norm = normalizeExpeditionRegionId(region);
  if (norm === 'eromanga_winton') {
    return {
      minX: EROMANGA_ATLAS_BOUNDS.minX,
      maxX: EROMANGA_ATLAS_BOUNDS.maxX,
      minZ: EROMANGA_ATLAS_BOUNDS.minZ,
      maxZ: EROMANGA_ATLAS_BOUNDS.maxZ,
      res: 520,
    };
  }
  if (norm === 'suncarved_canyons') {
    return { minX: -1150, maxX: 1150, minZ: -1150, maxZ: 1150, res: 540 };
  }
  if (norm === 'kem_kem' || getEraWorldSpec(norm).terrainMode === 'paleo_dem') {
    return { minX: -2000, maxX: 2000, minZ: -2000, maxZ: 2000, res: 760 };
  }
  return { minX: -2050, maxX: 2050, minZ: -2050, maxZ: 2050, res: 760 };
}

function hexToRgb(hex: number | string): [number, number, number] {
  if (typeof hex === 'number') {
    return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
  }
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  if (!Number.isFinite(n)) return [120, 110, 90];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lerpRGB(
  c1: [number, number, number],
  c2: [number, number, number],
  t: number
): [number, number, number] {
  const k = Math.max(0, Math.min(1, t));
  return [
    c1[0] + (c2[0] - c1[0]) * k,
    c1[1] + (c2[1] - c1[1]) * k,
    c1[2] + (c2[2] - c1[2]) * k,
  ];
}

function getOrBuildTopoMap(
  dataVersion: number,
  region: ExpeditionRegionId,
  eromangaSlice: EromangaSliceId,
  zealandiaSlice: ZealandiaTimeSliceId,
  laramidiaSlice: LaramidiaSliceId
): CachedTopoMap {
  const normRegion = normalizeExpeditionRegionId(region);
  const eraSpec = getEraWorldSpec(normRegion);
  const secIdx = isRealDemRegion(normRegion)
    ? normRegion === 'kem_kem'
      ? getKemKemSectorIndex()
      : getRealLocationSectorIndex(normRegion)
    : -1;
  const effectiveSlice: EromangaSliceId =
    normRegion === 'eromanga_winton' ? eromangaSlice : 'albian_high_sea';
  const effectiveZeaSlice: ZealandiaTimeSliceId =
    normRegion === 'zealandia' ? zealandiaSlice : 'nz_late_cretaceous';
  const effectiveLaraSlice: LaramidiaSliceId =
    normRegion === 'laramidia_cedar_mountain' ? laramidiaSlice : 'cedar_mountain_104ma';
  const effectiveDataVersion = normRegion === 'eromanga_winton' ? 0 : dataVersion;
  if (
    cachedTopoMap &&
    cachedTopoMap.dataVersion === effectiveDataVersion &&
    cachedTopoMap.region === normRegion &&
    cachedTopoMap.realSectorIdx === secIdx &&
    cachedTopoMap.eromangaSlice === effectiveSlice &&
    cachedTopoMap.zealandiaSlice === effectiveZeaSlice &&
    cachedTopoMap.laramidiaSlice === effectiveLaraSlice
  ) {
    return cachedTopoMap;
  }

  const isCutler = eraSpec.terrainMode === 'legacy_cutler';
  const isIceAge = eraSpec.terrainMode === 'legacy_ice_age';
  const isKemKem = eraSpec.terrainMode === 'legacy_kem_kem';
  const isPaleoDem = eraSpec.terrainMode === 'paleo_dem';
  const bounds = getTopoBounds(normRegion);
  const res = bounds.res;
  const canvas = cachedTopoMap ? cachedTopoMap.canvas : document.createElement('canvas');
  canvas.width = res;
  canvas.height = res;
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(res, res);
  const pixels = imgData.data;

  const spanX = bounds.maxX - bounds.minX;
  const spanZ = bounds.maxZ - bounds.minZ;
  const stepX = spanX / (res - 1);
  const stepZ = spanZ / (res - 1);

  const totalPixels = res * res;
  const elevASLGrid = new Float32Array(totalPixels);
  const waterASLGrid = new Float32Array(totalPixels);
  const zoneCodeGrid = new Uint8Array(totalPixels); // 0=dry, 1=river, 2=ford, 3=oxbow/oasis, 4=plunge, 5=upper, 6=dry_wash, 7=sea/bay

  if (normRegion === 'eromanga_winton') {
    // Ultra-fast instant deterministic procedural relief for the Expandable Continental Atlas
    // Matches RealWorldDEMTerrain.ts 1:1 with zero network DEM fetches (<10ms offline/instantly).
    const waterASL = eraSpec.waterLevelASL;
    for (let iz = 0; iz < res; iz++) {
      const wz = bounds.minZ + iz * stepZ;
      const rowOff = iz * res;
      for (let ix = 0; ix < res; ix++) {
        const wx = bounds.minX + ix * stepX;
        const idx = rowOff + ix;
        const caiua = evaluateCaiuaOasisTerrainAndWater(wx, wz);
        if (caiua.inSector) {
          elevASLGrid[idx] = caiua.elevationASL;
          waterASLGrid[idx] = caiua.inWater
            ? 181.0 + (caiua.waterSurfaceY - -111.5)
            : 181.0 - 25.0;
          if (caiua.inWater) {
            zoneCodeGrid[idx] = caiua.waterKind === 'pond' ? 3 : 1;
          }
          continue;
        }
        const sectorHasOcean = getEromangaSectorHasOceanAt(wx, wz);
        const contOff = evaluateEromangaContinentalOffset(wx, wz, effectiveSlice);
        const arcOff = evaluateWhitsundayVolcanicArc(wx, wz).elevationLiftM;
        const macroNoise =
          Math.sin(wx * 0.0014 + wz * 0.0009) * 2.1 +
          Math.cos(wx * 0.0031 - wz * 0.0026) * 1.05;
        const elevASL = waterASL + contOff + arcOff + macroNoise;
        elevASLGrid[idx] = elevASL;
        waterASLGrid[idx] = sectorHasOcean ? waterASL : waterASL - 25.0;
        if (sectorHasOcean && elevASL <= waterASL + 0.55) {
          zoneCodeGrid[idx] = 1;
        }
      }
    }
  } else if (normRegion === 'suncarved_canyons') {
    for (let iz = 0; iz < res; iz++) {
      const wz = bounds.minZ + iz * stepZ;
      const rowOff = iz * res;
      for (let ix = 0; ix < res; ix++) {
        const wx = bounds.minX + ix * stepX;
        const idx = rowOff + ix;
        const pt = evaluateSuncarvedCanyonsPoint(wx, wz);
        elevASLGrid[idx] = pt.elevationASL;
        waterASLGrid[idx] = pt.oasis.inWaterPool
          ? 700.0 + (pt.oasis.waterSurfaceY - pt.worldY) + (pt.elevationASL - 700.0)
          : 400.0;
        if (pt.lava.inLavaChannel || pt.inLavaCave) {
          zoneCodeGrid[idx] = 8;
        } else if (pt.oasis.inWaterPool || pt.inWaterCave) {
          zoneCodeGrid[idx] = 3;
        }
      }
    }
  } else {
    for (let iz = 0; iz < res; iz++) {
      const wz = bounds.minZ + iz * stepZ;
      const rowOff = iz * res;
      for (let ix = 0; ix < res; ix++) {
        const wx = bounds.minX + ix * stepX;
        const idx = rowOff + ix;
        elevASLGrid[idx] = RealTerrainDEM.getOverviewElevationASL(wx, wz).elevationASL;
        waterASLGrid[idx] = RealTerrainDEM.getValleyWaterLevelASL(wx, wz);

        const ev = CustomRiverSystem.evaluateRiverGeometry(wx, wz);
        if (isPaleoDem) {
          const sectorHasOcean = eraSpec.hasOcean !== false;
          const isSeaEnv =
            sectorHasOcean &&
            (eraSpec.riverProfile.kind === 'coastal_bay' ||
              eraSpec.riverProfile.kind === 'archipelago_lagoons');
          if (isSeaEnv && elevASLGrid[idx] <= waterASLGrid[idx] + 0.55) {
            zoneCodeGrid[idx] = 7;
          } else if (ev.distToWaterEdge <= 0.35 || (sectorHasOcean && elevASLGrid[idx] <= waterASLGrid[idx] + 0.55)) {
            zoneCodeGrid[idx] = ev.zone === 'ford_crossing' ? 2 : 1;
          }
        } else if (isKemKem) {
          const tethysW = evaluateTethysDeltaMouthWeight(wx, wz);
          if (tethysW > 0.24 && elevASLGrid[idx] <= waterASLGrid[idx] + 0.55) {
            zoneCodeGrid[idx] = 7;
          } else if (ev.distToWaterEdge <= 0.35) {
            zoneCodeGrid[idx] = ev.zone === 'ford_crossing' ? 2 : 1;
          }
        } else if (isIceAge) {
          if (ev.distToWaterEdge <= 0.35) {
            if (ev.zone === 'ford_crossing') zoneCodeGrid[idx] = 2;
            else zoneCodeGrid[idx] = 1;
          }
        } else if (isCutler) {
          if (ev.zone === 'tributary_creek' && ev.distToWaterEdge <= 0.35) {
            zoneCodeGrid[idx] = 6; // Lime Creek Wash
          } else if (ev.distToWaterEdge <= 0.35) {
            if (ev.zone === 'oxbow_lagoon') zoneCodeGrid[idx] = 3;
            else if (ev.zone === 'ford_crossing') zoneCodeGrid[idx] = 2;
            else zoneCodeGrid[idx] = 1;
          }
        } else if (ev.zone === 'bearpaw_seaway') {
          zoneCodeGrid[idx] = 7;
        } else if (ev.distToWaterEdge <= 0.35) {
          if (ev.zone === 'upper_cascade') zoneCodeGrid[idx] = 5;
          else if (ev.zone === 'plunge_pool') zoneCodeGrid[idx] = 4;
          else if (ev.zone === 'oxbow_lagoon') zoneCodeGrid[idx] = 3;
          else if (ev.zone === 'ford_crossing') zoneCodeGrid[idx] = 2;
          else zoneCodeGrid[idx] = 1;
        }
      }
    }
  }

  const colDeepWater: [number, number, number] = isPaleoDem
    ? hexToRgb(eraSpec.shader.deepWaterHex)
    : isKemKem
      ? [24, 92, 92]
      : isIceAge
        ? [24, 134, 152]
        : isCutler
          ? [24, 90, 114]
          : [20, 96, 134];
  const colMidWater: [number, number, number] = isPaleoDem
    ? hexToRgb(eraSpec.shader.midWaterHex)
    : isKemKem
      ? [46, 136, 128]
      : isIceAge
        ? [52, 178, 192]
        : isCutler
          ? [44, 132, 152]
          : [38, 146, 180];
  const colShallowWater: [number, number, number] = isPaleoDem
    ? hexToRgb(eraSpec.shader.shallowWaterHex)
    : isKemKem
      ? [108, 176, 152]
      : isIceAge
        ? [126, 224, 232]
        : isCutler
          ? [112, 170, 174]
          : [94, 194, 212];
  const paleoFlatA = hexToRgb(eraSpec.shader.groundFlatA);
  const paleoFlatB = hexToRgb(eraSpec.shader.groundFlatB);
  const paleoRockA = hexToRgb(eraSpec.shader.rockA);
  const paleoRockB = hexToRgb(eraSpec.shader.rockB);
  const colEmeraldPool: [number, number, number] = isCutler ? [28, 138, 118] : [22, 148, 138];
  const colRiparian: [number, number, number] = isCutler ? [112, 82, 54] : [66, 108, 60];
  const colAlluvial: [number, number, number] = isCutler ? [174, 80, 52] : [104, 126, 74];
  const colLowerCoulee: [number, number, number] = isCutler ? [196, 94, 58] : [150, 114, 78];
  const colBadlandsWall: [number, number, number] = isCutler ? [210, 118, 76] : [186, 138, 90];

  const sunX = -0.62;
  const sunY = 0.55;
  const sunZ = -0.56;

  const CONTOUR_MINOR = isCutler ? 20.0 : 15.0;
  const CONTOUR_INDEX = isCutler ? 60.0 : 45.0;

  for (let iz = 0; iz < res; iz++) {
    const rowOff = iz * res;
    const prevRow = Math.max(0, iz - 1) * res;
    const nextRow = Math.min(res - 1, iz + 1) * res;
    const wz = bounds.minZ + iz * stepZ;

    for (let ix = 0; ix < res; ix++) {
      const idx = rowOff + ix;
      const elev = elevASLGrid[idx];
      const water = waterASLGrid[idx];
      const relH = elev - water;
      const zc = zoneCodeGrid[idx];
      const pIdx = idx * 4;

      if (zc === 8) {
        const lavaPulse = 0.85 + 0.15 * Math.sin(ix * 0.35 + iz * 0.25);
        pixels[pIdx] = Math.round(252 * lavaPulse);
        pixels[pIdx + 1] = Math.round(92 * lavaPulse);
        pixels[pIdx + 2] = 30;
        pixels[pIdx + 3] = 255;
        continue;
      }

      if (zc === 5 || (zc !== 6 && (relH <= 0.55 || (normRegion === 'suncarved_canyons' && zc === 3)))) {
        let rgb: [number, number, number];
        if (zc === 7) {
          const depth = Math.max(0, 0.55 - relH);
          const depthT = Math.min(1.0, depth / 9.5);
          if (isPaleoDem) {
            rgb =
              depthT < 0.35
                ? lerpRGB(colShallowWater, colMidWater, depthT / 0.35)
                : lerpRGB(colMidWater, colDeepWater, (depthT - 0.35) / 0.65);
          } else if (isKemKem) {
            rgb =
              depthT < 0.35
                ? lerpRGB([74, 168, 146], [34, 116, 110], depthT / 0.35)
                : lerpRGB([34, 116, 110], [18, 72, 74], (depthT - 0.35) / 0.65);
          } else {
            // Deep emerald-teal Bearpaw Inland Saltwater Bay
            rgb =
              depthT < 0.32
                ? lerpRGB([68, 174, 166], [30, 128, 128], depthT / 0.32)
                : lerpRGB([30, 128, 128], [16, 78, 86], (depthT - 0.32) / 0.68);
          }
        } else if (zc === 4 || (isCutler && zc === 3)) {
          rgb = colEmeraldPool;
        } else if (zc === 5) {
          rgb = [88, 198, 218];
        } else if (zc === 2) {
          rgb = lerpRGB(colShallowWater, [168, 186, 142], 0.25);
        } else {
          const depth = Math.max(0, 0.55 - relH);
          const depthT = Math.min(1.0, depth / 3.4);
          rgb =
            depthT < 0.35
              ? lerpRGB(colShallowWater, colMidWater, depthT / 0.35)
              : lerpRGB(colMidWater, colDeepWater, (depthT - 0.35) / 0.65);
          if (normRegion === 'eromanga_winton') {
            const wxW = bounds.minX + ix * stepX;
            const continentW = classifyUnifiedContinentRegion(wxW, wz);
            if (continentW === 'obsidian_caldera') {
              const sapphireInlet = lerpRGB([28, 128, 198], [10, 48, 114], depthT);
              rgb = lerpRGB(rgb, sapphireInlet, 0.88);
            } else if (continentW === 'redstone_plateau') {
              const tropLagoon = lerpRGB([44, 208, 198], [16, 118, 156], depthT);
              rgb = lerpRGB(rgb, tropLagoon, 0.88);
            } else if (continentW === 'uk_chalk') {
              const chalkSea = lerpRGB([136, 208, 204], [40, 114, 138], depthT);
              rgb = lerpRGB(rgb, chalkSea, 0.82);
            } else if (continentW === 'antarctica') {
              const polarAntSea = lerpRGB([56, 134, 166], [14, 48, 82], depthT);
              rgb = lerpRGB(rgb, polarAntSea, 0.86);
            } else if (continentW === 'north_africa_tethys') {
              const tethysSea = lerpRGB([52, 186, 178], [22, 98, 128], depthT);
              rgb = lerpRGB(rgb, tethysSea, 0.84);
            } else if (continentW === 'canadian_shield_manitoba') {
              const shieldWater = lerpRGB([46, 134, 168], [16, 54, 92], depthT);
              rgb = lerpRGB(rgb, shieldWater, 0.88);
            } else if (continentW === 'australia_png') {
              if (wz < -2250) {
                // Warm shallow tropical-to-subtropical Papua New Guinea Northern Shelf & volcanic reef margin
                const pngSea = lerpRGB([40, 206, 198], [16, 112, 152], depthT);
                rgb = lerpRGB(rgb, pngSea, 0.86);
              } else if (wxW < -2150) {
                const waSub = classifyWaSubBasin(wxW, wz);
                if (waSub === 'perth') {
                  // Bright coccolithophore chalk-sea turquoise/cream along Perth Gingin Chalk
                  const chalkSea = lerpRGB([132, 226, 224], [38, 146, 174], depthT);
                  rgb = lerpRGB(rgb, chalkSea, 0.85);
                } else if (waSub === 'carnarvon') {
                  // Opening Indian Ocean rift water off Carnarvon Basin
                  const indSea = lerpRGB([46, 176, 198], [18, 92, 142], depthT);
                  rgb = lerpRGB(rgb, indSea, 0.84);
                } else {
                  // Radiant turquoise tropical Broome ocean contrast in Far West WA!
                  const tropCol = lerpRGB([46, 212, 206], [16, 128, 174], depthT);
                  rgb = lerpRGB(rgb, tropCol, 0.85);
                }
              } else if (wz > 2150) {
                // Chilly Antarctic-Circle Southern Ocean along Victoria & Tasmania
                const polarCol = lerpRGB([44, 96, 126], [16, 44, 72], depthT);
                rgb = lerpRGB(rgb, polarCol, 0.72);
              }
            } else {
              // Outer continental braided rivers & Gulf coastal channels
              const outerSea = lerpRGB([74, 154, 162], [28, 86, 108], depthT);
              rgb = lerpRGB(rgb, outerSea, 0.55);
            }
          } else if (normRegion === 'zealandia') {
            const zDepthT = Math.min(1.0, Math.max(0, -relH / 20.0));
            if (effectiveZeaSlice === 'nc_submerged_75ma') {
              // 100% deep open pelagic Pacific ocean (Northern Zealandia ~75 Ma)
              rgb = lerpRGB([22, 82, 128], [8, 28, 56], zDepthT);
            } else if (effectiveZeaSlice === 'nc_reemergence_30ma') {
              // Subtropical emerald Pacific lagoons & reefs around uplifted New Caledonia
              rgb = lerpRGB([44, 188, 178], [14, 76, 118], zDepthT);
            } else {
              // Submerged temperate Gondwanan shelf + shallow Conway/Kahuitara shoals
              rgb = lerpRGB([64, 152, 166], [16, 56, 84], zDepthT);
            }
          } else if (normRegion === 'solomon_islands') {
            const wxS = bounds.minX + ix * stepX;
            const sDepthT = Math.min(1.0, Math.max(0, (-relH - 4.0) / 17.0));
            const solT = classifySolomonTerrane(wxS, wz);
            if (solT === 'ontong_java_plateau') {
              // Ontong Java Plateau oceanic flood basalt benches & Malaita siliceous mudstone
              rgb = lerpRGB([40, 146, 174], [14, 58, 92], sDepthT);
            } else if (solT === 'makira_plume_morb') {
              // Makira volcanic tuff beds & nutrient plankton bloom emerald-teal waters
              rgb = lerpRGB([46, 168, 162], [18, 66, 98], sDepthT);
            } else {
              // South Solomon MORB deep pelagic ridge basalt & chert ooze
              rgb = lerpRGB([32, 114, 158], [10, 38, 72], sDepthT);
            }
          } else if (normRegion === 'wa_gingin_miria') {
            const wDepthT = Math.min(1.0, Math.max(0, -relH / 18.0));
            rgb = lerpRGB([96, 224, 214], [18, 96, 138], wDepthT);
          } else if (normRegion === 'tasman_rift_92ma') {
            const tDepthT = Math.min(1.0, Math.max(0, -relH / 22.0));
            rgb = lerpRGB([46, 176, 182], [10, 44, 78], tDepthT);
          } else if (normRegion === 'antarctica_james_ross' || normRegion === 'north_panthalassa_beringia') {
            const pDepthT = Math.min(1.0, Math.max(0, -relH / 18.0));
            rgb = lerpRGB([56, 138, 162], [14, 48, 76], pDepthT);
          }
        }

        const relR = elevASLGrid[rowOff + Math.min(res - 1, ix + 1)] - water;
        const relL = elevASLGrid[rowOff + Math.max(0, ix - 1)] - water;
        const relD = elevASLGrid[nextRow + ix] - water;
        const relU = elevASLGrid[prevRow + ix] - water;
        if (zc !== 5 && (relR > 0.55 || relL > 0.55 || relD > 0.55 || relU > 0.55)) {
          rgb = lerpRGB(rgb, zc === 7 ? [146, 216, 206] : [168, 232, 242], 0.45);
        }

        pixels[pIdx] = Math.round(rgb[0]);
        pixels[pIdx + 1] = Math.round(rgb[1]);
        pixels[pIdx + 2] = Math.round(rgb[2]);
        pixels[pIdx + 3] = 255;
        continue;
      }

      const hL = elevASLGrid[rowOff + Math.max(0, ix - 1)];
      const hR = elevASLGrid[rowOff + Math.min(res - 1, ix + 1)];
      const hU = elevASLGrid[prevRow + ix];
      const hD = elevASLGrid[nextRow + ix];

      const dX = ((hR - hL) / (stepX * 2.0)) * 2.35;
      const dZ = ((hD - hU) / (stepZ * 2.0)) * 2.35;
      const invLen = 1.0 / Math.hypot(dX, 1.0, dZ);
      const nx = -dX * invLen;
      const ny = invLen;
      const nz = -dZ * invLen;
      const slopeMag = Math.hypot((hR - hL) / (stepX * 2.0), (hD - hU) / (stepZ * 2.0));

      const ndotl = Math.max(0, nx * sunX + ny * sunY + nz * sunZ);
      const shade = 0.52 + ndotl * 0.64;

      let rgb: [number, number, number];
      const wx = bounds.minX + ix * stepX;
      if (isPaleoDem) {
        const flatTone = lerpRGB(paleoFlatA, paleoFlatB, Math.max(0, Math.min(1, relH / 18)));
        const cliffTone = lerpRGB(paleoRockA, paleoRockB, Math.max(0, Math.min(1, relH / 65)));
        const rockW = Math.max(0, Math.min(1, (slopeMag - 0.14) / 0.24));
        rgb = lerpRGB(flatTone, cliffTone, Math.max(rockW, Math.max(0, Math.min(0.65, (relH - 18) / 55))));
        if (normRegion === 'eromanga_winton') {
          const continent = classifyUnifiedContinentRegion(wx, wz);
          if (continent === 'obsidian_caldera') {
            const calWater = getObsidianCalderaWaterZoneAt(wx, wz);
            if (calWater && calWater.id === 'geothermal_spring') {
              rgb = [38, 198, 154];
            } else if (calWater && calWater.id === 'peat_swamp') {
              rgb = [152, 102, 42];
            } else if (calWater && calWater.id === 'freshwater_pool') {
              rgb = [44, 206, 232];
            } else {
              const calTone =
                relH > 26
                  ? lerpRGB([52, 56, 66], [30, 32, 38], Math.min(1, (relH - 26) / 28))
                  : lerpRGB([46, 134, 68], [32, 92, 52], Math.min(1, Math.max(0, relH / 26)));
              rgb = lerpRGB(rgb, calTone, 0.88);
            }
          } else if (continent === 'redstone_plateau') {
            const rpTone =
              relH < 1.8
                ? [72, 66, 56] as [number, number, number]
                : relH < 5.0
                  ? [218, 194, 138] as [number, number, number]
                  : rockW > 0.35
                    ? lerpRGB([188, 88, 44], [216, 148, 66], Math.min(1, relH / 34))
                    : lerpRGB([52, 136, 62], [38, 102, 50], Math.min(1, Math.max(0, (relH - 8) / 28)));
            rgb = lerpRGB(rgb, rpTone, 0.9);
          } else if (continent === 'patagonia') {
            const patTone = lerpRGB([176, 102, 58], [140, 66, 38], Math.min(1, Math.max(0, relH / 26)));
            rgb = lerpRGB(rgb, patTone, 0.84);
          } else if (continent === 'antarctica') {
            const antTone =
              relH > 14
                ? lerpRGB([164, 198, 212], [224, 238, 246], Math.min(1, (relH - 14) / 18))
                : lerpRGB([68, 114, 96], [136, 172, 184], Math.min(1, Math.max(0, relH / 14)));
            rgb = lerpRGB(rgb, antTone, 0.86);
          } else if (continent === 'mongolia_gobi') {
            const gobiTone = lerpRGB([206, 158, 106], [174, 116, 62], Math.min(1, Math.max(0, relH / 26)));
            rgb = lerpRGB(rgb, gobiTone, 0.84);
          } else if (continent === 'east_asia_jehol') {
            const jeholTone = lerpRGB([68, 114, 78], [134, 128, 104], Math.min(1, Math.max(0, relH / 24)));
            rgb = lerpRGB(rgb, jeholTone, 0.84);
          } else if (continent === 'canadian_shield_manitoba') {
            const shieldTone =
              rockW > 0.28 || relH > 13
                ? lerpRGB([112, 114, 122], [146, 132, 126], Math.min(1, Math.max(0, relH / 26)))
                : lerpRGB([44, 88, 66], [62, 106, 78], Math.min(1, Math.max(0, relH / 14)));
            rgb = lerpRGB(rgb, shieldTone, 0.88);
          } else if (continent === 'north_africa_tethys') {
            const egyptTone =
              relH < 3.5
                ? lerpRGB([74, 108, 62], [198, 152, 86], Math.max(0, relH / 3.5))
                : lerpRGB([204, 156, 88], [166, 112, 56], Math.min(1, (relH - 3.5) / 18));
            rgb = lerpRGB(rgb, egyptTone, 0.86);
          } else if (continent === 'uk_chalk') {
            const ukTone =
              relH < 4.5
                ? lerpRGB([96, 118, 86], [224, 222, 212], Math.max(0, relH / 4.5))
                : lerpRGB([230, 228, 220], [244, 242, 234], Math.min(1, (relH - 4.5) / 14));
            rgb = lerpRGB(rgb, ukTone, 0.88);
          } else if (continent === 'north_america_laramidia') {
            const isOkBayou = wz > -1550 && wz < 50;
            const isMexico = wz >= 50;
            const naTone = isOkBayou
              ? lerpRGB([56, 86, 52], [116, 104, 78], Math.min(1, Math.max(0, relH / 18)))
              : isMexico
                ? lerpRGB([192, 180, 152], [156, 142, 116], Math.min(1, Math.max(0, relH / 24)))
                : lerpRGB([86, 108, 66], [148, 128, 98], Math.min(1, Math.max(0, relH / 24)));
            rgb = lerpRGB(rgb, naTone, 0.78);
          } else {
            const auState = classifyEromangaState(wx, wz);
            if (auState === 'wa') {
              const waSub = classifyWaSubBasin(wx, wz);
              if (waSub === 'perth') {
                // SW WA Perth Basin: bright white Gingin Chalk cliffs + olive Molecap Greensand flats
                const perthTone =
                  relH < 4.5
                    ? lerpRGB([112, 134, 88], [228, 228, 218], Math.max(0, relH / 4.5))
                    : lerpRGB([236, 234, 226], [248, 246, 240], Math.min(1, (relH - 4.5) / 14));
                rgb = lerpRGB(rgb, perthTone, 0.88);
              } else if (waSub === 'carnarvon') {
                // Mid-West WA Southern Carnarvon Basin: golden-ochre Birdrong Sandstone & pale Miria Marl
                const carnTone =
                  relH < 4.5
                    ? lerpRGB([224, 198, 146], [206, 162, 102], Math.max(0, relH / 4.5))
                    : lerpRGB([206, 162, 102], [176, 128, 78], Math.min(1, (relH - 4.5) / 16));
                rgb = lerpRGB(rgb, carnTone, 0.82);
              } else {
                // Warm sunlit red Broome Sandstone tidal beaches & pindan coastal flats
                const waTone =
                  relH < 4.5
                    ? lerpRGB([224, 178, 126], [208, 118, 72], Math.max(0, relH / 4.5))
                    : lerpRGB([198, 96, 56], [166, 72, 42], Math.min(1, (relH - 4.5) / 18));
                rgb = lerpRGB(rgb, waTone, 0.84);
              }
            } else if (auState === 'nt') {
              const ntTone = lerpRGB([164, 128, 86], [202, 154, 98], Math.min(1, Math.max(0, relH / 16)));
              rgb = lerpRGB(rgb, ntTone, 0.56);
            } else if (auState === 'qld') {
              const qldSub = classifyQldSubBasin(wx, wz);
              if (qldSub === 'laura_cape_york') {
                const lauraTone = lerpRGB([74, 116, 62], [164, 138, 84], Math.min(1, Math.max(0, relH / 16)));
                rgb = lerpRGB(rgb, lauraTone, 0.65);
              } else if (qldSub === 'maryborough') {
                const maryTone = lerpRGB([56, 86, 64], [92, 98, 84], Math.min(1, Math.max(0, relH / 18)));
                rgb = lerpRGB(rgb, maryTone, 0.68);
              }
            } else if (auState === 'sa') {
              const saTone = lerpRGB([176, 172, 162], [218, 212, 198], Math.min(1, Math.max(0, relH / 22)));
              rgb = lerpRGB(rgb, saTone, slopeMag > 0.16 ? 0.78 : 0.52);
            } else if (auState === 'nsw') {
              const nswTone =
                relH > 9
                  ? lerpRGB([154, 156, 114], [206, 192, 158], Math.min(1, (relH - 9) / 18))
                  : lerpRGB([64, 102, 60], [116, 134, 82], Math.min(1, Math.max(0, relH / 9)));
              rgb = lerpRGB(rgb, nswTone, 0.62);
            } else if (auState === 'vic') {
              // Antarctic-Circle polar rift forest + pale cryoturbation frost ridges
              const vicTone = lerpRGB([56, 98, 76], [136, 166, 158], Math.min(1, Math.max(0, relH / 24)));
              rgb = lerpRGB(rgb, vicTone, 0.72);
            } else if (auState === 'tas') {
              // Cool-temperate Tasmanian Polar Forest Corridor + steep dark columnar dolerite cliffs
              const tasBase = lerpRGB([38, 88, 62], [110, 148, 128], Math.min(1, Math.max(0, relH / 38)));
              const tasTone = slopeMag > 0.2 ? lerpRGB(tasBase, [92, 98, 110], 0.72) : tasBase;
              rgb = lerpRGB(rgb, tasTone, 0.82);
            } else if (auState === 'png') {
              // Lush dark-basalt volcanic PNG shelf islets fringed with coral shoals & tropical conifers
              const pngTone = lerpRGB([68, 122, 74], [92, 86, 78], Math.min(1, Math.max(0, relH / 16)));
              rgb = lerpRGB(rgb, pngTone, 0.82);
            }
            const arc = evaluateWhitsundayVolcanicArc(wx, wz);
            if (arc.basaltMask > 0.08) {
              const basaltTone = lerpRGB([74, 72, 76], [42, 44, 52], Math.min(1, Math.max(0, (relH - 25) / 140)));
              rgb = lerpRGB(rgb, basaltTone, Math.min(0.92, arc.basaltMask * (slopeMag > 0.2 ? 0.95 : 0.72)));
            }
          }
        } else if (normRegion === 'wa_gingin_miria') {
          const chalkTone =
            relH < 4.5
              ? lerpRGB([112, 136, 86], [228, 226, 212], Math.max(0, relH / 4.5))
              : lerpRGB([236, 232, 222], [248, 246, 240], Math.min(1, (relH - 4.5) / 18));
          rgb = lerpRGB(rgb, chalkTone, 0.82);
        } else if (normRegion === 'tasman_rift_92ma') {
          const riftTone =
            slopeMag > 0.24
              ? lerpRGB([54, 62, 74], [38, 44, 54], Math.min(1, Math.max(0, relH / 32)))
              : lerpRGB([78, 108, 78], [58, 72, 80], Math.min(1, Math.max(0, relH / 22)));
          rgb = lerpRGB(rgb, riftTone, 0.78);
        } else if (normRegion === 'antarctica_james_ross' || normRegion === 'north_panthalassa_beringia') {
          const snowTop =
            relH > 22
              ? lerpRGB([148, 168, 182], [224, 238, 248], Math.min(1, (relH - 22) / 36))
              : lerpRGB([86, 104, 78], [134, 146, 152], Math.min(1, Math.max(0, relH / 22)));
          rgb = lerpRGB(rgb, snowTop, 0.74);
        } else if (normRegion === 'suncarved_canyons') {
          const dPt = evaluateSuncarvedCanyonsPoint(wx, wz);
          if (dPt.lava.gorgeMask > 0.25) {
            rgb = lerpRGB([56, 46, 52], [32, 28, 34], Math.min(1, dPt.lava.gorgeMask));
          } else if (dPt.inTempleBasin) {
            rgb = lerpRGB([214, 166, 98], [186, 126, 68], Math.min(1, slopeMag * 1.4));
          } else if (dPt.oasis.inOasis) {
            rgb = lerpRGB([96, 158, 96], [218, 182, 118], Math.min(1, dPt.oasis.rimMask));
          } else if (dPt.subBiome === 'golden_dunes') {
            rgb = lerpRGB([236, 194, 122], [208, 146, 78], Math.min(1, Math.max(0, (dPt.worldY - 12) / 22)));
          } else if (dPt.subBiome === 'stratified_cliffs') {
            rgb = lerpRGB([188, 92, 52], [142, 62, 42], Math.min(1, Math.max(0, (dPt.worldY - 24) / 36)));
          } else {
            rgb = lerpRGB([214, 138, 76], [176, 86, 48], Math.min(1, slopeMag * 1.35));
          }
        }
      } else if (isKemKem) {
        const kz = classifyKemKemZone(wx, wz, elev);
        if (elev >= 696.0 || kz === 'hamada_red_cliffs') {
          // Towering crimson-ochre Hamada sandstone mesas & stepped cliff rims
          const mesaTone = lerpRGB(
            [188, 102, 58],
            [156, 52, 34],
            Math.max(0, Math.min(1, (elev - 692) / 68))
          );
          rgb = slopeMag > 0.24 ? lerpRGB(mesaTone, [218, 122, 68], 0.55) : mesaTone;
        } else if (kz === 'tethys_delta_mouth') {
          rgb =
            relH < 3.5
              ? lerpRGB([214, 188, 136], [182, 134, 84], Math.max(0, relH / 3.5))
              : lerpRGB([182, 134, 84], [156, 98, 58], Math.max(0, Math.min(1, (elev - 672) / 24)));
        } else if (kz === 'gara_sbaa_delta') {
          rgb =
            relH < 4.5
              ? lerpRGB([164, 152, 92], [198, 144, 86], Math.max(0, relH / 4.5))
              : lerpRGB([198, 144, 86], [174, 96, 56], Math.max(0, Math.min(1, (elev - 674) / 28)));
        } else {
          // Taouz Oasis Floodplains: green fern/palm riparian belt grading into warm Saharan ochre
          rgb =
            relH < 8.5
              ? lerpRGB([96, 138, 72], [202, 154, 92], Math.max(0, relH / 8.5))
              : lerpRGB([202, 154, 92], [178, 106, 62], Math.max(0, Math.min(1, (elev - 678) / 26)));
        }
      } else if (isIceAge) {
        const kettle = evaluateIceAgeKettlePonds(wx, wz);
        const iceMask = evaluateLaurentideIceMask(wx, wz);
        if (kettle) {
          rgb = lerpRGB([142, 208, 224], [218, 242, 248], Math.min(1, kettle.edgeDist / 16));
        } else if (iceMask > 0.08) {
          // Towering blue-white Laurentide Glacier Face & fractured crevasses
          const iceTone = lerpRGB([132, 198, 228], [228, 246, 255], Math.min(1, iceMask));
          rgb = slopeMag > 0.34 ? lerpRGB(iceTone, [76, 152, 202], 0.65) : iceTone;
        } else {
          const izZone = classifyIceAgeZone(wx, wz, elev);
          if (izZone === 'wallys_beach_flats') {
            rgb = lerpRGB([176, 164, 140], [208, 198, 178], Math.max(0, Math.min(1, (elev - 1090) / 24)));
          } else if (izZone === 'boreal_kettle_ponds') {
            rgb = lerpRGB([86, 122, 98], [164, 194, 184], Math.max(0, Math.min(1, (elev - 1120) / 62)));
          } else {
            // Sweeping golden-ochre frost-dusted Mammoth Steppe
            rgb = lerpRGB([188, 158, 96], [218, 202, 164], Math.max(0, Math.min(1, (elev - 1112) / 68)));
          }
        }
      } else if (isCutler) {
        const wash = zc === 6 ? 1.0 : getLimeCreekWashFactor(wx, wz);
        const eraId = classifyCutlerStrataEra(wx, wz, elev);
        if (eraId === 'honaker_trail') {
          rgb = lerpRGB([78, 92, 108], [112, 126, 140], Math.max(0, Math.min(1, (elev - 1532) / 14)));
        } else if (eraId === 'halgaito') {
          rgb = lerpRGB([126, 46, 38], [158, 66, 48], Math.max(0, Math.min(1, (elev - 1540) / 14)));
        } else if (eraId === 'cedar_mesa') {
          rgb = lerpRGB([212, 150, 102], [234, 190, 142], Math.max(0, Math.min(1, (elev - 1554) / 41)));
        } else if (eraId === 'organ_rock') {
          rgb = lerpRGB([198, 68, 40], [224, 96, 56], Math.max(0, Math.min(1, (elev - 1595) / 53)));
        } else if (eraId === 'kaibab_white_rim') {
          rgb = lerpRGB([224, 218, 200], [244, 240, 228], Math.max(0, Math.min(1, (elev - 1648) / 57)));
        } else if (eraId === 'pangaean_bayou') {
          // Dark olive-charcoal siltstone mudflats & mossy spring-tarn apron (~260 Ma)
          rgb = lerpRGB([56, 74, 54], [84, 104, 72], Math.max(0, Math.min(1, (elev - 1628) / 18)));
        } else if (eraId === 'moenkopi_triassic') {
          rgb = lerpRGB([172, 66, 48], [204, 92, 64], Math.max(0, Math.min(1, (elev - 1742) / 28)));
        } else {
          // 252 Ma End-Permian Boundary Ridge: dark ash shale + brass-pyrite seam strictly along steep cliff breaks
          rgb = lerpRGB([76, 80, 90], [116, 114, 108], Math.max(0, Math.min(1, (elev - 1702) / 38)));
          if (slopeMag > 0.24 && elev >= 1704 && elev <= 1714) {
            rgb = [146, 124, 62];
          }
        }
        if (wash > 0.25 && relH < 6.0) {
          rgb = lerpRGB(rgb, [218, 186, 152], Math.min(1, wash * 0.85));
        }
      } else {
        const abEra = classifyAlbertaStrataEra(wx, wz, elev);
        if (abEra === 'clearwater') {
          rgb = lerpRGB([56, 51, 46], [90, 80, 68], Math.max(0, Math.min(1, (elev - 720) / 48)));
        } else if (abEra === 'milk_river') {
          rgb = lerpRGB([204, 152, 72], [228, 182, 104], Math.max(0, Math.min(1, (elev - 696) / 48)));
        } else if (abEra === 'oldman') {
          rgb = lerpRGB([154, 118, 60], [192, 152, 82], Math.max(0, Math.min(1, (elev - 680) / 4.6)));
        } else if (abEra === 'bearpaw') {
          const bayEval = evaluateBearpawBay(wx, wz);
          if (bayEval.spitWeight > 0.28 && relH > 0.55) {
            rgb = lerpRGB([96, 100, 104], [212, 186, 134], Math.min(1, bayEval.spitWeight));
          } else {
            rgb = lerpRGB([68, 76, 88], [114, 118, 122], Math.max(0, Math.min(1, (elev - 680) / 28)));
          }
        } else if (abEra === 'scollard_kpg') {
          // Fractured pale-ash sandstone & olive-buff Paleocene flats — thin dark-rust seam STRICTLY on steep cliffs (zero circular fried-egg rings)
          if (elev >= 819.5) {
            rgb = lerpRGB([176, 170, 152], [148, 154, 114], Math.min(1, (elev - 819.5) / 10));
          } else {
            rgb = lerpRGB([172, 166, 152], [190, 184, 170], Math.max(0, Math.min(1, (elev - 804) / 15.5)));
          }
          if (slopeMag > 0.24 && elev >= 818.0 && elev <= 821.8) {
            rgb = [118, 52, 26];
          }
        } else if (abEra === 'horseshoe_canyon') {
          const coalStripe = Math.max(0, Math.sin(elev * 0.46) * 0.5 + 0.5);
          const baseHue = lerpRGB([156, 132, 98], [186, 166, 134], Math.max(0, Math.min(1, (elev - 738) / 66)));
          rgb = coalStripe > 0.82 ? lerpRGB(baseHue, [54, 52, 56], (coalStripe - 0.82) / 0.18 * 0.85) : baseHue;
        } else {
          // Dinosaur Park Floodplains (lush riparian greens to ochre hoodoo benches)
          rgb =
            relH < 12.0
              ? lerpRGB(colRiparian, colAlluvial, Math.max(0, relH / 12.0))
              : lerpRGB(colLowerCoulee, colBadlandsWall, Math.max(0, Math.min(1, (elev - 692) / 46)));
        }
      }

      let r = rgb[0] * shade;
      let g = rgb[1] * shade;
      let b = rgb[2] * shade;

      const idxBand = Math.floor(elev / CONTOUR_INDEX);
      const isIndexContour =
        idxBand !== Math.floor(hR / CONTOUR_INDEX) ||
        idxBand !== Math.floor(hD / CONTOUR_INDEX);

      if (isIndexContour) {
        r = r * 0.58 + 34 * 0.42;
        g = g * 0.58 + 24 * 0.42;
        b = b * 0.58 + 16 * 0.42;
      } else {
        const minorBand = Math.floor(elev / CONTOUR_MINOR);
        const isMinorContour =
          minorBand !== Math.floor(hR / CONTOUR_MINOR) ||
          minorBand !== Math.floor(hD / CONTOUR_MINOR);
        if (isMinorContour) {
          r = r * 0.82 + 40 * 0.18;
          g = g * 0.82 + 28 * 0.18;
          b = b * 0.82 + 18 * 0.18;
        }
      }

      pixels[pIdx] = Math.max(0, Math.min(255, Math.round(r * 0.8)));
      pixels[pIdx + 1] = Math.max(0, Math.min(255, Math.round(g * 0.79)));
      pixels[pIdx + 2] = Math.max(0, Math.min(255, Math.round(b * 0.77)));
      pixels[pIdx + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);

  cachedTopoMap = {
    canvas,
    minX: bounds.minX,
    maxX: bounds.maxX,
    minZ: bounds.minZ,
    maxZ: bounds.maxZ,
    width: res,
    height: res,
    dataVersion: effectiveDataVersion,
    region: normRegion,
    realSectorIdx: secIdx,
    eromangaSlice: effectiveSlice,
    zealandiaSlice: effectiveZeaSlice,
    laramidiaSlice: effectiveLaraSlice,
  };
  return cachedTopoMap;
}

type LabelSide = 'top' | 'bottom' | 'left' | 'right';

interface PinLabelSpec {
  shortName: string;
  defaultSide: LabelSide;
}

const PIN_LABEL_SPECS: Record<string, PinLabelSpec> = {
  crash_plateau: { shortName: 'Crash Plateau', defaultSide: 'top' },
  cascade_gorge: { shortName: 'Cascade Gorge', defaultSide: 'left' },
  great_bend_ford: { shortName: 'Great Bend Ford', defaultSide: 'top' },
  cypress_oxbow: { shortName: 'Cypress Oxbow', defaultSide: 'bottom' },
  tyrant_flats: { shortName: 'Tyrant Flats', defaultSide: 'right' },
  amber_ridge: { shortName: 'Amber Ridge', defaultSide: 'right' },
  clearwater_tar_gorge: { shortName: 'Clearwater Gorge', defaultSide: 'right' },
  milk_river_badlands: { shortName: 'Milk River Badlands', defaultSide: 'right' },
  oldman_river_delta: { shortName: 'Oldman Delta', defaultSide: 'left' },
  bearpaw_sea_coast: { shortName: 'Bearpaw Sea Coast', defaultSide: 'left' },
  horseshoe_coal_swamps: { shortName: 'Horseshoe Swamps', defaultSide: 'right' },
  scollard_kpg_rim: { shortName: '66 Ma K–Pg Bench', defaultSide: 'right' },
  cutler_basecamp: { shortName: 'Basecamp', defaultSide: 'top' },
  honaker_trail_gorge: { shortName: 'Honaker Trail Gorge', defaultSide: 'right' },
  castle_butte_monolith: { shortName: 'Castle Butte', defaultSide: 'right' },
  red_bed_bonebed: { shortName: 'Halgaito Bonebed', defaultSide: 'left' },
  calamites_oasis: { shortName: 'Calamites Oasis', defaultSide: 'right' },
  goosenecks_channel: { shortName: 'Goosenecks', defaultSide: 'right' },
  cedar_mesa_arch: { shortName: 'Cedar Mesa Arch', defaultSide: 'left' },
  organ_rock_cliffs: { shortName: 'Organ Rock Cliffs', defaultSide: 'right' },
  white_rim_sea_shelf: { shortName: 'White Rim Shelf', defaultSide: 'right' },
  pangaean_bayou_tarns: { shortName: 'Pangaean Bayou', defaultSide: 'left' },
  end_permian_ridge: { shortName: '252 Ma Boundary', defaultSide: 'right' },
  moenkopi_ripple_flats: { shortName: 'Moenkopi Flats', defaultSide: 'right' },
  ice_basecamp: { shortName: 'Glacial Outpost', defaultSide: 'top' },
  wallys_beach_trackway: { shortName: "Wally's Beach Flats", defaultSide: 'bottom' },
  laurentide_ice_wall: { shortName: 'Laurentide Ice Wall', defaultSide: 'right' },
  mammoth_steppe_terrace: { shortName: 'Mammoth Steppe', defaultSide: 'left' },
  boreal_kettle_tarns: { shortName: 'Boreal Kettle Ponds', defaultSide: 'right' },
  glacial_outflow_portal: { shortName: 'Subglacial Portal', defaultSide: 'left' },
  solnhofen_reef_camp: { shortName: 'Solnhofen Reef Camp', defaultSide: 'top' },
  flat_rocks_outpost: { shortName: 'Flat Rocks Outpost', defaultSide: 'left' },
  estuary_watchtower: { shortName: 'Estuary Watchtower', defaultSide: 'right' },
  solnhofen_cliff_arch: { shortName: 'Plattenkalk Cliffs', defaultSide: 'left' },
  flat_rocks_fern_gully: { shortName: 'Wonthaggi Gorge', defaultSide: 'right' },
  terror_croc_sandbar: { shortName: 'Terror-Croc Bar', defaultSide: 'top' },
  siwalik_river_camp: { shortName: 'Siwalik Camp', defaultSide: 'top' },
  pebas_marsh_pier: { shortName: 'Pebas Marsh Pier', defaultSide: 'left' },
  pisco_bluff_outpost: { shortName: 'Pisco Bluff Outpost', defaultSide: 'right' },
  siwalik_gharial_bend: { shortName: 'Siwalik Oxbow', defaultSide: 'left' },
  pebas_reed_archipelago: { shortName: 'Emerald Reeds', defaultSide: 'left' },
  pisco_whale_trench: { shortName: 'Pisco Shelf', defaultSide: 'bottom' },
  shaximiao_ridge_camp: { shortName: 'Shaximiao Camp', defaultSide: 'top' },
  morrison_quarry_outpost: { shortName: 'Morrison Quarry', defaultSide: 'right' },
  shaximiao_titan_valley: { shortName: 'Sanjiangensis Gorge', defaultSide: 'left' },
  morrison_braided_flats: { shortName: 'Dry Mesa Flats', defaultSide: 'right' },
  taouz_oasis_camp: { shortName: 'Taouz Oasis Camp', defaultSide: 'top' },
  gara_sbaa_river_bend: { shortName: 'Gara Sbaa Bend', defaultSide: 'left' },
  hamada_cliff_outpost: { shortName: 'Hamada Outpost', defaultSide: 'left' },
  tethys_delta_shoals: { shortName: 'Tethys Delta Mouth', defaultSide: 'right' },
  weichselia_palm_gallery: { shortName: 'Weichselia Gallery', defaultSide: 'right' },
  ifezouane_mesa_rim: { shortName: 'Ifezouane Buttes', defaultSide: 'right' },
  wonthaggi_fern_gully: { shortName: 'Wonthaggi Gully', defaultSide: 'right' },
  richmond_sea_cliffs: { shortName: 'Richmond Cliffs (QLD)', defaultSide: 'top' },
  winton_redwood_camp: { shortName: 'Winton Camp (QLD)', defaultSide: 'top' },
  broome_trackway_camp: { shortName: 'Broome Trackway (WA)', defaultSide: 'top' },
  darwin_trackway_camp: { shortName: 'Darwin Trackway (NT)', defaultSide: 'top' },
  coober_pedy_station: { shortName: 'Coober Pedy (SA)', defaultSide: 'bottom' },
  lightning_ridge_camp: { shortName: 'Lightning Ridge (NSW)', defaultSide: 'right' },
  dinosaur_cove_station: { shortName: 'Dinosaur Cove (VIC)', defaultSide: 'left' },
  tasmanian_forest_outpost: { shortName: 'Tasmanian Outpost (TAS)', defaultSide: 'right' },
  carnarvon_rift_camp: { shortName: 'Carnarvon Rift (WA)', defaultSide: 'right' },
  perth_gingin_camp: { shortName: 'Perth Gingin Chalk (WA)', defaultSide: 'right' },
  cape_york_laura_camp: { shortName: 'Laura Delta (QLD)', defaultSide: 'top' },
  maryborough_basin_camp: { shortName: 'Maryborough (QLD)', defaultSide: 'left' },
  broome_tropical_marine_slab: { shortName: 'Broome Marine Slab', defaultSide: 'bottom' },
  darwin_fish_slab: { shortName: 'Darwin Fish Slab', defaultSide: 'right' },
  toolebuc_opal_matrix: { shortName: 'Toolebuc Opal', defaultSide: 'right' },
  glendonite_cluster: { shortName: 'Glendonite Cluster', defaultSide: 'right' },
  coober_pedy_opal_matrix: { shortName: 'Coober Pedy Opal', defaultSide: 'left' },
  lightning_ridge_black_opal: { shortName: 'Black Opal Matrix', defaultSide: 'left' },
  wonthaggi_polar_rift_matrix: { shortName: 'Wonthaggi Bonebed', defaultSide: 'right' },
  tasmanian_pollen_leaf_matrix: { shortName: 'TAS Pollen & Leaf', defaultSide: 'left' },
  tamar_dolerite_rift_bed: { shortName: 'Tamar Dolerite Rift', defaultSide: 'bottom' },
  carnarvon_birdrong_matrix: { shortName: 'Carnarvon Birdrong', defaultSide: 'left' },
  gingin_chalk_bed: { shortName: 'Gingin Chalk Bed', defaultSide: 'left' },
  maryborough_coal_decapod_bed: { shortName: 'Maryborough Decapod', defaultSide: 'bottom' },
  wahgi_marine_float: { shortName: 'Wahgi Float (PNG)', defaultSide: 'top' },
  wahgi_slope_buoy: { shortName: 'Wahgi Slope Buoy', defaultSide: 'left' },
  ieru_reef_buoy: { shortName: 'Ieru Reef Buoy', defaultSide: 'top' },
  mullens_shallows_buoy: { shortName: 'Mullens Buoy', defaultSide: 'right' },
  wahgi_foraminifera_matrix: { shortName: 'Wahgi Foram Mudstone', defaultSide: 'left' },
  ieru_chim_ammonite_matrix: { shortName: 'Ieru-Chim Ammonites', defaultSide: 'right' },
  mullens_echinoid_bivalve_bed: { shortName: 'Mullens Reef Bed', defaultSide: 'bottom' },
  mangahouanga_island_camp: { shortName: 'Mangahouanga Camp', defaultSide: 'top' },
  conway_research_float: { shortName: 'Conway Research Float', defaultSide: 'right' },
  conway_marine_bed: { shortName: 'Conway Marine Bed', defaultSide: 'bottom' },
  okarahia_sandstone_shelf: { shortName: 'Okarahia Shelf', defaultSide: 'right' },
  kahuitara_tuff_reef: { shortName: 'Kahuitara Tuff Reef', defaultSide: 'left' },
  nc_reemergence_flora_matrix: { shortName: 'NC Uplift Flora Bed', defaultSide: 'bottom' },
  ontong_java_float: { shortName: 'Ontong Java Float', defaultSide: 'top' },
  south_solomon_morb_float: { shortName: 'Guadalcanal MORB Buoy', defaultSide: 'left' },
  makira_tuff_float: { shortName: 'Makira Tuff Float', defaultSide: 'right' },
  malaita_radiolarian_mudstone: { shortName: 'Malaita Mudstone', defaultSide: 'left' },
  solomon_chert_limestone: { shortName: 'Pelagic Chert Limestone', defaultSide: 'right' },
  makira_tuffaceous_bed: { shortName: 'Makira Tuff Bed', defaultSide: 'bottom' },
  south_solomon_morb_pillow: { shortName: 'South Solomon MORB', defaultSide: 'bottom' },
  neuquen_huincul_camp: { shortName: 'Huincul Badlands Camp', defaultSide: 'top' },
  candeleros_buitrera_bluff: { shortName: 'La Buitrera Bluffs', defaultSide: 'left' },
  limay_braided_ford: { shortName: 'Río Limay Ford', defaultSide: 'right' },
  patagonia_huincul_bonebed: { shortName: 'Huincul Titan Bonebed', defaultSide: 'bottom' },
  candeleros_buitrera_sandstone: { shortName: 'Candeleros Sandstone', defaultSide: 'left' },
  santa_marta_polar_camp: { shortName: 'Santa Marta Uplands', defaultSide: 'top' },
  snow_hill_fjord_float: { shortName: 'Snow Hill Fjord', defaultSide: 'right' },
  vega_cape_lamb_camp: { shortName: 'Vega Island · Cape Lamb', defaultSide: 'left' },
  antarctica_snow_hill_bed: { shortName: 'Snow Hill Ammonites', defaultSide: 'bottom' },
  santa_marta_nothofagus_bed: { shortName: 'Santa Marta Flora Bed', defaultSide: 'left' },
  gingin_chalk_station: { shortName: 'Gingin Chalk Station', defaultSide: 'top' },
  molecap_greensand_pier: { shortName: 'Molecap Greensand Pier', defaultSide: 'right' },
  miria_marl_reef_buoy: { shortName: 'Miria Marl Dive Buoy', defaultSide: 'right' },
  wa_miria_marl_bed: { shortName: 'Miria Marl Cephalopods', defaultSide: 'bottom' },
  gingin_greensand_bed: { shortName: 'Molecap & Gingin Chalk', defaultSide: 'left' },
  lord_howe_rift_camp: { shortName: 'Lord Howe Horst', defaultSide: 'top' },
  tasman_graben_float: { shortName: 'Tasman Graben Buoy', defaultSide: 'right' },
  tasman_rift_basalt_bed: { shortName: 'Tasman Rift Basalt', defaultSide: 'bottom' },
  lord_howe_shelf_matrix: { shortName: 'Lord Howe Shelf', defaultSide: 'left' },
  colville_delta_camp: { shortName: 'Colville Delta Camp', defaultSide: 'top' },
  prince_creek_bluff: { shortName: 'Prince Creek Quarry', defaultSide: 'left' },
  nanushuk_panthalassa_pier: { shortName: 'Nanushuk Pier', defaultSide: 'right' },
  beringia_prince_creek_bed: { shortName: 'Prince Creek Bonebed', defaultSide: 'left' },
  nanushuk_panthalassa_matrix: { shortName: 'Nanushuk Matrix', defaultSide: 'bottom' },
  anacleto_river_camp: { shortName: 'Anacleto Camp (AR)', defaultSide: 'top' },
  anacleto_araucaria_terrace: { shortName: 'Araucaria Terrace', defaultSide: 'right' },
  anacleto_abelisaur_skull_bed: { shortName: 'Abelisaur Sandstone', defaultSide: 'bottom' },
  cedar_mountain_outpost: { shortName: 'Cedar Mountain (UT)', defaultSide: 'top' },
  coahuila_pen_delta: { shortName: 'Pen Delta (Coahuila)', defaultSide: 'right' },
  cedar_mtn_abydosaurus_quarry: { shortName: 'Abydosaurus Quarry', defaultSide: 'left' },
  coahuila_acantholipan_marl: { shortName: 'Acantholipan Marl', defaultSide: 'bottom' },
  folkestone_cliff_camp: { shortName: 'Folkestone Cliffs (UK)', defaultSide: 'top' },
  kent_greensand_foreshore: { shortName: 'Kent Greensand', defaultSide: 'right' },
  folkestone_scute_marl: { shortName: 'Folkestone Scute Marl', defaultSide: 'bottom' },
  landslide_butte_camp: { shortName: 'Landslide Butte (MT)', defaultSide: 'top' },
  milk_river_conifer_bend: { shortName: 'Milk River Conifer Bend', defaultSide: 'left' },
  landslide_butte_boss_quarry: { shortName: 'Boss-Skull Quarry', defaultSide: 'bottom' },
  bynum_floodplain_camp: { shortName: 'Bynum Floodplain (MT)', defaultSide: 'top' },
  choteau_hadrosaur_flats: { shortName: 'Choteau Flats', defaultSide: 'right' },
  bynum_acristavus_skull_bed: { shortName: 'Acristavus Skull Bed', defaultSide: 'bottom' },
  hell_creek_jordan_camp: { shortName: 'Jordan Camp · Hell Creek', defaultSide: 'top' },
  garfield_raptor_coulie: { shortName: 'Garfield Raptor Coulee', defaultSide: 'left' },
  hell_creek_acheroraptor_channel: { shortName: 'Acheroraptor Channel', defaultSide: 'bottom' },
  atoka_bayou_camp: { shortName: 'Atoka Bayou (OK)', defaultSide: 'top' },
  antlers_cypress_delta: { shortName: 'Antlers Cypress Delta', defaultSide: 'right' },
  atoka_acro_spine_quarry: { shortName: 'Acro Spine Quarry', defaultSide: 'bottom' },
  paso_cordova_camp: { shortName: 'Paso Córdova (AR)', defaultSide: 'top' },
  bajo_carpa_dunes: { shortName: 'Bajo de la Carpa Dunes', defaultSide: 'left' },
  paso_cordova_alvarezsaur_bed: { shortName: 'Achillesaurus Sandstone', defaultSide: 'bottom' },
  burkhant_river_camp: { shortName: 'Burkhant Camp (MN)', defaultSide: 'top' },
  bayan_shireh_meander: { shortName: 'Bayan Shireh Meander', defaultSide: 'right' },
  burkhant_achillobator_bed: { shortName: 'Achillobator Quarry', defaultSide: 'bottom' },
  abdrant_nuru_camp: { shortName: 'Abdrant Nuru (MN)', defaultSide: 'top' },
  alagteeg_braided_basin: { shortName: 'Alagteeg Braided Flats', defaultSide: 'left' },
  abdrant_caudal_quarry: { shortName: 'Abdarainurus Quarry', defaultSide: 'bottom' },
  anacleto_patagonia_camp: { shortName: 'Anacleto (AR)', defaultSide: 'top' },
  burkhant_gobi_camp: { shortName: 'Burkhant Gobi (MN)', defaultSide: 'top' },
  hell_creek_corridor_camp: { shortName: 'Hell Creek & AB', defaultSide: 'top' },
  two_medicine_bynum_camp: { shortName: 'Bynum Two Med (MT)', defaultSide: 'left' },
  two_medicine_butte_camp: { shortName: 'Landslide Butte (MT)', defaultSide: 'top' },
  cedar_mountain_utah_camp: { shortName: 'Cedar Mountain (UT)', defaultSide: 'left' },
  antlers_atoka_ok_camp: { shortName: 'Antlers Bayou (OK)', defaultSide: 'left' },
  coahuila_pen_camp: { shortName: 'Coahuila Pen (MX)', defaultSide: 'left' },
  patagonia_anacleto_redbed: { shortName: 'Anacleto Redbed', defaultSide: 'bottom' },
  folkestone_chalk_cliff: { shortName: 'Folkestone Chalk Seam', defaultSide: 'bottom' },
  laramidia_coahuila_marl: { shortName: 'Laramidia & Pen Marl', defaultSide: 'bottom' },
  adamantina_brazil_camp: { shortName: 'Adamantina (BR)', defaultSide: 'top' },
  nemegt_bugin_tsav_camp: { shortName: 'Nemegt Gobi (MN)', defaultSide: 'top' },
  wahweap_utah_camp: { shortName: 'Wahweap (UT)', defaultSide: 'left' },
  sebes_hateg_camp: { shortName: 'Hațeg Island (RO)', defaultSide: 'top' },
  adamantina_bauru_redbed: { shortName: 'Bauru Sandstone', defaultSide: 'bottom' },
  sebes_hateg_island_bed: { shortName: 'Hațeg Island Mudstone', defaultSide: 'bottom' },
  jehol_chaoyang_camp: { shortName: 'Jehol (CN)', defaultSide: 'top' },
  xiaoxiong_linhai_camp: { shortName: 'Linhai (CN)', defaultSide: 'right' },
  cambridge_greensand_camp: { shortName: 'Cambridge (UK)', defaultSide: 'left' },
  cremlingen_speeton_camp: { shortName: 'Speeton Sea (DE/UK)', defaultSide: 'top' },
  purbeck_swanage_camp: { shortName: 'Purbeck (UK)', defaultSide: 'left' },
  allen_patagonia_camp: { shortName: 'Allen FM (AR)', defaultSide: 'bottom' },
  tarrant_texas_camp: { shortName: 'Tarrant (TX)', defaultSide: 'right' },
  altan_uul_nemegt_camp: { shortName: 'Altan Uul (MN)', defaultSide: 'top' },
  jehol_tuff_feather_shale: { shortName: 'Jehol Feather Shale', defaultSide: 'bottom' },
  speeton_ichthyosaur_clay: { shortName: 'Speeton Marine Clay', defaultSide: 'bottom' },
  bissekty_kyzylkum_camp: { shortName: 'Bissekty (UZ)', defaultSide: 'top' },
  lano_trevino_camp: { shortName: 'Laño (ES)', defaultSide: 'left' },
  lo_hueco_cuenca_camp: { shortName: 'Lo Hueco (ES)', defaultSide: 'left' },
  marilia_bauru_camp: { shortName: 'Marília (BR)', defaultSide: 'right' },
  bahariya_oasis_camp: { shortName: 'Bahariya (EG)', defaultSide: 'left' },
  bissekty_river_bonebed: { shortName: 'Bissekty Bonebed', defaultSide: 'bottom' },
  bahariya_mangrove_sandstone: { shortName: 'Bahariya Mangroves', defaultSide: 'bottom' },
  suncarved_basecamp: { shortName: 'Canyon Outpost', defaultSide: 'top' },
  suncarved_lost_temple: { shortName: 'Lost Oasis Temple', defaultSide: 'right' },
  suncarved_aquifer_cave: { shortName: 'Aquifer Grotto', defaultSide: 'bottom' },
  suncarved_lava_cave: { shortName: 'Magma Forge Cave', defaultSide: 'left' },
  suncarved_dry_mineral_cave: { shortName: 'Crystal Shaft Cave', defaultSide: 'left' },
  suncarved_crater_oasis: { shortName: 'Emerald Oasis', defaultSide: 'right' },
  suncarved_sandstone_slate_seam: { shortName: 'Slate Vein', defaultSide: 'bottom' },
  suncarved_magma_prism_vein: { shortName: 'Magma Prism Gorge', defaultSide: 'bottom' },
  suncarved_far_mesa: { shortName: 'Far Mesa Expedition', defaultSide: 'left' },
  fort_a_la_corne_sk_camp: { shortName: 'Fort à la Corne (SK)', defaultSide: 'bottom' },
  candle_lake_sk_camp: { shortName: 'Candle Lake (SK)', defaultSide: 'right' },
  bittern_waskesiu_sk_camp: { shortName: 'Bittern · Waskesiu (SK)', defaultSide: 'left' },
  south_montreal_molanosa_camp: { shortName: 'Molanosa (SK)', defaultSide: 'left' },
  west_montreal_uplands_camp: { shortName: 'W. Montreal Uplands (SK)', defaultSide: 'top' },
  montreal_lake_sk_camp: { shortName: 'Montreal Lake (SK)', defaultSide: 'top' },
  narrow_hills_sk_camp: { shortName: 'Narrow Hills (SK)', defaultSide: 'right' },
  ruttan_greenstone_mb_camp: { shortName: 'Ruttan Ridge (MB)', defaultSide: 'top' },
  moak_lake_mb_camp: { shortName: 'Moak Lake (MB)', defaultSide: 'top' },
  kelsey_split_lake_camp: { shortName: 'Kelsey Inlet (MB)', defaultSide: 'top' },
  south_split_lake_camp: { shortName: 'South Split Lake (MB)', defaultSide: 'right' },
  gauer_chapman_mb_camp: { shortName: 'Gauer-Chapman (MB)', defaultSide: 'top' },
  ilford_kettle_mb_camp: { shortName: 'Ilford–Kettle (MB)', defaultSide: 'right' },
  kelsey_copper_ore_vein: { shortName: 'Kelsey Copper Vein', defaultSide: 'bottom' },
  burntwood_iron_ore_bluff: { shortName: 'Burntwood Iron Bluff', defaultSide: 'bottom' },
  pikwitonei_quartz_flint_bluff: { shortName: 'Pikwitonei Quartz/Flint', defaultSide: 'bottom' },
  ruttan_vhms_copper_sulfide: { shortName: 'Ruttan VHMS Copper/Sulfur', defaultSide: 'bottom' },
  fort_a_la_corne_kimberlite_amber: { shortName: 'Kimberlite Amber Pipe', defaultSide: 'bottom' },
  ilford_nelson_limestone_shelf: { shortName: 'Lower Nelson Limestone', defaultSide: 'bottom' },
  delaronde_big_river_sk_camp: { shortName: 'Delaronde (SK)', defaultSide: 'left' },
  emma_lake_spruce_home_sk_camp: { shortName: 'Emma Lake (SK)', defaultSide: 'top' },
  east_prince_albert_forks_sk_camp: { shortName: 'PA Forks (SK)', defaultSide: 'right' },
  wakaw_south_sask_sk_camp: { shortName: 'Wakaw (SK)', defaultSide: 'left' },
  weyburn_souris_sk_camp: { shortName: 'Weyburn (SK)', defaultSide: 'bottom' },
  neepawa_manitoba_escarpment_mb_camp: { shortName: 'Neepawa (MB)', defaultSide: 'bottom' },
  lake_superior_slate_islands_on_camp: { shortName: 'Slate Islands (ON)', defaultSide: 'top' },
  halton_niagara_escarpment_on_camp: { shortName: 'Niagara Esc. (ON)', defaultSide: 'bottom' },
  small_point_casco_me_camp: { shortName: 'Casco Coast (ME)', defaultSide: 'bottom' },
  weymouth_st_marys_bay_ns_camp: { shortName: 'Weymouth (NS)', defaultSide: 'left' },
  digby_gut_annapolis_basin_ns_camp: { shortName: 'Digby Gut (NS)', defaultSide: 'top' },
  annapolis_fundy_margin_ns_camp: { shortName: 'Annapolis (NS)', defaultSide: 'top' },
  tobeatic_lake_rossignol_ns_camp: { shortName: 'Tobeatic (NS)', defaultSide: 'bottom' },
  bridgewater_south_shore_ns_camp: { shortName: 'Bridgewater (NS)', defaultSide: 'bottom' },
  musquodoboit_chaswood_ns_camp: { shortName: 'Chaswood (NS)', defaultSide: 'right' },
  chignecto_cumberland_coal_ns_camp: { shortName: 'Chignecto Coal (NS/NB)', defaultSide: 'top' },
  northumberland_strait_pei_nb_camp: { shortName: 'PEI Redbeds (NB/PEI)', defaultSide: 'right' },
};

function drawVariableRiverRibbon(
  ctx: CanvasRenderingContext2D,
  pts: SplineMapPoint[],
  worldToScreen: (wx: number, wz: number) => { x: number; y: number },
  pixelsPerMeter: number,
  fillStyle: string,
  strokeStyle: string
) {
  if (pts.length < 2) return;
  const leftBank: { x: number; y: number }[] = [];
  const rightBank: { x: number; y: number }[] = [];

  for (let i = 0; i < pts.length; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    const hw = Math.max(2.2, pts[i].halfWidth);
    const lPt = worldToScreen(pts[i].x + nx * hw, pts[i].z + nz * hw);
    const rPt = worldToScreen(pts[i].x - nx * hw, pts[i].z - nz * hw);
    leftBank.push(lPt);
    rightBank.push(rPt);
  }

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(leftBank[0].x, leftBank[0].y);
  for (let i = 1; i < leftBank.length; i++) {
    ctx.lineTo(leftBank[i].x, leftBank[i].y);
  }
  for (let i = rightBank.length - 1; i >= 0; i--) {
    ctx.lineTo(rightBank[i].x, rightBank[i].y);
  }
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = Math.max(1.2, Math.min(2.6, pixelsPerMeter * 1.4));
  ctx.stroke();
  ctx.restore();
}

function formatCompassBearing(rad: number): { bearing: number; cardinal: string } {
  const deg = (((rad * 180) / Math.PI) % 360 + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return {
    bearing: Math.round(deg) % 360,
    cardinal: dirs[Math.round(deg / 45) % 8],
  };
}

export const LocationMapModal: React.FC<LocationMapModalProps> = ({
  isOpen,
  onClose,
  activeRegion,
  onCharterFlight,
  onGenerateNewSector,
  onOpenPaleoGlobe,
  playerPos,
  playerHeading,
  activeBeaconId,
  onSetBeacon,
  onFastTravel,
  discoveredPermianEras,
  collectedPermianSpecimens,
  discoveredAlbertaEras,
  collectedAlbertaSpecimens,
  discoveredIceAgeZones,
  collectedIceAgeSpecimens,
  discoveredKemKemZones,
  collectedKemKemSpecimens,
  eromangaSlice,
  onChangeEromangaSlice,
  zealandiaSlice,
  onChangeZealandiaSlice,
  laramidiaSlice,
  onChangeLaramidiaSlice,
  playerOutposts = [],
}) => {
  const [pinFilter, setPinFilter] = useState<'all' | 'camps' | 'outposts' | 'outcrops'>('all');
  const normRegion = normalizeExpeditionRegionId(activeRegion);
  const [mapViewMode, setMapViewMode] = useState<'puzzle_atlas' | 'local_topo'>(() =>
    normRegion === 'eromanga_winton' ? 'puzzle_atlas' : 'local_topo'
  );
  useEffect(() => {
    setMapViewMode(normRegion === 'eromanga_winton' ? 'puzzle_atlas' : 'local_topo');
  }, [normRegion]);
  const activeEromangaSlice = eromangaSlice ?? getEromangaSlice();
  const activeZealandiaSlice = zealandiaSlice ?? getZealandiaSlice();
  const activeLaramidiaSlice = laramidiaSlice ?? getLaramidiaSlice();
  const activeRegionSpec = getEraWorldSpec(normRegion);
  const isCutler = activeRegionSpec.terrainMode === 'legacy_cutler';
  const isIceAge = activeRegionSpec.terrainMode === 'legacy_ice_age';
  const isKemKem = activeRegionSpec.terrainMode === 'legacy_kem_kem';
  const isPaleoDem = activeRegionSpec.terrainMode === 'paleo_dem';
  const isRealDem = isRealDemRegion(normRegion);
  const activeKemKemSector = isKemKem ? getActiveKemKemSector() : null;
  const activeRealSector = isRealDem ? getActiveRealLocationSector(normRegion) : null;
  const realSectorIdx = isRealDem
    ? isKemKem
      ? getKemKemSectorIndex()
      : getRealLocationSectorIndex(normRegion)
    : -1;
  const topoBounds = useMemo(() => getTopoBounds(normRegion), [normRegion]);

  // Strict zero-duplicate locality pin guard across every region
  const activeLocalities = useMemo(() => {
    let raw: RealLocality[];
    if (isKemKem) {
      raw = KEM_KEM_LOCALITIES;
    } else if (isIceAge) {
      raw = ICE_AGE_LOCALITIES;
    } else if (isCutler) {
      raw = CUTLER_LOCALITIES;
    } else if (normRegion === 'lost_basin') {
      raw = LOST_BASIN_LOCALITIES;
    } else {
      const camps: RealLocality[] = activeRegionSpec.spawnCamps.map((c) => {
        const gps = GeoProjection.metersToLatLon(c.worldX, c.worldZ, normRegion);
        return {
          id: c.id,
          name: c.name,
          lat: gps.lat,
          lon: gps.lon,
          worldX: c.worldX,
          worldZ: c.worldZ,
          elevationASL: Math.round(RealTerrainDEM.getOverviewElevationASL(c.worldX, c.worldZ).elevationASL),
          category: c.category,
          description: c.description,
          historicalSignificance: c.historicalSignificance,
        };
      });
      const filteredOutcrops =
        normRegion === 'zealandia'
          ? activeRegionSpec.outcrops.filter((o) =>
              activeZealandiaSlice === 'nc_reemergence_30ma'
                ? o.id === 'nc_reemergence_flora_matrix'
                : o.id !== 'nc_reemergence_flora_matrix'
            )
          : activeRegionSpec.outcrops;
      const outcrops: RealLocality[] = filteredOutcrops.map((o) => {
        const gps = GeoProjection.metersToLatLon(o.x, o.z, normRegion);
        return {
          id: o.id,
          name: o.name,
          lat: gps.lat,
          lon: gps.lon,
          worldX: o.x,
          worldZ: o.z,
          elevationASL: Math.round(RealTerrainDEM.getOverviewElevationASL(o.x, o.z).elevationASL),
          category: 'geological',
          description: o.description,
          historicalSignificance: o.strataLabel,
        };
      });
      raw = [...camps, ...outcrops];
    }
    return Array.from(new Map(raw.map((loc) => [loc.id, loc])).values());
  }, [isKemKem, isIceAge, isCutler, normRegion, activeRegionSpec, activeZealandiaSlice]);

  const [charterWing, setCharterWing] = useState<'standard' | 'universe'>(() =>
    normRegion === 'eromanga_winton' || GLOBAL_CRETACEOUS_SECTOR_IDS.includes(normRegion)
      ? 'universe'
      : 'standard'
  );
  const [charterEraTab, setCharterEraTab] = useState<EraCategoryId>(activeRegionSpec.eraCategory);
  useEffect(() => {
    setCharterEraTab(activeRegionSpec.eraCategory);
    if (normRegion === 'eromanga_winton' || GLOBAL_CRETACEOUS_SECTOR_IDS.includes(normRegion)) {
      setCharterWing('universe');
    }
  }, [activeRegionSpec.eraCategory, normRegion]);

  const charterEraWorlds = useMemo(
    () =>
      getWorldsByEraCategory(charterEraTab).filter(
        (w) => w.id !== normRegion && !GLOBAL_CRETACEOUS_SECTOR_IDS.includes(w.id)
      ),
    [charterEraTab, normRegion]
  );

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [viewportSize, setViewportSize] = useState({ width: 720, height: 560 });
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [demStatus, setDemStatus] = useState<DEMStatusInfo>(() => RealTerrainDEM.getDEMStatus());
  const [isSlowDem, setIsSlowDem] = useState(false);
  const [isAttributionOpen, setIsAttributionOpen] = useState(false);
  const pendingSinceRef = useRef<number | null>(null);

  // Fit dynamically inside expandable world bounds (with full atlas & smooth 0.25x–4.0x zoom)
  const defaultFit = useMemo(() => {
    if (normRegion === 'eromanga_winton') {
      return {
        centerX: (EROMANGA_ATLAS_BOUNDS.minX + EROMANGA_ATLAS_BOUNDS.maxX) * 0.5,
        centerZ: (EROMANGA_ATLAS_BOUNDS.minZ + EROMANGA_ATLAS_BOUNDS.maxZ) * 0.5,
        spanX: 8600,
        spanZ: 7800,
      };
    }
    const span = isKemKem || isPaleoDem ? 3960 : 3920;
    return {
      centerX: 0,
      centerZ: 0,
      spanX: span,
      spanZ: span,
    };
  }, [normRegion, isKemKem, isPaleoDem]);

  const [camera, setCamera] = useState({
    centerX: 0,
    centerZ: 0,
    zoom: normRegion === 'eromanga_winton' ? 0.45 : 1.0,
  });

  useEffect(() => {
    setCamera({
      centerX: normRegion === 'eromanga_winton' ? -100 : 0,
      centerZ: normRegion === 'eromanga_winton' ? -100 : 0,
      zoom: normRegion === 'eromanga_winton' ? 0.45 : 1.0,
    });
  }, [normRegion]);

  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startCenterX: number;
    startCenterZ: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    startCenterX: 0,
    startCenterZ: 0,
    moved: false,
  });
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setIsSlowDem(false);
    pendingSinceRef.current = null;
    if (isRealDemRegion(normRegion) && normRegion !== 'eromanga_winton') {
      // Strictly cap DEM prefetch to the immediate local window around the explorer (MAX 8 tiles)
      RealTerrainDEM.prefetchAroundWorld(playerPos.x, playerPos.z, 600);
      if (normRegion === 'cutler_permian') {
        RealTerrainDEM.prefetchTile(34.9099, -109.8068, 13);
      }
    }
    const evaluateDem = () => {
      const next = RealTerrainDEM.getDEMStatus();
      setDemStatus(next);
      if (normRegion === 'eromanga_winton') {
        pendingSinceRef.current = null;
        setIsSlowDem(false);
        return;
      }
      if (next.pendingCount > 0) {
        if (pendingSinceRef.current === null) {
          pendingSinceRef.current = Date.now();
        } else if (Date.now() - pendingSinceRef.current >= 3200) {
          setIsSlowDem(true);
        }
      } else {
        pendingSinceRef.current = null;
        setIsSlowDem(false);
      }
    };
    evaluateDem();
    const unsub = RealTerrainDEM.onTileLoaded(evaluateDem);
    const intervalId = window.setInterval(evaluateDem, 1000);
    return () => {
      unsub();
      window.clearInterval(intervalId);
    };
  }, [isOpen, normRegion, realSectorIdx]);

  useEffect(() => {
    if (!isOpen) return;
    const el = viewportRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 10 && rect.height > 10) {
        setViewportSize({ width: rect.width, height: rect.height });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isOpen]);

  const basePixelsPerMeter = useMemo(() => {
    const sx = viewportSize.width / defaultFit.spanX;
    const sz = viewportSize.height / defaultFit.spanZ;
    return normRegion === 'eromanga_winton' ? Math.min(sx, sz) : Math.max(sx, sz);
  }, [viewportSize.width, viewportSize.height, defaultFit.spanX, defaultFit.spanZ, normRegion]);

  const fullAtlasFitZoom = useMemo(() => {
    if (normRegion !== 'eromanga_winton') return 1.0;
    const worldSpanX = topoBounds.maxX - topoBounds.minX;
    const worldSpanZ = topoBounds.maxZ - topoBounds.minZ;
    const fitPPM = Math.min(viewportSize.width / worldSpanX, viewportSize.height / worldSpanZ);
    return clamp(fitPPM / Math.max(0.0001, basePixelsPerMeter), 0.25, 1.0);
  }, [normRegion, topoBounds, viewportSize.width, viewportSize.height, basePixelsPerMeter]);

  const minZoom = useMemo(() => {
    if (normRegion === 'eromanga_winton') {
      return 0.25;
    }
    const worldSpanX = topoBounds.maxX - topoBounds.minX;
    const worldSpanZ = topoBounds.maxZ - topoBounds.minZ;
    const minFillPPM = Math.max(viewportSize.width / worldSpanX, viewportSize.height / worldSpanZ);
    return Math.max(0.75, minFillPPM / Math.max(0.0001, basePixelsPerMeter));
  }, [normRegion, viewportSize.width, viewportSize.height, topoBounds, basePixelsPerMeter]);

  const maxZoom = normRegion === 'eromanga_winton' ? 4.0 : 6.5;

  const effectiveZoom = clamp(camera.zoom, minZoom, maxZoom);
  const pixelsPerMeter = basePixelsPerMeter * effectiveZoom;

  const clampCameraCenter = useCallback(
    (cx: number, cz: number, ppm: number) => {
      const halfVisW = (viewportSize.width * 0.5) / Math.max(0.0001, ppm);
      const halfVisH = (viewportSize.height * 0.5) / Math.max(0.0001, ppm);
      const minX = topoBounds.minX + halfVisW;
      const maxX = topoBounds.maxX - halfVisW;
      const minZ = topoBounds.minZ + halfVisH;
      const maxZ = topoBounds.maxZ - halfVisH;
      return {
        centerX: minX <= maxX ? clamp(cx, minX, maxX) : (topoBounds.minX + topoBounds.maxX) * 0.5,
        centerZ: minZ <= maxZ ? clamp(cz, minZ, maxZ) : (topoBounds.minZ + topoBounds.maxZ) * 0.5,
      };
    },
    [viewportSize.width, viewportSize.height, topoBounds]
  );

  const clampedCamCenter = useMemo(
    () => clampCameraCenter(camera.centerX, camera.centerZ, pixelsPerMeter),
    [clampCameraCenter, camera.centerX, camera.centerZ, pixelsPerMeter]
  );

  const worldToScreen = useCallback(
    (wx: number, wz: number) => {
      return {
        x: viewportSize.width * 0.5 + (wx - clampedCamCenter.centerX) * pixelsPerMeter,
        y: viewportSize.height * 0.5 + (wz - clampedCamCenter.centerZ) * pixelsPerMeter,
      };
    },
    [viewportSize.width, viewportSize.height, clampedCamCenter.centerX, clampedCamCenter.centerZ, pixelsPerMeter]
  );

  // Render topographic canvas + full CustomRiverSystem vector overlay + Ford gravel bars + Waterfall crest
  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.floor(viewportSize.width));
    const h = Math.max(1, Math.floor(viewportSize.height));
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const topo = getOrBuildTopoMap(
      demStatus.dataVersion,
      normRegion,
      activeEromangaSlice,
      activeZealandiaSlice,
      activeLaramidiaSlice
    );
    const paths = CustomRiverSystem.getRiverSplinePaths();

    ctx.save();
    ctx.scale(dpr, dpr);

    ctx.fillStyle =
      normRegion === 'eromanga_winton'
        ? '#0d2230'
        : isKemKem
          ? '#1d120c'
          : isIceAge
            ? '#11191f'
            : isCutler
              ? '#1c120e'
              : isPaleoDem
                ? '#131614'
                : '#1b1713';
    ctx.fillRect(0, 0, w, h);

    // 1. Baked hillshade + hypsometric bands + contours
    const tl = worldToScreen(topo.minX, topo.minZ);
    const br = worldToScreen(topo.maxX, topo.maxZ);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(topo.canvas, tl.x, tl.y, br.x - tl.x, br.y - tl.y);

    // 2. Crisp vector river system overlay
    if (isPaleoDem) {
      const [mr, mg, mb] = hexToRgb(activeRegionSpec.shader.midWaterHex);
      const [sr, sg, sb] = hexToRgb(activeRegionSpec.shader.shallowWaterHex);
      const riverFill = `rgba(${mr}, ${mg}, ${mb}, 0.78)`;
      const riverStroke = `rgba(${sr}, ${sg}, ${sb}, 0.72)`;
      if (paths.oxbowEast && paths.oxbowEast.length >= 2) {
        drawVariableRiverRibbon(ctx, paths.oxbowEast, worldToScreen, pixelsPerMeter, riverFill, riverStroke);
      }
      if (paths.oxbowSouth && paths.oxbowSouth.length >= 2) {
        drawVariableRiverRibbon(ctx, paths.oxbowSouth, worldToScreen, pixelsPerMeter, riverFill, riverStroke);
      }
      if (paths.tributarySecondary && paths.tributarySecondary.length >= 2) {
        drawVariableRiverRibbon(ctx, paths.tributarySecondary, worldToScreen, pixelsPerMeter, riverFill, riverStroke);
      }
      drawVariableRiverRibbon(ctx, paths.tributary, worldToScreen, pixelsPerMeter, riverFill, riverStroke);
      drawVariableRiverRibbon(ctx, paths.mainRiver, worldToScreen, pixelsPerMeter, riverFill, riverStroke);
    } else if (isKemKem) {
      if (paths.tributarySecondary && paths.tributarySecondary.length >= 2) {
        drawVariableRiverRibbon(
          ctx,
          paths.tributarySecondary,
          worldToScreen,
          pixelsPerMeter,
          'rgba(40, 138, 128, 0.76)',
          'rgba(176, 224, 208, 0.68)'
        );
      }
      drawVariableRiverRibbon(
        ctx,
        paths.tributary,
        worldToScreen,
        pixelsPerMeter,
        'rgba(44, 146, 134, 0.78)',
        'rgba(182, 232, 214, 0.70)'
      );
      drawVariableRiverRibbon(
        ctx,
        paths.mainRiver,
        worldToScreen,
        pixelsPerMeter,
        'rgba(38, 136, 128, 0.82)',
        'rgba(192, 238, 222, 0.78)'
      );
    } else if (isIceAge) {
      // North glacial meltwater outflow + South braided bar channel
      drawVariableRiverRibbon(
        ctx,
        paths.tributary,
        worldToScreen,
        pixelsPerMeter,
        'rgba(66, 198, 214, 0.80)',
        'rgba(196, 246, 255, 0.78)'
      );
      if (paths.tributarySecondary && paths.tributarySecondary.length >= 2) {
        drawVariableRiverRibbon(
          ctx,
          paths.tributarySecondary,
          worldToScreen,
          pixelsPerMeter,
          'rgba(58, 188, 206, 0.76)',
          'rgba(186, 240, 248, 0.70)'
        );
      }
      // Braided St. Mary Glacial Meltwater Main River
      drawVariableRiverRibbon(
        ctx,
        paths.mainRiver,
        worldToScreen,
        pixelsPerMeter,
        'rgba(46, 182, 204, 0.84)',
        'rgba(202, 248, 255, 0.82)'
      );
      // Frozen Glacial Kettle Ponds in Boreal Spruce moraine
      for (const kp of ICE_AGE_KETTLE_PONDS) {
        const pt = worldToScreen(kp.centerX, kp.centerZ);
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(
          pt.x,
          pt.y,
          Math.max(5, kp.radiusX * pixelsPerMeter),
          Math.max(4, kp.radiusZ * pixelsPerMeter),
          0,
          0,
          Math.PI * 2
        );
        ctx.fillStyle = 'rgba(184, 232, 245, 0.82)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(232, 250, 255, 0.9)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }
    } else if (isCutler) {
      // Lime Creek Wash & Honaker Creek Wash (pale dry salt-wash corridors)
      drawVariableRiverRibbon(
        ctx,
        paths.tributary,
        worldToScreen,
        pixelsPerMeter,
        'rgba(218, 186, 152, 0.65)',
        'rgba(166, 98, 66, 0.72)'
      );
      if (paths.tributarySecondary && paths.tributarySecondary.length >= 2) {
        drawVariableRiverRibbon(
          ctx,
          paths.tributarySecondary,
          worldToScreen,
          pixelsPerMeter,
          'rgba(218, 186, 152, 0.65)',
          'rgba(166, 98, 66, 0.72)'
        );
      }
      // Calamites Oasis spring-fed lagoon
      drawVariableRiverRibbon(
        ctx,
        paths.oxbowEast,
        worldToScreen,
        pixelsPerMeter,
        'rgba(30, 146, 128, 0.78)',
        'rgba(168, 232, 212, 0.65)'
      );
      // Cutler Red-Bed River & Goosenecks Channel
      drawVariableRiverRibbon(
        ctx,
        paths.mainRiver,
        worldToScreen,
        pixelsPerMeter,
        'rgba(34, 126, 154, 0.80)',
        'rgba(164, 224, 238, 0.72)'
      );
      // 3 Terraced Turquoise-Green Pangaean Bayou Ash-Spring Tarns (~260 Ma)
      for (const tarn of PANGAEAN_BAYOU_TARNS) {
        const pt = worldToScreen(tarn.centerX, tarn.centerZ);
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(
          pt.x,
          pt.y,
          Math.max(5, tarn.radiusX * pixelsPerMeter),
          Math.max(4, tarn.radiusZ * pixelsPerMeter),
          0,
          0,
          Math.PI * 2
        );
        ctx.fillStyle = 'rgba(54, 188, 162, 0.84)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(170, 238, 216, 0.85)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }
    } else {
      drawVariableRiverRibbon(
        ctx,
        paths.oxbowEast,
        worldToScreen,
        pixelsPerMeter,
        'rgba(33, 134, 152, 0.72)',
        'rgba(145, 224, 232, 0.58)'
      );
      drawVariableRiverRibbon(
        ctx,
        paths.oxbowSouth,
        worldToScreen,
        pixelsPerMeter,
        'rgba(33, 134, 152, 0.72)',
        'rgba(145, 224, 232, 0.58)'
      );
      drawVariableRiverRibbon(
        ctx,
        paths.tributary,
        worldToScreen,
        pixelsPerMeter,
        'rgba(44, 158, 190, 0.80)',
        'rgba(170, 235, 245, 0.65)'
      );
      if (paths.tributarySecondary && paths.tributarySecondary.length >= 2) {
        drawVariableRiverRibbon(
          ctx,
          paths.tributarySecondary,
          worldToScreen,
          pixelsPerMeter,
          'rgba(44, 158, 190, 0.80)',
          'rgba(170, 235, 245, 0.65)'
        );
      }
      drawVariableRiverRibbon(
        ctx,
        paths.mainRiver,
        worldToScreen,
        pixelsPerMeter,
        'rgba(32, 136, 176, 0.78)',
        'rgba(164, 230, 245, 0.70)'
      );
      drawVariableRiverRibbon(
        ctx,
        paths.upperCreek,
        worldToScreen,
        pixelsPerMeter,
        'rgba(82, 198, 224, 0.86)',
        'rgba(215, 248, 255, 0.78)'
      );

      // Emerald Plunge Pool circle + White Waterfall Crest Bar
      const poolPt = worldToScreen(paths.plungePool.x, paths.plungePool.z);
      const poolR = Math.max(6, paths.plungePool.radius * pixelsPerMeter);
      ctx.save();
      ctx.beginPath();
      ctx.arc(poolPt.x, poolPt.y, poolR, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(20, 152, 140, 0.82)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(184, 248, 240, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      const wfPt = worldToScreen(paths.waterfall.x, paths.waterfall.z);
      const wfAngle = Math.atan2(paths.waterfall.dirZ, paths.waterfall.dirX);
      ctx.translate(wfPt.x, wfPt.y);
      ctx.rotate(wfAngle);
      ctx.fillStyle = '#e8fbff';
      ctx.fillRect(-3, -Math.max(6, 11 * pixelsPerMeter), 6, Math.max(12, 22 * pixelsPerMeter));
      ctx.restore();
    }

    // Ford Gravel Bar Crossing Markers
    const fordPt = worldToScreen(paths.ford.x, paths.ford.z);
    const fordR = Math.max(8, paths.ford.radius * pixelsPerMeter);
    ctx.save();
    ctx.strokeStyle = 'rgba(233, 196, 106, 0.92)';
    ctx.lineWidth = 2.0;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(fordPt.x - fordR * 0.75, fordPt.y - fordR * 0.35);
    ctx.lineTo(fordPt.x + fordR * 0.75, fordPt.y + fordR * 0.35);
    ctx.moveTo(fordPt.x - fordR * 0.65, fordPt.y + fordR * 0.25);
    ctx.lineTo(fordPt.x + fordR * 0.65, fordPt.y - fordR * 0.25);
    ctx.stroke();
    ctx.restore();

    // 3. Subtle metric grid (250m / 500m / 1000m)
    const gridStepM = effectiveZoom >= 2.2 ? 250 : effectiveZoom >= 1.1 ? 500 : 1000;
    const minWorldX = clampedCamCenter.centerX - (w * 0.5) / pixelsPerMeter;
    const maxWorldX = clampedCamCenter.centerX + (w * 0.5) / pixelsPerMeter;
    const minWorldZ = clampedCamCenter.centerZ - (h * 0.5) / pixelsPerMeter;
    const maxWorldZ = clampedCamCenter.centerZ + (h * 0.5) / pixelsPerMeter;

    ctx.strokeStyle = 'rgba(244, 162, 97, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const startGX = Math.ceil(minWorldX / gridStepM) * gridStepM;
    for (let gx = startGX; gx <= maxWorldX; gx += gridStepM) {
      const sx = worldToScreen(gx, clampedCamCenter.centerZ).x;
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, h);
    }
    const startGZ = Math.ceil(minWorldZ / gridStepM) * gridStepM;
    for (let gz = startGZ; gz <= maxWorldZ; gz += gridStepM) {
      const sy = worldToScreen(clampedCamCenter.centerX, gz).y;
      ctx.moveTo(0, sy);
      ctx.lineTo(w, sy);
    }
    ctx.stroke();

    // 4. Water channel typography along main bend
    const riverLabelPt = isPaleoDem
      ? worldToScreen(-260, 240)
      : isKemKem
        ? worldToScreen(-380, 560)
        : isIceAge
          ? worldToScreen(-480, 165)
          : isCutler
            ? worldToScreen(-35, 360)
            : worldToScreen(-290, -390);
    if (
      riverLabelPt.x > 80 &&
      riverLabelPt.x < w - 80 &&
      riverLabelPt.y > 40 &&
      riverLabelPt.y < h - 40
    ) {
      ctx.save();
      ctx.translate(riverLabelPt.x, riverLabelPt.y);
      ctx.rotate(
        isPaleoDem
          ? -0.22
          : isKemKem
            ? -0.25
            : isIceAge
              ? -0.18
              : isCutler
                ? -0.35
                : 0.54
      );
      ctx.font = '600 10px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(202, 244, 252, 0.88)';
      ctx.fillText(
        isPaleoDem
          ? `${activeRegionSpec.shortName.toUpperCase()} · ${activeRegionSpec.ageMaLabel}`
          : isKemKem
            ? 'KEM KEM BRAIDED DELTA · 100–94 Ma'
            : isIceAge
              ? "ST. MARY MELTWATER · WALLY'S BEACH"
              : isCutler
                ? 'CUTLER RIVER · GOOSENECKS'
                : 'LOST BASIN RIVER',
        0,
        -10
      );
      ctx.restore();
    }

    if (normRegion === 'eromanga_winton') {
      // Faint dashed paleogeographic Australia+PNG state borders
      ctx.save();
      ctx.strokeStyle = 'rgba(232, 244, 248, 0.28)';
      ctx.lineWidth = 1.15;
      ctx.setLineDash([6, 6]);
      // 1) WA eastern border (x = -2150, z: -2250..2150)
      const waTop = worldToScreen(-2150, -2250);
      const waBot = worldToScreen(-2150, 2150);
      ctx.beginPath();
      ctx.moveTo(waTop.x, waTop.y);
      ctx.lineTo(waBot.x, waBot.y);
      ctx.stroke();

      // 0) PNG Northern Shelf boundary (z = -2250, x: -2150..2350)
      const pngLeft = worldToScreen(-2150, -2250);
      const pngRight = worldToScreen(2350, -2250);
      ctx.beginPath();
      ctx.moveTo(pngLeft.x, pngLeft.y);
      ctx.lineTo(pngRight.x, pngRight.y);
      ctx.stroke();

      // 2) NT / QLD meridian (x = 0, z: -2250..120) and SA / NSW-VIC meridian (x = 100, z: 120..3120)
      const ntQldTop = worldToScreen(0, -2250);
      const ntQldBot = worldToScreen(0, 120);
      const saNswTop = worldToScreen(100, 120);
      const saNswBot = worldToScreen(100, 3120);
      ctx.beginPath();
      ctx.moveTo(ntQldTop.x, ntQldTop.y);
      ctx.lineTo(ntQldBot.x, ntQldBot.y);
      ctx.lineTo(saNswTop.x, saNswTop.y);
      ctx.lineTo(saNswBot.x, saNswBot.y);
      ctx.stroke();

      // 3) NT-QLD / SA-NSW parallel (z = 120 from WA border to east margin)
      const ewLeft = worldToScreen(-2150, 120);
      const ewMid = worldToScreen(2050, 120);
      const ewArc = worldToScreen(2050, 900);
      const ewRight = worldToScreen(3150, 900);
      ctx.beginPath();
      ctx.moveTo(ewLeft.x, ewLeft.y);
      ctx.lineTo(ewMid.x, ewMid.y);
      ctx.lineTo(ewArc.x, ewArc.y);
      ctx.lineTo(ewRight.x, ewRight.y);
      ctx.stroke();

      // 4) NSW / Victoria border (z = 2150, x: 100..3150)
      const vicLeft = worldToScreen(100, 2150);
      const vicRight = worldToScreen(3150, 2150);
      ctx.beginPath();
      ctx.moveTo(vicLeft.x, vicLeft.y);
      ctx.lineTo(vicRight.x, vicRight.y);
      ctx.stroke();

      // 5) Victoria / Tasmania Bass Polar Corridor border (z = 3120, x: 450..3150)
      const tasLeft = worldToScreen(450, 3120);
      const tasRight = worldToScreen(3150, 3120);
      ctx.beginPath();
      ctx.moveTo(tasLeft.x, tasLeft.y);
      ctx.lineTo(tasRight.x, tasRight.y);
      ctx.stroke();
      ctx.restore();

      const showDetailedStateLabels = pixelsPerMeter >= 0.055;

      // Major Continent & Offshore Island headers (always visible, cleanly separated with zero overlap)
      const continentHeaders: Array<{ x: number; z: number; text: string; color: string }> = [
        { x: -180, z: -200, text: 'AUSTRALIA + PNG HEARTLAND', color: 'rgba(103, 232, 249, 0.98)' },
        { x: REDSTONE_PLATEAU_CONFIG.centerX, z: REDSTONE_PLATEAU_CONFIG.centerZ - 480, text: 'REDSTONE PLATEAU ISLAND', color: 'rgba(253, 186, 116, 0.98)' },
        { x: OBSIDIAN_CALDERA_CONFIG.centerX, z: OBSIDIAN_CALDERA_CONFIG.centerZ - 520, text: 'OBSIDIAN CALDERA ISLAND', color: 'rgba(216, 180, 254, 0.98)' },
        { x: -6750, z: 4850, text: 'SOUTH AMERICA · BRAZIL & PATAGONIA', color: 'rgba(251, 146, 60, 0.98)' },
        { x: -1450, z: 6250, text: 'ANTARCTICA · JAMES ROSS ISLAND', color: 'rgba(125, 211, 252, 0.98)' },
        { x: -4150, z: -5550, text: 'ASIA · MONGOLIA GOBI & CHINA', color: 'rgba(248, 113, 113, 0.98)' },
        { x: -7950, z: -3350, text: 'EUROPE · UK, SPAIN & HAȚEG', color: 'rgba(190, 242, 100, 0.98)' },
        { x: -8150, z: 1620, text: 'NORTH AFRICA · BAHARIYA TETHYS', color: 'rgba(253, 224, 71, 0.98)' },
        { x: 7150, z: -2850, text: 'NORTH AMERICA · LARAMIDIA & MEXICO', color: 'rgba(134, 239, 172, 0.98)' },
      ];

      for (const ch of continentHeaders) {
        if (ch.text === 'AUSTRALIA + PNG HEARTLAND' && showDetailedStateLabels) continue;
        const pt = worldToScreen(ch.x, ch.z);
        if (pt.x > 54 && pt.x < w - 54 && pt.y > 46 && pt.y < h - 22) {
          ctx.save();
          ctx.font = '700 10px "Chakra Petch", "Inter", sans-serif';
          ctx.textAlign = 'center';
          const tw = ctx.measureText(ch.text).width;
          ctx.fillStyle = 'rgba(8, 12, 18, 0.86)';
          ctx.fillRect(pt.x - tw * 0.5 - 7, pt.y - 10, tw + 14, 17);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
          ctx.lineWidth = 1;
          ctx.strokeRect(pt.x - tw * 0.5 - 7, pt.y - 10, tw + 14, 17);
          ctx.fillStyle = ch.color;
          ctx.fillText(ch.text, pt.x, pt.y + 2);
          ctx.restore();
        }
      }

      // Detailed Australian State & Sub-basin labels when zoomed into Australia+PNG
      if (showDetailedStateLabels) {
        const stateCornerLabels: Array<{ x: number; z: number; text: string; color: string }> = [
          { x: 120, z: -3420, text: 'PAPUA NEW GUINEA · NORTHERN SHELF', color: 'rgba(94, 234, 212, 0.96)' },
          { x: -2920, z: -1580, text: 'WA · BROOME TRACKWAYS', color: 'rgba(253, 186, 116, 0.94)' },
          { x: -2920, z: 80, text: 'WA · CARNARVON COAST', color: 'rgba(253, 224, 71, 0.92)' },
          { x: -2920, z: 1680, text: 'WA · PERTH GINGIN CHALK', color: 'rgba(245, 245, 244, 0.96)' },
          { x: -1080, z: -1620, text: 'NT · DARWIN COAST', color: 'rgba(252, 211, 125, 0.92)' },
          { x: 1320, z: -1680, text: 'QLD · LAURA & WINTON', color: 'rgba(148, 236, 250, 0.92)' },
          { x: 2450, z: -560, text: 'QLD · MARYBOROUGH', color: 'rgba(253, 164, 175, 0.92)' },
          { x: -1050, z: 2240, text: 'SA · COOBER PEDY OPAL', color: 'rgba(165, 224, 252, 0.92)' },
          { x: 1850, z: 1520, text: 'NSW · LIGHTNING RIDGE', color: 'rgba(218, 178, 255, 0.94)' },
          { x: 1850, z: 2620, text: 'VIC · POLAR RIFT', color: 'rgba(110, 231, 183, 0.95)' },
          { x: 1850, z: 3620, text: 'TAS · DOLERITE (0 DINOS)', color: 'rgba(52, 211, 153, 0.95)' },
        ];
        for (const sc of stateCornerLabels) {
          const pt = worldToScreen(sc.x, sc.z);
          if (pt.x > 64 && pt.x < w - 64 && pt.y > 48 && pt.y < h - 24) {
            ctx.save();
            ctx.font = '700 9.5px "Chakra Petch", "Inter", sans-serif';
            ctx.textAlign = 'center';
            const tw = ctx.measureText(sc.text).width;
            ctx.fillStyle = 'rgba(10, 14, 18, 0.82)';
            ctx.fillRect(pt.x - tw * 0.5 - 6, pt.y - 9, tw + 12, 15);
            ctx.fillStyle = sc.color;
            ctx.fillText(sc.text, pt.x, pt.y + 1.5);
            ctx.restore();
          }
        }

        const arcLabelPt = worldToScreen(3120, -340);
        if (arcLabelPt.x > 40 && arcLabelPt.x < w - 20 && arcLabelPt.y > 50 && arcLabelPt.y < h - 50) {
          ctx.save();
          ctx.translate(arcLabelPt.x, arcLabelPt.y);
          ctx.rotate(-Math.PI * 0.5);
          ctx.font = '700 9px "Inter", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(248, 194, 152, 0.92)';
          ctx.fillText('WHITSUNDAY VOLCANIC ARC', 0, 0);
          ctx.restore();
        }
        const seaLabelPt = worldToScreen(-720, 440);
        if (seaLabelPt.x > 60 && seaLabelPt.x < w - 60 && seaLabelPt.y > 40 && seaLabelPt.y < h - 40) {
          ctx.save();
          ctx.translate(seaLabelPt.x, seaLabelPt.y);
          ctx.font = '700 9.5px "Inter", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(156, 236, 250, 0.88)';
          ctx.fillText(
            activeEromangaSlice === 'albian_high_sea'
              ? 'EROMANGA INLAND SEA · HIGH-SEA'
              : 'WINTON REGRESSION · BRAIDED BASIN',
            0,
            0
          );
          ctx.restore();
        }
      }
    }

    if (normRegion === 'solomon_islands') {
      ctx.save();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.34)';
      ctx.lineWidth = 1.25;
      ctx.setLineDash([7, 7]);
      const ojLeft = worldToScreen(-2000, 120);
      const ojRight = worldToScreen(2000, 120);
      ctx.beginPath();
      ctx.moveTo(ojLeft.x, ojLeft.y);
      ctx.lineTo(ojRight.x, ojRight.y);
      ctx.stroke();
      const splitTop = worldToScreen(120, 120);
      const splitBot = worldToScreen(120, 2000);
      ctx.beginPath();
      ctx.moveTo(splitTop.x, splitTop.y);
      ctx.lineTo(splitBot.x, splitBot.y);
      ctx.stroke();
      ctx.restore();

      const solLabels: Array<{ x: number; z: number; text: string; color: string }> = [
        { x: 0, z: -980, text: 'ONTONG JAVA PLATEAU · MALAITA SILICEOUS MUDSTONE (~122/90 Ma)', color: 'rgba(125, 211, 252, 0.95)' },
        { x: -1020, z: 1120, text: 'SOUTH SOLOMON MORB TERRANE (CHOISEUL · GUADALCANAL)', color: 'rgba(94, 234, 212, 0.94)' },
        { x: 1080, z: 1120, text: 'MAKIRA PLUME–MORB TERRANE · TUFFACEOUS PLANKTON BLOOMS', color: 'rgba(196, 181, 253, 0.95)' },
      ];
      for (const sl of solLabels) {
        const pt = worldToScreen(sl.x, sl.z);
        if (pt.x > 64 && pt.x < w - 64 && pt.y > 22 && pt.y < h - 20) {
          ctx.save();
          ctx.font = '700 9.5px "Chakra Petch", "Inter", sans-serif';
          ctx.textAlign = 'center';
          const tw = ctx.measureText(sl.text).width;
          ctx.fillStyle = 'rgba(10, 14, 18, 0.80)';
          ctx.fillRect(pt.x - tw * 0.5 - 6, pt.y - 9, tw + 12, 15);
          ctx.fillStyle = sl.color;
          ctx.fillText(sl.text, pt.x, pt.y + 1.5);
          ctx.restore();
        }
      }
    }

    if (isKemKem) {
      const zoneLabels: Array<{ x: number; z: number; text: string; color: string }> = [
        { x: -1120, z: -1180, text: 'HAMADA RED CLIFFS · ~100 Ma', color: 'rgba(255, 198, 152, 0.94)' },
        { x: 1420, z: 980, text: 'BRACKISH TETHYS DELTA MOUTH · ~94 Ma', color: 'rgba(170, 238, 224, 0.92)' },
      ];
      for (const zl of zoneLabels) {
        const pt = worldToScreen(zl.x, zl.z);
        if (pt.x > 80 && pt.x < w - 80 && pt.y > 40 && pt.y < h - 40) {
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.font = '700 10.5px "Inter", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = zl.color;
          ctx.fillText(zl.text, 0, 0);
          ctx.restore();
        }
      }
    } else if (isIceAge) {
      const glacierLabelPt = worldToScreen(120, -1240);
      if (
        glacierLabelPt.x > 80 &&
        glacierLabelPt.x < w - 80 &&
        glacierLabelPt.y > 40 &&
        glacierLabelPt.y < h - 40
      ) {
        ctx.save();
        ctx.translate(glacierLabelPt.x, glacierLabelPt.y);
        ctx.font = '700 11px "Inter", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(222, 246, 255, 0.94)';
        ctx.fillText('LAURENTIDE ICE SHEET · NORTH RIM', 0, 0);
        ctx.restore();
      }
    } else if (!isCutler && !isPaleoDem) {
      const seaLabelPt = worldToScreen(1160, 1020);
      if (
        seaLabelPt.x > 80 &&
        seaLabelPt.x < w - 80 &&
        seaLabelPt.y > 40 &&
        seaLabelPt.y < h - 40
      ) {
        ctx.save();
        ctx.translate(seaLabelPt.x, seaLabelPt.y);
        ctx.font = '700 11px "Inter", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(182, 240, 232, 0.88)';
        ctx.fillText('BEARPAW MARINE SEAWAY', 0, 0);
        ctx.restore();
      }
    }

    // 5. Active 3D Survey Beacon heading vector
    if (activeBeaconId) {
      const target = activeLocalities.find((l) => l.id === activeBeaconId);
      if (target) {
        const pPt = worldToScreen(playerPos.x, playerPos.z);
        const tPt = worldToScreen(target.worldX, target.worldZ);
        ctx.save();
        ctx.strokeStyle = 'rgba(244, 162, 97, 0.88)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(pPt.x, pPt.y);
        ctx.lineTo(tPt.x, tPt.y);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();
  }, [
    isOpen,
    normRegion,
    activeRegionSpec,
    isCutler,
    isIceAge,
    isKemKem,
    isPaleoDem,
    activeLocalities,
    viewportSize,
    camera,
    pixelsPerMeter,
    worldToScreen,
    activeBeaconId,
    playerPos.x,
    playerPos.z,
    demStatus.dataVersion,
    realSectorIdx,
    activeEromangaSlice,
    activeZealandiaSlice,
    activeLaramidiaSlice,
  ]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('[data-map-control="true"]')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startCenterX: clampedCamCenter.centerX,
      startCenterZ: clampedCamCenter.centerZ,
      moved: false,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.hypot(dx, dy) > 4) {
      dragRef.current.moved = true;
    }
    const next = clampCameraCenter(
      dragRef.current.startCenterX - dx / pixelsPerMeter,
      dragRef.current.startCenterZ - dy / pixelsPerMeter,
      pixelsPerMeter
    );
    setCamera((prev) => ({ ...prev, centerX: next.centerX, centerZ: next.centerZ }));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    setIsDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  // Non-passive native wheel listener (eliminates passive event console warning & supports smooth 0.25x–4.0x zoom)
  useEffect(() => {
    if (!isOpen) return;
    const el = viewportRef.current;
    if (!el) return;
    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const cursorX = e.clientX - rect.left;
      const cursorY = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
      setCamera((prev) => {
        const oldZoom = clamp(prev.zoom, minZoom, maxZoom);
        const nextZoom = clamp(oldZoom * factor, minZoom, maxZoom);
        if (Math.abs(nextZoom - oldZoom) < 0.0001) return prev;
        const oldPPM = basePixelsPerMeter * oldZoom;
        const newPPM = basePixelsPerMeter * nextZoom;
        const oldClamped = clampCameraCenter(prev.centerX, prev.centerZ, oldPPM);
        const worldAtCursorX = oldClamped.centerX + (cursorX - viewportSize.width * 0.5) / oldPPM;
        const worldAtCursorZ = oldClamped.centerZ + (cursorY - viewportSize.height * 0.5) / oldPPM;
        const nextClamped = clampCameraCenter(
          worldAtCursorX - (cursorX - viewportSize.width * 0.5) / newPPM,
          worldAtCursorZ - (cursorY - viewportSize.height * 0.5) / newPPM,
          newPPM
        );
        return { centerX: nextClamped.centerX, centerZ: nextClamped.centerZ, zoom: nextZoom };
      });
    };
    el.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => el.removeEventListener('wheel', onNativeWheel);
  }, [isOpen, minZoom, maxZoom, basePixelsPerMeter, clampCameraCenter, viewportSize.width, viewportSize.height]);

  const handleZoomStep = (mult: number) => {
    setCamera((prev) => {
      const nextZoom = clamp(Math.max(prev.zoom, minZoom) * mult, minZoom, maxZoom);
      const nextPPM = basePixelsPerMeter * nextZoom;
      const nextClamped = clampCameraCenter(prev.centerX, prev.centerZ, nextPPM);
      return { centerX: nextClamped.centerX, centerZ: nextClamped.centerZ, zoom: nextZoom };
    });
  };

  const handleCenterOnExplorer = () => {
    const nextZoom = clamp(Math.max(effectiveZoom, normRegion === 'eromanga_winton' ? 1.8 : 2.2), minZoom, maxZoom);
    const nextClamped = clampCameraCenter(playerPos.x, playerPos.z, basePixelsPerMeter * nextZoom);
    setCamera({
      centerX: nextClamped.centerX,
      centerZ: nextClamped.centerZ,
      zoom: nextZoom,
    });
  };

  const handleResetFit = () => {
    const fitZ = normRegion === 'eromanga_winton' ? fullAtlasFitZoom : minZoom;
    setCamera({
      centerX: (topoBounds.minX + topoBounds.maxX) * 0.5,
      centerZ: (topoBounds.minZ + topoBounds.maxZ) * 0.5,
      zoom: fitZ,
    });
  };

  const handleJumpToAtlasView = (cx: number, cz: number, targetZoom: number) => {
    const zClamped = clamp(targetZoom, minZoom, maxZoom);
    const nextClamped = clampCameraCenter(cx, cz, basePixelsPerMeter * zClamped);
    setCamera({
      centerX: nextClamped.centerX,
      centerZ: nextClamped.centerZ,
      zoom: zClamped,
    });
  };

  const handleFocusLocality = (loc: RealLocality) => {
    onSetBeacon(loc);
    setCamera((prev) => {
      const nextZoom = clamp(Math.max(prev.zoom, minZoom, 1.5), minZoom, maxZoom);
      const nextClamped = clampCameraCenter(loc.worldX, loc.worldZ, basePixelsPerMeter * nextZoom);
      return {
        centerX: nextClamped.centerX,
        centerZ: nextClamped.centerZ,
        zoom: nextZoom,
      };
    });
  };

  const scaleBar = useMemo(() => {
    const targetPx = 110;
    const rawMeters = targetPx / Math.max(0.001, pixelsPerMeter);
    const niceSteps = [50, 100, 200, 250, 500, 1000];
    let best = niceSteps[0];
    for (const s of niceSteps) {
      if (s <= rawMeters * 1.35) best = s;
    }
    return {
      meters: best,
      label: best >= 1000 ? `${best / 1000} km` : `${best} m`,
      px: Math.round(best * pixelsPerMeter),
    };
  }, [pixelsPerMeter]);

  // Compute collision-free non-overlapping pin label placements with >=48px viewport edge padding
  const pinPlacements = useMemo(() => {
    interface LabelRect {
      id: string;
      pinX: number;
      pinY: number;
      w: number;
      h: number;
      cx: number;
      cy: number;
    }
    const edgePadX = 48;
    const edgePadTop = 54;
    const edgePadBottom = 52;
    const maxW = Math.max(180, viewportSize.width - edgePadX);
    const maxH = Math.max(160, viewportSize.height - edgePadBottom);

    const pinObstacles = activeLocalities.map((loc) => {
      const pt = worldToScreen(loc.worldX, loc.worldZ);
      return { id: loc.id, x1: pt.x - 16, y1: pt.y - 16, x2: pt.x + 16, y2: pt.y + 16, px: pt.x, py: pt.y };
    });

    const placedRects: LabelRect[] = [];
    const dirAngles: Record<LabelSide, [number, number][]> = {
      right: [[1, 0], [0.85, -0.55], [0.85, 0.55], [0, -1], [0, 1], [-1, 0], [-0.85, -0.55], [-0.85, 0.55]],
      left: [[-1, 0], [-0.85, -0.55], [-0.85, 0.55], [0, -1], [0, 1], [1, 0], [0.85, -0.55], [0.85, 0.55]],
      top: [[0, -1], [0.7, -0.7], [-0.7, -0.7], [1, 0], [-1, 0], [0, 1], [0.7, 0.7], [-0.7, 0.7]],
      bottom: [[0, 1], [0.7, 0.7], [-0.7, 0.7], [1, 0], [-1, 0], [0, -1], [0.7, -0.7], [-0.7, -0.7]],
    };

    for (const loc of activeLocalities) {
      const pt = worldToScreen(loc.worldX, loc.worldZ);
      const spec = PIN_LABEL_SPECS[loc.id] ?? { shortName: loc.name, defaultSide: 'right' as LabelSide };
      const boxW = Math.max(76, spec.shortName.length * 6.5 + 18);
      const boxH = 22;
      const dirs = dirAngles[spec.defaultSide];
      const radii = [22, 36, 52, 70];

      let bestCX = clamp(pt.x + 20 + boxW * 0.5, edgePadX + boxW * 0.5, maxW - boxW * 0.5);
      let bestCY = clamp(pt.y, edgePadTop + boxH * 0.5, maxH - boxH * 0.5);
      let bestPenalty = Infinity;

      for (const rad of radii) {
        for (const [ux, uy] of dirs) {
          const cx = pt.x + ux * (rad + boxW * 0.45);
          const cy = pt.y + uy * (rad + boxH * 0.5);
          const x1 = cx - boxW * 0.5;
          const x2 = cx + boxW * 0.5;
          const y1 = cy - boxH * 0.5;
          const y2 = cy + boxH * 0.5;

          let penalty = rad * 0.12;
          if (x1 < edgePadX) penalty += (edgePadX - x1) * 40;
          if (x2 > maxW) penalty += (x2 - maxW) * 40;
          if (y1 < edgePadTop) penalty += (edgePadTop - y1) * 40;
          if (y2 > maxH) penalty += (y2 - maxH) * 40;

          for (const pin of pinObstacles) {
            const ox = Math.min(x2 + 5, pin.x2) - Math.max(x1 - 5, pin.x1);
            const oy = Math.min(y2 + 5, pin.y2) - Math.max(y1 - 5, pin.y1);
            if (ox > 0 && oy > 0) penalty += ox * oy * 14;
          }
          for (const prev of placedRects) {
            const ox = Math.min(x2 + 8, prev.cx + prev.w * 0.5 + 8) - Math.max(x1 - 8, prev.cx - prev.w * 0.5 - 8);
            const oy = Math.min(y2 + 7, prev.cy + prev.h * 0.5 + 7) - Math.max(y1 - 7, prev.cy - prev.h * 0.5 - 7);
            if (ox > 0 && oy > 0) penalty += ox * oy * 12;
          }

          if (penalty < bestPenalty) {
            bestPenalty = penalty;
            bestCX = cx;
            bestCY = cy;
          }
        }
      }

      placedRects.push({
        id: loc.id,
        pinX: pt.x,
        pinY: pt.y,
        w: boxW,
        h: boxH,
        cx: clamp(bestCX, edgePadX + boxW * 0.5, maxW - boxW * 0.5),
        cy: clamp(bestCY, edgePadTop + boxH * 0.5, maxH - boxH * 0.5),
      });
    }

    // Stronger 16-pass 2D repulsion + pin-avoidance to guarantee ZERO overlapping pin labels
    for (let iter = 0; iter < 16; iter++) {
      for (let i = 0; i < placedRects.length; i++) {
        const a = placedRects[i];
        for (let j = i + 1; j < placedRects.length; j++) {
          const b = placedRects[j];
          const minSepX = (a.w + b.w) * 0.5 + 10;
          const minSepY = (a.h + b.h) * 0.5 + 8;
          const dx = b.cx - a.cx;
          const dy = b.cy - a.cy;
          const ox = minSepX - Math.abs(dx);
          const oy = minSepY - Math.abs(dy);
          if (ox > 0 && oy > 0) {
            if (oy <= ox) {
              const push = (oy * 0.58) * (dy >= 0 ? 1 : -1);
              a.cy -= push;
              b.cy += push;
            } else {
              const push = (ox * 0.58) * (dx >= 0 ? 1 : -1);
              a.cx -= push;
              b.cx += push;
            }
          }
        }
        // Keep labels clear of every pin icon too
        for (const pin of pinObstacles) {
          const minPX = a.w * 0.5 + 16;
          const minPY = a.h * 0.5 + 15;
          const dx = a.cx - pin.px;
          const dy = a.cy - pin.py;
          const ox = minPX - Math.abs(dx);
          const oy = minPY - Math.abs(dy);
          if (ox > 0 && oy > 0) {
            if (oy <= ox) {
              a.cy += (oy + 1) * (dy >= 0 ? 1 : -1);
            } else {
              a.cx += (ox + 1) * (dx >= 0 ? 1 : -1);
            }
          }
        }
        a.cx = clamp(a.cx, edgePadX + a.w * 0.5, maxW - a.w * 0.5);
        a.cy = clamp(a.cy, edgePadTop + a.h * 0.5, maxH - a.h * 0.5);
      }
    }

    const out = new Map<string, { dx: number; dy: number }>();
    for (const r of placedRects) {
      out.set(r.id, { dx: r.cx - r.pinX, dy: r.cy - r.pinY });
    }
    return out;
  }, [activeLocalities, worldToScreen, viewportSize.width, viewportSize.height]);

  if (!isOpen) return null;

  const currentGPS = GeoProjection.metersToLatLon(playerPos.x, playerPos.z, normRegion);
  const currentHeading = formatCompassBearing(playerHeading);
  const playerScreen = worldToScreen(playerPos.x, playerPos.z);
  const livePlayerASL = Math.round(
    RealTerrainDEM.getRawElevationASL(playerPos.x, playerPos.z, 14).elevationASL
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85">
      <div className="relative w-full max-w-6xl h-[94vh] sm:h-[88vh] bg-[#141210] border border-[#d48b28]/40 rounded-2xl flex flex-col overflow-hidden shadow-2xl shadow-black/90 font-['Inter']">
        {/* Header Bar (Responsive flex layout — title & close button never clip off right edge) */}
        <div className="flex items-center justify-between gap-2 px-3 sm:px-5 py-2.5 sm:py-3 border-b border-[#3e3428] bg-[#1a1714] min-w-0">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="p-2 bg-[#d48b28]/20 border border-[#d48b28]/40 rounded-lg text-[#f4a261] shrink-0">
              <Compass className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-sm sm:text-base lg:text-lg font-bold tracking-wide text-[#fdf0d5] font-['Chakra_Petch'] leading-tight truncate">
                {normRegion === 'eromanga_winton'
                  ? 'PREHISTORIC EARTH · 1:1 TRUE GPS PUZZLE ATLAS'
                  : `${activeRegionSpec.name.toUpperCase()} — EXPEDITION SURVEY MAP`}
              </h2>
              <p className="text-[11px] text-[#a89f91] truncate">
                {activeRegionSpec.eraLabel}
                {activeKemKemSector
                  ? ` · ${activeKemKemSector.code}: ${activeKemKemSector.name}`
                  : activeRealSector
                    ? ` · ${activeRealSector.code}`
                    : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div
              className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[10px] font-mono font-semibold tracking-wider shrink-0 ${
                normRegion === 'eromanga_winton'
                  ? 'bg-cyan-950/80 border-cyan-500/45 text-cyan-200'
                  : demStatus.mode === 'TERRARIUM'
                    ? 'bg-emerald-950/80 border-emerald-500/45 text-emerald-300'
                    : demStatus.mode === 'LOADING'
                      ? 'bg-amber-950/80 border-amber-500/45 text-amber-200'
                      : 'bg-stone-900/90 border-stone-500/45 text-stone-300'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-xs shrink-0 ${
                  normRegion === 'eromanga_winton'
                    ? 'bg-cyan-400'
                    : demStatus.mode === 'TERRARIUM'
                      ? 'bg-emerald-400'
                      : demStatus.mode === 'LOADING'
                        ? 'bg-amber-400 animate-pulse'
                        : 'bg-stone-400'
                }`}
              />
              <span className="whitespace-nowrap">
                {normRegion === 'eromanga_winton'
                  ? `${(EROMANGA_ATLAS_BOUNDS.widthM / 1000).toFixed(1)}×${(EROMANGA_ATLAS_BOUNDS.heightM / 1000).toFixed(1)} km · INSTANT ATLAS`
                  : `REAL DEM · 4000m (${
                      demStatus.mode === 'TERRARIUM'
                        ? 'TERRARIUM'
                        : demStatus.mode === 'LOADING'
                          ? 'STREAMING'
                          : 'OFFLINE RELIEF'
                    })`}
              </span>
            </div>

            <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-black/55 border border-white/15 shrink-0">
              <button
                type="button"
                onClick={() => setMapViewMode('puzzle_atlas')}
                className={`px-2 py-1 rounded text-[10px] font-mono font-bold uppercase tracking-wider cursor-pointer transition-colors whitespace-nowrap ${
                  mapViewMode === 'puzzle_atlas'
                    ? 'bg-cyan-400 text-black'
                    : 'text-stone-300 hover:bg-white/10'
                }`}
                title="View 1:1 True-Scale GPS Puzzle Atlas of Prehistoric Earth"
              >
                1:1 GPS Puzzle
              </button>
              <button
                type="button"
                onClick={() => setMapViewMode('local_topo')}
                className={`px-2 py-1 rounded text-[10px] font-mono font-bold uppercase tracking-wider cursor-pointer transition-colors whitespace-nowrap ${
                  mapViewMode === 'local_topo'
                    ? 'bg-[#d48b28] text-black'
                    : 'text-stone-300 hover:bg-white/10'
                }`}
                title="View Local High-Resolution 1:1 Terrain Topographic Survey"
              >
                Local Topo
              </button>
            </div>

            {onOpenPaleoGlobe && (
              <button
                onClick={() => {
                  onClose();
                  onOpenPaleoGlobe();
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-cyan-950/90 hover:bg-cyan-900 border border-cyan-400/55 text-cyan-200 text-[11px] font-mono font-bold uppercase tracking-wider cursor-pointer transition-colors shrink-0 whitespace-nowrap"
                title="Open Interactive 3D Prehistoric Earth Geologic Time Globe"
              >
                <Globe className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                <span className="hidden md:inline">3D Earth Globe</span>
              </button>
            )}

            <div className="hidden xl:flex items-center gap-2.5 text-xs font-mono text-[#f4a261] bg-black/50 px-2.5 py-1.5 rounded-lg border border-[#d48b28]/25 shrink-0 whitespace-nowrap">
              <div>{GeoProjection.formatCoordinates(currentGPS.lat, currentGPS.lon)}</div>
              <div className="text-white/30">|</div>
              <div>{livePlayerASL}m ASL</div>
              <div className="text-white/30">|</div>
              <div>
                {currentHeading.cardinal} {currentHeading.bearing}°
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2 text-stone-300 hover:text-white rounded-lg bg-white/5 hover:bg-stone-800/80 border border-white/10 transition-colors cursor-pointer shrink-0"
              aria-label="Close Survey Map"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Main Content */}
        {mapViewMode === 'puzzle_atlas' ? (
          <PrehistoricEarthPuzzleMap
            activeRegion={normRegion}
            playerGps={currentGPS}
            playerPos={playerPos}
            onFastTravelSameRegion={(wx, wz) => {
              onFastTravel?.(wx, wz);
              onClose();
            }}
            onCharterOtherRegion={(reg) => {
              onCharterFlight?.(reg);
              onClose();
            }}
            onSwitchToLocalTopo={() => setMapViewMode('local_topo')}
          />
        ) : (
        <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
          <div
            ref={viewportRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`flex-1 min-h-[240px] md:min-h-0 relative bg-[#0d2230] overflow-hidden border-b md:border-b-0 md:border-r border-[#2d251d] select-none touch-none ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            <canvas
              ref={canvasRef}
              className="absolute inset-0 w-full h-full pointer-events-none"
            />

            {/* Unified Non-Overlapping Top Map Overlay Toolbar (Compass + Pin Filter Pills + Action Buttons) */}
            <div
              data-map-control="true"
              className="absolute top-3 left-3 right-3 z-30 pointer-events-none flex flex-wrap items-start justify-between gap-2"
            >
              <div className="flex flex-wrap items-center gap-2 pointer-events-auto max-w-full">
                {/* North Compass Rose */}
                <div className="flex flex-col items-center justify-center w-9 h-9 rounded-lg bg-[#141210]/92 border border-[#d48b28]/40 text-[#fdf0d5] shadow-md shrink-0">
                  <span className="text-[9px] font-bold font-['Chakra_Petch'] leading-none text-[#f4a261]">
                    N
                  </span>
                  <div className="w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-b-[8px] border-b-[#f4a261] mt-0.5" />
                </div>

                {/* Pin Filter Bar */}
                <div className="flex items-center gap-1 bg-[#141210]/92 border border-white/15 rounded-lg p-1 shadow-md text-[10px] font-mono overflow-x-auto paleo-scrollbar max-w-[calc(100vw-4.5rem)] sm:max-w-none">
                  {(
                    [
                      { id: 'all', label: 'All Pins' },
                      { id: 'camps', label: 'Camps' },
                      { id: 'outposts', label: `Outposts (${playerOutposts.length})` },
                      { id: 'outcrops', label: 'Outcrops' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setPinFilter(f.id)}
                      className={`px-2 py-0.5 rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        pinFilter === f.id
                          ? 'bg-[#d48b28] text-black font-bold'
                          : 'text-stone-300 hover:bg-white/10'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Navigation & Zoom Buttons */}
              <div className="flex flex-wrap items-center justify-end gap-1.5 pointer-events-auto">
                {isRealDem && onGenerateNewSector && (
                  <button
                    onClick={onGenerateNewSector}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-950/95 hover:bg-emerald-900 border border-emerald-400/60 text-emerald-100 text-[11px] sm:text-xs font-semibold shadow-md transition-colors cursor-pointer whitespace-nowrap"
                    title="Shift the real-world Terrarium DEM sampling window +2km / -2km along the formation"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-emerald-300" />
                    <span className="hidden sm:inline">Generate New Sector</span>
                    <span className="sm:hidden">New Sector</span>
                  </button>
                )}

                <button
                  onClick={handleCenterOnExplorer}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#141210]/92 hover:bg-[#241e18] border border-[#d48b28]/50 text-[#fdf0d5] text-[11px] sm:text-xs font-medium shadow-md transition-colors cursor-pointer whitespace-nowrap"
                  title="Center map on Explorer"
                >
                  <Crosshair className="w-3.5 h-3.5 text-[#f4a261]" />
                  <span className="hidden sm:inline">Center on Explorer</span>
                  <span className="sm:hidden">Center</span>
                </button>

                <button
                  onClick={handleResetFit}
                  className="p-1.5 rounded-lg bg-[#141210]/92 hover:bg-[#241e18] border border-white/15 text-stone-300 hover:text-white shadow-md transition-colors cursor-pointer"
                  title="Fit full map"
                  aria-label="Fit full map"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>

                <div className="flex items-center rounded-lg bg-[#141210]/92 border border-white/15 shadow-md overflow-hidden">
                  <button
                    onClick={() => handleZoomStep(1 / 1.3)}
                    className="p-1.5 text-stone-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    title="Zoom out"
                    aria-label="Zoom out"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-1.5 text-[11px] font-mono text-[#f4a261] min-w-[42px] text-center tabular-nums">
                    {effectiveZoom.toFixed(2)}×
                  </span>
                  <button
                    onClick={() => handleZoomStep(1.3)}
                    className="p-1.5 text-stone-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    title="Zoom in"
                    aria-label="Zoom in"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Quick Continent Jump Bar for Expandable Cretaceous Atlas */}
              {normRegion === 'eromanga_winton' && (
                <div className="w-full flex flex-wrap items-center gap-1 pointer-events-auto">
                  <div className="flex flex-wrap items-center gap-1 bg-[#10161e]/92 border border-cyan-400/25 rounded-lg p-1 shadow-md text-[10px] font-mono">
                    <button
                      type="button"
                      onClick={handleResetFit}
                      className="px-2 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/35 text-cyan-200 border border-cyan-400/35 cursor-pointer transition-colors whitespace-nowrap"
                    >
                      Full Atlas
                    </button>
                    <button
                      type="button"
                      onClick={() => handleJumpToAtlasView(-120, 120, 1.05)}
                      className="px-2 py-0.5 rounded bg-white/5 hover:bg-white/15 text-sky-200 cursor-pointer transition-colors whitespace-nowrap"
                    >
                      Australia
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const alreadyNorth = camera.centerX > 3200;
                        if (alreadyNorth) {
                          handleJumpToAtlasView(-6850, 4950, 1.0);
                        } else {
                          handleJumpToAtlasView(7050, -2650, 0.95);
                        }
                      }}
                      className="px-2 py-0.5 rounded bg-white/5 hover:bg-white/15 text-emerald-200 cursor-pointer transition-colors whitespace-nowrap"
                      title="Jump between North America (Laramidia) and South America (Brazil & Patagonia)"
                    >
                      Americas
                    </button>
                    <button
                      type="button"
                      onClick={() => handleJumpToAtlasView(-6150, -3450, 0.88)}
                      className="px-2 py-0.5 rounded bg-white/5 hover:bg-white/15 text-amber-200 cursor-pointer transition-colors whitespace-nowrap"
                    >
                      Eurasia/Africa
                    </button>
                    <button
                      type="button"
                      onClick={() => handleJumpToAtlasView(4650, 2950, 1.35)}
                      className="px-2 py-0.5 rounded bg-white/5 hover:bg-white/15 text-purple-200 cursor-pointer transition-colors whitespace-nowrap"
                    >
                      Islands
                    </button>
                    <button
                      type="button"
                      onClick={() => handleJumpToAtlasView(-1450, 6650, 1.35)}
                      className="px-2 py-0.5 rounded bg-white/5 hover:bg-white/15 text-cyan-100 cursor-pointer transition-colors whitespace-nowrap"
                    >
                      Antarctica
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Slow DEM Tile Loading / Offline Relief Notice inside Map Viewport (Non-Atlas Real DEM worlds only) */}
            {isRealDemRegion(normRegion) &&
              normRegion !== 'eromanga_winton' &&
              normRegion !== 'suncarved_canyons' &&
              ((isSlowDem && demStatus.pendingCount > 0) ||
                (demStatus.mode === 'FALLBACK' && demStatus.loadedTilesZ13 === 0)) && (
                <div
                  data-map-control="true"
                  role="status"
                  className="absolute bottom-14 left-3 z-30 bg-[#0b0908]/95 border border-amber-400/55 rounded-xl px-3 py-2 shadow-xl flex flex-wrap items-center gap-2.5 max-w-[calc(100%-1.5rem)]"
                >
                  <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
                  <span className="text-[11px] font-mono text-amber-100">
                    {demStatus.mode === 'FALLBACK' && demStatus.loadedTilesZ13 === 0
                      ? 'Offline relief fallback active.'
                      : `Slow DEM tile streaming (${demStatus.pendingCount} pending)…`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      pendingSinceRef.current = Date.now();
                      RealTerrainDEM.prefetchAroundWorld(playerPos.x, playerPos.z, 600);
                      setDemStatus(RealTerrainDEM.getDEMStatus());
                    }}
                    className="px-2 py-0.5 rounded bg-amber-400 hover:bg-amber-300 text-black text-[10px] font-mono font-bold cursor-pointer"
                  >
                    Retry DEM Sync
                  </button>
                </div>
              )}

            {/* Spaced Expedition Locality Pins */}
            {activeLocalities
              .filter((loc) => {
                if (pinFilter === 'all') return true;
                const isCamp = activeRegionSpec.spawnCamps.some((c) => c.id === loc.id) || loc.category === 'crash_site' || loc.category === 'paleo_site';
                if (pinFilter === 'camps') return isCamp;
                if (pinFilter === 'outcrops') return loc.category === 'geological';
                return false;
              })
              .map((loc) => {
              const pt = worldToScreen(loc.worldX, loc.worldZ);
              const isInView =
                pt.x >= -40 &&
                pt.x <= viewportSize.width + 40 &&
                pt.y >= -40 &&
                pt.y <= viewportSize.height + 40;
              if (!isInView) return null;

              const isSelected = activeBeaconId === loc.id;
              const isHovered = hoveredId === loc.id;
              const isExpanded = isSelected || isHovered;
              const dist = Math.round(Math.hypot(loc.worldX - playerPos.x, loc.worldZ - playerPos.z));
              const demSample = RealTerrainDEM.getOverviewElevationASL(loc.worldX, loc.worldZ);
              const displayASL = Math.round(demSample.elevationASL);

              const spec = PIN_LABEL_SPECS[loc.id] ?? {
                shortName: loc.name,
                defaultSide: 'right' as LabelSide,
              };
              const offset = pinPlacements.get(loc.id) ?? { dx: 52, dy: 0 };

              return (
                <div
                  key={loc.id}
                  data-map-control="true"
                  onMouseEnter={() => setHoveredId(loc.id)}
                  onMouseLeave={() => setHoveredId((prev) => (prev === loc.id ? null : prev))}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!dragRef.current.moved) {
                      onSetBeacon(loc);
                    }
                  }}
                  style={{ left: `${pt.x}px`, top: `${pt.y}px` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer ${
                    isExpanded ? 'z-30' : 'z-10'
                  }`}
                >
                  {(() => {
                    const eraColor =
                      loc.kemKemZoneId && KEM_KEM_ZONE_BY_ID[loc.kemKemZoneId]
                        ? KEM_KEM_ZONE_BY_ID[loc.kemKemZoneId].accentColor
                        : loc.iceAgeZoneId && ICE_AGE_ZONE_BY_ID[loc.iceAgeZoneId]
                          ? ICE_AGE_ZONE_BY_ID[loc.iceAgeZoneId].hexColor
                          : loc.permianEraId && PERMIAN_STRATA_BY_ID[loc.permianEraId]
                            ? PERMIAN_STRATA_BY_ID[loc.permianEraId].hexColor
                            : loc.albertaEraId && ALBERTA_STRATA_BY_ID[loc.albertaEraId]
                              ? ALBERTA_STRATA_BY_ID[loc.albertaEraId].hexColor
                              : isPaleoDem
                                ? activeRegionSpec.accentHex
                                : undefined;
                    return (
                      <div
                        className={`relative flex items-center justify-center w-7 h-7 rounded-full border-2 transition-transform ${
                          isSelected
                            ? 'bg-[#e76f51] border-white scale-115 shadow-lg shadow-black/70 ring-4 ring-[#e76f51]/35'
                            : isHovered
                              ? 'bg-[#2a9d8f] border-white scale-110 shadow-md shadow-black/70'
                              : 'bg-[#1f3b47] border-[#64dfdf]/80 shadow-md shadow-black/60'
                        }`}
                        style={!isSelected && !isHovered && eraColor ? { borderColor: eraColor } : undefined}
                      >
                        {loc.category === 'crash_site' && <Radio className="w-3.5 h-3.5 text-white" />}
                        {loc.category === 'paleo_site' && <Flag className="w-3.5 h-3.5 text-white" />}
                        {loc.category === 'river' && <MapPin className="w-3.5 h-3.5 text-white" />}
                        {loc.category === 'geological' && <Mountain className="w-3.5 h-3.5 text-white" />}
                        {loc.category === 'swamp' && <MapPin className="w-3.5 h-3.5 text-white" />}
                      </div>
                    );
                  })()}

                  {isExpanded ? (
                    <div
                      style={{
                        left: `${14 + offset.dx}px`,
                        top: `${14 + offset.dy}px`,
                        transform: 'translate(-50%, -50%)',
                      }}
                      className="absolute whitespace-nowrap bg-[#141210]/96 border border-[#f4a261]/70 px-3 py-1.5 rounded-lg shadow-xl shadow-black/80 pointer-events-none"
                    >
                      <div className="text-[11px] font-bold text-[#fdf0d5] leading-tight">
                        {loc.name}
                      </div>
                      <div className="text-[10px] font-mono text-[#f4a261] mt-0.5 flex items-center gap-2 tabular-nums">
                        <span>{dist >= 1000 ? `${(dist / 1000).toFixed(1)} km` : `${dist}m`}</span>
                        <span className="text-white/30">·</span>
                        <span className="text-stone-300">{displayASL}m ASL</span>
                      </div>
                    </div>
                  ) : effectiveZoom >= 1.8 ? (
                    <div
                      style={{
                        left: `${14 + offset.dx}px`,
                        top: `${14 + offset.dy}px`,
                        transform: 'translate(-50%, -50%)',
                      }}
                      className="absolute whitespace-nowrap bg-[#141210]/90 border border-white/15 px-2 py-0.5 rounded text-[10px] font-medium text-[#f5ebdc] shadow-md pointer-events-none"
                    >
                      {spec.shortName}
                    </div>
                  ) : null}
                </div>
              );
            })}

            {/* Built Player Outpost Pins (Fast Travel for Sheltered Cots) */}
            {(pinFilter === 'all' || pinFilter === 'outposts') &&
              playerOutposts.map((op) => {
                const pt = worldToScreen(op.x, op.z);
                if (
                  pt.x < -40 ||
                  pt.x > viewportSize.width + 40 ||
                  pt.y < -40 ||
                  pt.y > viewportSize.height + 40
                ) {
                  return null;
                }
                return (
                  <div
                    key={op.id}
                    data-map-control="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (op.sheltered && onFastTravel) {
                        onFastTravel(op.x, op.z);
                      }
                    }}
                    style={{ left: `${pt.x}px`, top: `${pt.y}px` }}
                    title={
                      op.sheltered
                        ? `Fast Travel to ${op.name} (Sheltered Outpost)`
                        : `${op.name} — Add Roof overhead to unlock Fast Travel`
                    }
                    className="absolute -translate-x-1/2 -translate-y-1/2 z-25 cursor-pointer group"
                  >
                    <div
                      className={`w-7 h-7 rounded-full border-2 flex items-center justify-center shadow-lg ${
                        op.sheltered
                          ? 'bg-emerald-700 border-emerald-300 text-white'
                          : 'bg-amber-900/90 border-amber-400/70 text-amber-200'
                      }`}
                    >
                      <Home className="w-3.5 h-3.5" />
                    </div>
                    {effectiveZoom >= 1.4 && (
                      <div className="absolute left-8 top-1/2 -translate-y-1/2 whitespace-nowrap bg-[#0f1713]/95 border border-emerald-500/45 px-2 py-0.5 rounded text-[10px] font-mono text-emerald-200 shadow-md pointer-events-none">
                        {op.name} {op.sheltered ? '· Warp' : '· Unroofed'}
                      </div>
                    )}
                  </div>
                );
              })}

            {/* Live Explorer Position Marker & Directional Heading Wedge */}
            <div
              style={{ left: `${playerScreen.x}px`, top: `${playerScreen.y}px` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none"
            >
              <div
                style={{ transform: `rotate(${playerHeading}rad)` }}
                className="w-16 h-16 -top-8 -left-8 absolute flex items-center justify-center"
              >
                <div className="w-0 h-0 border-l-[10px] border-l-transparent border-r-[10px] border-r-transparent border-b-[28px] border-b-[#f4a261]/55 -translate-y-5" />
              </div>
              <div className="w-4 h-4 rounded-full bg-[#f4a261] border-2 border-white shadow-md shadow-black/80 relative" />
            </div>

            {/* Bottom-Left Metric Scale Bar + Elevation Key */}
            <div
              data-map-control="true"
              className="absolute bottom-3 left-3 z-30 pointer-events-none flex items-end gap-3"
            >
              <div className="bg-[#141210]/90 border border-white/15 rounded-lg px-2.5 py-1.5 shadow-md">
                <div className="flex items-center justify-between text-[10px] font-mono text-stone-300 mb-1">
                  <span>0</span>
                  <span className="text-[#f4a261]">{scaleBar.label}</span>
                </div>
                <div
                  style={{ width: `${scaleBar.px}px` }}
                  className="h-1.5 border-x border-b border-[#fdf0d5]/80 flex overflow-hidden"
                >
                  <div className="flex-1 bg-[#f4a261]" />
                  <div className="flex-1 bg-[#141210]" />
                </div>
              </div>

              <div className="hidden sm:flex items-center flex-wrap gap-x-2.5 gap-y-1 bg-[#141210]/90 border border-white/15 rounded-lg px-2.5 py-1.5 text-[10px] text-stone-300 shadow-md max-w-xl">
                {isPaleoDem ? (
                  <>
                    <span className="flex items-center gap-1">
                      <span
                        className="w-2.5 h-2.5 rounded-xs border border-white/20"
                        style={{ backgroundColor: activeRegionSpec.shader.groundFlatA }}
                      />
                      Floodplain / Valley Floor
                    </span>
                    <span className="flex items-center gap-1">
                      <span
                        className="w-2.5 h-2.5 rounded-xs border border-white/20"
                        style={{ backgroundColor: activeRegionSpec.shader.rockA }}
                      />
                      Real DEM Ridges &amp; Cliffs
                    </span>
                    <span className="flex items-center gap-1">
                      <span
                        className="w-2.5 h-2.5 rounded-xs border border-white/20"
                        style={{
                          backgroundColor: `#${activeRegionSpec.shader.shallowWaterHex
                            .toString(16)
                            .padStart(6, '0')}`,
                        }}
                      />
                      {activeRegionSpec.paleoFloodOffsetM > 0 ? 'Paleo Sea / Lagoons' : 'River Channels'}
                    </span>
                  </>
                ) : isKemKem ? (
                  <>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#567440] border border-white/20" />
                      Taouz Oasis
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#b96b38] border border-white/20" />
                      Gara Sbaa Delta
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#9c3e26] border border-white/20" />
                      Hamada Red Cliffs
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#267874] border border-white/20" />
                      Tethys Delta Mouth
                    </span>
                  </>
                ) : isIceAge ? (
                  <>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#8cd2ef] border border-white/20" />
                      Laurentide Ice Wall
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#3aaec2] border border-white/20" />
                      Wally&apos;s Beach Flats
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#c9a65b] border border-white/20" />
                      Mammoth Steppe
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#4e7a68] border border-white/20" />
                      Boreal Kettle Ponds
                    </span>
                  </>
                ) : isCutler ? (
                  <>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#566470] border border-white/20" />
                      Honaker 305 Ma
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#7a2921] border border-white/20" />
                      Halgaito 295 Ma
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#dca977] border border-white/20" />
                      Cedar Mesa 280 Ma
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#c94426] border border-white/20" />
                      Organ Rock 274 Ma
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#ebe5d5] border border-white/20" />
                      White Rim 270 Ma
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#354534] border border-white/20" />
                      Pangaean Bayou 260 Ma
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#484b54] border border-white/20" />
                      252 Ma
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#b34230] border border-white/20" />
                      Moenkopi 245 Ma
                    </span>
                  </>
                ) : (
                  <>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#36332f] border border-white/20" />
                      Clearwater 115 Ma
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#d19847] border border-white/20" />
                      Milk River 83 Ma
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#c98f3c] border border-white/20" />
                      Oldman 78 Ma
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#7a8a46] border border-white/20" />
                      Dino Park 76 Ma
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#256c78] border border-white/20" />
                      Bearpaw Sea 74 Ma
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#3c3a3e] border border-white/20" />
                      Horseshoe 71 Ma
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#9c8f78] border border-white/20" />
                      K–Pg 66–64 Ma
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Locality Details & Expedition Bush Flight Sidebar */}
          <div className="w-full md:w-80 lg:w-[356px] max-h-[45vh] md:max-h-none shrink-0 bg-[#161310] p-3 sm:p-4 pb-10 overflow-y-auto overscroll-contain paleo-scrollbar flex flex-col gap-3">
            {/* Queensland Dynamic Sea-Level / Time-Slice Toggle */}
            {normRegion === 'eromanga_winton' && onChangeEromangaSlice && (
              <div className="p-3.5 rounded-xl border border-cyan-400/50 bg-[#0d1920] flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-cyan-300 uppercase tracking-wider font-['Chakra_Petch']">
                    Eromanga Sea-Level Time Slice
                  </span>
                  <span className="text-[9.5px] font-mono text-cyan-200 bg-cyan-950/90 border border-cyan-400/40 px-1.5 py-0.5 rounded">
                    MAINLAND INLAND SEA
                  </span>
                </div>
                <p className="text-[10.5px] text-stone-300 leading-snug">
                  Mainland eastern Australia crossed by fluctuating inland seas (not a fixed island), bordered east by the Whitsunday Volcanic Arc.
                </p>
                <div className="flex flex-col gap-1.5">
                  {(['albian_high_sea', 'winton_regression'] as EromangaSliceId[]).map((sid) => {
                    const sl = EROMANGA_TIME_SLICES[sid];
                    const selected = activeEromangaSlice === sid;
                    return (
                      <button
                        key={sid}
                        onClick={() => onChangeEromangaSlice(sid)}
                        className={`p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-cyan-400/20 border-cyan-300 text-white'
                            : 'bg-black/35 border-white/10 text-stone-300 hover:border-cyan-400/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono font-bold">
                          <span className={selected ? 'text-cyan-200' : 'text-stone-200'}>
                            {sl.shortLabel}
                          </span>
                          {selected && <Check className="w-3.5 h-3.5 text-cyan-300 shrink-0" />}
                        </div>
                        <div className="text-[10px] text-stone-400 mt-0.5 leading-snug">
                          {sl.summary}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Zealandia & Northern Zealandia (New Caledonia) Tectonic Time-Slice Toggle */}
            {normRegion === 'zealandia' && onChangeZealandiaSlice && (
              <div className="p-3.5 rounded-xl border border-teal-400/50 bg-[#0c1b1f] flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-teal-300 uppercase tracking-wider font-['Chakra_Petch']">
                    Zealandia · New Caledonia Slice
                  </span>
                  <span className="text-[9.5px] font-mono text-teal-200 bg-teal-950/90 border border-teal-400/40 px-1.5 py-0.5 rounded">
                    {ZEALANDIA_TIME_SLICES[activeZealandiaSlice].waterFractionLabel.split(' · ')[0]}
                  </span>
                </div>
                <p className="text-[10.5px] text-stone-300 leading-snug">
                  Switch between mostly submerged Late Cretaceous New Zealand (~92% ocean) and Northern Zealandia (New Caledonia) total submergence (~75 Ma) vs. post-Cretaceous volcanic uplift (~35–20 Ma, zero dinosaurs).
                </p>
                <div className="flex flex-col gap-1.5">
                  {(['nz_late_cretaceous', 'nc_submerged_75ma', 'nc_reemergence_30ma'] as ZealandiaTimeSliceId[]).map((sid) => {
                    const sl = ZEALANDIA_TIME_SLICES[sid];
                    const selected = activeZealandiaSlice === sid;
                    return (
                      <button
                        key={sid}
                        onClick={() => onChangeZealandiaSlice(sid)}
                        className={`p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-teal-400/20 border-teal-300 text-white'
                            : 'bg-black/35 border-white/10 text-stone-300 hover:border-teal-400/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono font-bold">
                          <span className={selected ? 'text-teal-200' : 'text-stone-200'}>
                            {sl.shortLabel}
                          </span>
                          {selected && <Check className="w-3.5 h-3.5 text-teal-300 shrink-0" />}
                        </div>
                        <div className="text-[10px] text-stone-400 mt-0.5 leading-snug">
                          {sl.summary}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Laramidia Sub-Horizon Switcher (Utah Cedar Mountain ~104.5 Ma vs Coahuila Pen Formation ~84 Ma) */}
            {normRegion === 'laramidia_cedar_mountain' && onChangeLaramidiaSlice && (
              <div className="p-3.5 rounded-xl border border-emerald-400/50 bg-[#0d1c15] flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-emerald-300 uppercase tracking-wider font-['Chakra_Petch']">
                    Laramidia Horizon Pin
                  </span>
                  <span className="text-[9.5px] font-mono text-emerald-200 bg-emerald-950/90 border border-emerald-400/40 px-1.5 py-0.5 rounded">
                    {LARAMIDIA_SLICES[activeLaramidiaSlice].formation.split(' · ')[1] ?? 'CRETA'}
                  </span>
                </div>
                <p className="text-[10.5px] text-stone-300 leading-snug">
                  Switch between Early Cretaceous Cedar Mountain (~104.5 Ma UT · Abydosaurus) and Late Cretaceous Pen Formation (~84 Ma Coahuila · Acantholipan). Strictly 100% North American Cretaceous fauna.
                </p>
                <div className="flex flex-col gap-1.5">
                  {LARAMIDIA_SLICE_ORDER.map((sid) => {
                    const sl = LARAMIDIA_SLICES[sid];
                    const selected = activeLaramidiaSlice === sid;
                    return (
                      <button
                        key={sid}
                        onClick={() => onChangeLaramidiaSlice(sid)}
                        className={`p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-emerald-400/20 border-emerald-300 text-white'
                            : 'bg-black/35 border-white/10 text-stone-300 hover:border-emerald-400/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono font-bold">
                          <span className={selected ? 'text-emerald-200' : 'text-stone-200'}>
                            {sl.shortLabel}
                          </span>
                          {selected && <Check className="w-3.5 h-3.5 text-emerald-300 shrink-0" />}
                        </div>
                        <div className="text-[10px] text-stone-400 mt-0.5 leading-snug">
                          {sl.summary}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Real-World DEM +2km/-2km Sector Window Shifter */}
            {isRealDem && onGenerateNewSector && (
              <div className="p-3.5 rounded-xl border border-emerald-400/45 bg-[#0f1d18] flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-emerald-300 uppercase tracking-wider font-['Chakra_Petch']">
                    Real-DEM Formation Window
                  </span>
                  <span className="text-[10px] font-mono text-emerald-200 bg-emerald-950/90 border border-emerald-400/40 px-1.5 py-0.5 rounded">
                    {activeKemKemSector?.code ?? activeRealSector?.code ?? 'S-01'}
                  </span>
                </div>
                <div className="text-xs font-semibold text-white leading-snug">
                  {activeKemKemSector?.name ?? activeRealSector?.label ?? 'Primary Formation Core (0, 0 km)'}
                </div>
                <p className="text-[11px] text-stone-300 leading-relaxed">
                  Shifts the 4000×4000m AWS Terrarium DEM sampling window ±2.0 km along this real-world geological formation without repeating consecutive sectors.
                </p>
                <button
                  onClick={onGenerateNewSector}
                  className="w-full py-2 px-3 rounded-md bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-[11px] uppercase tracking-wider font-['Chakra_Petch'] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Generate New Sector (+2km / -2km)
                </button>
              </div>
            )}

            {/* Expedition Bush Flight Charter Card — Unified Cretaceous Continental Sectors vs Deep-Time GATE Charter */}
            {onCharterFlight && (
              <div className="p-3.5 rounded-xl border border-[#d48b28]/45 bg-[#1d1712] flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#f4a261] uppercase tracking-wider font-['Chakra_Petch']">
                    <Plane className="w-3.5 h-3.5" />
                    Expedition World Sectors
                  </div>
                  <span className="text-[10px] font-mono text-stone-400">
                    {ERA_WORLD_ORDER.length} Worlds
                  </span>
                </div>

                {/* Top Wing Switcher: Unified Cretaceous Continental Sectors vs Deep-Time Charter */}
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-black/45 border border-white/10">
                  <button
                    onClick={() => setCharterWing('universe')}
                    className={`px-2 py-1.5 rounded text-[10px] font-bold uppercase tracking-wider font-['Chakra_Petch'] transition-colors cursor-pointer ${
                      charterWing === 'universe'
                        ? 'bg-emerald-400 text-[#051a12]'
                        : 'text-emerald-300/85 hover:text-emerald-200'
                    }`}
                  >
                    Cretaceous Map ({UNIFIED_CRETACEOUS_SECTORS.length})
                  </button>
                  <button
                    onClick={() => setCharterWing('standard')}
                    className={`px-2 py-1.5 rounded text-[10px] font-bold uppercase tracking-wider font-['Chakra_Petch'] transition-colors cursor-pointer ${
                      charterWing === 'standard'
                        ? 'bg-[#d48b28] text-black'
                        : 'text-stone-300 hover:text-white'
                    }`}
                  >
                    Deep-Time Eras
                  </button>
                </div>

                {charterWing === 'universe' ? (
                  <div className="flex flex-col gap-2">
                    <div className="p-2.5 rounded-lg bg-[#0d1814] border border-emerald-500/35 text-[10.5px] text-emerald-100/90 leading-snug">
                      <div className="font-bold text-emerald-300 uppercase tracking-wider font-['Chakra_Petch'] mb-0.5">
                        CRETACEOUS WORLD · EXPANDABLE ATLAS
                      </div>
                      Walk, sail, fly the bush plane, or fast-travel across Australia+PNG heartland, spacious global continents, and offshore expedition islands—strictly isolated per continent.
                    </div>
                    {normRegion === 'eromanga_winton' && onFastTravel && (
                      <button
                        onClick={() => onFastTravel(980, -1420)}
                        className="w-full py-1.5 px-2.5 rounded-md font-bold text-[11px] uppercase tracking-wider font-['Chakra_Petch'] flex items-center justify-center gap-1.5 bg-cyan-400 hover:bg-cyan-300 text-black cursor-pointer transition-colors"
                      >
                        <Compass className="w-3 h-3 shrink-0" />
                        <span>Fast Travel · Winton QLD (Australia Heartland)</span>
                      </button>
                    )}
                    {UNIFIED_CRETACEOUS_SECTORS.map((sec) => (
                      <div
                        key={sec.id}
                        className="p-2.5 rounded-lg border bg-black/40 border-white/10 flex flex-col gap-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-bold text-white font-['Chakra_Petch'] leading-snug">
                            {sec.title}
                          </span>
                          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-950/75 border border-emerald-400/40 text-emerald-300 shrink-0">
                            {sec.ageLabel}
                          </span>
                        </div>
                        <div className="text-[9.5px] font-mono text-stone-300">
                          {GeoProjection.formatCoordinates(sec.lat, sec.lon)} · {sec.formationLabel}
                        </div>
                        <div className="text-[10px] font-mono leading-snug" style={{ color: sec.accentHex }}>
                          Fauna: {sec.speciesIds.join(', ')}
                        </div>
                        <button
                          onClick={() => {
                            if (normRegion === 'eromanga_winton' && onFastTravel) {
                              onFastTravel(sec.anchorX, sec.anchorZ);
                            } else {
                              onCharterFlight('eromanga_winton', sec.anchorX, sec.anchorZ);
                            }
                          }}
                          className="w-full py-1.5 px-2.5 rounded-md font-bold text-[11px] uppercase tracking-wider font-['Chakra_Petch'] flex items-center justify-center gap-1.5 transition-opacity hover:opacity-90 cursor-pointer text-black"
                          style={{ backgroundColor: sec.accentHex }}
                        >
                          <Plane className="w-3 h-3 shrink-0" />
                          <span>
                            {normRegion === 'eromanga_winton'
                              ? `Fast Travel · ${sec.shortName}`
                              : `Charter · ${sec.shortName}`}
                          </span>
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <>
                    {/* Era Tabs */}
                    <div className="flex flex-wrap items-center gap-1">
                      {ERA_CATEGORY_META.map((cat) => {
                        const isTab = charterEraTab === cat.id;
                        return (
                          <button
                            key={cat.id}
                            onClick={() => setCharterEraTab(cat.id)}
                            className={`px-2 py-0.5 rounded text-[9.5px] font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                              isTab
                                ? 'font-bold text-black'
                                : 'bg-black/35 text-stone-400 hover:text-white'
                            }`}
                            style={isTab ? { backgroundColor: cat.accentHex } : undefined}
                          >
                            {cat.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-col gap-2">
                      {charterEraWorlds.length === 0 ? (
                        <div className="p-2.5 rounded-lg bg-black/35 border border-white/10 text-[11px] text-stone-400 font-mono">
                          Already stationed in the unified {charterEraTab} world. Use the Cretaceous Map tab to fast-travel across continents.
                        </div>
                      ) : (
                        charterEraWorlds.map((spec) => {
                          const destOrigin = GeoProjection.getOriginForRegion(spec.id);
                          return (
                            <div
                              key={spec.id}
                              className="p-2.5 rounded-lg bg-black/35 border border-white/10 flex flex-col gap-1.5"
                            >
                              <div className="flex flex-col gap-1">
                                <span className="text-xs font-bold text-white font-['Chakra_Petch'] leading-snug">
                                  {spec.name}
                                </span>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[9px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded border bg-emerald-950/75 border-emerald-400/45 text-emerald-300">
                                    {spec.id === 'eromanga_winton' ? 'EXPANDABLE ATLAS' : 'REAL DEM · 1:1'}
                                  </span>
                                  <span className="text-[9.5px] font-mono text-stone-400">
                                    {spec.flightTimeLabel}
                                  </span>
                                </div>
                              </div>
                              <div className="text-[9.5px] font-mono text-stone-400">
                                {GeoProjection.formatCoordinates(destOrigin.lat, destOrigin.lon)}
                              </div>
                              <div
                                className="text-[10px] font-mono leading-snug"
                                style={{ color: spec.accentHex }}
                              >
                                {spec.eraLabel} · {spec.nativeSpeciesIds.length} Species
                              </div>
                              <button
                                onClick={() => onCharterFlight(spec.id)}
                                className="w-full py-1.5 px-2.5 rounded-md font-bold text-[11px] uppercase tracking-wider font-['Chakra_Petch'] flex items-center justify-center gap-1.5 transition-opacity hover:opacity-90 cursor-pointer text-black"
                                style={{ backgroundColor: spec.accentHex }}
                              >
                                <Plane className="w-3 h-3 shrink-0" />
                                <span>Charter · {spec.shortName}</span>
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {isPaleoDem ? (
              <div className="p-3 rounded-xl border border-[#d48b28]/35 bg-[#191511] flex flex-col gap-2">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="flex items-center gap-1.5 font-bold text-[#fdf0d5]">
                    <Layers className="w-3.5 h-3.5" style={{ color: activeRegionSpec.accentHex }} />
                    {activeRegionSpec.ageMaLabel} Paleo-Reconstruction
                  </span>
                  <span className="text-emerald-300 tabular-nums">
                    {normRegion === 'eromanga_winton' ? 'Expandable Continental Atlas' : '1:1 Meter DEM'}
                  </span>
                </div>
                <p className="text-[11px] text-stone-300 leading-relaxed">
                  {activeRegionSpec.paleoReconstructionNote}
                </p>
                {(normRegion === 'eromanga_winton' ||
                  normRegion === 'zealandia' ||
                  normRegion === 'solomon_islands' ||
                  normRegion === 'patagonia_neuquen' ||
                  normRegion === 'anacleto_patagonia' ||
                  normRegion === 'laramidia_cedar_mountain' ||
                  normRegion === 'antarctica_james_ross' ||
                  normRegion === 'wa_gingin_miria' ||
                  normRegion === 'tasman_rift_92ma' ||
                  normRegion === 'north_panthalassa_beringia' ||
                  GLOBAL_CRETACEOUS_SECTOR_IDS.includes(normRegion)) &&
                  onFastTravel && (
                  <div className="pt-1.5 border-t border-white/10 flex flex-col gap-1.5">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-300 font-bold">
                      {normRegion === 'zealandia'
                        ? 'Zealandia Safe Spawn & Float Beacons'
                        : normRegion === 'solomon_islands'
                          ? 'Solomon Pelagic Terrane Float Beacons'
                          : `${activeRegionSpec.shortName} Expedition Camps & Buoys`}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {activeRegionSpec.spawnCamps.map((camp) => (
                        <button
                          key={camp.id}
                          onClick={() => onFastTravel(camp.worldX, camp.worldZ)}
                          className="px-2 py-1.5 rounded-md bg-teal-950/75 hover:bg-teal-400 hover:text-[#051a18] border border-teal-400/40 text-teal-200 text-[10px] font-mono font-bold text-left truncate transition-colors cursor-pointer"
                          title={`Fast-travel immediately to ${camp.name}`}
                        >
                          {camp.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {playerOutposts.length > 0 && onFastTravel && (
                  <div className="pt-1.5 border-t border-white/10 flex flex-col gap-1.5">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-300 font-bold">
                      Built Outposts (Sheltered Cot Fast-Travel)
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {playerOutposts.map((op) => (
                        <button
                          key={op.id}
                          disabled={!op.sheltered}
                          onClick={() => op.sheltered && onFastTravel(op.x, op.z)}
                          className={`px-2 py-1.5 rounded-md border text-[10px] font-mono font-bold text-left truncate transition-colors ${
                            op.sheltered
                              ? 'bg-emerald-950/75 hover:bg-emerald-400 hover:text-[#051a12] border-emerald-400/45 text-emerald-200 cursor-pointer'
                              : 'bg-stone-900/60 border-stone-700 text-stone-500 cursor-not-allowed'
                          }`}
                          title={
                            op.sheltered
                              ? `Fast-travel to ${op.name}`
                              : `${op.name} needs a Roof overhead to unlock Fast Travel`
                          }
                        >
                          {op.name} {op.sheltered ? '' : '(No Roof)'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (() => {
              const erasList: StrataEraSpec[] = isKemKem
                ? KEM_KEM_ZONES
                : isIceAge
                  ? ICE_AGE_ZONES
                  : isCutler
                    ? PERMIAN_STRATA_ERAS
                    : ALBERTA_STRATA_ERAS;
              const discoveredSet: Set<string> = isKemKem
                ? (discoveredKemKemZones ?? new Set(['taouz_oasis_flats']))
                : isIceAge
                  ? (discoveredIceAgeZones ?? new Set(['mammoth_steppe']))
                  : isCutler
                    ? (discoveredPermianEras ?? new Set(['cedar_mesa']))
                    : (discoveredAlbertaEras ?? new Set(['horseshoe_canyon']));
              const collectedSet: Set<string> = isKemKem
                ? (collectedKemKemSpecimens ?? new Set())
                : isIceAge
                  ? (collectedIceAgeSpecimens ?? new Set())
                  : isCutler
                    ? (collectedPermianSpecimens ?? new Set())
                    : (collectedAlbertaSpecimens ?? new Set());
              const totalCount = erasList.length;

              return (
                <div className="p-3 rounded-xl border border-[#d48b28]/35 bg-[#191511] flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="flex items-center gap-1.5 font-bold text-[#fdf0d5]">
                      <Layers className="w-3.5 h-3.5 text-[#f4a261]" />
                      {isKemKem
                        ? `Kem Kem Zones (${discoveredSet.size}/${totalCount})`
                        : isIceAge
                          ? `Glacial Zones (${discoveredSet.size}/${totalCount})`
                          : isCutler
                            ? `Utah Strata (${discoveredSet.size}/${totalCount} Eras)`
                            : `Alberta Strata (${discoveredSet.size}/${totalCount} Eras)`}
                    </span>
                    <span className="text-amber-300 tabular-nums">
                      {collectedSet.size}/{totalCount} Samples
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    {[...erasList].sort((a, b) => b.order - a.order).map((era) => {
                      const reached = discoveredSet.has(era.id);
                      const sampled = collectedSet.has(era.id);
                      const targetLoc =
                        activeLocalities.find((l) =>
                          isKemKem
                            ? l.kemKemZoneId === era.id
                            : isIceAge
                              ? l.iceAgeZoneId === era.id && l.id !== 'ice_basecamp'
                              : isCutler
                                ? l.permianEraId === era.id
                                : l.albertaEraId === era.id || l.name === era.landmarkName
                        ) ?? activeLocalities.find((l) => (isIceAge ? l.iceAgeZoneId === era.id : false));
                      return (
                        <button
                          key={era.id}
                          onClick={() => targetLoc && handleFocusLocality(targetLoc)}
                          className="flex items-center justify-between gap-2 px-2 py-1 rounded-md bg-black/35 hover:bg-black/60 border border-white/10 text-left text-[10px] font-mono transition-colors cursor-pointer"
                          title={`Focus & set beacon to ${era.landmarkName}`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className="w-2 h-3.5 rounded-xs shrink-0 border border-white/20"
                              style={{ backgroundColor: era.hexColor }}
                            />
                            <span className={`truncate ${reached ? 'text-stone-100' : 'text-stone-400'}`}>
                              {era.shortName}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                            <span className="text-stone-400">{era.ageLabel}</span>
                            {sampled && <Hammer className="w-3 h-3 text-amber-300" />}
                            {reached && <Check className="w-3 h-3 text-emerald-400" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            <div className="text-xs font-semibold text-[#d48b28] uppercase tracking-wider font-['Chakra_Petch']">
              {activeRegionSpec.shortName} Landmarks
            </div>

            <div className="flex flex-col gap-2.5">
              {activeLocalities.map((loc) => {
                const isSelected = activeBeaconId === loc.id;
                const dist = Math.round(Math.hypot(loc.worldX - playerPos.x, loc.worldZ - playerPos.z));
                const demSample = RealTerrainDEM.getOverviewElevationASL(loc.worldX, loc.worldZ);
                const displayASL = Math.round(demSample.elevationASL);
                const isSafeCamp =
                  activeRegionSpec.spawnCamps.some((c) => c.id === loc.id) ||
                  loc.id === 'taouz_oasis_camp' ||
                  loc.id === 'gara_sbaa_river_bend' ||
                  loc.id === 'hamada_cliff_outpost';

                return (
                  <div
                    key={loc.id}
                    onMouseEnter={() => setHoveredId(loc.id)}
                    onMouseLeave={() => setHoveredId((prev) => (prev === loc.id ? null : prev))}
                    onClick={() => handleFocusLocality(loc)}
                    className={`p-3 rounded-xl border cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#d48b28]/20 border-[#d48b28] shadow-md'
                        : 'bg-[#1e1b18] border-[#3a3227] hover:border-[#d48b28]/60 hover:bg-[#25211d]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <h4 className="text-xs font-bold text-white font-['Chakra_Petch'] leading-snug">
                        {loc.name}
                      </h4>
                      <span className="text-[11px] font-mono text-[#f4a261] shrink-0">
                        {dist >= 1000 ? `${(dist / 1000).toFixed(1)}km` : `${dist}m`}
                      </span>
                    </div>

                    <div className="text-[10px] font-mono text-stone-400 mb-1.5">
                      {Math.round(loc.worldX)}m E, {Math.round(-loc.worldZ)}m N
                    </div>

                    <p className="text-[11px] text-stone-300 mb-2 leading-relaxed">
                      {loc.description}
                    </p>

                    <div className="flex items-center justify-between gap-1.5 text-[10px] text-stone-400 font-mono">
                      <span>{displayASL}m ASL</span>
                      <div className="flex items-center gap-1.5">
                        {isSafeCamp && onFastTravel && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onFastTravel(loc.worldX, loc.worldZ);
                            }}
                            className="px-2 py-1 bg-teal-400 text-[#051a18] font-bold rounded hover:bg-teal-300 transition-colors cursor-pointer"
                          >
                            Fast Travel
                          </button>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onSetBeacon(loc);
                          }}
                          className="px-2.5 py-1 bg-[#d48b28] text-black font-bold rounded hover:bg-[#f4a261] transition-colors cursor-pointer"
                        >
                          {isSelected ? 'Target Active' : 'Set 3D Beacon'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        )}

        {/* Footer Note */}
        <div className="px-3 sm:px-6 py-2.5 border-t border-[#3e3428] bg-[#161310] flex flex-wrap items-center justify-between gap-2 text-xs text-stone-300">
          <div className="flex flex-wrap items-center gap-3">
            <span>Drag to pan · Scroll to zoom · Click any locality to set a 3D survey beacon.</span>
            <button
              type="button"
              onClick={() => setIsAttributionOpen(true)}
              className="px-2 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 text-[11px] font-mono inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Info className="w-3 h-3" />
              <span>DEM Sources &amp; Attribution</span>
            </button>
          </div>
          <span className="font-mono text-[#f4a261]">[M] Close Map</span>
        </div>
      </div>

      <DemAttributionModal
        isOpen={isAttributionOpen}
        onClose={() => setIsAttributionOpen(false)}
      />
    </div>
  );
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}
