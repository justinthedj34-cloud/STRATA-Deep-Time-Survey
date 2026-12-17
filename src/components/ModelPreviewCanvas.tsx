import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Species, AnimationState } from '../types/paleo';
import { DetailedCreatureBuilder, CreatureRig } from '../engine/DetailedCreatureBuilder';
import { CreatureAnimator } from '../engine/CreatureAnimator';

interface ModelPreviewCanvasProps {
  species: Species;
  animation: AnimationState;
  showHumanScale: boolean;
}

/**
 * Generates a crisp 16x16 NearestFilter pixel-art face texture for the Blockbench 1.75m human explorer
 */
function createExplorerFaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  // Warm explorer skin tone
  ctx.fillStyle = '#d9b08c';
  ctx.fillRect(0, 0, 16, 16);
  // Hair/shadow under hat brim
  ctx.fillStyle = '#4a3525';
  ctx.fillRect(0, 0, 16, 3);
  ctx.fillRect(0, 3, 2, 4);
  ctx.fillRect(14, 3, 2, 4);
  // Crisp pixel eyes
  ctx.fillStyle = '#f8f5ef';
  ctx.fillRect(3, 6, 3, 2);
  ctx.fillRect(10, 6, 3, 2);
  ctx.fillStyle = '#1f2428';
  ctx.fillRect(4, 6, 2, 2);
  ctx.fillRect(10, 6, 2, 2);
  // Subtle nose & mouth pixels
  ctx.fillStyle = '#be926e';
  ctx.fillRect(7, 8, 2, 2);
  ctx.fillStyle = '#8b5e44';
  ctx.fillRect(6, 12, 4, 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * STRICT Blockbench 1.75m Human Scale Figure built ONLY from THREE.BoxGeometry cuboids!
 * ZERO spheres, ZERO capsules, ZERO cylinders, ZERO wireframe pills.
 * Includes cuboid head, wide-brim paleontologist field hat, field jacket torso + pockets + pack,
 * 2 articulated cuboid arms, 2 articulated cuboid legs + boots, and a 1.75m brass height staff.
 */
export function buildBlockbenchHumanScale(): { group: THREE.Group; disposables: Array<{ dispose: () => void }> } {
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();
  const body = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9b08c, roughness: 0.78, metalness: 0.04 });
  const faceTex = createExplorerFaceTexture();
  const faceFrontMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.76, metalness: 0.04 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0xb0895a, roughness: 0.82, metalness: 0.06 });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0x6b563f, roughness: 0.8, metalness: 0.08 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x4b5344, roughness: 0.85, metalness: 0.04 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x35281e, roughness: 0.78, metalness: 0.08 });
  const hatMat = new THREE.MeshStandardMaterial({ color: 0x7c5a38, roughness: 0.84, metalness: 0.05 });
  const gaugeMat = new THREE.MeshStandardMaterial({ color: 0xd48b28, roughness: 0.4, metalness: 0.35 });
  disposables.push(faceTex, skinMat, faceFrontMat, jacketMat, vestMat, pantsMat, bootMat, hatMat, gaugeMat);

  const addCube = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material | THREE.Material[],
    pos: [number, number, number],
    rot?: [number, number, number]
  ) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    disposables.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    body.add(mesh);
    return mesh;
  };

  // Left & Right Legs (Boots + Calves + Thighs — strictly BoxGeometry)
  for (const side of [-1, 1]) {
    const lx = side * 0.105;
    // Field boot + toe cap
    addCube(0.115, 0.1, 0.21, bootMat, [lx, 0.05, 0.035]);
    addCube(0.11, 0.08, 0.13, bootMat, [lx, 0.13, 0.0]);
    // Lower leg (calf)
    addCube(0.125, 0.34, 0.13, pantsMat, [lx, 0.32, 0.0]);
    // Upper leg (thigh)
    addCube(0.145, 0.37, 0.15, pantsMat, [lx, 0.66, 0.0]);
  }

  // Pelvis & Utility Belt
  addCube(0.36, 0.14, 0.18, pantsMat, [0, 0.9, 0]);
  addCube(0.38, 0.055, 0.2, bootMat, [0, 0.96, 0]);
  addCube(0.06, 0.065, 0.03, gaugeMat, [0, 0.96, 0.105]); // Belt buckle

  // Field Jacket Torso + Vest Trim + Chest Pockets
  addCube(0.38, 0.48, 0.2, jacketMat, [0, 1.22, 0]);
  addCube(0.11, 0.44, 0.215, vestMat, [-0.12, 1.22, 0]);
  addCube(0.11, 0.44, 0.215, vestMat, [0.12, 1.22, 0]);
  addCube(0.11, 0.11, 0.035, vestMat, [-0.11, 1.28, 0.11]);
  addCube(0.11, 0.11, 0.035, vestMat, [0.11, 1.28, 0.11]);

  // Field Backpack (cuboid pack + bedroll cuboid)
  addCube(0.28, 0.36, 0.14, vestMat, [0, 1.22, -0.17]);
  addCube(0.3, 0.09, 0.09, hatMat, [0, 1.43, -0.16]);

  // Left & Right Articulated Arms (Upper Arm + Forearm + Hand cubes)
  for (const side of [-1, 1]) {
    addCube(0.115, 0.28, 0.12, jacketMat, [side * 0.25, 1.31, 0.0], [0.04, 0, side * 0.06]);
    addCube(0.1, 0.25, 0.105, jacketMat, [side * 0.265, 1.06, 0.025], [-0.12, 0, side * 0.02]);
    addCube(0.085, 0.1, 0.09, skinMat, [side * 0.27, 0.9, 0.045], [-0.12, 0, 0]);
  }

  // Neck + Blockbench Explorer Head (pixel face on +Z)
  addCube(0.11, 0.08, 0.11, skinMat, [0, 1.49, 0]);
  const headMats = [skinMat, skinMat, skinMat, skinMat, faceFrontMat, skinMat];
  addCube(0.22, 0.23, 0.22, headMats, [0, 1.62, 0.0]);

  // Wide-Brim Paleontologist Field Hat (cuboid brim + band + crown)
  addCube(0.4, 0.028, 0.4, hatMat, [0, 1.71, 0.01], [0.04, 0, 0]);
  addCube(0.24, 0.035, 0.24, bootMat, [0, 1.74, 0.005], [0.04, 0, 0]);
  addCube(0.22, 0.085, 0.22, hatMat, [0, 1.795, 0.005], [0.04, 0, 0]);

  // Normalize strictly to exact 1.75m height grounded flush at Y = 0
  body.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(body);
  const h = Math.max(0.1, box.max.y - box.min.y);
  const scale = 1.75 / h;
  body.scale.setScalar(scale);
  body.position.y = -box.min.y * scale;
  root.add(body);

  // Clean cuboid 1.75m vertical scale staff beside the explorer (BoxGeometry ONLY)
  const addStaffBox = (w: number, hh: number, d: number, pos: [number, number, number]) => {
    const g = new THREE.BoxGeometry(w, hh, d);
    disposables.push(g);
    const m = new THREE.Mesh(g, gaugeMat);
    m.position.set(pos[0], pos[1], pos[2]);
    root.add(m);
  };
  addStaffBox(0.018, 1.75, 0.018, [0.38, 0.875, 0]);
  addStaffBox(0.16, 0.018, 0.018, [0.31, 1.75, 0]);
  addStaffBox(0.1, 0.014, 0.014, [0.34, 1.0, 0]);
  addStaffBox(0.14, 0.018, 0.018, [0.32, 0.01, 0]);

  return { group: root, disposables };
}

/**
 * Generates a crisp 16x16 NearestFilter pixel-art diver face with cyan dive mask glass
 */
function createDiverFaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  // Dark neoprene hood framing the face
  ctx.fillStyle = '#1b2633';
  ctx.fillRect(0, 0, 16, 16);
  // Warm diver skin inside hood opening
  ctx.fillStyle = '#d6ac88';
  ctx.fillRect(2, 3, 12, 10);
  // Dive mask silicone rim
  ctx.fillStyle = '#111820';
  ctx.fillRect(1, 4, 14, 6);
  // Cyan-tinted tempered dive mask visor
  ctx.fillStyle = '#5eead4';
  ctx.fillRect(2, 5, 12, 4);
  // Specular glint + diver eyes behind glass
  ctx.fillStyle = '#ccfbf1';
  ctx.fillRect(3, 5, 3, 1);
  ctx.fillRect(10, 5, 2, 1);
  ctx.fillStyle = '#0f2933';
  ctx.fillRect(4, 6, 2, 2);
  ctx.fillRect(10, 6, 2, 2);
  // Regulator mouthpiece
  ctx.fillStyle = '#334155';
  ctx.fillRect(6, 11, 4, 3);
  ctx.fillStyle = '#eab308';
  ctx.fillRect(7, 12, 2, 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * STRICT Blockbench 1.75m Scuba Diver Scale Figure built ONLY from THREE.BoxGeometry cuboids!
 * Displayed alongside aquatic species in the Paleo Field Guide for true underwater diver scale.
 */
function buildBlockbenchDiverScale(): { group: THREE.Group; disposables: Array<{ dispose: () => void }> } {
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();
  const body = new THREE.Group();

  const suitMat = new THREE.MeshStandardMaterial({ color: 0x1e2c3a, roughness: 0.62, metalness: 0.08 });
  const trimCyanMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, roughness: 0.45, metalness: 0.14 });
  const tankYellowMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.36, metalness: 0.38 });
  const harnessMat = new THREE.MeshStandardMaterial({ color: 0x111720, roughness: 0.78, metalness: 0.12 });
  const finMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.56, metalness: 0.1 });
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x67e8f9, roughness: 0.18, metalness: 0.25 });
  const faceTex = createDiverFaceTexture();
  const faceFrontMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.52, metalness: 0.08 });
  const gaugeMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.32, metalness: 0.35 });
  disposables.push(suitMat, trimCyanMat, tankYellowMat, harnessMat, finMat, visorMat, faceTex, faceFrontMat, gaugeMat);

  const addCube = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material | THREE.Material[],
    pos: [number, number, number],
    rot?: [number, number, number]
  ) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    disposables.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    body.add(mesh);
    return mesh;
  };

  // Articulated Diver Legs + Neoprene Boots + Extended Cuboid Dive Fins
  for (const side of [-1, 1]) {
    const lx = side * 0.105;
    // Dive fin blade + bootie
    addCube(0.13, 0.032, 0.36, finMat, [lx, 0.018, 0.11]);
    addCube(0.135, 0.022, 0.06, trimCyanMat, [lx, 0.02, 0.26]);
    addCube(0.11, 0.11, 0.16, harnessMat, [lx, 0.085, 0.01]);
    // Lower leg (wetsuit calf + cyan knee pad)
    addCube(0.122, 0.35, 0.126, suitMat, [lx, 0.31, 0.0]);
    addCube(0.128, 0.08, 0.035, harnessMat, [lx, 0.47, 0.055]);
    // Upper leg (thigh)
    addCube(0.142, 0.37, 0.146, suitMat, [lx, 0.66, 0.0]);
  }

  // Pelvis & Weighted Dive Belt
  addCube(0.35, 0.14, 0.18, suitMat, [0, 0.9, 0]);
  addCube(0.375, 0.055, 0.205, harnessMat, [0, 0.96, 0]);
  addCube(0.06, 0.062, 0.032, tankYellowMat, [0, 0.96, 0.11]); // Quick-release buckle
  addCube(0.065, 0.065, 0.05, harnessMat, [-0.15, 0.96, 0.08]); // Lead weight block L
  addCube(0.065, 0.065, 0.05, harnessMat, [0.15, 0.96, 0.08]);  // Lead weight block R

  // Neoprene Wetsuit Torso + Cyan Dive Stripes + BCD Harness
  addCube(0.37, 0.48, 0.20, suitMat, [0, 1.22, 0]);
  addCube(0.382, 0.055, 0.208, trimCyanMat, [0, 1.35, 0]);
  addCube(0.075, 0.44, 0.215, harnessMat, [-0.12, 1.22, 0]);
  addCube(0.075, 0.44, 0.215, harnessMat, [0.12, 1.22, 0]);
  addCube(0.11, 0.07, 0.035, trimCyanMat, [0, 1.24, 0.11]); // Chest depth computer

  // Twin Yellow/Brass Scuba Tanks + Valve Manifold (strict BoxGeometry cuboids)
  for (const side of [-1, 1]) {
    addCube(0.115, 0.44, 0.115, tankYellowMat, [side * 0.085, 1.23, -0.17]);
    addCube(0.122, 0.045, 0.122, harnessMat, [side * 0.085, 1.34, -0.17]);
    addCube(0.122, 0.045, 0.122, harnessMat, [side * 0.085, 1.11, -0.17]);
    addCube(0.05, 0.065, 0.05, harnessMat, [side * 0.085, 1.48, -0.17]);
  }
  addCube(0.22, 0.04, 0.04, harnessMat, [0, 1.50, -0.17]); // Valve bridge

  // Articulated Neoprene Arms + Dive Watch + Gloved Hands
  for (const side of [-1, 1]) {
    addCube(0.11, 0.28, 0.115, suitMat, [side * 0.245, 1.31, 0.0], [0.05, 0, side * 0.06]);
    addCube(0.095, 0.25, 0.10, suitMat, [side * 0.26, 1.06, 0.025], [-0.12, 0, side * 0.02]);
    addCube(0.082, 0.10, 0.086, harnessMat, [side * 0.265, 0.9, 0.045], [-0.12, 0, 0]);
  }
  addCube(0.105, 0.045, 0.108, trimCyanMat, [-0.26, 0.97, 0.035]); // Dive computer watch

  // Neoprene Hooded Head + Protruding Dive Mask Visor + Snorkel Tube
  addCube(0.11, 0.08, 0.11, suitMat, [0, 1.49, 0]);
  const headMats = [suitMat, suitMat, suitMat, suitMat, faceFrontMat, suitMat];
  addCube(0.22, 0.23, 0.22, headMats, [0, 1.62, 0.0]);
  addCube(0.19, 0.085, 0.045, visorMat, [0, 1.635, 0.115]); // Mask glass frame
  addCube(0.032, 0.24, 0.032, tankYellowMat, [0.125, 1.69, 0.01]); // Side snorkel/rebreather tube

  // Normalize strictly to exact 1.75m height grounded flush at Y = 0
  body.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(body);
  const h = Math.max(0.1, box.max.y - box.min.y);
  const scale = 1.75 / h;
  body.scale.setScalar(scale);
  body.position.y = -box.min.y * scale;
  root.add(body);

  // Clean cuboid 1.75m cyan underwater scale rod beside the diver (BoxGeometry ONLY)
  const addStaffBox = (w: number, hh: number, d: number, pos: [number, number, number]) => {
    const g = new THREE.BoxGeometry(w, hh, d);
    disposables.push(g);
    const m = new THREE.Mesh(g, gaugeMat);
    m.position.set(pos[0], pos[1], pos[2]);
    root.add(m);
  };
  addStaffBox(0.018, 1.75, 0.018, [0.39, 0.875, 0]);
  addStaffBox(0.16, 0.018, 0.018, [0.32, 1.75, 0]);
  addStaffBox(0.1, 0.014, 0.014, [0.35, 1.0, 0]);
  addStaffBox(0.14, 0.018, 0.018, [0.33, 0.01, 0]);

  return { group: root, disposables };
}

/**
 * Disposes only locally created geometries of a creature rig without disposing
 * shared pixel-art materials cached inside AssetCache.
 */
function disposeRigGeometries(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry && !mesh.geometry.userData?._sharedSpeciesAsset) {
        mesh.geometry.dispose();
      }
    }
  });
}

const _deformedPreviewBox = new THREE.Box3();
const _partPreviewBox = new THREE.Box3();

/**
 * Computes the live bone-deformed world bounding box of the rig every frame
 * so creatures never clip beneath the floor (resting at y = 0.02) and
 * gently hover/buoyant-float when playing 'swim' poses.
 */
function groundPreviewRig(rig: CreatureRig, anim: AnimationState, elapsed: number): void {
  rig.rootGroup.position.y = 0;
  rig.rootGroup.updateMatrixWorld(true);
  _deformedPreviewBox.makeEmpty();

  rig.rootGroup.traverse((obj) => {
    if (!obj.visible || obj === rig.contactShadow) return;
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      const skinned = obj as THREE.SkinnedMesh;
      skinned.computeBoundingBox();
      if (skinned.boundingBox && !skinned.boundingBox.isEmpty()) {
        _partPreviewBox.copy(skinned.boundingBox).applyMatrix4(skinned.matrixWorld);
        _deformedPreviewBox.union(_partPreviewBox);
      }
    } else if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) {
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        if (mesh.geometry.boundingBox && !mesh.geometry.boundingBox.isEmpty()) {
          _partPreviewBox.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
          _deformedPreviewBox.union(_partPreviewBox);
        }
      }
    }
  });

  const isBenthicFloorSpecies =
    rig.species.rigTemplate === 'horseshoe_crab' ||
    rig.species.id === 'cretaceous_sea_biscuit' ||
    rig.species.id === 'cretaceous_coral_reef' ||
    rig.species.id === 'cretaceous_crinoid' ||
    rig.species.id === 'inoceramus_clam' ||
    rig.species.id === 'lamellibranch_bivalve' ||
    rig.species.id === 'rudist_bivalve' ||
    rig.species.id === 'holaster_urchin' ||
    rig.species.id === 'hoploparia_lobster';
  const shouldHoverAquatic =
    anim === 'swim' || (rig.species.habitat === 'aquatic' && !isBenthicFloorSpecies);
  const targetMinY = shouldHoverAquatic
    ? (anim === 'swim' ? 0.35 : 0.28) + Math.sin(elapsed * 2.1) * 0.035
    : 0.02;
  const currentMinY = _deformedPreviewBox.isEmpty() ? 0 : _deformedPreviewBox.min.y;
  rig.rootGroup.position.y = targetMinY - currentMinY;
  if (rig.contactShadow) {
    rig.contactShadow.position.y = 0.008 - rig.rootGroup.position.y;
  }
  rig.rootGroup.updateMatrixWorld(true);
}

export const ModelPreviewCanvas: React.FC<ModelPreviewCanvasProps> = ({
  species,
  animation,
  showHumanScale,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const animationRef = useRef<AnimationState>(animation);
  const showHumanRef = useRef<boolean>(showHumanScale);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const activeRigRef = useRef<CreatureRig | null>(null);
  const stageGroupRef = useRef<THREE.Group | null>(null);
  const humanGroupRef = useRef<THREE.Group | null>(null);
  const diverGroupRef = useRef<THREE.Group | null>(null);
  const isAquaticRef = useRef<boolean>(species.habitat === 'aquatic');
  const pedestalRef = useRef<THREE.Group | null>(null);

  const orbitRef = useRef({
    azimuth: 0.84, // Dramatic 3/4 side hero angle
    elevation: 0.21,
    distance: 7.5,
    minDistance: 1.8,
    maxDistance: 36.0,
    target: new THREE.Vector3(0, 1.2, 0),
    isDragging: false,
    lastX: 0,
    lastY: 0,
    userInteracted: false,
  });

  useEffect(() => {
    animationRef.current = animation;
  }, [animation]);

  // Auto-frame camera cleanly via THREE.Box3 around full Blockbench rig (+ optional 1.75m human or diver figure)
  const frameScene = useRef(() => {
    const rig = activeRigRef.current;
    const camera = cameraRef.current;
    const human = humanGroupRef.current;
    const diver = diverGroupRef.current;
    const pedestal = pedestalRef.current;
    if (!rig || !camera) return;

    rig.rootGroup.updateMatrixWorld(true);
    const rigBox = new THREE.Box3().setFromObject(rig.rootGroup);
    const rigSize = new THREE.Vector3();
    rigBox.getSize(rigSize);

    const useDiver = isAquaticRef.current;
    const activeScaleFig = useDiver ? diver : human;
    if (human) human.visible = showHumanRef.current && !useDiver;
    if (diver) diver.visible = showHumanRef.current && useDiver;

    if (activeScaleFig) {
      const sideOffset = Math.max(0.85, rigSize.x * 0.5 + 0.72);
      const forwardOffset = rigSize.z * 0.14;
      activeScaleFig.position.set(sideOffset, 0, forwardOffset);
      activeScaleFig.rotation.y = -0.32;
      activeScaleFig.updateMatrixWorld(true);
    }

    const isTinyRig = rigSize.length() < 0.85 && !showHumanRef.current;
    camera.near = isTinyRig ? 0.02 : 0.1;
    camera.updateProjectionMatrix();

    if (pedestal) {
      const footprint = isTinyRig
        ? Math.max(0.45, Math.hypot(rigSize.x, rigSize.z) * 1.45)
        : Math.max(2.0, Math.hypot(rigSize.x, rigSize.z) * 0.62);
      const pScale = footprint / 3.0;
      pedestal.scale.set(pScale, isTinyRig ? 0.35 : 1, pScale);
    }

    const frameBox = rigBox.clone();
    if (activeScaleFig && showHumanRef.current) {
      frameBox.expandByObject(activeScaleFig);
    }

    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    frameBox.getSize(size);
    frameBox.getCenter(center);

    const sphere = new THREE.Sphere();
    frameBox.getBoundingSphere(sphere);

    const fovRad = THREE.MathUtils.degToRad(camera.fov);
    const aspect = Math.max(0.85, camera.aspect);
    const horizFov = 2 * Math.atan(Math.tan(fovRad / 2) * aspect);

    const fitHeight = (size.y * 0.56) / Math.tan(fovRad / 2);
    const fitWidth = (Math.max(size.x, size.z) * 0.54) / Math.tan(horizFov / 2);
    const fitSphere = sphere.radius / Math.sin(Math.min(fovRad, horizFov) * 0.5);
    const dist = Math.max(fitHeight, fitWidth, fitSphere * 0.8) * 1.18;

    const orbit = orbitRef.current;
    const minTargetY = isTinyRig ? 0.025 : size.y < 0.45 && !showHumanRef.current ? 0.14 : 0.32;
    orbit.target.set(center.x, Math.max(minTargetY, center.y * 0.96), center.z);
    orbit.distance = isTinyRig ? Math.max(0.28, dist) : Math.max(2.0, dist);
    orbit.minDistance = isTinyRig ? Math.max(0.14, orbit.distance * 0.45) : Math.max(1.1, orbit.distance * 0.4);
    orbit.maxDistance = isTinyRig ? Math.max(2.5, orbit.distance * 4.0) : Math.max(12.0, orbit.distance * 2.5);
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 360;

    setWebglError(null);

    // WebGL availability & software renderer probe
    let hasWebGL = false;
    let isSoftwareGl = true;
    try {
      const probeCanvas = document.createElement('canvas');
      const probeGl =
        (probeCanvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
        (probeCanvas.getContext('webgl') as WebGLRenderingContext | null);
      if (probeGl) {
        hasWebGL = true;
        const ext = probeGl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probeGl.RENDERER;
        const gpu = String(probeGl.getParameter(param));
        probeGl.getExtension('WEBGL_lose_context')?.loseContext();
        isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      }
    } catch {
      hasWebGL = false;
    }

    if (!hasWebGL) {
      setWebglError('3D Specimen WebGL context unavailable on this device.');
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('Unable to initialize 3D specimen WebGL renderer.');
      return;
    }

    renderer.setSize(width, height, false);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x14110e);
    scene.fog = new THREE.Fog(0x14110e, 34, 92);
    sceneRef.current = scene;

    // RoomEnvironment studio IBL on every device
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 180);
    cameraRef.current = camera;

    // 3-Point Warm Museum Studio Lighting
    const keyLight = new THREE.DirectionalLight(0xfff2de, 2.7);
    keyLight.position.set(8, 12, 9);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 42;
    const d = 14;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.025;
    keyLight.shadow.radius = 2;
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0xdceaf7, 0x3b2c20, 1.08);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(0xf6b55e, 1.6);
    rimLight.position.set(-9, 6, -8);
    scene.add(rimLight);

    const localDisposables: Array<{ dispose: () => void }> = [];

    // Stepped Blockbench Museum Display Plinth (strict BoxGeometry slabs — ZERO cylinders!)
    const pedestalGroup = new THREE.Group();
    const plinthBaseGeo = new THREE.BoxGeometry(6.2, 0.12, 6.2);
    const plinthTopGeo = new THREE.BoxGeometry(5.6, 0.08, 5.6);
    const plinthMat = new THREE.MeshStandardMaterial({ color: 0x26201a, roughness: 0.88, metalness: 0.08 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xd48b28, roughness: 0.55, metalness: 0.25 });
    localDisposables.push(plinthBaseGeo, plinthTopGeo, plinthMat, trimMat);

    const plinthBase = new THREE.Mesh(plinthBaseGeo, plinthMat);
    plinthBase.position.y = -0.14;
    plinthBase.receiveShadow = true;
    pedestalGroup.add(plinthBase);

    const plinthTop = new THREE.Mesh(plinthTopGeo, plinthMat);
    plinthTop.position.y = -0.04;
    plinthTop.receiveShadow = true;
    pedestalGroup.add(plinthTop);

    // Subtle inlaid amber scale border rails around the Blockbench plinth
    const railHGeo = new THREE.BoxGeometry(5.66, 0.02, 0.04);
    const railVGeo = new THREE.BoxGeometry(0.04, 0.02, 5.66);
    localDisposables.push(railHGeo, railVGeo);
    for (const s of [-1, 1]) {
      const rh = new THREE.Mesh(railHGeo, trimMat);
      rh.position.set(0, 0.004, s * 2.81);
      pedestalGroup.add(rh);
      const rv = new THREE.Mesh(railVGeo, trimMat);
      rv.position.set(s * 2.81, 0.004, 0);
      pedestalGroup.add(rv);
    }
    scene.add(pedestalGroup);
    pedestalRef.current = pedestalGroup;

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);
    stageGroupRef.current = stageGroup;

    // Strict Blockbench 1.75m Cuboid Scale References (Explorer for land/aerial, Scuba Diver for aquatic!)
    const humanBuild = buildBlockbenchHumanScale();
    humanBuild.group.visible = showHumanRef.current && species.habitat !== 'aquatic';
    stageGroup.add(humanBuild.group);
    humanGroupRef.current = humanBuild.group;
    localDisposables.push(...humanBuild.disposables);

    const diverBuild = buildBlockbenchDiverScale();
    diverBuild.group.visible = showHumanRef.current && species.habitat === 'aquatic';
    stageGroup.add(diverBuild.group);
    diverGroupRef.current = diverBuild.group;
    localDisposables.push(...diverBuild.disposables);

    // Pointer-drag orbit & scroll zoom
    const canvas = renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      orbitRef.current.isDragging = true;
      orbitRef.current.userInteracted = true;
      orbitRef.current.lastX = e.clientX;
      orbitRef.current.lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!orbitRef.current.isDragging) return;
      const dx = e.clientX - orbitRef.current.lastX;
      const dy = e.clientY - orbitRef.current.lastY;
      orbitRef.current.lastX = e.clientX;
      orbitRef.current.lastY = e.clientY;
      orbitRef.current.azimuth -= dx * 0.009;
      orbitRef.current.elevation = THREE.MathUtils.clamp(
        orbitRef.current.elevation + dy * 0.006,
        -0.08,
        1.12
      );
    };
    const onPointerUp = (e: PointerEvent) => {
      orbitRef.current.isDragging = false;
      if (canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      orbitRef.current.distance = THREE.MathUtils.clamp(
        orbitRef.current.distance * (1 + e.deltaY * 0.001),
        orbitRef.current.minDistance,
        orbitRef.current.maxDistance
      );
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('3D Specimen WebGL context was lost.');
    };
    const onContextRestored = () => {
      setWebglError(null);
    };

    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(100, Math.floor(entry.contentRect.width));
        const h = Math.max(100, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        frameScene.current();
      }
    });
    resizeObserver.observe(container);

    // Load initial species rig immediately
    const initialRig = DetailedCreatureBuilder.createRig(species);
    initialRig.rootGroup.position.set(0, 0, 0);
    stageGroup.add(initialRig.rootGroup);
    CreatureAnimator.update(initialRig, animationRef.current, 0, 1.0, undefined, 1.0, 1 / 60);
    groundPreviewRig(initialRig, animationRef.current, 0);
    activeRigRef.current = initialRig;
    orbitRef.current.azimuth = 0.84;
    orbitRef.current.elevation = 0.21;
    frameScene.current();

    // Render loop with fenceSync afterDraw pacing on software WebGL
    let frameId = 0;
    let disposed = false;
    const timer = new THREE.Timer();
    timer.connect(document);

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      timer.update();
      const delta = Math.min(0.05, timer.getDelta());
      const elapsed = timer.getElapsed();

      const orbit = orbitRef.current;
      if (!orbit.isDragging) {
        orbit.azimuth += delta * (orbit.userInteracted ? 0.09 : 0.2);
      }

      if (activeRigRef.current) {
        CreatureAnimator.update(
          activeRigRef.current,
          animationRef.current,
          elapsed,
          1.0,
          undefined,
          1.0,
          Math.max(delta, 1 / 60)
        );
        groundPreviewRig(activeRigRef.current, animationRef.current, elapsed);
      }

      const cosElev = Math.cos(orbit.elevation);
      camera.position.set(
        orbit.target.x + Math.sin(orbit.azimuth) * cosElev * orbit.distance,
        orbit.target.y + Math.sin(orbit.elevation) * orbit.distance,
        orbit.target.z + Math.cos(orbit.azimuth) * cosElev * orbit.distance
      );
      camera.lookAt(orbit.target);

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      timer.dispose();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);

      if (activeRigRef.current) {
        stageGroup.remove(activeRigRef.current.rootGroup);
        disposeRigGeometries(activeRigRef.current.rootGroup);
        if (activeRigRef.current.sailMaterial && !activeRigRef.current.sailMaterial.userData?._sharedSpeciesAsset) {
          activeRigRef.current.sailMaterial.dispose();
        }
        activeRigRef.current = null;
      }
      for (const item of localDisposables) {
        item.dispose();
      }
      envTarget.dispose();
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
      sceneRef.current = null;
      cameraRef.current = null;
      stageGroupRef.current = null;
      humanGroupRef.current = null;
      diverGroupRef.current = null;
      pedestalRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retryTick]);

  useEffect(() => {
    isAquaticRef.current = species.habitat === 'aquatic';
    const stage = stageGroupRef.current;
    if (!stage) return;

    if (activeRigRef.current && activeRigRef.current.species.id === species.id) {
      frameScene.current();
      return;
    }

    if (activeRigRef.current) {
      stage.remove(activeRigRef.current.rootGroup);
      disposeRigGeometries(activeRigRef.current.rootGroup);
      if (activeRigRef.current.sailMaterial && !activeRigRef.current.sailMaterial.userData?._sharedSpeciesAsset) {
        activeRigRef.current.sailMaterial.dispose();
      }
      activeRigRef.current = null;
    }

    const rig = DetailedCreatureBuilder.createRig(species);
    rig.rootGroup.position.set(0, 0, 0);
    stage.add(rig.rootGroup);
    CreatureAnimator.update(rig, animationRef.current, 0, 1.0, undefined, 1.0, 1 / 60);
    groundPreviewRig(rig, animationRef.current, 0);
    activeRigRef.current = rig;

    orbitRef.current.azimuth = 0.84;
    orbitRef.current.elevation = 0.21;
    orbitRef.current.userInteracted = false;
    frameScene.current();
  }, [species]);

  useEffect(() => {
    showHumanRef.current = showHumanScale;
    frameScene.current();
  }, [showHumanScale]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[260px] sm:h-[360px] shrink-0 bg-[#14110e] overflow-hidden cursor-grab active:cursor-grabbing select-none"
      aria-label={`3D Blockbench specimen preview of ${species.name}`}
    >
      {webglError && (
        <div
          role="alert"
          className="absolute inset-0 z-10 flex items-center justify-center p-4 bg-[#0d0b09]/95 text-center"
        >
          <div className="max-w-sm w-full bg-[#15120f] border border-amber-400/45 rounded-xl p-4 flex flex-col items-center gap-2.5 shadow-xl">
            <div className="p-2 rounded-lg bg-amber-950/90 border border-amber-400/40 text-amber-300">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div className="text-sm font-bold font-['Chakra_Petch'] text-[#fdf0d5]">
              {species.name} · 2D Specimen Card
            </div>
            <p className="text-[11px] text-stone-300 leading-relaxed">
              {webglError} Dossier metrics remain available below.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-mono text-amber-200 tabular-nums">
              <span>{species.clade}</span>
              <span>·</span>
              <span>L {species.lengthMeters}m</span>
              <span>·</span>
              <span>H {species.heightMeters}m</span>
            </div>
            <button
              type="button"
              onClick={() => setRetryTick((t) => t + 1)}
              className="mt-1 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-black text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry 3D Preview</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
