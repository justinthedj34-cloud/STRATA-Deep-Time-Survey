import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AustralianFloraEntry } from '../data/australianFloraCatalog';
import { BlockbenchPrehistoricFlora } from '../engine/BlockbenchPrehistoricFlora';
import { buildBlockbenchHumanScale } from './ModelPreviewCanvas';

interface FloraPreviewCanvasProps {
  entry: AustralianFloraEntry;
  showHumanScale: boolean;
}

export const FloraPreviewCanvas: React.FC<FloraPreviewCanvasProps> = ({ entry, showHumanScale }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const plantGroupRef = useRef<THREE.Group | null>(null);
  const humanScaleRef = useRef<THREE.Group | null>(null);
  const humanDisposablesRef = useRef<Array<{ dispose: () => void }>>([]);
  const showHumanRef = useRef(showHumanScale);
  const orbitRef = useRef({
    yaw: 0.65,
    pitch: 0.24,
    distance: 4.5,
    minDistance: 1.5,
    maxDistance: 36,
    target: new THREE.Vector3(0, 1.0, 0),
    isDragging: false,
    lastX: 0,
    lastY: 0,
  });
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    showHumanRef.current = showHumanScale;
    const hGroup = humanScaleRef.current;
    const plantGroup = plantGroupRef.current;
    const camera = cameraRef.current;
    if (!plantGroup || !camera) return;

    if (hGroup) {
      hGroup.visible = showHumanScale;
      const pBox = new THREE.Box3().setFromObject(plantGroup);
      const pSize = new THREE.Vector3();
      pBox.getSize(pSize);
      const xOff = Math.max(1.15, pSize.x * 0.55 + 0.65);
      hGroup.position.set(xOff, 0, 0.2);
    }

    const frameBox = new THREE.Box3().setFromObject(plantGroup);
    if (hGroup && showHumanScale) {
      frameBox.expandByObject(hGroup);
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
    const fitH = (size.y * 0.56) / Math.tan(fovRad / 2);
    const fitW = (Math.max(size.x, size.z) * 0.54) / Math.tan(horizFov / 2);
    const fitSphere = sphere.radius / Math.sin(Math.min(fovRad, horizFov) * 0.5);
    const dist = Math.max(fitH, fitW, fitSphere * 0.82) * 1.18;

    const orbit = orbitRef.current;
    orbit.target.set(center.x, Math.max(0.28, center.y * 0.96), center.z);
    orbit.distance = Math.max(1.8, dist);
    orbit.minDistance = Math.max(1.0, orbit.distance * 0.4);
    orbit.maxDistance = Math.max(14.0, orbit.distance * 2.6);
  }, [showHumanScale, entry.id]);

  useEffect(() => {
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!scene || !camera) return;

    if (plantGroupRef.current) {
      scene.remove(plantGroupRef.current);
      plantGroupRef.current = null;
    }

    const previewGroup = BlockbenchPrehistoricFlora.createPreviewPlantGroup(entry.floraKind);
    previewGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = entry.heightMeters >= 2.8;
        mesh.receiveShadow = true;
      }
    });
    scene.add(previewGroup);
    plantGroupRef.current = previewGroup;

    const pBox = new THREE.Box3().setFromObject(previewGroup);
    const pSize = new THREE.Vector3();
    pBox.getSize(pSize);

    const hGroup = humanScaleRef.current;
    if (hGroup) {
      const xOff = Math.max(1.15, pSize.x * 0.55 + 0.65);
      hGroup.position.set(xOff, 0, 0.2);
      hGroup.visible = showHumanRef.current;
    }

    const frameBox = pBox.clone();
    if (hGroup && showHumanRef.current) {
      frameBox.expandByObject(hGroup);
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
    const fitH = (size.y * 0.56) / Math.tan(fovRad / 2);
    const fitW = (Math.max(size.x, size.z) * 0.54) / Math.tan(horizFov / 2);
    const fitSphere = sphere.radius / Math.sin(Math.min(fovRad, horizFov) * 0.5);
    const dist = Math.max(fitH, fitW, fitSphere * 0.82) * 1.18;

    const orbit = orbitRef.current;
    orbit.target.set(center.x, Math.max(0.28, center.y * 0.96), center.z);
    orbit.distance = Math.max(1.8, dist);
    orbit.minDistance = Math.max(1.0, orbit.distance * 0.4);
    orbit.maxDistance = Math.max(14.0, orbit.distance * 2.6);
  }, [entry]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 340;
    setWebglError(null);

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
      setWebglError('3D Flora WebGL context unavailable on this device.');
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
      setWebglError('Unable to initialize 3D flora WebGL renderer.');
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
    scene.background = new THREE.Color(0x131511);
    scene.fog = new THREE.Fog(0x131511, 32, 92);
    sceneRef.current = scene;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 180);
    cameraRef.current = camera;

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

    const hemiLight = new THREE.HemisphereLight(0xdceaf7, 0x3b2c20, 1.12);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(0x8ee6a8, 1.4);
    rimLight.position.set(-9, 6, -8);
    scene.add(rimLight);

    const localDisposables: Array<{ dispose: () => void }> = [];
    const plinthBaseGeo = new THREE.BoxGeometry(7.2, 0.12, 7.2);
    const plinthTopGeo = new THREE.BoxGeometry(6.4, 0.08, 6.4);
    const plinthMat = new THREE.MeshStandardMaterial({ color: 0x22261e, roughness: 0.88, metalness: 0.06 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.55, metalness: 0.22 });
    localDisposables.push(plinthBaseGeo, plinthTopGeo, plinthMat, trimMat);

    const plinthBase = new THREE.Mesh(plinthBaseGeo, plinthMat);
    plinthBase.position.y = -0.14;
    plinthBase.receiveShadow = true;
    scene.add(plinthBase);

    const plinthTop = new THREE.Mesh(plinthTopGeo, plinthMat);
    plinthTop.position.y = -0.04;
    plinthTop.receiveShadow = true;
    scene.add(plinthTop);

    const trimEdges: Array<[number, number, number, number, number, number]> = [
      [6.48, 0.035, 0.04, 0, -0.002, 3.22],
      [6.48, 0.035, 0.04, 0, -0.002, -3.22],
      [0.04, 0.035, 6.48, -3.22, -0.002, 0],
      [0.04, 0.035, 6.48, 3.22, -0.002, 0],
    ];
    for (const [w, h, dep, px, py, pz] of trimEdges) {
      const geo = new THREE.BoxGeometry(w, h, dep);
      localDisposables.push(geo);
      const mesh = new THREE.Mesh(geo, trimMat);
      mesh.position.set(px, py, pz);
      scene.add(mesh);
    }

    const human = buildBlockbenchHumanScale();
    human.group.visible = showHumanRef.current;
    scene.add(human.group);
    humanScaleRef.current = human.group;
    humanDisposablesRef.current = human.disposables;

    const previewGroup = BlockbenchPrehistoricFlora.createPreviewPlantGroup(entry.floraKind);
    previewGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = entry.heightMeters >= 2.8;
        mesh.receiveShadow = true;
      }
    });
    scene.add(previewGroup);
    plantGroupRef.current = previewGroup;

    const pBox = new THREE.Box3().setFromObject(previewGroup);
    const pSize = new THREE.Vector3();
    pBox.getSize(pSize);
    human.group.position.set(Math.max(1.15, pSize.x * 0.55 + 0.65), 0, 0.2);

    const frameBox = pBox.clone();
    if (showHumanRef.current) frameBox.expandByObject(human.group);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    frameBox.getSize(size);
    frameBox.getCenter(center);
    const sphere = new THREE.Sphere();
    frameBox.getBoundingSphere(sphere);
    const fovRad = THREE.MathUtils.degToRad(camera.fov);
    const aspect = Math.max(0.85, camera.aspect);
    const horizFov = 2 * Math.atan(Math.tan(fovRad / 2) * aspect);
    const fitH = (size.y * 0.56) / Math.tan(fovRad / 2);
    const fitW = (Math.max(size.x, size.z) * 0.54) / Math.tan(horizFov / 2);
    const fitSphere = sphere.radius / Math.sin(Math.min(fovRad, horizFov) * 0.5);
    const dist = Math.max(fitH, fitW, fitSphere * 0.82) * 1.18;

    const orbit = orbitRef.current;
    orbit.target.set(center.x, Math.max(0.28, center.y * 0.96), center.z);
    orbit.distance = Math.max(1.8, dist);
    orbit.minDistance = Math.max(1.0, orbit.distance * 0.4);
    orbit.maxDistance = Math.max(14.0, orbit.distance * 2.6);

    const onPointerDown = (e: PointerEvent) => {
      orbit.isDragging = true;
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!orbit.isDragging) return;
      const dx = e.clientX - orbit.lastX;
      const dy = e.clientY - orbit.lastY;
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
      orbit.yaw -= dx * 0.01;
      orbit.pitch = THREE.MathUtils.clamp(orbit.pitch + dy * 0.008, -0.1, 1.05);
    };
    const onPointerUp = () => {
      orbit.isDragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      orbit.distance = THREE.MathUtils.clamp(
        orbit.distance + e.deltaY * 0.005,
        orbit.minDistance,
        orbit.maxDistance
      );
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 340;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (!orbit.isDragging) {
        orbit.yaw += 0.0032;
      }
      const horizR = Math.cos(orbit.pitch) * orbit.distance;
      camera.position.set(
        orbit.target.x + Math.sin(orbit.yaw) * horizR,
        orbit.target.y + Math.sin(orbit.pitch) * orbit.distance,
        orbit.target.z + Math.cos(orbit.yaw) * horizR
      );
      camera.lookAt(orbit.target);
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      envTarget.dispose();
      localDisposables.forEach((dObj) => dObj.dispose());
      humanDisposablesRef.current.forEach((dObj) => dObj.dispose());
      humanDisposablesRef.current = [];
      sceneRef.current = null;
      cameraRef.current = null;
      plantGroupRef.current = null;
      humanScaleRef.current = null;
      renderer.dispose();
      if (dom.parentNode === container) {
        container.removeChild(dom);
      }
    };
  }, []);

  if (webglError) {
    return (
      <div className="relative w-full h-[320px] sm:h-[340px] bg-[#131511] flex flex-col items-center justify-center p-6 text-center shrink-0">
        <div className="text-xs font-mono text-emerald-300 mb-1">3D FLORA PREVIEW UNAVAILABLE</div>
        <div className="text-xs text-stone-400 max-w-md">{webglError}</div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[320px] sm:h-[340px] bg-[#131511] cursor-grab active:cursor-grabbing select-none shrink-0"
    />
  );
};
