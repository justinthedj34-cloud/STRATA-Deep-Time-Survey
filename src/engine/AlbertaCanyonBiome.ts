import { AlbertaEraSpec, AlbertaStrataEraId } from '../types/paleo';

/**
 * AlbertaCanyonBiome.ts
 * Seamless Open-World Late/Early Cretaceous -> Paleocene Alberta Geological Expedition (4.1 km x 4.1 km):
 *   Origin (0, 0) = Crash Plateau Overlook (796m ASL, 51.5110° N, -112.8585° W)
 *   Water Level Y = -118.0 corresponds to 680.0m ASL
 *
 *   7 Navigable Alberta Formations ("Alberta Eras to Find") reachable continuously on foot, Dirtbike, or 4x4 Rover:
 *     0. clearwater       (~115 Ma · Early Cretaceous Far North) Deep dark bitumen tar-sand gorge & boreal conifers
 *     1. milk_river       (~83 Ma · Santonian–Campanian SW)     Golden cross-bedded sandstone hoodoo badlands & washes
 *     2. oldman           (~78 Ma · Middle Campanian S-Central) Braided delta gravel bars, ochre ledges & amber swamps
 *     3. dinosaur_park    (~76 Ma · Late Campanian Central)     Hoodoo benches, oxbows, dragonflies & articulated bonebeds
 *     4. bearpaw          (~74 Ma · Western Interior Seaway SE) Organic saltwater bay, barrier spits & dark-slate shale
 *     5. horseshoe_canyon (~71 Ma · Campanian–Maast. W/NW)      Black lignite coal seams, pale mudstone & misty bayous
 *     6. scollard_kpg     (66–64 Ma · K–Pg Rim & Paleocene)     Stepped pale-ash sandstone bench above steep iridium clay cliff
 */

export const ALBERTA_BASE_WATER_ASL = 680.0;

export const ALBERTA_STRATA_ERAS: AlbertaEraSpec[] = [
  {
    id: 'clearwater',
    order: 0,
    name: 'Clearwater Tar-Sand Gorge',
    shortName: 'Clearwater Gorge',
    ageLabel: '~115 Ma',
    stageLabel: 'Early Cretaceous · Albian Marine-Delta',
    tagline: 'Dark Bitumen Sandstone Cliffs, Boreal Conifers & Ruopodosaurus Tracks',
    elevationRangeLabel: '720–775 m North Gorge',
    minASL: 720,
    maxASL: 775,
    hexColor: '#36332f',
    accentColor: '#9c8c74',
    specimenName: 'Clearwater Bitumen Core',
    specimenDescription: 'Heavy oil-sandstone slab bearing fossilized ankylosaurid Ruopodosaurus track impressions and marine wood.',
    specimenXP: 240,
    targetX: 180,
    targetZ: -1580,
    targetASL: 742,
    landmarkName: 'Clearwater Tar-Sand Gorge',
  },
  {
    id: 'milk_river',
    order: 1,
    name: 'Milk River Hoodoo Badlands',
    shortName: 'Milk River Badlands',
    ageLabel: '~83 Ma',
    stageLabel: 'Late Santonian–Campanian · Arid Coulees',
    tagline: 'Golden-Sandstone Hoodoo Spires & Dry Canyon Washes',
    elevationRangeLabel: '698–748 m SW Badlands',
    minASL: 698,
    maxASL: 748,
    hexColor: '#d19847',
    accentColor: '#f0c475',
    specimenName: 'Milk River Hoodoo Cap',
    specimenDescription: 'Warm golden cross-bedded sandstone nodule carved from classic SW Milk River hoodoo spires.',
    specimenXP: 190,
    targetX: -1460,
    targetZ: 1340,
    targetASL: 722,
    landmarkName: 'Milk River Badlands',
  },
  {
    id: 'oldman',
    order: 2,
    name: 'Oldman / Foremost River Delta',
    shortName: 'Oldman River Delta',
    ageLabel: '~78 Ma',
    stageLabel: 'Middle Campanian · Braided Delta',
    tagline: 'Braided Gravel Bars, Ochre Sandstone & Amber Cypress Swamps',
    elevationRangeLabel: '680–685 m ASL',
    minASL: 676,
    maxASL: 684.6,
    hexColor: '#c98f3c',
    accentColor: '#f2be5c',
    specimenName: 'Oldman Fossil Amber',
    specimenDescription: 'Golden fossilized cypress resin nodule preserved in Oldman braided-delta ironstone & lignite.',
    specimenXP: 150,
    targetX: -280,
    targetZ: 1160,
    targetASL: 683,
    landmarkName: 'Oldman River Delta',
  },
  {
    id: 'dinosaur_park',
    order: 3,
    name: 'Dinosaur Park Floodplains',
    shortName: 'Dinosaur Park Plain',
    ageLabel: '~76 Ma',
    stageLabel: 'Late Campanian · Lush Floodplain',
    tagline: 'Oxbow Lagoons, Equisetum Marshes & Articulated Bonebeds',
    elevationRangeLabel: '685–738 m ASL',
    minASL: 684.6,
    maxASL: 738,
    hexColor: '#7a8a46',
    accentColor: '#b4c268',
    specimenName: 'Dinosaur Park Bone Matrix',
    specimenDescription: 'Per-mineralized hadrosaur & ceratopsid bonebed sandstone matrix from the central alluvial floodplain.',
    specimenXP: 175,
    targetX: 560,
    targetZ: 140,
    targetASL: 688,
    landmarkName: 'Tyrant Flats',
  },
  {
    id: 'bearpaw',
    order: 4,
    name: 'Bearpaw Marine Seaway',
    shortName: 'Bearpaw Sea Coast',
    ageLabel: '~74 Ma',
    stageLabel: 'Western Interior Seaway Intrusion',
    tagline: 'Organic Saltwater Bay, Barrier Spits & Dark-Slate Shale Cliffs',
    elevationRangeLabel: '668–738 m SE Coast',
    minASL: 668,
    maxASL: 738,
    hexColor: '#256c78',
    accentColor: '#56b5c4',
    specimenName: 'Bearpaw Ammonite Shale',
    specimenDescription: 'Iridescent coiled Placenticeras ammonite shell embedded in dark grey-slate Bearpaw bentonite shale.',
    specimenXP: 200,
    targetX: 1140,
    targetZ: 980,
    targetASL: 684,
    landmarkName: 'Bearpaw Sea Coast',
  },
  {
    id: 'horseshoe_canyon',
    order: 5,
    name: 'Horseshoe Canyon Coal Swamps',
    shortName: 'Horseshoe Coal Swamps',
    ageLabel: '~71 Ma',
    stageLabel: 'Campanian–Maastrichtian · Coal Estuaries',
    tagline: 'Black Coal Seams, Pale Mudstone Walls & Misty Tree-Fern Bayous',
    elevationRangeLabel: '738–804 m ASL',
    minASL: 738,
    maxASL: 804,
    hexColor: '#3c3a3e',
    accentColor: '#b5a894',
    specimenName: 'Horseshoe Coal-Seam Leaf',
    specimenDescription: 'Carbonized fern and dawn-redwood frond impression split from a black Horseshoe Canyon lignite seam.',
    specimenXP: 225,
    targetX: -1180,
    targetZ: -180,
    targetASL: 758,
    landmarkName: 'Horseshoe Coal Swamps',
  },
  {
    id: 'scollard_kpg',
    order: 6,
    name: '66 Ma K–Pg Rim & 64 Ma Paleocene Bench',
    shortName: '66 Ma K–Pg / Paleocene',
    ageLabel: '66–64 Ma',
    stageLabel: 'End-Cretaceous Boundary & Paleocene Recovery',
    tagline: 'Stepped Pale-Ash Sandstone Bench Above Cliff-Break Iridium Seam',
    elevationRangeLabel: '808–838 m NW Bench',
    minASL: 808,
    maxASL: 846,
    hexColor: '#9c8f78',
    accentColor: '#a6aa7e',
    specimenName: '66 Ma K–Pg Iridium Core',
    specimenDescription: 'Fractured pale-ash Paleocene sandstone resting on the thin dark-rust 66 Ma asteroid iridium cliff seam.',
    specimenXP: 280,
    targetX: -1520,
    targetZ: -1260,
    targetASL: 825,
    landmarkName: '66 Ma K–Pg & Paleocene Bench',
  },
];

export const ALBERTA_STRATA_BY_ID: Record<AlbertaStrataEraId, AlbertaEraSpec> = {
  clearwater: ALBERTA_STRATA_ERAS[0],
  milk_river: ALBERTA_STRATA_ERAS[1],
  oldman: ALBERTA_STRATA_ERAS[2],
  dinosaur_park: ALBERTA_STRATA_ERAS[3],
  bearpaw: ALBERTA_STRATA_ERAS[4],
  horseshoe_canyon: ALBERTA_STRATA_ERAS[5],
  scollard_kpg: ALBERTA_STRATA_ERAS[6],
};

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3.0 - 2.0 * t);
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
 * Evaluates the sweeping organic SE Bearpaw Inland Sea Bay, sandy barrier spits,
 * calm tidal lagoons, and jagged dark-slate bentonite shale headlands.
 * Zero 90-degree rectangular cutoffs — smoothly curved shoreline across the entire SE embayment.
 */
export function evaluateBearpawBay(x: number, z: number): {
  coastScore: number;
  bayDepthMeters: number;
  isInBay: boolean;
  isCoastalZone: boolean;
  spitWeight: number;
  lagoonWeight: number;
} {
  // Center the organic marine basin in the deep SE quadrant
  const dx = x - 1660.0;
  const dz = z - 1540.0;
  const r = Math.hypot(dx * 0.92, dz * 0.98);

  // Far away inland (radius > 1650m from bay center): completely upland
  if (r > 1680.0) {
    return {
      coastScore: 0,
      bayDepthMeters: 0,
      isInBay: false,
      isCoastalZone: false,
      spitWeight: 0,
      lagoonWeight: 0,
    };
  }

  const ang = Math.atan2(dz, dx);
  const headland =
    Math.sin(ang * 5.0 + 0.7) * 125.0 +
    Math.cos(ang * 9.0 - 1.3) * 58.0 +
    Math.sin(x * 0.0044 - z * 0.0039) * 78.0 +
    Math.cos(x * 0.0092 + z * 0.0081) * 34.0;

  const shoreRadius = 790.0 + headland;
  const signedBay = shoreRadius - r; // > 0 in water, ~0 on beach, < 0 inland shale headlands

  // Curving sandy barrier spit along the SW/NE bay approaches enclosing shallow tidal lagoons
  const spitArcMask = Math.max(0, Math.sin(ang * 2.0 + 0.65));
  const spitBand = Math.exp(-Math.pow((signedBay - 68.0) / 30.0, 2.0)) * spitArcMask;
  const lagoonBand = Math.exp(-Math.pow((signedBay - 24.0) / 28.0, 2.0)) * spitArcMask;

  const coastScore = smoothstep(-290.0, 45.0, signedBay);
  const rawWaterT = smoothstep(-10.0, 145.0, signedBay);
  const deepAbyssT = smoothstep(130.0, 620.0, signedBay);

  const shoal = Math.sin(x * 0.018) * Math.cos(z * 0.016) * 0.6;
  let bayDepthMeters =
    rawWaterT > 0.001
      ? Math.max(0.0, rawWaterT * 4.5 + deepAbyssT * 6.8 + shoal * rawWaterT)
      : 0.0;

  // Barrier spit emerges cleanly as low dry sandbar (+0.45m..+1.3m above tide)
  if (spitBand > 0.35 && bayDepthMeters > 0) {
    bayDepthMeters = Math.max(0.0, bayDepthMeters - spitBand * 4.4);
  }
  // Behind the spit, carve a sheltered shallow tidal lagoon (0.8..1.8m)
  if (lagoonBand > 0.25 && signedBay > -8.0) {
    bayDepthMeters = Math.max(bayDepthMeters, lagoonBand * 1.45);
  }

  return {
    coastScore,
    bayDepthMeters,
    isInBay: bayDepthMeters > 0.12,
    isCoastalZone: coastScore > 0.24 || bayDepthMeters > 0.05,
    spitWeight: spitBand,
    lagoonWeight: lagoonBand,
  };
}

/**
 * Evaluates all 7 Alberta strata regions across the full +-2050m world:
 * - Clearwater Tar-Sand Gorge (Far North ~180, -1580)
 * - Milk River Hoodoo Badlands (SW ~-1460, 1340)
 * - Oldman Braided River Delta (S-Central ~-280, 1160)
 * - Dinosaur Park Floodplains (Central/East ~560, 140)
 * - Bearpaw Marine Seaway (SE organic bay ~1140, 980)
 * - Horseshoe Canyon Coal Swamps (West/NW ~-1180, -180)
 * - 66 Ma K-Pg Stepped Plateau & 64 Ma Paleocene Bench (NW ~-1460, -1380)
 * Plus continuous drivable ramps connecting every region!
 */
export function applyAlbertaStrataSculpting(
  x: number,
  z: number,
  baseElevASL: number
): number {
  let elevASL = baseElevASL;
  const waterASL = ALBERTA_BASE_WATER_ASL;

  const applyTrailRamp = (
    ax: number,
    az: number,
    bx: number,
    bz: number,
    aslA: number,
    aslB: number,
    halfW: number
  ) => {
    const seg = distToSegment(x, z, ax, az, bx, bz);
    if (seg.dist < halfW) {
      const w = 1.0 - smoothstep(halfW * 0.40, halfW, seg.dist);
      const h = aslA + (aslB - aslA) * seg.t;
      elevASL = elevASL * (1.0 - w) + h * w;
    }
  };

  // 1. Clearwater Tar-Sand Gorge (~115 Ma, Far North around 180, -1580)
  //    Deeply incised linear sandstone gorge curving NNE-SSW + flat tar-sand terraces
  if (x > -420 && x < 760 && z < -1050) {
    const gorgeCenter = 180.0 + Math.sin(z * 0.0052) * 85.0;
    const dGorge = Math.abs(x - gorgeCenter);
    const zSpan = smoothstep(-1120, -1380, z);
    const gorgeCarve = (1.0 - smoothstep(45, 210, dGorge)) * zSpan;
    if (gorgeCarve > 0.001) {
      const strataRaw = ((Math.sin(x * 0.025 + z * 0.018) + 1) * 0.5) * 3.0;
      const strataBand = Math.floor(strataRaw);
      const strataFrac = strataRaw - strataBand;
      const strataBench = (strataBand + smoothstep(0.20, 0.80, strataFrac)) * 3.5;
      const targetGorge = 736.0 + strataBench;
      elevASL = elevASL * (1.0 - gorgeCarve * 0.88) + targetGorge * (gorgeCarve * 0.88);
    }
  }

  // 2. Milk River Hoodoo Badlands (~83 Ma, Far SW around -1460, 1340)
  //    Stepped golden-sandstone pediment & eroded canyon benches (714..736m ASL)
  if (x < -880 && z > 780) {
    const dMilk = Math.hypot((x + 1460) * 0.82, (z - 1340) * 0.88) +
      Math.sin(x * 0.007 + z * 0.005) * 65.0;
    const milkBlend = 1.0 - smoothstep(190, 520, dMilk);
    if (milkBlend > 0.001) {
      const mesaSteps =
        Math.sin(x * 0.018 - z * 0.014) * 5.2 +
        Math.cos(x * 0.036 + z * 0.029) * 2.4;
      const targetMilk = 722.0 + mesaSteps;
      elevASL = elevASL * (1.0 - milkBlend * 0.85) + targetMilk * (milkBlend * 0.85);
    }
  }

  // 3. Oldman Braided River Delta Flats (around -280, 1160 -> 682.1..684.0m ASL)
  if (x > -680 && x < 160 && z > 840 && z < 1520) {
    const dOldman = Math.hypot((x + 280) * 0.85, (z - 1160) * 0.92);
    const oldmanBlend = 1.0 - smoothstep(140, 340, dOldman);
    if (oldmanBlend > 0.001) {
      const braidBars =
        Math.sin(x * 0.038 + z * 0.024) * 0.55 +
        Math.cos(x * 0.019 - z * 0.034) * 0.45;
      const targetOldman = waterASL + 2.2 + braidBars * 0.65;
      if (targetOldman < elevASL) {
        elevASL = elevASL * (1.0 - oldmanBlend * 0.92) + targetOldman * (oldmanBlend * 0.92);
      }
    }
  }

  // 4. Dinosaur Park Floodplain Bench around Tyrant Flats (560, 140 -> ~688m ASL)
  if (x > 260 && x < 920 && z > -220 && z < 520) {
    const dDP = Math.hypot((x - 560) * 0.88, (z - 140) * 0.92);
    const dpBlend = 1.0 - smoothstep(130, 320, dDP);
    if (dpBlend > 0.001) {
      const targetDP = 688.5 + Math.sin(x * 0.022 + z * 0.019) * 1.4;
      if (targetDP < elevASL) {
        elevASL = elevASL * (1.0 - dpBlend * 0.86) + targetDP * (dpBlend * 0.86);
      }
    }
  }

  // 5. Horseshoe Canyon Coal-Swamp Shelf around (-1180, -180) (~758m ASL)
  if (x < -760 && x > -1680 && z > -640 && z < 320) {
    const dCoal = Math.hypot((x + 1180) * 0.86, (z + 180) * 0.92);
    const coalShelf = 1.0 - smoothstep(140, 360, dCoal);
    if (coalShelf > 0.001) {
      const benchWave = Math.sin(x * 0.022) * Math.cos(z * 0.020) * 1.6;
      const targetCoal = 758.0 + benchWave;
      elevASL = elevASL * (1.0 - coalShelf * 0.85) + targetCoal * (coalShelf * 0.85);
    }
  }

  // 6. Far NW 66 Ma K–Pg & 64 Ma Paleocene Stepped Escarpment (NO circular mounds/fried-egg blobs!)
  //    Built along a linear NW tectonic scarp (x + z < -1820) with stepped canyon mesa terraces
  //    and sharp cliff breaks where the thin rusty iridium seam crops out naturally along walls.
  if (x < -720 && z < -620) {
    const diagFault = -(x * 0.72 + z * 0.69) - 1820.0;
    const mesaFingers =
      Math.sin(x * 0.0058 - z * 0.0064) * 135.0 +
      Math.cos(x * 0.0125 + z * 0.0110) * 58.0;
    const scarpSigned = diagFault + mesaFingers;
    if (scarpSigned > 0.0) {
      // Crisp stepped mesa escarpment: lower bench (813m) -> steep break across 819.5m -> Paleocene flat (825-835m)
      const step1 = smoothstep(0.0, 95.0, scarpSigned);
      const step2 = smoothstep(130.0, 195.0, scarpSigned);
      const fracturedMesa =
        Math.sin(x * 0.014 + z * 0.008) * 1.8 +
        Math.cos(x * 0.027 - z * 0.021) * 0.9;
      const capHeight = 805.0 + step1 * 11.5 + step2 * 11.0 + fracturedMesa;
      const plateauBlend = smoothstep(0.0, 120.0, scarpSigned);
      const targetHigh = Math.max(elevASL, capHeight);
      elevASL = elevASL * (1.0 - plateauBlend) + targetHigh * plateauBlend;
    }
  }

  // 7. Continuous Drivable Expedition Trails connecting all 7 eras across the map!
  //    Crash Overlook / Valley -> NW Horseshoe Coal -> NW 66 Ma K-Pg Paleocene Bench
  applyTrailRamp(-460, -220, -860, -200, 725.0, 748.0, 56.0);
  applyTrailRamp(-860, -200, -1180, -180, 748.0, 758.0, 58.0);
  applyTrailRamp(-1180, -180, -1320, -760, 758.0, 796.0, 56.0);
  applyTrailRamp(-1320, -760, -1520, -1260, 796.0, 825.0, 58.0);

  //    Northern Corridor -> Clearwater Tar-Sand Gorge (180, -1580)
  applyTrailRamp(95, -520, 140, -1080, 732.0, 742.0, 56.0);
  applyTrailRamp(140, -1080, 180, -1580, 742.0, 742.0, 62.0);

  //    SW Corridor -> Milk River Hoodoo Badlands (-1460, 1340) (runs north of Milk River Creek)
  applyTrailRamp(-460, 820, -1020, 980, 692.0, 708.0, 56.0);
  applyTrailRamp(-1020, 980, -1460, 1340, 708.0, 722.0, 60.0);

  //    Central/East Valley -> Dinosaur Park Plain (560, 140) -> Bearpaw Sea Coast (1140, 980)
  applyTrailRamp(220, 100, 560, 140, 686.0, 688.0, 60.0);
  applyTrailRamp(560, 140, 880, 560, 688.0, 686.0, 60.0);
  applyTrailRamp(880, 560, 1140, 980, 686.0, 683.8, 62.0);

  // 8. Sculpt Elevated Boreal Sea Channel (Clearwater ~115 Ma) & Paleocene Recovery Pond (Scollard >= 819.5m ASL)
  const elevWater = evaluateAlbertaElevatedWater(x, z);
  if (elevWater) {
    const wallBlend = smoothstep(0.0, 1.0, elevWater.carveWeight);
    elevASL = elevASL * (1.0 - wallBlend) + elevWater.bedASL * wallBlend;
  }

  // 9. Organic Bearpaw Marine Sea Basin + Sandy Barrier Spits & Tidal Lagoons
  const bay = evaluateBearpawBay(x, z);
  if (bay.coastScore > 0.001) {
    const bluffVariation =
      Math.sin(x * 0.015 - z * 0.014) * 14.0 +
      Math.cos(x * 0.028 + z * 0.022) * 8.0;
    const coastalShelfASL = Math.min(elevASL, 693.0 + bluffVariation * 0.55);
    const beachSlopeASL = waterASL + 1.65 + Math.sin(x * 0.025 + z * 0.02) * 0.5;
    const targetCoastASL =
      coastalShelfASL * (1.0 - bay.coastScore * 0.85) +
      beachSlopeASL * (bay.coastScore * 0.85);
    elevASL = elevASL * (1.0 - bay.coastScore * 0.9) + targetCoastASL * (bay.coastScore * 0.9);

    if (bay.spitWeight > 0.35) {
      elevASL = Math.max(elevASL, waterASL + 0.55 + bay.spitWeight * 0.85);
    }

    if (bay.bayDepthMeters > 0.001) {
      const seaFloorASL = waterASL - bay.bayDepthMeters;
      if (seaFloorASL < elevASL) {
        elevASL = seaFloorASL;
      }
    }
  }

  return elevASL;
}

export interface ElevatedWaterEval {
  id: 'clearwater_channel' | 'paleocene_pond';
  surfaceASL: number;
  surfaceY: number;
  bedASL: number;
  centerX: number;
  centerZ: number;
  carveWeight: number;
}

/**
 * Evaluates elevated Alberta aquatic basins:
 * - Clearwater Boreal Sea Channel (~735.5m ASL water surface, ~3.9m deep) for Nichollsia borealis
 * - Paleocene Recovery Pond (~823.4m ASL water surface, ~1.9m deep, bed 821.5m >= 819.5m) for Champsosaurus
 */
export function evaluateAlbertaElevatedWater(x: number, z: number): ElevatedWaterEval | null {
  // 1. Clearwater Boreal Sea Channel (east of trail pad at 180, -1580, winding N-S from z = -1960 to -1300)
  if (z < -1260 && z > -2010 && x > 140 && x < 410) {
    const zWeight = smoothstep(-1285, -1360, z) * (1.0 - smoothstep(-1910, -1985, z));
    if (zWeight > 0.001) {
      const chCenterX = 278.0 + Math.sin(z * 0.0052) * 58.0;
      const distLat = Math.abs(x - chCenterX);
      const halfWidth = 26.0;
      if (distLat < halfWidth + 14.0) {
        const bankT = 1.0 - smoothstep(halfWidth * 0.55, halfWidth + 13.0, distLat);
        const w = zWeight * bankT;
        if (w > 0.001) {
          const coreDepthT = 1.0 - smoothstep(halfWidth * 0.35, halfWidth + 2.0, distLat);
          const surfaceASL = 735.5;
          const bedASL = surfaceASL + 0.5 - coreDepthT * 4.4 * zWeight;
          return {
            id: 'clearwater_channel',
            surfaceASL,
            surfaceY: surfaceASL - 798.0,
            bedASL,
            centerX: chCenterX,
            centerZ: Math.max(-1880, Math.min(-1380, z)),
            carveWeight: w,
          };
        }
      }
    }
  }

  // 2. NW Paleocene Recovery Pond (centered at -1445, -1355; strictly >= 819.5m ASL)
  const px = -1445.0;
  const pz = -1355.0;
  const rx = 34.0;
  const rz = 28.0;
  const normR = Math.hypot((x - px) / (rx + 12.0), (z - pz) / (rz + 12.0));
  if (normR < 1.0) {
    const waterR = Math.hypot((x - px) / rx, (z - pz) / rz);
    const carveWeight = 1.0 - smoothstep(0.62, 1.0, normR);
    const depthT = 1.0 - smoothstep(0.32, 1.05, waterR);
    const surfaceASL = 823.4;
    const bedASL = surfaceASL + 0.5 - depthT * 2.4; // Center bed 821.5m ASL (1.9m deep, >= 819.5m!)
    return {
      id: 'paleocene_pond',
      surfaceASL,
      surfaceY: surfaceASL - 798.0,
      bedASL,
      centerX: px,
      centerZ: pz,
      carveWeight,
    };
  }

  return null;
}

/**
 * Deterministic 7-Formation Classification for Alberta Lost Basin:
 *   - scollard_kpg     : Far NW Stepped K-Pg Rim & Paleocene Recovery Bench (>= 808m ASL)
 *   - clearwater       : Far North Dark Bitumen Tar-Sand Gorge (z < -1180, x > -460)
 *   - bearpaw          : SE Organic Marine Seaway Bay, Spits & Dark-Slate Shale Coast
 *   - milk_river       : SW Golden Hoodoo Badlands (x < -760, z > 660)
 *   - horseshoe_canyon : Upper coal-banded canyon cliffs & bayous (738..808m ASL)
 *   - oldman           : Lowest braided delta flats & gravel bars (< 684.6m ASL)
 *   - dinosaur_park    : Classic Late Campanian alluvial plain (684.6..738m ASL)
 */
export function classifyAlbertaStrataEra(
  x: number,
  z: number,
  elevationASL: number
): AlbertaStrataEraId {
  // 1. NW 66 Ma K–Pg Rim & 64 Ma Paleocene Bench
  if (elevationASL >= 808.0 && x < -650 && z < -580) {
    return 'scollard_kpg';
  }

  // 2. Far North Clearwater Tar-Sand Gorge (~115 Ma)
  if (z < -1180.0 && x > -460.0 && x < 780.0) {
    return 'clearwater';
  }

  // 3. SE Bearpaw Marine Seaway & Dark Bentonite Coastal Zone
  const bay = evaluateBearpawBay(x, z);
  if (bay.isCoastalZone && elevationASL < 738.0) {
    return 'bearpaw';
  }

  // 4. Far SW Milk River Hoodoo Badlands (~83 Ma)
  if (x < -760.0 && z > 660.0) {
    return 'milk_river';
  }

  // 5. Horseshoe Canyon Coal Swamps & Upper Badlands Cliffs
  if (elevationASL >= 738.0) {
    return 'horseshoe_canyon';
  }

  // 6. Oldman / Foremost Braided River Delta (< 684.6m ASL)
  if (elevationASL < 684.6) {
    return 'oldman';
  }

  // 7. Classic Dinosaur Park Floodplains
  return 'dinosaur_park';
}

function getCardinal8(dx: number, dz: number): string {
  const deg = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

/**
 * Computes a clean compass bearing hint toward the nearest undiscovered Alberta formation.
 */
export function getNextUndiscoveredAlbertaEraBearing(
  x: number,
  z: number,
  elevationASL: number,
  discovered: Set<AlbertaStrataEraId>
): { era: AlbertaEraSpec; distanceM: number; cardinal: string; hintText: string } | null {
  const current = classifyAlbertaStrataEra(x, z, elevationASL);
  const remaining = ALBERTA_STRATA_ERAS.filter((e) => !discovered.has(e.id) && e.id !== current);
  if (remaining.length === 0) return null;

  let best = remaining[0];
  let bestDist = Infinity;
  for (const era of remaining) {
    const d = Math.hypot(era.targetX - x, era.targetZ - z);
    if (d < bestDist) {
      bestDist = d;
      best = era;
    }
  }

  const cardinal = getCardinal8(best.targetX - x, best.targetZ - z);
  const distLabel = bestDist >= 1000 ? `${(bestDist / 1000).toFixed(1)} km` : `${Math.round(bestDist)} m`;

  let hintText = `Head ${cardinal} (${distLabel}) for ${best.shortName} · ${best.ageLabel}`;
  if (best.id === 'clearwater') {
    hintText = `Drive ${cardinal} (${distLabel}) to the 115 Ma Clearwater Tar-Sand Gorge`;
  } else if (best.id === 'milk_river') {
    hintText = `Travel ${cardinal} (${distLabel}) into the 83 Ma Milk River Hoodoo Badlands`;
  } else if (best.id === 'bearpaw') {
    hintText = `Follow river ${cardinal} (${distLabel}) to reach the 74 Ma Bearpaw Sea`;
  } else if (best.id === 'scollard_kpg') {
    hintText = `Climb stepped NW escarpment (${distLabel} ${cardinal}) for 66 Ma K–Pg Bench`;
  } else if (best.id === 'oldman') {
    hintText = `Follow S-bend delta ${cardinal} (${distLabel}) for 78 Ma Oldman Beds`;
  } else if (best.id === 'horseshoe_canyon') {
    hintText = `Ascend coal-streaked walls ${cardinal} (${distLabel}) for Horseshoe Canyon`;
  }

  return {
    era: best,
    distanceM: bestDist,
    cardinal,
    hintText,
  };
}

// =============================================================================
// PHASE 4: INTERACTIVE 6-HORIZON ALBERTA STRATIGRAPHIC SWITCHER
// =============================================================================
export type AlbertaHorizonId =
  | 'milk_river'
  | 'oldman'
  | 'dinosaur_park'
  | 'bearpaw'
  | 'horseshoe_canyon'
  | 'scollard_kpg';

export interface AlbertaHorizonDef {
  id: AlbertaHorizonId;
  order: number;
  unitName: string;
  shortLabel: string;
  ageRangeMa: string;
  localityLabel: string;
  lat: number;
  lon: number;
  elevationASL: number;
  waterLevelOffset: number;
  hexColor: string;
  accentHex: string;
  environment: string;
  speciesRoster: string[];
  exclusionNote?: string;
}

export const ALBERTA_HORIZONS: AlbertaHorizonDef[] = [
  {
    id: 'milk_river',
    order: 1,
    unitName: 'Milk River Formation',
    shortLabel: 'Milk River',
    ageRangeMa: '~84.1–83.6 Ma',
    localityLabel: 'Deadhorse Coulee · Writing-on-Stone, AB',
    lat: 49.085,
    lon: -111.615,
    elevationASL: 742.0,
    waterLevelOffset: 0,
    hexColor: '#d19847',
    accentHex: '#f0c475',
    environment: 'Golden cross-bedded sandstone hoodoo badlands & semi-arid braided coulees',
    speciesRoster: [
      'acrotholus',
      'gryphoceratops',
      'saurornitholestes',
      'multituberculate',
      'albanerpetontid',
    ],
  },
  {
    id: 'oldman',
    order: 2,
    unitName: 'Oldman Formation',
    shortLabel: 'Oldman',
    ageRangeMa: '~77.1–76.8 Ma',
    localityLabel: 'Pinhorn / Milk River-South Foremost Corridor, AB',
    lat: 49.685,
    lon: -110.892,
    elevationASL: 720.0,
    waterLevelOffset: 0,
    hexColor: '#c98f3c',
    accentHex: '#f2be5c',
    environment: 'Ochre braided river gravel bars, ironstone ledges & warm cypress swamps',
    speciesRoster: [
      'albertaceratops',
      'daspletosaurus',
      'plesiolophus',
      'saurornitholestes',
      'champsosaurus',
    ],
  },
  {
    id: 'dinosaur_park',
    order: 3,
    unitName: 'Dinosaur Park Formation',
    shortLabel: 'Dinosaur Park',
    ageRangeMa: '~76.5–74.4 Ma',
    localityLabel: 'Dinosaur Provincial Park, AB (50.7524° N, 111.5180° W)',
    lat: 50.7524,
    lon: -111.518,
    elevationASL: 695.0,
    waterLevelOffset: 0,
    hexColor: '#7a8a46',
    accentHex: '#b4c268',
    environment: 'Alluvial oxbow lagoons, Equisetum marshes & articulated bonebeds',
    speciesRoster: [
      'chasmosaurus',
      'centrosaurus',
      'corythosaurus',
      'parasaurolophus',
      'daspletosaurus',
      'gorgosaurus',
      'euoplocephalus',
      'styracosaurus',
      'saurornitholestes',
      'struthiomimus',
      'quetzalcoatlus',
      'palintropus',
      'cimolopteryx',
      'alberta_enantiornithine',
      'multituberculate',
      'albanerpetontid',
    ],
    exclusionNote: 'Excludes Triceratops & Tyrannosaurus rex (younger Maastrichtian strata).',
  },
  {
    id: 'bearpaw',
    order: 4,
    unitName: 'Bearpaw Formation',
    shortLabel: 'Bearpaw',
    ageRangeMa: '~74.4 Ma onset',
    localityLabel: 'Bearpaw Inland Seaway Margin, SE Alberta',
    lat: 50.612,
    lon: -111.124,
    elevationASL: 682.0,
    waterLevelOffset: 14.0,
    hexColor: '#256c78',
    accentHex: '#56b5c4',
    environment: 'Western Interior Seaway marine transgression (+14 m) & dark bentonite shale',
    speciesRoster: [
      'mosasaurus',
      'prosaurolophus',
      'lambeosaurus',
      'plesiosaurus',
      'prognathodon',
      'hesperornis',
      'ichthyornis',
    ],
  },
  {
    id: 'horseshoe_canyon',
    order: 5,
    unitName: 'Horseshoe Canyon Formation',
    shortLabel: 'Horseshoe Canyon',
    ageRangeMa: '73.1–68.0 Ma',
    localityLabel: 'Drumheller / Horsethief Canyon, AB (51.4644° N, 112.7189° W)',
    lat: 51.4644,
    lon: -112.7189,
    elevationASL: 798.0,
    waterLevelOffset: 0,
    hexColor: '#5c544b',
    accentHex: '#d4a36a',
    environment: 'Drumheller lignite coal seams, pale mudstone badlands & misty bayous',
    speciesRoster: [
      'saurolophus',
      'anchiceratops',
      'eotriceratops',
      'albertosaurus',
      'atrociraptor',
      'edmontosaurus',
      'ornithomimus',
      'pachyrhinosaurus',
      'multituberculate',
      'albanerpetontid',
    ],
  },
  {
    id: 'scollard_kpg',
    order: 6,
    unitName: 'Battle & Scollard Formations (K–Pg)',
    shortLabel: 'Battle & Scollard',
    ageRangeMa: '~67–66.0 Ma K–Pg',
    localityLabel: 'Tolman / Huxley K–Pg Escarpment, AB',
    lat: 51.918,
    lon: -113.065,
    elevationASL: 825.0,
    waterLevelOffset: 0,
    hexColor: '#9c8f78',
    accentHex: '#e07a5f',
    environment: 'Terminal Maastrichtian floodplains capped by volcanic ash, coal & K–Pg iridium seam',
    speciesRoster: [
      'tyrannosaurus',
      'triceratops',
      'ankylosaurus',
      'edmontosaurus',
      'champsosaurus',
      'multituberculate',
    ],
  },
];

export const ALBERTA_HORIZONS_BY_ID: Record<AlbertaHorizonId, AlbertaHorizonDef> = {
  milk_river: ALBERTA_HORIZONS[0],
  oldman: ALBERTA_HORIZONS[1],
  dinosaur_park: ALBERTA_HORIZONS[2],
  bearpaw: ALBERTA_HORIZONS[3],
  horseshoe_canyon: ALBERTA_HORIZONS[4],
  scollard_kpg: ALBERTA_HORIZONS[5],
};

const ALBERTA_HORIZON_STORAGE_KEY = 'strata_alberta_horizon_v1';
const KPG_EVENT_STORAGE_KEY = 'strata_kpg_event_enabled_v1';

function readInitialAlbertaHorizon(): AlbertaHorizonId {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(ALBERTA_HORIZON_STORAGE_KEY) as AlbertaHorizonId | null;
      if (saved && saved in ALBERTA_HORIZONS_BY_ID) return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 'horseshoe_canyon';
}

function readInitialKpgEnabled(): boolean {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(KPG_EVENT_STORAGE_KEY);
      if (saved === 'false') return false;
      if (saved === 'true') return true;
    }
  } catch {
    // Ignore storage errors
  }
  return true;
}

let activeAlbertaHorizonId: AlbertaHorizonId = readInitialAlbertaHorizon();
let kpgAshCoalEnabled = readInitialKpgEnabled();
const albertaHorizonListeners = new Set<() => void>();

function notifyAlbertaHorizonListeners(): void {
  albertaHorizonListeners.forEach((cb) => cb());
}

export function getActiveAlbertaHorizon(): AlbertaHorizonId {
  return activeAlbertaHorizonId;
}

export function getActiveAlbertaHorizonSpec(): AlbertaHorizonDef {
  return ALBERTA_HORIZONS_BY_ID[activeAlbertaHorizonId] ?? ALBERTA_HORIZONS_BY_ID.horseshoe_canyon;
}

export function setActiveAlbertaHorizon(id: AlbertaHorizonId): void {
  if (activeAlbertaHorizonId !== id) {
    activeAlbertaHorizonId = id;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(ALBERTA_HORIZON_STORAGE_KEY, id);
      }
    } catch {
      // Ignore storage errors
    }
    notifyAlbertaHorizonListeners();
  }
}

export function getKpgAshCoalEnabled(): boolean {
  return kpgAshCoalEnabled;
}

export function setKpgAshCoalEnabled(enabled: boolean): void {
  if (kpgAshCoalEnabled !== enabled) {
    kpgAshCoalEnabled = enabled;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(KPG_EVENT_STORAGE_KEY, String(enabled));
      }
    } catch {
      // Ignore storage errors
    }
    notifyAlbertaHorizonListeners();
  }
}

export function getAlbertaHorizonWaterOffset(): number {
  return ALBERTA_HORIZONS_BY_ID[activeAlbertaHorizonId]?.waterLevelOffset ?? 0;
}

export function subscribeAlbertaHorizon(cb: () => void): () => void {
  albertaHorizonListeners.add(cb);
  return () => {
    albertaHorizonListeners.delete(cb);
  };
}

