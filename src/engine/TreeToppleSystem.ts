import * as THREE from 'three';
import { BlockbenchPrehistoricFlora } from './BlockbenchPrehistoricFlora';
import { BlockbenchPermianFlora } from './BlockbenchPermianFlora';
import { BlockbenchIceAgeFlora } from './BlockbenchIceAgeFlora';
import { FloraLifecycleSystem, LiveFloraNode, PrehistoricFloraKind } from './FloraLifecycleSystem';
import { RealTerrainDEM } from './RealTerrainDEM';
import { RealAudioEngine } from './RealAudioEngine';

interface FallingTreeAnim {
  floraId: string;
  chunkKey: string;
  kind: PrehistoricFloraKind;
  group: THREE.Group;
  x: number;
  y: number;
  z: number;
  scale: number;
  fallYaw: number;
  angle: number;
  angVel: number;
  targetAngle: number;
  hasHitGround: boolean;
  fadeTimer: number;
  alreadyHarvested?: boolean;
  onImpactScatter?: (ix: number, iz: number, radius: number) => void;
}

export interface HarvestableFallenLog {
  id: string;
  floraId: string;
  chunkKey: string;
  x: number;
  y: number;
  z: number;
  timberAmount: number;
  stumpMesh: THREE.Mesh;
  logMesh: THREE.Mesh | null;
  harvested: boolean;
}

interface DustPuff {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  life: number;
  maxLife: number;
}

const MAX_DUST_PUFFS = 64;
const _dustDummy = new THREE.Object3D();

/**
 * TreeToppleSystem.ts
 * Handles physical tree knockdowns by massive dinosaurs (Brachiosaurus, Diplodocus, Tyrannosaurus, Triceratops)
 * or charging/panicking Gorgosaurus / Chasmosaurus / Stegosaurus:
 * - Wood-splinter crack audio + falling pixel leaf shower
 * - Angular-acceleration tipping from base (0° -> ~88° aligned to local terrain slope)
 * - Ground thud + dust cloud + wildlife scatter radius
 * - Leaves behind a jagged Blockbench broken stump + harvestable Fallen Timber log ([F] +Timber)
 */
class TreeToppleManager {
  private scene: THREE.Scene | null = null;
  private activeFalls: FallingTreeAnim[] = [];
  private stumpsAndLogs: Map<string, HarvestableFallenLog> = new Map();
  private dustMesh: THREE.InstancedMesh | null = null;
  private dustPuffs: DustPuff[] = [];
  private dustCursor = 0;

  public init(scene: THREE.Scene): void {
    this.scene = scene;
    if (!this.dustMesh) {
      const geo = new THREE.BoxGeometry(0.42, 0.36, 0.42);
      const mat = new THREE.MeshStandardMaterial({
        color: 0xc2aa88,
        roughness: 0.96,
        metalness: 0.0,
      });
      this.dustMesh = new THREE.InstancedMesh(geo, mat, MAX_DUST_PUFFS);
      this.dustMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.dustMesh.frustumCulled = false;

      _dustDummy.position.set(0, -9999, 0);
      _dustDummy.scale.set(0, 0, 0);
      _dustDummy.updateMatrix();
      this.dustPuffs = [];
      for (let i = 0; i < MAX_DUST_PUFFS; i++) {
        this.dustMesh.setMatrixAt(i, _dustDummy.matrix);
        this.dustPuffs.push({
          active: false,
          x: 0,
          y: -9999,
          z: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          scale: 1,
          life: 0,
          maxLife: 1,
        });
      }
      this.dustMesh.instanceMatrix.needsUpdate = true;
      scene.add(this.dustMesh);
    }
  }

  /**
   * Restores persistent broken stumps & unharvested fallen logs when a previously toppled chunk reloads.
   */
  public restoreChunkToppledProps(chunkKey: string, nodes: LiveFloraNode[]): void {
    if (!this.scene) return;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const rec = FloraLifecycleSystem.getRecord(n.id);
      if (!rec) continue;
      if (rec.stage === 'toppled' || rec.stage === 'sapling') {
        if (this.stumpsAndLogs.has(n.id)) continue;
        const fallYaw = Math.atan2(rec.fallDirX ?? 1, rec.fallDirZ ?? 0);
        this.spawnSettledStumpAndLog(n, fallYaw, !!rec.logHarvested || rec.stage === 'sapling');
      }
    }
  }

  public triggerTreeTopple(
    node: LiveFloraNode,
    pushDirX: number,
    pushDirZ: number,
    playerPos: THREE.Vector3,
    onImpactScatter?: (ix: number, iz: number, radius: number) => void,
    options?: { alreadyHarvested?: boolean }
  ): void {
    if (!this.scene) return;

    const len = Math.hypot(pushDirX, pushDirZ) || 1;
    const dx = pushDirX / len;
    const dz = pushDirZ / len;
    const fallYaw = Math.atan2(dx, dz);

    // 1. Mark node toppled in sparse persistence (hides instanced meshes + removes solid vertical trunk collider)
    FloraLifecycleSystem.markNodeToppled(node, dx, dz);

    // 2. Compute exact terrain-slope landing angle (~88° adjusted by downhill/uphill slope)
    const tipDist =
      node.kind === 'cycad' || node.kind === 'tree_fern' || node.kind === 'psaronius' ? 2.6 : 5.2;
    const hBase = RealTerrainDEM.getTerrainHeight(node.x, node.z);
    const hTip = RealTerrainDEM.getTerrainHeight(node.x + dx * tipDist, node.z + dz * tipDist);
    const slopeTilt = Math.atan2(hBase - hTip, tipDist);
    const targetAngle = THREE.MathUtils.clamp(Math.PI * 0.485 + slopeTilt, Math.PI * 0.36, Math.PI * 0.56);

    // 3. Spawn crisp wood-splinter crack audio + immediate falling pixel leaf shower!
    const distToPlayer = Math.hypot(node.x - playerPos.x, node.z - playerPos.z);
    if (distToPlayer < 65) {
      RealAudioEngine.playAction('wood_crack', distToPlayer);
    }
    const leafCol =
      node.kind === 'ginkgo'
        ? 0xcad948
        : node.kind === 'metasequoia'
          ? 0x5c853c
          : node.kind === 'calamites'
            ? 0x759c42
            : 0x6ea13c;
    FloraLifecycleSystem.spawnLeafBurst(node.x, node.y + 3.2 * node.scale, node.z, 26, leafCol, 3.6);

    // 4. Spawn immediate jagged broken stump at the base + animate the upper tree tipping smoothly!
    const dummyWind = {
      uTime: { value: 0 },
      uWindDir: { value: new THREE.Vector2(1, 0) },
      uWindSpeed: { value: 12 },
    };
    const isPermianKind =
      node.kind === 'calamites' ||
      node.kind === 'psaronius' ||
      node.kind === 'walchia' ||
      node.kind === 'cordaites';
    const bundle = BlockbenchPrehistoricFlora.getBundle(dummyWind);
    const permBundle = isPermianKind ? BlockbenchPermianFlora.getBundle(dummyWind) : null;

    const fallingGroup = new THREE.Group();
    fallingGroup.position.set(node.x, node.y, node.z);
    fallingGroup.rotation.order = 'YXZ';
    fallingGroup.rotation.y = fallYaw;
    fallingGroup.scale.setScalar(node.scale);

    let trunkGeo = bundle.ginkgoTrunkGeo;
    let canopyGeo = bundle.ginkgoCanopyGeo;
    let trunkMat = bundle.ginkgoTrunkMat;
    let canopyMat = bundle.ginkgoCanopyMat;

    if (permBundle) {
      if (node.kind === 'calamites') {
        trunkGeo = permBundle.calamitesTrunkGeo;
        canopyGeo = permBundle.calamitesCanopyGeo;
        trunkMat = permBundle.calamitesTrunkMat;
        canopyMat = permBundle.calamitesCanopyMat;
      } else if (node.kind === 'psaronius') {
        trunkGeo = permBundle.psaroniusTrunkGeo;
        canopyGeo = permBundle.psaroniusCrownGeo;
        trunkMat = permBundle.psaroniusTrunkMat;
        canopyMat = permBundle.psaroniusCrownMat;
      } else if (node.kind === 'cordaites') {
        trunkGeo = permBundle.cordaitesTrunkGeo;
        canopyGeo = permBundle.cordaitesCanopyGeo;
        trunkMat = permBundle.cordaitesTrunkMat;
        canopyMat = permBundle.cordaitesCanopyMat;
      } else {
        trunkGeo = permBundle.walchiaTrunkGeo;
        canopyGeo = permBundle.walchiaCanopyGeo;
        trunkMat = permBundle.walchiaTrunkMat;
        canopyMat = permBundle.walchiaCanopyMat;
      }
    } else if (node.kind === 'tree_fern') {
      trunkGeo = bundle.treeFernTrunkGeo;
      canopyGeo = bundle.treeFernCrownGeo;
      trunkMat = bundle.treeFernTrunkMat;
      canopyMat = bundle.treeFernCrownMat;
    } else if (node.kind === 'cycad') {
      trunkGeo = bundle.cycadTrunkGeo;
      canopyGeo = bundle.cycadCrownGeo;
      trunkMat = bundle.cycadTrunkMat;
      canopyMat = bundle.cycadCrownMat;
    } else if (node.kind === 'picea_spruce') {
      const iceBundle = BlockbenchIceAgeFlora.getBundle(dummyWind);
      trunkGeo = iceBundle.piceaTrunkGeo;
      canopyGeo = iceBundle.piceaCanopyGeo;
      trunkMat = iceBundle.piceaTrunkMat;
      canopyMat = iceBundle.piceaCanopyMat;
    } else if (node.kind === 'metasequoia') {
      trunkGeo = bundle.metasequoiaTrunkGeo;
      canopyGeo = bundle.metasequoiaCanopyGeo;
      trunkMat = bundle.metasequoiaTrunkMat;
      canopyMat = bundle.metasequoiaCanopyMat;
    } else if (node.kind === 'swamp_cypress') {
      trunkGeo = bundle.swampCypressTrunkGeo;
      canopyGeo = bundle.swampCypressCanopyGeo;
      trunkMat = bundle.swampCypressTrunkMat;
      canopyMat = bundle.swampCypressCanopyMat;
    } else if (node.kind === 'araucaria') {
      trunkGeo = bundle.araucariaTrunkGeo;
      canopyGeo = bundle.araucariaCanopyGeo;
      trunkMat = bundle.araucariaTrunkMat;
      canopyMat = bundle.araucariaCanopyMat;
    } else if (node.kind === 'austrosequoia') {
      trunkGeo = bundle.austrosequoiaTrunkGeo;
      canopyGeo = bundle.austrosequoiaCanopyGeo;
      trunkMat = bundle.austrosequoiaTrunkMat;
      canopyMat = bundle.austrosequoiaCanopyMat;
    } else if (node.kind === 'lovellea') {
      trunkGeo = bundle.lovelleaTrunkGeo;
      canopyGeo = bundle.lovelleaCanopyGeo;
      trunkMat = bundle.lovelleaTrunkMat;
      canopyMat = bundle.lovelleaCanopyMat;
    } else if (node.kind === 'ginkgo_australis') {
      trunkGeo = bundle.ginkgoAustralisTrunkGeo;
      canopyGeo = bundle.ginkgoAustralisCanopyGeo;
      trunkMat = bundle.ginkgoAustralisTrunkMat;
      canopyMat = bundle.ginkgoAustralisCanopyMat;
    } else if (node.kind === 'elatocladus_albertaensis') {
      trunkGeo = bundle.elatocladusAlbertaensisTrunkGeo;
      canopyGeo = bundle.elatocladusAlbertaensisCanopyGeo;
      trunkMat = bundle.elatocladusAlbertaensisTrunkMat;
      canopyMat = bundle.elatocladusAlbertaensisCanopyMat;
    } else if (node.kind === 'sequoites_dakotensis') {
      trunkGeo = bundle.sequoitesDakotensisTrunkGeo;
      canopyGeo = bundle.sequoitesDakotensisCanopyGeo;
      trunkMat = bundle.sequoitesDakotensisTrunkMat;
      canopyMat = bundle.sequoitesDakotensisCanopyMat;
    } else if (node.kind === 'athrotaxites_berryi') {
      trunkGeo = bundle.athrotaxitesBerryiTrunkGeo;
      canopyGeo = bundle.athrotaxitesBerryiCanopyGeo;
      trunkMat = bundle.athrotaxitesBerryiTrunkMat;
      canopyMat = bundle.athrotaxitesBerryiCanopyMat;
    } else if (node.kind === 'elatides_curvifolia') {
      trunkGeo = bundle.elatidesCurvifoliaTrunkGeo;
      canopyGeo = bundle.elatidesCurvifoliaCanopyGeo;
      trunkMat = bundle.elatidesCurvifoliaTrunkMat;
      canopyMat = bundle.elatidesCurvifoliaCanopyMat;
    } else if (node.kind === 'glyptostrobus_nordenskioldii') {
      trunkGeo = bundle.glyptostrobusNordenskioldiiTrunkGeo;
      canopyGeo = bundle.glyptostrobusNordenskioldiiCanopyGeo;
      trunkMat = bundle.glyptostrobusNordenskioldiiTrunkMat;
      canopyMat = bundle.glyptostrobusNordenskioldiiCanopyMat;
    } else if (node.kind === 'metasequoia_foxii') {
      trunkGeo = bundle.metasequoiaFoxiiTrunkGeo;
      canopyGeo = bundle.metasequoiaFoxiiCanopyGeo;
      trunkMat = bundle.metasequoiaFoxiiTrunkMat;
      canopyMat = bundle.metasequoiaFoxiiCanopyMat;
    } else if (node.kind === 'mesocyparis_borealis') {
      trunkGeo = bundle.mesocyparisBorealisTrunkGeo;
      canopyGeo = bundle.mesocyparisBorealisCanopyGeo;
      trunkMat = bundle.mesocyparisBorealisTrunkMat;
      canopyMat = bundle.mesocyparisBorealisCanopyMat;
    } else if (node.kind === 'ginkgo_adiantoides') {
      trunkGeo = bundle.ginkgoAdiantoidesTrunkGeo;
      canopyGeo = bundle.ginkgoAdiantoidesCanopyGeo;
      trunkMat = bundle.ginkgoAdiantoidesTrunkMat;
      canopyMat = bundle.ginkgoAdiantoidesCanopyMat;
    } else if (node.kind === 'ginkgo_dissecta') {
      trunkGeo = bundle.ginkgoDissectaTrunkGeo;
      canopyGeo = bundle.ginkgoDissectaCanopyGeo;
      trunkMat = bundle.ginkgoDissectaTrunkMat;
      canopyMat = bundle.ginkgoDissectaCanopyMat;
    } else if (node.kind === 'larix_altoborealis') {
      trunkGeo = bundle.larixAltoborealisTrunkGeo;
      canopyGeo = bundle.larixAltoborealisCanopyGeo;
      trunkMat = bundle.larixAltoborealisTrunkMat;
      canopyMat = bundle.larixAltoborealisCanopyMat;
    } else if (node.kind === 'liaoningocladus_boii') {
      trunkGeo = bundle.liaoningocladusBoiiTrunkGeo;
      canopyGeo = bundle.liaoningocladusBoiiCanopyGeo;
      trunkMat = bundle.liaoningocladusBoiiTrunkMat;
      canopyMat = bundle.liaoningocladusBoiiCanopyMat;
    } else if (node.kind === 'ginkgo_apodes') {
      trunkGeo = bundle.ginkgoApodesTrunkGeo;
      canopyGeo = bundle.ginkgoApodesCanopyGeo;
      trunkMat = bundle.ginkgoApodesTrunkMat;
      canopyMat = bundle.ginkgoApodesCanopyMat;
    } else if (node.kind === 'ginkgo_neimengensis') {
      trunkGeo = bundle.ginkgoNeimengensisTrunkGeo;
      canopyGeo = bundle.ginkgoNeimengensisCanopyGeo;
      trunkMat = bundle.ginkgoNeimengensisTrunkMat;
      canopyMat = bundle.ginkgoNeimengensisCanopyMat;
    } else if (node.kind === 'czekanowskia_rigida') {
      trunkGeo = bundle.czekanowskiaRigidaTrunkGeo;
      canopyGeo = bundle.czekanowskiaRigidaCanopyGeo;
      trunkMat = bundle.czekanowskiaRigidaTrunkMat;
      canopyMat = bundle.czekanowskiaRigidaCanopyMat;
    } else if (node.kind === 'sphenobaiera_longifolia') {
      trunkGeo = bundle.sphenobaieraLongifoliaTrunkGeo;
      canopyGeo = bundle.sphenobaieraLongifoliaCanopyGeo;
      trunkMat = bundle.sphenobaieraLongifoliaTrunkMat;
      canopyMat = bundle.sphenobaieraLongifoliaCanopyMat;
    } else if (node.kind === 'yanliaoa_sinensis') {
      trunkGeo = bundle.yanliaoaSinensisTrunkGeo;
      canopyGeo = bundle.yanliaoaSinensisCanopyGeo;
      trunkMat = bundle.yanliaoaSinensisTrunkMat;
      canopyMat = bundle.yanliaoaSinensisCanopyMat;
    } else if (node.kind === 'pseudotorellia_longifolia') {
      trunkGeo = bundle.pseudotorelliaLongifoliaTrunkGeo;
      canopyGeo = bundle.pseudotorelliaLongifoliaCanopyGeo;
      trunkMat = bundle.pseudotorelliaLongifoliaTrunkMat;
      canopyMat = bundle.pseudotorelliaLongifoliaCanopyMat;
    } else if (node.kind === 'parataxodium_jacutensis') {
      trunkGeo = bundle.parataxodiumJacutensisTrunkGeo;
      canopyGeo = bundle.parataxodiumJacutensisCanopyGeo;
      trunkMat = bundle.parataxodiumJacutensisTrunkMat;
      canopyMat = bundle.parataxodiumJacutensisCanopyMat;
    } else if (node.kind === 'piceoxylon_burejense') {
      trunkGeo = bundle.piceoxylonBurejenseTrunkGeo;
      canopyGeo = bundle.piceoxylonBurejenseCanopyGeo;
      trunkMat = bundle.piceoxylonBurejenseTrunkMat;
      canopyMat = bundle.piceoxylonBurejenseCanopyMat;
    } else if (node.kind === 'sequoioxylon_dimyense') {
      trunkGeo = bundle.sequoioxylonDimyenseTrunkGeo;
      canopyGeo = bundle.sequoioxylonDimyenseCanopyGeo;
      trunkMat = bundle.sequoioxylonDimyenseTrunkMat;
      canopyMat = bundle.sequoioxylonDimyenseCanopyMat;
    }

    const tMesh = new THREE.Mesh(trunkGeo, trunkMat);
    const cMesh = new THREE.Mesh(canopyGeo, canopyMat);
    tMesh.castShadow = true;
    cMesh.castShadow = true;
    fallingGroup.add(tMesh);
    fallingGroup.add(cMesh);
    this.scene.add(fallingGroup);

    if (options?.alreadyHarvested) {
      FloraLifecycleSystem.markFallenLogHarvested(node.id);
    }

    this.activeFalls.push({
      floraId: node.id,
      chunkKey: node.chunkKey,
      kind: node.kind,
      group: fallingGroup,
      x: node.x,
      y: node.y,
      z: node.z,
      scale: node.scale,
      fallYaw,
      angle: 0.04,
      angVel: 0.32,
      targetAngle,
      hasHitGround: false,
      fadeTimer: 0,
      alreadyHarvested: !!options?.alreadyHarvested,
      onImpactScatter,
    });
  }

  private spawnSettledStumpAndLog(
    node: { id: string; chunkKey: string; kind: PrehistoricFloraKind; x: number; y: number; z: number; scale: number },
    fallYaw: number,
    alreadyHarvested: boolean
  ): void {
    if (!this.scene) return;
    const dummyWind = {
      uTime: { value: 0 },
      uWindDir: { value: new THREE.Vector2(1, 0) },
      uWindSpeed: { value: 12 },
    };
    const isIceAgeKind = node.kind === 'picea_spruce';
    const isPermianKind =
      node.kind === 'calamites' ||
      node.kind === 'psaronius' ||
      node.kind === 'walchia' ||
      node.kind === 'cordaites';
    const propBundle = isIceAgeKind
      ? BlockbenchIceAgeFlora.getBundle(dummyWind)
      : isPermianKind
      ? BlockbenchPermianFlora.getBundle(dummyWind)
      : BlockbenchPrehistoricFlora.getBundle(dummyWind);

    const stumpMesh = new THREE.Mesh(propBundle.brokenStumpGeo, propBundle.woodPropMat);
    stumpMesh.position.set(node.x, node.y, node.z);
    stumpMesh.rotation.y = fallYaw;
    const stumpScale = Math.max(0.65, node.scale * 0.9);
    stumpMesh.scale.setScalar(stumpScale);
    stumpMesh.castShadow = false;
    stumpMesh.receiveShadow = true;
    this.scene.add(stumpMesh);

    let logMesh: THREE.Mesh | null = null;
    const dx = Math.sin(fallYaw);
    const dz = Math.cos(fallYaw);
    const logMidX = node.x + dx * 2.4 * stumpScale;
    const logMidZ = node.z + dz * 2.4 * stumpScale;
    const logMidY = RealTerrainDEM.getTerrainHeight(logMidX, logMidZ);

    if (!alreadyHarvested) {
      logMesh = new THREE.Mesh(propBundle.fallenLogGeo, propBundle.woodPropMat);
      logMesh.position.set(node.x + dx * 0.45, node.y + 0.05, node.z + dz * 0.45);
      const hTip = RealTerrainDEM.getTerrainHeight(node.x + dx * 4.5, node.z + dz * 4.5);
      const slopePitch = Math.atan2(node.y - hTip, 4.5);
      logMesh.rotation.order = 'YXZ';
      logMesh.rotation.y = fallYaw;
      logMesh.rotation.x = THREE.MathUtils.clamp(slopePitch, -0.45, 0.45);
      logMesh.scale.setScalar(Math.max(0.62, node.scale * 0.85));
      logMesh.castShadow = false;
      logMesh.receiveShadow = true;
      this.scene.add(logMesh);
    }

    const timberAmount =
      node.kind === 'metasequoia' ||
      node.kind === 'walchia' ||
      node.kind === 'austrosequoia' ||
      node.kind === 'sequoites_dakotensis' ||
      node.kind === 'sequoioxylon_dimyense' ||
      node.kind === 'metasequoia_foxii'
        ? 5
        : node.kind === 'ginkgo' ||
            node.kind === 'ginkgo_australis' ||
            node.kind === 'cordaites' ||
            node.kind === 'larix_altoborealis' ||
            node.kind === 'piceoxylon_burejense' ||
            node.kind === 'parataxodium_jacutensis' ||
            node.kind === 'glyptostrobus_nordenskioldii'
          ? 4
          : 3;

    this.stumpsAndLogs.set(node.id, {
      id: `log_${node.id}`,
      floraId: node.id,
      chunkKey: node.chunkKey,
      x: logMidX,
      y: logMidY,
      z: logMidZ,
      timberAmount,
      stumpMesh,
      logMesh,
      harvested: alreadyHarvested,
    });
  }

  public findNearestHarvestableLog(playerPos: THREE.Vector3, maxRadius = 4.2): HarvestableFallenLog | null {
    let best: HarvestableFallenLog | null = null;
    let bestDistSq = maxRadius * maxRadius;
    for (const item of this.stumpsAndLogs.values()) {
      if (item.harvested || !item.logMesh) continue;
      const dx = item.x - playerPos.x;
      const dz = item.z - playerPos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = item;
      }
    }
    return best;
  }

  public findNearestFallenLogPosition(
    x: number,
    z: number,
    maxRadius = 28
  ): { id: string; x: number; y: number; z: number } | null {
    let best: { id: string; x: number; y: number; z: number } | null = null;
    let bestDistSq = maxRadius * maxRadius;
    for (const item of this.stumpsAndLogs.values()) {
      if (item.harvested || !item.logMesh) continue;
      const dx = item.x - x;
      const dz = item.z - z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = { id: item.id, x: item.x, y: item.y, z: item.z };
      }
    }
    return best;
  }

  public harvestLog(floraId: string): number {
    const item = this.stumpsAndLogs.get(floraId);
    if (!item || item.harvested) return 0;
    item.harvested = true;
    if (item.logMesh && this.scene) {
      this.scene.remove(item.logMesh);
      item.logMesh = null;
    }
    FloraLifecycleSystem.markFallenLogHarvested(floraId);
    RealAudioEngine.playAction('wood_crack', 0);
    return item.timberAmount;
  }

  private spawnDustCloud(x: number, y: number, z: number): void {
    if (!this.dustMesh) return;
    for (let i = 0; i < 16; i++) {
      const idx = this.dustCursor % MAX_DUST_PUFFS;
      this.dustCursor++;
      const p = this.dustPuffs[idx];
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 3.4;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 2.2;
      p.y = y + 0.25 + Math.random() * 0.4;
      p.z = z + (Math.random() - 0.5) * 2.2;
      p.vx = Math.cos(ang) * spd;
      p.vy = 0.8 + Math.random() * 1.6;
      p.vz = Math.sin(ang) * spd;
      p.scale = 0.7 + Math.random() * 1.1;
      p.life = 0;
      p.maxLife = 1.1 + Math.random() * 0.8;
    }
  }

  public unregisterChunk(chunkKey: string): void {
    if (!this.scene) return;
    for (const [id, item] of Array.from(this.stumpsAndLogs.entries())) {
      if (item.chunkKey === chunkKey) {
        this.scene.remove(item.stumpMesh);
        if (item.logMesh) this.scene.remove(item.logMesh);
        this.stumpsAndLogs.delete(id);
      }
    }
  }

  public update(delta: number, playerPos: THREE.Vector3): void {
    const dt = Math.min(delta, 0.05);

    // 1. Update tipping trees
    for (let i = this.activeFalls.length - 1; i >= 0; i--) {
      const f = this.activeFalls[i];
      if (!f.hasHitGround) {
        // Gravity torque accelerates tip smoothly (sin(angle) + base push)
        f.angVel += (2.8 * Math.sin(Math.max(0.18, f.angle)) + 1.1) * dt;
        f.angle += f.angVel * dt;
        if (f.angle >= f.targetAngle) {
          f.angle = f.targetAngle;
          f.hasHitGround = true;

          const dx = Math.sin(f.fallYaw);
          const dz = Math.cos(f.fallYaw);
          const impactX = f.x + dx * 3.6 * f.scale;
          const impactZ = f.z + dz * 3.6 * f.scale;
          const impactY = RealTerrainDEM.getTerrainHeight(impactX, impactZ);

          // Heavy ground thud audio + dust cloud + final leaf burst + scatter nearby wildlife!
          const dist = Math.hypot(impactX - playerPos.x, impactZ - playerPos.z);
          if (dist < 75) {
            RealAudioEngine.playAction('tree_thud', dist);
          }
          this.spawnDustCloud(impactX, impactY, impactZ);
          FloraLifecycleSystem.spawnLeafBurst(impactX, impactY + 0.9, impactZ, 22, 0x6c963d, 3.2);
          f.onImpactScatter?.(impactX, impactZ, 28);

          // Replace tipping tree with persistent broken/cut stump (+ optional harvestable fallen log!)
          this.spawnSettledStumpAndLog(
            { id: f.floraId, chunkKey: f.chunkKey, kind: f.kind, x: f.x, y: f.y, z: f.z, scale: f.scale },
            f.fallYaw,
            !!f.alreadyHarvested
          );
        }
        f.group.rotation.x = f.angle;
      } else {
        // Briefly settle & dissolve foliage silhouette cleanly into the fallen log
        f.fadeTimer += dt;
        const s = Math.max(0.01, f.scale * (1.0 - f.fadeTimer / 0.55));
        f.group.scale.set(s, s, s);
        if (f.fadeTimer >= 0.55) {
          this.scene?.remove(f.group);
          this.activeFalls.splice(i, 1);
        }
      }
    }

    // 2. Update pooled impact dust puffs
    if (this.dustMesh) {
      let dirty = false;
      for (let i = 0; i < MAX_DUST_PUFFS; i++) {
        const p = this.dustPuffs[i];
        if (!p.active) continue;
        dirty = true;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          _dustDummy.position.set(0, -9999, 0);
          _dustDummy.scale.set(0, 0, 0);
          _dustDummy.updateMatrix();
          this.dustMesh.setMatrixAt(i, _dustDummy.matrix);
          continue;
        }
        p.vx *= 1.0 - 1.8 * dt;
        p.vz *= 1.0 - 1.8 * dt;
        p.vy *= 1.0 - 1.2 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const t = p.life / p.maxLife;
        const s = p.scale * (0.7 + t * 1.1) * (1.0 - t);
        _dustDummy.position.set(p.x, p.y, p.z);
        _dustDummy.rotation.set(t * 1.5, i, t);
        _dustDummy.scale.set(s, s, s);
        _dustDummy.updateMatrix();
        this.dustMesh.setMatrixAt(i, _dustDummy.matrix);
      }
      if (dirty) this.dustMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    if (this.scene) {
      for (const f of this.activeFalls) {
        this.scene.remove(f.group);
      }
      for (const item of this.stumpsAndLogs.values()) {
        this.scene.remove(item.stumpMesh);
        if (item.logMesh) this.scene.remove(item.logMesh);
      }
      if (this.dustMesh) {
        this.scene.remove(this.dustMesh);
        this.dustMesh.geometry.dispose();
        (this.dustMesh.material as THREE.Material).dispose();
        this.dustMesh = null;
      }
    }
    this.activeFalls = [];
    this.stumpsAndLogs.clear();
    this.scene = null;
  }
}

export const TreeToppleSystem = new TreeToppleManager();
