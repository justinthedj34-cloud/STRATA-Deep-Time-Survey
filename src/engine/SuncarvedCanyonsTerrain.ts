/**
 * SuncarvedCanyonsTerrain.ts
 * Pure-math deterministic 600km (-300,000m .. +300,000m) terrain & geological biome
 * generator for the "SUNCARVED CANYONS & CRYSTAL DUNES" Desert Island.
 *
 * ZERO Three.js dependencies so RealTerrainDEM, EraWorldRegistry, LocationMapModal,
 * and SuncarvedCanyonsSystem share 100% identical terrain height, cliff strata,
 * scorched basalt lava channels, rare crater oases, and walkable canyon-cliff tunnels.
 */

export const SUNCARVED_ISLAND_HALF_EXTENT_M = 300_000; // 600km x 600km island scale
export const SUNCARVED_BASE_WATER_ASL = 204.0;
export const SUNCARVED_WORLD_WATER_Y = -118.0; // Matches VALLEY_WATER_Y

export const SUNCARVED_TEMPLE_POS = { x: 145, z: -185, floorY: SUNCARVED_WORLD_WATER_Y + 6.4 };

export type SuncarvedSubBiome =
  | 'golden_dunes'
  | 'stratified_cliffs'
  | 'basalt_lava_gorge'
  | 'crater_oasis'
  | 'canyon_tunnel'
  | 'lost_temple'
  | 'water_cave'
  | 'lava_cave'
  | 'dry_mineral_cave';

export type SuncarvedCaveType = 'water' | 'lava' | 'dry_mineral';

export interface SuncarvedCaveSpec {
  id: string;
  caveType: SuncarvedCaveType;
  name: string;
  centerX: number;
  centerZ: number;
  mouthX: number;
  mouthZ: number;
  endX: number;
  endZ: number;
  floorY: number;
  width: number;
  height: number;
  waterSurfaceY?: number;
  lavaSurfaceY?: number;
}

export interface SuncarvedLavaSample {
  inGorge: boolean;
  inLavaChannel: boolean;
  lavaSurfaceY: number;
  lavaProximity: number; // 0..1 warmth near active lava
  gorgeMask: number; // 0..1
}

export interface SuncarvedOasisSample {
  inOasis: boolean;
  inWaterPool: boolean;
  waterSurfaceY: number;
  waterDepth: number;
  rimMask: number;
  oasisCenterX: number;
  oasisCenterZ: number;
}

export interface SuncarvedTunnelSpec {
  id: string;
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  floorY: number;
  width: number;
  height: number;
  isBasalt: boolean;
  hasDeepChamber: boolean;
}

export interface SuncarvedCanyonCampPin {
  id: string;
  name: string;
  worldX: number;
  worldZ: number;
  description: string;
}

export const SUNCARVED_CANYON_CAMPS: ReadonlyArray<SuncarvedCanyonCampPin> = [
  {
    id: 'suncarved_basecamp',
    name: 'Suncarved Dunes Basecamp',
    worldX: 0,
    worldZ: 0,
    description: 'Central expedition arrival pad amidst wind-rippled golden dunes and sandstone mesas.',
  },
  {
    id: 'suncarved_lost_temple',
    name: 'Lost Oasis Temple',
    worldX: 145,
    worldZ: -185,
    description: 'Ancient weathered sandstone temple sunken inside a secluded curved-cliff basin with Relic & Supply Chest.',
  },
  {
    id: 'suncarved_aquifer_cave',
    name: 'Aquifer Grotto (Water Cave)',
    worldX: 215,
    worldZ: 195,
    description: 'Cool swimmable subterranean aquifer grotto lined with Date Palms, Opal/Shell beds, and desert heat relief.',
  },
  {
    id: 'suncarved_lava_cave',
    name: 'Scorched Magma Cavern (Lava Cave)',
    worldX: -228,
    worldZ: -95,
    description: 'Dark volcanic basalt cavern arching over glowing magma channels with Magma Sun-Crystals, Sulfur & Obsidian.',
  },
  {
    id: 'suncarved_dry_mineral_cave',
    name: 'Deep Geode Cavern (Dry Crystal Cave)',
    worldX: -140,
    worldZ: 165,
    description: 'Bone-dry multi-chamber sandstone cavern packed with Amber Quartz, Deep Tunnel Prisms, Titanium & Saltpeter.',
  },
  {
    id: 'suncarved_crater_oasis',
    name: 'Sun-Crater Arid Oasis',
    worldX: 255,
    worldZ: -205,
    description: 'Rare arid impact-crater spring ringed by Desert Date Palms and oasis shorebirds.',
  },
  {
    id: 'suncarved_far_mesa',
    name: 'Outer Canyon Spire (45km West)',
    worldX: -45000,
    worldZ: 18500,
    description: 'Deep backcountry stratified sandstone amphitheater 45km out across the 600km island.',
  },
];

// Showcase caves near (0, 0) + deterministic macro caves across ±300km
const FEATURED_CAVES: ReadonlyArray<SuncarvedCaveSpec> = [
  {
    id: 'featured_aquifer_grotto',
    caveType: 'water',
    name: 'Aquifer Grotto',
    centerX: 215,
    centerZ: 195,
    mouthX: 192,
    mouthZ: 176,
    endX: 238,
    endZ: 214,
    floorY: SUNCARVED_WORLD_WATER_Y + 2.2,
    width: 11.8,
    height: 7.4,
    waterSurfaceY: SUNCARVED_WORLD_WATER_Y + 4.1,
  },
  {
    id: 'featured_magma_cavern',
    caveType: 'lava',
    name: 'Scorched Magma Cavern',
    centerX: -228,
    centerZ: -95,
    mouthX: -204,
    mouthZ: -78,
    endX: -252,
    endZ: -112,
    floorY: SUNCARVED_WORLD_WATER_Y + 3.2,
    width: 12.4,
    height: 7.8,
    lavaSurfaceY: SUNCARVED_WORLD_WATER_Y + 2.95,
  },
  {
    id: 'featured_geode_cavern',
    caveType: 'dry_mineral',
    name: 'Deep Geode Cavern',
    centerX: -140,
    centerZ: 165,
    mouthX: -116,
    mouthZ: 146,
    endX: -164,
    endZ: 184,
    floorY: SUNCARVED_WORLD_WATER_Y + 12.2,
    width: 12.6,
    height: 8.0,
  },
];

// Showcase walkable cliff tunnels near (0, 0) + deterministic chunk tunnels across ±300km
const FEATURED_TUNNELS: ReadonlyArray<SuncarvedTunnelSpec> = [
  {
    id: 'featured_prism_tunnel',
    startX: -84,
    startZ: 122,
    endX: -116,
    endZ: 146,
    floorY: SUNCARVED_WORLD_WATER_Y + 12.2,
    width: 7.2,
    height: 5.8,
    isBasalt: false,
    hasDeepChamber: false,
  },
  {
    id: 'featured_east_arch',
    startX: 154,
    startZ: 96,
    endX: 204,
    endZ: 132,
    floorY: SUNCARVED_WORLD_WATER_Y + 14.0,
    width: 7.0,
    height: 5.8,
    isBasalt: false,
    hasDeepChamber: true,
  },
];

function hash2D(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function hash2DB(ix: number, iz: number): number {
  const n = Math.sin(ix * 269.5 + iz * 183.3) * 19642.3491;
  return n - Math.floor(n);
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm2D(x: number, z: number, octaves = 3): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let px = x;
  let pz = z;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise2D(px, pz);
    norm += amp;
    const nx = px * 1.98 - pz * 0.42 + 13.7;
    const nz = px * 0.42 + pz * 1.98 - 9.3;
    px = nx;
    pz = nz;
    amp *= 0.5;
  }
  return norm > 0 ? sum / norm : 0.5;
}

function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): { dist: number; t: number } {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 0.0001) return { dist: Math.hypot(px - ax, pz - az), t: 0 };
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  return {
    dist: Math.hypot(px - (ax + dx * t), pz - (az + dz * t)),
    t,
  };
}

/**
 * Returns deterministic 3-type caves (water, lava, dry_mineral) near a bounding box.
 */
export function getSuncarvedCavesNear(minX: number, maxX: number, minZ: number, maxZ: number): SuncarvedCaveSpec[] {
  const out: SuncarvedCaveSpec[] = [];
  for (let i = 0; i < FEATURED_CAVES.length; i++) {
    const fc = FEATURED_CAVES[i];
    const cMinX = Math.min(fc.mouthX, fc.endX) - 24;
    const cMaxX = Math.max(fc.mouthX, fc.endX) + 24;
    const cMinZ = Math.min(fc.mouthZ, fc.endZ) - 24;
    const cMaxZ = Math.max(fc.mouthZ, fc.endZ) + 24;
    if (cMaxX >= minX && cMinX <= maxX && cMaxZ >= minZ && cMinZ <= maxZ) {
      out.push(fc);
    }
  }

  const CELL = 960;
  const c0x = Math.floor(minX / CELL) - 1;
  const c1x = Math.floor(maxX / CELL) + 1;
  const c0z = Math.floor(minZ / CELL) - 1;
  const c1z = Math.floor(maxZ / CELL) + 1;
  const caveCycle: SuncarvedCaveType[] = ['water', 'lava', 'dry_mineral'];

  for (let cx = c0x; cx <= c1x; cx++) {
    for (let cz = c0z; cz <= c1z; cz++) {
      if (cx === 0 && cz === 0) continue;
      if (hash2D(cx * 11 + 5, cz * 17 - 3) > 0.62) continue;
      const baseX = (cx + 0.25 + hash2DB(cx + 3, cz - 7) * 0.5) * CELL;
      const baseZ = (cz + 0.25 + hash2D(cx - 19, cz + 13) * 0.5) * CELL;
      const ang = hash2D(cx + 41, cz - 29) * Math.PI * 2;
      const halfLen = 24 + hash2DB(cx + 2, cz + 6) * 10;
      const dx = Math.cos(ang) * halfLen;
      const dz = Math.sin(ang) * halfLen;
      const typeIdx = Math.abs(cx * 3 + cz * 5) % 3;
      const caveType = caveCycle[typeIdx];
      const rawMid = evaluateBaseStratifiedField(baseX, baseZ).worldY;
      const floorY =
        caveType === 'water'
          ? SUNCARVED_WORLD_WATER_Y + 2.2
          : caveType === 'lava'
            ? SUNCARVED_WORLD_WATER_Y + 3.2
            : Math.max(SUNCARVED_WORLD_WATER_Y + 9.0, Math.min(SUNCARVED_WORLD_WATER_Y + 22.0, rawMid - 3.0));
      const spec: SuncarvedCaveSpec = {
        id: `cave_${cx}_${cz}`,
        caveType,
        name:
          caveType === 'water'
            ? 'Aquifer Grotto'
            : caveType === 'lava'
              ? 'Scorched Magma Cavern'
              : 'Deep Geode Cavern',
        centerX: baseX,
        centerZ: baseZ,
        mouthX: baseX - dx,
        mouthZ: baseZ - dz,
        endX: baseX + dx,
        endZ: baseZ + dz,
        floorY,
        width: 11.4,
        height: 7.4,
        waterSurfaceY: caveType === 'water' ? SUNCARVED_WORLD_WATER_Y + 4.1 : undefined,
        lavaSurfaceY: caveType === 'lava' ? SUNCARVED_WORLD_WATER_Y + 2.95 : undefined,
      };
      const cMinX = Math.min(spec.mouthX, spec.endX) - 24;
      const cMaxX = Math.max(spec.mouthX, spec.endX) + 24;
      const cMinZ = Math.min(spec.mouthZ, spec.endZ) - 24;
      const cMaxZ = Math.max(spec.mouthZ, spec.endZ) + 24;
      if (cMaxX >= minX && cMinX <= maxX && cMaxZ >= minZ && cMinZ <= maxZ) {
        out.push(spec);
      }
    }
  }
  return out;
}

/**
 * Computes any deterministic walkable tunnel inside a 640m macro cell (plus featured showcase tunnels).
 */
export function getSuncarvedTunnelsNear(minX: number, maxX: number, minZ: number, maxZ: number): SuncarvedTunnelSpec[] {
  const out: SuncarvedTunnelSpec[] = [];
  for (let i = 0; i < FEATURED_TUNNELS.length; i++) {
    const ft = FEATURED_TUNNELS[i];
    const tMinX = Math.min(ft.startX, ft.endX) - 20;
    const tMaxX = Math.max(ft.startX, ft.endX) + 20;
    const tMinZ = Math.min(ft.startZ, ft.endZ) - 20;
    const tMaxZ = Math.max(ft.startZ, ft.endZ) + 20;
    if (tMaxX >= minX && tMinX <= maxX && tMaxZ >= minZ && tMinZ <= maxZ) {
      out.push(ft);
    }
  }

  const CELL = 640;
  const c0x = Math.floor(minX / CELL) - 1;
  const c1x = Math.floor(maxX / CELL) + 1;
  const c0z = Math.floor(minZ / CELL) - 1;
  const c1z = Math.floor(maxZ / CELL) + 1;

  for (let cx = c0x; cx <= c1x; cx++) {
    for (let cz = c0z; cz <= c1z; cz++) {
      if (cx === 0 && cz === 0) continue;
      if (hash2D(cx * 3 + 7, cz * 5 - 11) > 0.56) continue;
      const baseX = (cx + 0.25 + hash2DB(cx, cz) * 0.5) * CELL;
      const baseZ = (cz + 0.25 + hash2D(cx + 19, cz - 23) * 0.5) * CELL;
      const angle = hash2D(cx - 31, cz + 41) * Math.PI * 2;
      const halfLen = 28 + hash2DB(cx + 5, cz + 9) * 18;
      const dx = Math.cos(angle) * halfLen;
      const dz = Math.sin(angle) * halfLen;
      const isBasalt = evaluateLavaChannelMask(baseX, baseZ).gorgeMask > 0.35;
      const rawMid = evaluateBaseStratifiedField(baseX, baseZ).worldY;
      const floorY = Math.max(SUNCARVED_WORLD_WATER_Y + 4.5, Math.min(SUNCARVED_WORLD_WATER_Y + 26.0, rawMid - 4.0));
      const spec: SuncarvedTunnelSpec = {
        id: `tun_${cx}_${cz}`,
        startX: baseX - dx,
        startZ: baseZ - dz,
        endX: baseX + dx,
        endZ: baseZ + dz,
        floorY,
        width: 6.6 + hash2D(cx + 2, cz) * 1.4,
        height: 5.5 + hash2DB(cx, cz + 3) * 1.2,
        isBasalt,
        hasDeepChamber: hash2D(cx - 12, cz + 7) > 0.35,
      };
      const tMinX = Math.min(spec.startX, spec.endX) - 20;
      const tMaxX = Math.max(spec.startX, spec.endX) + 20;
      const tMinZ = Math.min(spec.startZ, spec.endZ) - 20;
      const tMaxZ = Math.max(spec.startZ, spec.endZ) + 20;
      if (tMaxX >= minX && tMinX <= maxX && tMaxZ >= minZ && tMinZ <= maxZ) {
        out.push(spec);
      }
    }
  }
  return out;
}

/**
 * Evaluates rare arid crater oases (circular crater basin + cool spring pool).
 */
export function evaluateSuncarvedOasis(x: number, z: number): SuncarvedOasisSample {
  const checkOasis = (cx: number, cz: number, radius: number, rimHeight: number): SuncarvedOasisSample | null => {
    const dist = Math.hypot(x - cx, z - cz);
    if (dist > radius * 2.15) return null;
    const poolRadius = radius * 0.44;
    const waterSurfaceY = SUNCARVED_WORLD_WATER_Y + 2.6;
    const inWaterPool = dist <= poolRadius;
    const depthFactor = inWaterPool ? 1.0 - smoothstep(0.0, poolRadius, dist) : 0.0;
    const waterDepth = inWaterPool ? 0.35 + depthFactor * 2.35 : 0.0;
    const rimDist = Math.abs(dist - radius);
    const rimMask = Math.exp(-(rimDist * rimDist) / (radius * radius * 0.14)) * (rimHeight > 0 ? 1 : 0);
    return {
      inOasis: dist <= radius * 1.38,
      inWaterPool,
      waterSurfaceY,
      waterDepth,
      rimMask,
      oasisCenterX: cx,
      oasisCenterZ: cz,
    };
  };

  const featured = checkOasis(255, -205, 62, 11.5);
  if (featured) return featured;

  const CELL = 2200;
  const cx = Math.floor(x / CELL);
  const cz = Math.floor(z / CELL);
  for (let ox = cx - 1; ox <= cx + 1; ox++) {
    for (let oz = cz - 1; oz <= cz + 1; oz++) {
      if (ox === 0 && oz === 0) continue;
      if (hash2D(ox * 17 + 3, oz * 29 - 5) > 0.18) continue;
      const oCenterX = (ox + 0.25 + hash2DB(ox, oz) * 0.5) * CELL;
      const oCenterZ = (oz + 0.25 + hash2D(ox + 9, oz - 13) * 0.5) * CELL;
      const rad = 52 + hash2D(ox + 4, oz + 8) * 28;
      const hit = checkOasis(oCenterX, oCenterZ, rad, 11.0);
      if (hit) return hit;
    }
  }

  return {
    inOasis: false,
    inWaterPool: false,
    waterSurfaceY: SUNCARVED_WORLD_WATER_Y,
    waterDepth: 0,
    rimMask: 0,
    oasisCenterX: 0,
    oasisCenterZ: 0,
  };
}

/**
 * Evaluates Scorched Basalt & Glowing Amber-Lava Gorge channels.
 */
export function evaluateLavaChannelMask(x: number, z: number): SuncarvedLavaSample {
  const localGorgeX = -245 + Math.sin(z * 0.011) * 44 + Math.cos(z * 0.025) * 14;
  const showcaseDist = Math.abs(x - localGorgeX);
  const zFade = 1.0 - smoothstep(140, 290, Math.abs(z + 115));
  const showcaseGorge = (1.0 - smoothstep(18, 62, showcaseDist)) * zFade;

  const warpX = x + Math.sin(z * 0.0022) * 320 + fbm2D(x * 0.0014, z * 0.0014, 2) * 180;
  const warpZ = z + Math.cos(x * 0.0020) * 300;
  const ribbonVal = Math.abs(Math.sin(warpX * 0.00165 + Math.cos(warpZ * 0.0013) * 0.85));
  const macroGorge = 1.0 - smoothstep(0.018, 0.075, ribbonVal);
  const spawnSafe = smoothstep(105, 165, Math.hypot(x, z));

  const gorgeMask = Math.max(showcaseGorge, macroGorge * spawnSafe);
  const lavaRibbonThreshold = Math.max(
    (1.0 - smoothstep(3.2, 6.4, showcaseDist)) * zFade,
    (1.0 - smoothstep(0.006, 0.016, ribbonVal)) * spawnSafe
  );
  const lavaSurfaceY = SUNCARVED_WORLD_WATER_Y + 0.6;
  const inGorge = gorgeMask > 0.28;
  const inLavaChannel = lavaRibbonThreshold > 0.42;
  const lavaProximity = Math.max(lavaRibbonThreshold, gorgeMask * 0.45);

  return {
    inGorge,
    inLavaChannel,
    lavaSurfaceY,
    lavaProximity,
    gorgeMask,
  };
}

function evaluateBaseStratifiedField(x: number, z: number): {
  worldY: number;
  duneWeight: number;
  cliffStrataWeight: number;
  mesaCapWeight: number;
} {
  const edgeDist = Math.max(Math.abs(x), Math.abs(z));
  const coastDrop = smoothstep(293_500, 300_500, edgeDist) * 28.0;

  const macroNoise = fbm2D(x * 0.0028, z * 0.0028, 3);
  const mediumNoise = fbm2D(x * 0.011 + 11.4, z * 0.011 - 6.2, 2);
  const duneWave = Math.sin(x * 0.048 + z * 0.026 + mediumNoise * 2.4) * 0.5 + 0.5;
  const rippleMicro = Math.sin(x * 0.42 + z * 0.22 + mediumNoise * 1.6) * 0.22;

  const curveCoord =
    Math.sin(x * 0.0046 + Math.cos(z * 0.0038) * 1.45) +
    0.55 * Math.cos(z * 0.0052 - Math.sin(x * 0.0031) * 1.25);
  const cliffSelector = smoothstep(0.38, 0.92, Math.abs(curveCoord));
  const steppedRise = Math.floor(cliffSelector * 5.0) * 0.14 + cliffSelector * 0.30;
  const canyonHeight = steppedRise * 42.0;

  const showcaseRidgeDist = Math.abs(Math.hypot(x + 150, z - 165) - 62);
  const showcaseCliff = (1.0 - smoothstep(12, 34, showcaseRidgeDist)) * smoothstep(-230, -80, x);
  const showcaseEastDist = Math.abs(Math.hypot(x - 205, z - 120) - 52);
  const showcaseEastCliff = 1.0 - smoothstep(10, 30, showcaseEastDist);

  // Curved cliff amphitheater cradling the Lost Oasis Temple at (145, -185) with south-west gate gap
  const tdx = x - SUNCARVED_TEMPLE_POS.x;
  const tdz = z - SUNCARVED_TEMPLE_POS.z;
  const tDist = Math.hypot(tdx, tdz);
  const tAng = Math.atan2(tdz, tdx); // entrance around +2.25 rad (SW facing spawn!)
  const angDiff = Math.abs(Math.atan2(Math.sin(tAng - 2.25), Math.cos(tAng - 2.25)));
  const templeGapMask = smoothstep(0.35, 0.85, angDiff);
  const templeWallRing = (1.0 - smoothstep(10, 22, Math.abs(tDist - 36))) * templeGapMask;

  const spawnFlatness = 1.0 - smoothstep(32, 96, Math.hypot(x, z));

  const h =
    SUNCARVED_WORLD_WATER_Y +
    11.0 +
    macroNoise * 9.5 +
    duneWave * 4.2 +
    rippleMicro +
    (canyonHeight + Math.max(showcaseCliff, showcaseEastCliff) * 28.0 + templeWallRing * 22.0) *
      (1.0 - spawnFlatness * 0.92) -
    coastDrop;

  const mesaCapWeight = smoothstep(0.68, 0.95, cliffSelector);
  const cliffStrataWeight = Math.max(cliffSelector, showcaseCliff, showcaseEastCliff, templeWallRing * 0.95);
  const duneWeight = Math.max(0, 1.0 - cliffStrataWeight);

  return {
    worldY: h,
    duneWeight,
    cliffStrataWeight,
    mesaCapWeight,
  };
}

export interface SuncarvedTerrainEval {
  worldY: number;
  elevationASL: number;
  subBiome: SuncarvedSubBiome;
  slopeApprox: number;
  lava: SuncarvedLavaSample;
  oasis: SuncarvedOasisSample;
  inTunnelCorridor: boolean;
  inTempleBasin: boolean;
  inWaterCave: boolean;
  waterCaveDepth: number;
  waterCaveSurfaceY: number;
  inLavaCave: boolean;
  inDryMineralCave: boolean;
  strataLayerT: number;
}

export function evaluateSuncarvedCanyonsPoint(x: number, z: number): SuncarvedTerrainEval {
  const base = evaluateBaseStratifiedField(x, z);
  const lava = evaluateLavaChannelMask(x, z);
  const oasis = evaluateSuncarvedOasis(x, z);

  let y = base.worldY;
  let lavaChanOverride = lava.inLavaChannel;
  let lavaProx = lava.lavaProximity;
  let lavaSurfaceY = lava.lavaSurfaceY;

  if (lava.gorgeMask > 0.01) {
    const gorgeFloorY = SUNCARVED_WORLD_WATER_Y + 2.8 - (lava.inLavaChannel ? 3.2 : 0.0);
    y = y + (gorgeFloorY - y) * Math.min(1, lava.gorgeMask * 1.15);
  }

  if (oasis.inOasis) {
    const dist = Math.hypot(x - oasis.oasisCenterX, z - oasis.oasisCenterZ);
    const bowlT = 1.0 - smoothstep(0, 58, dist);
    const craterTargetY = oasis.waterSurfaceY - oasis.waterDepth;
    if (oasis.inWaterPool) {
      y = Math.min(y, craterTargetY);
    } else {
      const bankY = oasis.waterSurfaceY + 1.8 + oasis.rimMask * 10.5;
      y = y + (bankY - y) * bowlT * 0.88;
    }
  }

  // Sunken courtyard flattening for Lost Oasis Temple at (145, -185)
  const templeDist = Math.hypot(x - SUNCARVED_TEMPLE_POS.x, z - SUNCARVED_TEMPLE_POS.z);
  let inTempleBasin = false;
  if (templeDist < 28) {
    const blend = 1.0 - smoothstep(18, 28, templeDist);
    y = y + (SUNCARVED_TEMPLE_POS.floorY - y) * blend;
    if (templeDist < 20.5) inTempleBasin = true;
  }

  // Check walkable cliff tunnels
  let inTunnelCorridor = false;
  const nearTunnels = getSuncarvedTunnelsNear(x - 16, x + 16, z - 16, z + 16);
  for (let i = 0; i < nearTunnels.length; i++) {
    const t = nearTunnels[i];
    const seg = distToSegment(x, z, t.startX, t.startZ, t.endX, t.endZ);
    if (seg.dist < t.width * 0.82) {
      const blend = 1.0 - smoothstep(t.width * 0.48, t.width * 0.82, seg.dist);
      y = y + (t.floorY - y) * blend;
      if (seg.dist < t.width * 0.56) {
        inTunnelCorridor = true;
      }
    }
  }

  // Check 3 Cave Types (Aquifer Water Cave, Volcanic Lava Cave, Dry Mineral Geode Cavern)
  let inWaterCave = false;
  let waterCaveDepth = 0;
  let waterCaveSurfaceY = SUNCARVED_WORLD_WATER_Y + 4.1;
  let inLavaCave = false;
  let inDryMineralCave = false;

  const nearCaves = getSuncarvedCavesNear(x - 20, x + 20, z - 20, z + 20);
  for (let i = 0; i < nearCaves.length; i++) {
    const c = nearCaves[i];
    const seg = distToSegment(x, z, c.mouthX, c.mouthZ, c.endX, c.endZ);
    // Chamber widens slightly toward interior (t > 0.3)
    const chamberWidth = c.width * (seg.t > 0.28 && seg.t < 0.88 ? 1.24 : 1.0);
    if (seg.dist < chamberWidth * 0.88) {
      const blend = 1.0 - smoothstep(chamberWidth * 0.48, chamberWidth * 0.88, seg.dist);
      if (c.caveType === 'water') {
        const wSurf = c.waterSurfaceY ?? SUNCARVED_WORLD_WATER_Y + 4.1;
        waterCaveSurfaceY = wSurf;
        // Deep swimmable subterranean pool inside interior (t > 0.16), gently sloping at entrance
        const poolProfile = smoothstep(0.10, 0.35, seg.t) * (1.0 - smoothstep(chamberWidth * 0.36, chamberWidth * 0.58, seg.dist));
        const targetBedY = wSurf + 0.65 - poolProfile * 2.55;
        y = y + (targetBedY - y) * blend;
        if (seg.dist < chamberWidth * 0.55) {
          inWaterCave = true;
          if (y < wSurf) {
            waterCaveDepth = Math.max(0.2, wSurf - y);
          }
        }
      } else if (c.caveType === 'lava') {
        const lSurf = c.lavaSurfaceY ?? SUNCARVED_WORLD_WATER_Y + 2.95;
        lavaSurfaceY = lSurf;
        // Central glowing magma trench (seg.dist < 2.15m) with walkable basalt ledges on sides
        const inLavaStrip = seg.t > 0.20 && seg.t < 0.90 && seg.dist < 2.1;
        const targetBedY = inLavaStrip ? lSurf - 0.85 : c.floorY + 0.85;
        y = y + (targetBedY - y) * blend;
        if (seg.dist < chamberWidth * 0.58) {
          inLavaCave = true;
          lavaProx = Math.max(lavaProx, 0.85);
          if (inLavaStrip) {
            lavaChanOverride = true;
            lavaProx = 1.0;
          }
        }
      } else {
        // Bone-dry multi-chamber crystal & mineral cavern
        y = y + (c.floorY - y) * blend;
        if (seg.dist < chamberWidth * 0.58) {
          inDryMineralCave = true;
        }
      }
    }
  }

  const elevationASL = SUNCARVED_BASE_WATER_ASL + (y - SUNCARVED_WORLD_WATER_Y);
  const strataLayerT = ((y - SUNCARVED_WORLD_WATER_Y) * 0.19) % 1.0;

  let subBiome: SuncarvedSubBiome = 'golden_dunes';
  if (inWaterCave) subBiome = 'water_cave';
  else if (inLavaCave) subBiome = 'lava_cave';
  else if (inDryMineralCave) subBiome = 'dry_mineral_cave';
  else if (inTempleBasin) subBiome = 'lost_temple';
  else if (inTunnelCorridor) subBiome = 'canyon_tunnel';
  else if (oasis.inOasis) subBiome = 'crater_oasis';
  else if (lava.inGorge) subBiome = 'basalt_lava_gorge';
  else if (base.cliffStrataWeight > 0.36) subBiome = 'stratified_cliffs';

  return {
    worldY: y,
    elevationASL,
    subBiome,
    slopeApprox: base.cliffStrataWeight,
    lava: {
      inGorge: lava.inGorge || inLavaCave,
      inLavaChannel: lavaChanOverride,
      lavaSurfaceY,
      lavaProximity: lavaProx,
      gorgeMask: lava.gorgeMask,
    },
    oasis,
    inTunnelCorridor,
    inTempleBasin,
    inWaterCave,
    waterCaveDepth,
    waterCaveSurfaceY,
    inLavaCave,
    inDryMineralCave,
    strataLayerT: strataLayerT < 0 ? strataLayerT + 1 : strataLayerT,
  };
}

export function evaluateSuncarvedCanyonsHeight(x: number, z: number): number {
  return evaluateSuncarvedCanyonsPoint(x, z).worldY;
}

export function classifySuncarvedSubBiome(x: number, z: number): SuncarvedSubBiome {
  return evaluateSuncarvedCanyonsPoint(x, z).subBiome;
}
