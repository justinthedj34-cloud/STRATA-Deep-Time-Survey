import type { ExpeditionRegionId } from '../types/paleo';
import { RealTerrainDEM } from './RealTerrainDEM';
import { AquaticBoundaryAI } from './AquaticBoundaryAI';
import { CustomRiverSystem } from './CustomRiverSystem';
import { getActiveRegion } from './PermianCutlerBiome';

export type CoastalWaypointKind = 'shore' | 'cliff_roost' | 'island_margin' | 'open_channel';

export interface CoastalWaypointNode {
  id: string;
  x: number;
  y: number;
  z: number;
  kind: CoastalWaypointKind;
  overWater: boolean;
  terrainY: number;
  waterY: number;
  sectorTag: string;
  neighborIds: string[];
}

/**
 * Multi-biome whitelist for Campylognathoides zitteli & coastal soaring pterosaurs,
 * spanning coastal cliffs, beaches, wetlands, floodplains, and island margins across
 * strata/maritime expeditions.
 */
export const CAMPYLOGNATHOIDES_COASTAL_WHITELIST_REGIONS: ReadonlySet<ExpeditionRegionId> = new Set<ExpeditionRegionId>([
  'solnhofen_lagoons',
  'jurassic_walloon_talbragar',
  'clearwater_coast',
  'eromanga_winton',
  'zealandia',
  'flat_rocks_victoria',
  'golmayo_basin',
  'aguja_bayou',
  'lost_basin',
  'tremp_basin',
  'patagonia_neuquen',
  'fayum_coast',
  'folkestone_chalk_uk',
  'antarctica_james_ross',
  'wa_gingin_miria',
  'tasman_rift_92ma',
  'north_panthalassa_beringia',
  'costa_rica_sanctuary',
]);

export const CAMPYLOGNATHOIDES_BIOME_TAGS: readonly string[] = [
  'coastal_cliff',
  'beach',
  'wetland',
  'floodplain',
  'island_margin',
];

const GRAPH_HALF_EXTENT_M = 640;
const GRAPH_STEP_M = 80; // 17x17 coarse probe grid (~289 samples once per cell)
const REBUILD_CELL_SIZE_M = 360;
const MAX_NODE_LINK_DIST_M = 460;
const MIN_NODE_LINK_DIST_M = 85;

/**
 * CoastalFlightNetwork
 * Lazily constructs and caches a sparse graph of shoreline, cliff roost, island-margin,
 * and cross-channel aerial waypoints per region & spatial cell. Enables long-distance
 * shore-to-shore transit across bays and islands without per-frame global scans.
 */
export class CoastalFlightNetwork {
  private static nodes: CoastalWaypointNode[] = [];
  private static nodeMap: Map<string, CoastalWaypointNode> = new Map();
  private static cachedRegion: ExpeditionRegionId | null = null;
  private static cachedCellX = Number.NaN;
  private static cachedCellZ = Number.NaN;

  public static clearGraph(): void {
    this.nodes = [];
    this.nodeMap.clear();
    this.cachedRegion = null;
    this.cachedCellX = Number.NaN;
    this.cachedCellZ = Number.NaN;
  }

  /**
   * Returns true if the world coordinate lies in a coastal cliff, beach, wetland,
   * floodplain, or island-margin environment suitable for Campylognathoides.
   */
  public static isCoastalBiomeOrMargin(
    x: number,
    z: number,
    regionId: ExpeditionRegionId = getActiveRegion()
  ): boolean {
    if (!CAMPYLOGNATHOIDES_COASTAL_WHITELIST_REGIONS.has(regionId)) {
      return false;
    }
    const surf = AquaticBoundaryAI.classifySurfaceMedium(x, z);
    if (surf.medium === 'AIR_COAST' || surf.isCoastalMargin) return true;
    // Open water over shallow coastal channels / bays is also valid for transit & foraging
    if (surf.medium === 'OCEAN' && surf.waterDepth <= 18.0) return true;
    // Floodplains / wetlands within 110m of water channels
    const riverEval = CustomRiverSystem.evaluateRiverGeometry(x, z);
    if (riverEval.distToWaterEdge <= 110.0) return true;
    return false;
  }

  public static ensureGraphNear(centerX: number, centerZ: number): readonly CoastalWaypointNode[] {
    const region = getActiveRegion();
    const cellX = Math.round(centerX / REBUILD_CELL_SIZE_M);
    const cellZ = Math.round(centerZ / REBUILD_CELL_SIZE_M);
    if (
      this.cachedRegion === region &&
      this.cachedCellX === cellX &&
      this.cachedCellZ === cellZ &&
      this.nodes.length > 0
    ) {
      return this.nodes;
    }

    const originX = cellX * REBUILD_CELL_SIZE_M;
    const originZ = cellZ * REBUILD_CELL_SIZE_M;
    const builtNodes: CoastalWaypointNode[] = [];
    const builtMap = new Map<string, CoastalWaypointNode>();

    const dirs = [
      { dx: GRAPH_STEP_M, dz: 0 },
      { dx: -GRAPH_STEP_M, dz: 0 },
      { dx: 0, dz: GRAPH_STEP_M },
      { dx: 0, dz: -GRAPH_STEP_M },
    ];

    let idxCounter = 0;
    for (let gz = -GRAPH_HALF_EXTENT_M; gz <= GRAPH_HALF_EXTENT_M; gz += GRAPH_STEP_M) {
      for (let gx = -GRAPH_HALF_EXTENT_M; gx <= GRAPH_HALF_EXTENT_M; gx += GRAPH_STEP_M) {
        const wx = originX + gx;
        const wz = originZ + gz;
        const dem = RealTerrainDEM.sampleTerrain(wx, wz);
        const waterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(wx, wz);
        const depth = waterY - dem.y;

        let landNeighbors = 0;
        let waterNeighbors = 0;
        for (let d = 0; d < dirs.length; d++) {
          const nx = wx + dirs[d].dx;
          const nz = wz + dirs[d].dz;
          const nd = AquaticBoundaryAI.getEffectiveWaterLevelAt(nx, nz) - RealTerrainDEM.getRawHeight(nx, nz);
          if (nd >= 0.4) waterNeighbors++;
          else landNeighbors++;
        }

        let kind: CoastalWaypointKind | null = null;
        let altOffset = 6.5;
        let overWater = false;

        if (depth < 0.4 && waterNeighbors >= 1) {
          if (waterNeighbors >= 3) {
            kind = 'island_margin';
            altOffset = 7.5;
          } else if (dem.slope >= 0.22) {
            kind = 'cliff_roost';
            altOffset = 2.6;
          } else {
            kind = 'shore';
            altOffset = 5.2;
          }
        } else if (depth >= 0.4 && landNeighbors >= 1 && (Math.abs(gx) + Math.abs(gz)) % (GRAPH_STEP_M * 2) === 0) {
          kind = 'open_channel';
          altOffset = 7.2;
          overWater = true;
        }

        if (!kind) continue;

        // Avoid cluttering nodes closer than 72m
        let tooClose = false;
        for (let i = 0; i < builtNodes.length; i++) {
          const dx = builtNodes[i].x - wx;
          const dz = builtNodes[i].z - wz;
          if (dx * dx + dz * dz < 72 * 72) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;

        const id = `${region}_${cellX}_${cellZ}_wp_${idxCounter++}`;
        const node: CoastalWaypointNode = {
          id,
          x: wx,
          y: Math.max(dem.y, waterY) + altOffset,
          z: wz,
          kind,
          overWater,
          terrainY: dem.y,
          waterY,
          sectorTag: `${region}:${Math.round(wx / 200)}_${Math.round(wz / 200)}`,
          neighborIds: [],
        };
        builtNodes.push(node);
        builtMap.set(id, node);
      }
    }

    // Fallback ring if local terrain is uniformly dry inland floodplain or uniformly deep water
    if (builtNodes.length < 4) {
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const dist = i % 2 === 0 ? 190 : 380;
        const wx = originX + Math.cos(ang) * dist;
        const wz = originZ + Math.sin(ang) * dist;
        const dem = RealTerrainDEM.sampleTerrain(wx, wz);
        const waterY = AquaticBoundaryAI.getEffectiveWaterLevelAt(wx, wz);
        const isWet = waterY - dem.y >= 0.4;
        const kind: CoastalWaypointKind = isWet ? 'open_channel' : dem.slope >= 0.22 ? 'cliff_roost' : 'shore';
        const id = `${region}_${cellX}_${cellZ}_fb_${i}`;
        const node: CoastalWaypointNode = {
          id,
          x: wx,
          y: Math.max(dem.y, waterY) + (kind === 'cliff_roost' ? 2.6 : 7.0),
          z: wz,
          kind,
          overWater: isWet,
          terrainY: dem.y,
          waterY,
          sectorTag: `${region}:fb_${i}`,
          neighborIds: [],
        };
        builtNodes.push(node);
        builtMap.set(id, node);
      }
    }

    // Connect sparse edges between distinct coastal/island nodes (2..4 nearest neighbors in range)
    for (let i = 0; i < builtNodes.length; i++) {
      const a = builtNodes[i];
      const candidates: Array<{ id: string; dist: number }> = [];
      for (let j = 0; j < builtNodes.length; j++) {
        if (i === j) continue;
        const b = builtNodes[j];
        const d = Math.hypot(b.x - a.x, b.z - a.z);
        if (d >= MIN_NODE_LINK_DIST_M && d <= MAX_NODE_LINK_DIST_M) {
          candidates.push({ id: b.id, dist: d });
        }
      }
      candidates.sort((c1, c2) => c1.dist - c2.dist);
      for (let k = 0; k < Math.min(4, candidates.length); k++) {
        a.neighborIds.push(candidates[k].id);
      }
    }

    this.nodes = builtNodes;
    this.nodeMap = builtMap;
    this.cachedRegion = region;
    this.cachedCellX = cellX;
    this.cachedCellZ = cellZ;
    return this.nodes;
  }

  public static getNodeById(id: string | null | undefined): CoastalWaypointNode | null {
    if (!id) return null;
    return this.nodeMap.get(id) ?? null;
  }

  public static findNearestCoastalNode(
    x: number,
    z: number,
    preferredKind?: CoastalWaypointKind
  ): CoastalWaypointNode | null {
    const graph = this.ensureGraphNear(x, z);
    let best: CoastalWaypointNode | null = null;
    let bestDistSq = Infinity;
    for (let i = 0; i < graph.length; i++) {
      const n = graph[i];
      if (preferredKind && n.kind !== preferredKind) continue;
      const dx = n.x - x;
      const dz = n.z - z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = n;
      }
    }
    if (!best && preferredKind) {
      return this.findNearestCoastalNode(x, z);
    }
    return best;
  }

  /**
   * Picks a cross-bay, headland-to-headland, or island-to-island waypoint node
   * at meaningful transit distance (110m–520m) so flyers visibly commute across shores.
   */
  public static pickShoreToShoreDestination(
    fromX: number,
    fromZ: number,
    excludeNodeId?: string | null,
    preferCrossWater = true
  ): CoastalWaypointNode | null {
    const graph = this.ensureGraphNear(fromX, fromZ);
    if (graph.length === 0) return null;

    const currentNode = excludeNodeId ? this.nodeMap.get(excludeNodeId) ?? null : null;
    const pool =
      currentNode && currentNode.neighborIds.length > 0
        ? currentNode.neighborIds
            .map((nid) => this.nodeMap.get(nid))
            .filter((n): n is CoastalWaypointNode => Boolean(n))
        : graph;

    const scored: Array<{ node: CoastalWaypointNode; weight: number }> = [];
    for (let i = 0; i < pool.length; i++) {
      const n = pool[i];
      if (n.id === excludeNodeId) continue;
      const d = Math.hypot(n.x - fromX, n.z - fromZ);
      if (d < 85) continue;

      let w = 1.0;
      if (n.kind === 'island_margin' || n.kind === 'cliff_roost' || n.kind === 'shore') {
        w += 1.6;
      }
      if (d >= 130 && d <= 440) {
        w += 1.5;
      }
      if (preferCrossWater) {
        const midX = (fromX + n.x) * 0.5;
        const midZ = (fromZ + n.z) * 0.5;
        const midDepth =
          AquaticBoundaryAI.getEffectiveWaterLevelAt(midX, midZ) - RealTerrainDEM.getRawHeight(midX, midZ);
        if (midDepth >= 0.4) {
          w += 2.4;
        }
      }
      scored.push({ node: n, weight: w });
    }

    if (scored.length === 0) {
      return graph[Math.floor(Math.random() * graph.length)] ?? null;
    }

    let totalWeight = 0;
    for (let i = 0; i < scored.length; i++) totalWeight += scored[i].weight;
    let roll = Math.random() * totalWeight;
    for (let i = 0; i < scored.length; i++) {
      roll -= scored[i].weight;
      if (roll <= 0) return scored[i].node;
    }
    return scored[scored.length - 1].node;
  }
}
