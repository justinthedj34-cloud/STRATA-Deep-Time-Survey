import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ExpeditionRegionId } from '../types/paleo';
import {
  CRETACEOUS_SEAWAY_LINKS,
  GTS_PERIODS,
  MASS_EXTINCTIONS,
  MISSING_LINK_CORRIDORS,
  MissingLinkCorridorId,
  MissingLinkCorridorSpec,
  PALEO_WORLD_PINS,
  PaleoClimateReadout,
  PaleoWorldPinSpec,
  UNIFIED_GLOBE_SECTOR_PINS,
  UnifiedGlobeSectorPin,
  LonLatRing,
  fetchGPlatesCoastlines,
  getClimateAtMa,
  getModernBordersFallback,
  getOfflineReconstructedCoastlines,
  getPinCoordsAtMa,
} from '../engine/PaleoEarthData';
import { getSiteRecord, getUniqueSiteTaxa, PROMOTED_SITE_ROSTERS } from '../data/siteSchema';
import {
  Globe,
  X,
  Volume2,
  VolumeX,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  ExternalLink,
  Thermometer,
  Wind,
  Flame,
  Layers,
  BookOpen,
  Compass,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';

interface PaleoEarthModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeRegion: ExpeditionRegionId;
  onWarpToWorld: (regionId: ExpeditionRegionId, targetX?: number, targetZ?: number) => void;
  onSyncClimateToWorld: (readout: PaleoClimateReadout) => void;
}

type EncyclopediaTab = 'overview' | 'climate' | 'geography' | 'flora' | 'fauna';

function latLonToVec3(latDeg: number, lonDeg: number, radius: number): THREE.Vector3 {
  const phi = (90 - latDeg) * (Math.PI / 180);
  const theta = (lonDeg + 180) * (Math.PI / 180);
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const y = radius * Math.cos(phi);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  return new THREE.Vector3(x, y, z);
}

function buildRingsLineGroup(
  rings: LonLatRing[],
  radius: number,
  colorHex: number,
  opacity: number
): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.LineBasicMaterial({
    color: colorHex,
    transparent: opacity < 0.99,
    opacity,
  });
  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    if (ring.length < 2) continue;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < ring.length; i++) {
      pts.push(latLonToVec3(ring[i][1], ring[i][0], radius));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    group.add(new THREE.Line(geo, mat));
  }
  group.userData.sharedMat = mat;
  return group;
}

function disposeLineGroup(group: THREE.Group): void {
  group.traverse((obj) => {
    if ((obj as THREE.Line).isLine) {
      (obj as THREE.Line).geometry.dispose();
    }
  });
  const sharedMat = group.userData.sharedMat as THREE.Material | undefined;
  sharedMat?.dispose();
}

export const PaleoEarthModal: React.FC<PaleoEarthModalProps> = ({
  isOpen,
  onClose,
  activeRegion,
  onWarpToWorld,
  onSyncClimateToWorld,
}) => {
  const initialPin =
    PALEO_WORLD_PINS.find((p) => p.regionId === activeRegion) ?? PALEO_WORLD_PINS[0];

  const [selectedMa, setSelectedMa] = useState<number>(() => initialPin.ma);
  const [selectedPin, setSelectedPin] = useState<PaleoWorldPinSpec>(initialPin);
  const [selectedCretaceousSectorId, setSelectedCretaceousSectorId] = useState<string>('winton_qld');
  const [showBorders, setShowBorders] = useState(true);
  const [showContinents, setShowContinents] = useState(true);
  const [showAtmosphere, setShowAtmosphere] = useState(true);
  const [showSeaways, setShowSeaways] = useState(true);
  const [activeCorridorId, setActiveCorridorId] = useState<MissingLinkCorridorId | null>(null);
  const [pickerMode, setPickerMode] = useState<'sites' | 'corridors'>('sites');
  const [gplatesSource, setGplatesSource] = useState<'gplates' | 'cached_model'>('cached_model');
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [encycTab, setEncycTab] = useState<EncyclopediaTab>('overview');
  const [showReferenceTab, setShowReferenceTab] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [syncedToast, setSyncedToast] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [webglRetryTick, setWebglRetryTick] = useState(0);

  const canvasMountRef = useRef<HTMLDivElement>(null);
  const bridgePulsesRef = useRef<
    Array<{ mesh: THREE.Mesh; curve: THREE.CatmullRomCurve3; phase: number; speed: number }>
  >([]);
  const globeStateRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    globePivot: THREE.Group;
    continentHolder: THREE.Group;
    borderHolder: THREE.Group;
    seawayHolder: THREE.Group;
    pinHolder: THREE.Group;
    atmosMesh: THREE.Mesh;
    atmosMat: THREE.MeshBasicMaterial;
    oceanMat: THREE.MeshPhongMaterial;
    pinMeshes: Map<string, THREE.Mesh>;
  } | null>(null);

  const climate = getClimateAtMa(selectedMa);
  const activePeriod = climate.period;

  // Cleanup Web Speech synthesis when modal closes/unmounts
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  }, [isOpen]);

  const toggleSpeech = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(
      `${activePeriod.name} Period. ${activePeriod.ttsNarration} Oxygen ${climate.o2Pct} percent. Carbon dioxide ${climate.co2Ppm} parts per million. Mean global temperature ${climate.tempC} degrees Celsius.`
    );
    utt.rate = 0.98;
    utt.onend = () => setIsSpeaking(false);
    utt.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utt);
  };

  // Initialize standalone 3D WebGL Globe
  useEffect(() => {
    if (!isOpen || showReferenceTab || !canvasMountRef.current) return;
    const container = canvasMountRef.current;
    const width = container.clientWidth || 640;
    const height = container.clientHeight || 480;

    setWebglError(null);
    let hasWebGL = false;
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (gl) {
        hasWebGL = true;
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    } catch {
      hasWebGL = false;
    }

    if (!hasWebGL) {
      setWebglError('WebGL 3D Globe context is unavailable on this browser.');
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setWebglError('Failed to initialize the 3D Paleoglobe WebGL renderer.');
      return;
    }

    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0, 3.25);

    // Subtle deep-space ambient + solar light
    scene.add(new THREE.AmbientLight(0x88b4e6, 0.95));
    const sun = new THREE.DirectionalLight(0xfff4e0, 1.85);
    sun.position.set(4.5, 2.8, 5.0);
    scene.add(sun);

    const globePivot = new THREE.Group();
    // Initial rotation facing selectedPin
    const initCoords = getPinCoordsAtMa(selectedPin, selectedMa);
    globePivot.rotation.y = (-initCoords.lon - 90) * (Math.PI / 180);
    globePivot.rotation.x = initCoords.lat * 0.45 * (Math.PI / 180);
    scene.add(globePivot);

    // 1. Ocean Sphere
    const oceanGeo = new THREE.SphereGeometry(1.0, 48, 36);
    const oceanMat = new THREE.MeshPhongMaterial({
      color: 0x0b3559,
      emissive: 0x041528,
      specular: 0x3b82f6,
      shininess: 26,
    });
    const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    globePivot.add(oceanMesh);

    // 2. Latitude / Longitude Graticule Lines
    const gratRings: LonLatRing[] = [];
    for (let lat = -60; lat <= 60; lat += 30) {
      const ring: LonLatRing = [];
      for (let lon = -180; lon <= 180; lon += 10) ring.push([lon, lat]);
      gratRings.push(ring);
    }
    for (let lon = -180; lon < 180; lon += 30) {
      const ring: LonLatRing = [];
      for (let lat = -80; lat <= 80; lat += 10) ring.push([lon, lat]);
      gratRings.push(ring);
    }
    const gratGroup = buildRingsLineGroup(gratRings, 1.003, 0x38bdf8, 0.16);
    globePivot.add(gratGroup);

    // 3. Reconstructed Continents Holder
    const continentHolder = new THREE.Group();
    globePivot.add(continentHolder);

    // 4. Modern Country/Continent Reference Borders Holder
    const borderHolder = new THREE.Group();
    const modernBorderGroup = buildRingsLineGroup(getModernBordersFallback(), 1.008, 0xfbbf24, 0.42);
    borderHolder.add(modernBorderGroup);
    globePivot.add(borderHolder);

    // 5. Atmosphere Halo Shell
    const atmosGeo = new THREE.SphereGeometry(1.065, 42, 32);
    const atmosMat = new THREE.MeshBasicMaterial({
      color: 0x56b4f5,
      transparent: true,
      opacity: 0.22,
      side: THREE.BackSide,
    });
    const atmosMesh = new THREE.Mesh(atmosGeo, atmosMat);
    globePivot.add(atmosMesh);

    // 6. Cretaceous Seaway & Tectonic Rift Corridors Holder
    const seawayHolder = new THREE.Group();
    globePivot.add(seawayHolder);

    // 7. Expedition World Surface Pins + Unified Cretaceous Continental Sector Pins
    const pinHolder = new THREE.Group();
    globePivot.add(pinHolder);
    const pinMeshes = new Map<string, THREE.Mesh>();
    const pinGeo = new THREE.SphereGeometry(0.028, 12, 10);
    for (const pin of PALEO_WORLD_PINS) {
      const mat = new THREE.MeshBasicMaterial({ color: pin.accentHex });
      const mesh = new THREE.Mesh(pinGeo, mat);
      mesh.userData.regionId = pin.regionId;
      pinHolder.add(mesh);
      pinMeshes.set(pin.regionId, mesh);
    }
    for (const secPin of UNIFIED_GLOBE_SECTOR_PINS) {
      if (secPin.id === 'winton_qld') continue;
      const mat = new THREE.MeshBasicMaterial({ color: secPin.accentHex });
      const mesh = new THREE.Mesh(pinGeo, mat);
      mesh.scale.setScalar(0.82);
      mesh.userData.sectorId = secPin.id;
      pinHolder.add(mesh);
      pinMeshes.set(secPin.id, mesh);
    }

    globeStateRef.current = {
      scene,
      camera,
      globePivot,
      continentHolder,
      borderHolder,
      seawayHolder,
      pinHolder,
      atmosMesh,
      atmosMat,
      oceanMat,
      pinMeshes,
    };

    // Drag-to-rotate + Pinch/Wheel zoom + Clickable Raycast Pins
    let dragging = false;
    let movedPx = 0;
    let prevX = 0;
    let prevY = 0;
    let targetCamZ = 3.25;
    let autoSpin = true;
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      autoSpin = false;
      movedPx = 0;
      prevX = e.clientX;
      prevY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      movedPx += Math.hypot(dx, dy);
      prevX = e.clientX;
      prevY = e.clientY;
      globePivot.rotation.y += dx * 0.0065;
      globePivot.rotation.x = Math.max(-1.25, Math.min(1.25, globePivot.rotation.x + dy * 0.0065));
    };

    const onPointerUp = (e: PointerEvent) => {
      if (dragging && movedPx < 6) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(Array.from(pinMeshes.values()), false);
        if (hits.length > 0) {
          const hitRegionId = hits[0].object.userData.regionId as ExpeditionRegionId | undefined;
          const hitSectorId = hits[0].object.userData.sectorId as string | undefined;
          if (hitSectorId) {
            const foundSec = UNIFIED_GLOBE_SECTOR_PINS.find((s) => s.id === hitSectorId);
            const cretWorld = PALEO_WORLD_PINS.find((p) => p.regionId === 'eromanga_winton');
            if (foundSec && cretWorld) {
              setSelectedPin(cretWorld);
              setSelectedCretaceousSectorId(foundSec.id);
              setSelectedMa(foundSec.ma);
            }
          } else if (hitRegionId) {
            const found = PALEO_WORLD_PINS.find((p) => p.regionId === hitRegionId);
            if (found) {
              setSelectedPin(found);
              if (found.regionId === 'eromanga_winton') {
                setSelectedCretaceousSectorId('winton_qld');
              }
              setSelectedMa(found.ma);
            }
          }
        }
      }
      dragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      targetCamZ = Math.max(1.75, Math.min(5.2, targetCamZ + e.deltaY * 0.0022));
    };

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 480;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('3D Paleoglobe WebGL context was lost.');
    };
    const onContextRestored = () => {
      setWebglError(null);
    };

    const dom = renderer.domElement;
    dom.addEventListener('webglcontextlost', onContextLost);
    dom.addEventListener('webglcontextrestored', onContextRestored);
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('resize', onResize);

    let rafId = 0;
    let lastTs = performance.now();
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) * 0.001));
      lastTs = now;
      if (autoSpin && !dragging) {
        globePivot.rotation.y += 0.0018;
      }
      const pulses = bridgePulsesRef.current;
      for (let i = 0; i < pulses.length; i++) {
        const p = pulses[i];
        p.phase = (p.phase + dt * p.speed) % 1.0;
        p.curve.getPointAt(p.phase, p.mesh.position);
      }
      camera.position.z += (targetCamZ - camera.position.z) * 0.14;
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      dom.removeEventListener('webglcontextlost', onContextLost);
      dom.removeEventListener('webglcontextrestored', onContextRestored);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);

      disposeLineGroup(gratGroup);
      while (continentHolder.children.length > 0) {
        const ch = continentHolder.children[0] as THREE.Group;
        disposeLineGroup(ch);
        continentHolder.remove(ch);
      }
      while (borderHolder.children.length > 0) {
        const ch = borderHolder.children[0] as THREE.Group;
        disposeLineGroup(ch);
        borderHolder.remove(ch);
      }
      bridgePulsesRef.current = [];
      while (seawayHolder.children.length > 0) {
        const ch = seawayHolder.children[0] as THREE.Mesh | THREE.Line;
        ch.geometry?.dispose();
        if (Array.isArray(ch.material)) {
          ch.material.forEach((m) => m.dispose());
        } else {
          (ch.material as THREE.Material | undefined)?.dispose();
        }
        seawayHolder.remove(ch);
      }
      oceanGeo.dispose();
      oceanMat.dispose();
      atmosGeo.dispose();
      atmosMat.dispose();
      pinGeo.dispose();
      pinMeshes.forEach((m) => (m.material as THREE.Material).dispose());
      renderer.dispose();
      globeStateRef.current = null;
    };
  }, [isOpen, showReferenceTab, webglRetryTick]);

  // Dynamically reconstruct coastlines (GPlates Web Service + Offline fallback) & pin coords on Ma/toggle change
  useEffect(() => {
    const g = globeStateRef.current;
    if (!g) return;

    g.borderHolder.visible = showBorders;
    g.continentHolder.visible = showContinents;
    g.seawayHolder.visible = showSeaways;
    g.atmosMesh.visible = showAtmosphere;
    g.atmosMat.color.set(climate.atmosphereHex);
    g.atmosMat.opacity = climate.hazeOpacity;

    // Ocean cools slightly paler during Ice Age
    g.oceanMat.color.setHex(climate.tempC <= 11.5 ? 0x10446b : 0x0b3559);

    // Update all expedition pin & Cretaceous continental sector pin positions at selectedMa
    const sectorCoordHelper = (sec: UnifiedGlobeSectorPin, maVal: number) => {
      const f = Math.min(1.45, Math.max(0, maVal / Math.max(1, sec.ma)));
      const lat = sec.modernLat + (sec.paleoLat - sec.modernLat) * f;
      const lon = sec.modernLon + (sec.paleoLon - sec.modernLon) * f;
      return {
        lat: Math.max(-85, Math.min(85, lat)),
        lon: ((lon + 540) % 360) - 180,
      };
    };

    for (const pin of PALEO_WORLD_PINS) {
      const mesh = g.pinMeshes.get(pin.regionId);
      if (!mesh) continue;
      const coords = getPinCoordsAtMa(pin, selectedMa);
      const pos = latLonToVec3(coords.lat, coords.lon, 1.022);
      mesh.position.copy(pos);
      const isSelected =
        selectedPin.regionId === pin.regionId &&
        (pin.regionId !== 'eromanga_winton' || selectedCretaceousSectorId === 'winton_qld');
      mesh.scale.setScalar(isSelected ? 1.75 : 1.0);
    }
    for (const secPin of UNIFIED_GLOBE_SECTOR_PINS) {
      if (secPin.id === 'winton_qld') continue;
      const mesh = g.pinMeshes.get(secPin.id);
      if (!mesh) continue;
      const coords = sectorCoordHelper(secPin, selectedMa);
      mesh.position.copy(latLonToVec3(coords.lat, coords.lon, 1.022));
      const isSelected =
        selectedPin.regionId === 'eromanga_winton' && selectedCretaceousSectorId === secPin.id;
      mesh.scale.setScalar(isSelected ? 1.55 : 0.82);
    }

    // Rebuild glowing 3D Cretaceous route bridges across connected continental sectors
    bridgePulsesRef.current = [];
    while (g.seawayHolder.children.length > 0) {
      const ch = g.seawayHolder.children[0] as THREE.Mesh | THREE.Line;
      ch.geometry?.dispose();
      if (Array.isArray(ch.material)) {
        ch.material.forEach((m) => m.dispose());
      } else {
        (ch.material as THREE.Material | undefined)?.dispose();
      }
      g.seawayHolder.remove(ch);
    }
    if (
      showSeaways &&
      (activeCorridorId !== null ||
        (selectedMa >= 55 && selectedMa <= 145) ||
        selectedPin.eraCategory === 'CRETACEOUS')
    ) {
      const resolvePinCoords = (id: string): { lat: number; lon: number } | null => {
        const w = PALEO_WORLD_PINS.find((p) => p.regionId === id);
        if (w) return getPinCoordsAtMa(w, selectedMa);
        const s = UNIFIED_GLOBE_SECTOR_PINS.find((sp) => sp.id === id);
        if (s) return sectorCoordHelper(s, selectedMa);
        return null;
      };
      const nextPulses: Array<{
        mesh: THREE.Mesh;
        curve: THREE.CatmullRomCurve3;
        phase: number;
        speed: number;
      }> = [];

      for (let li = 0; li < CRETACEOUS_SEAWAY_LINKS.length; li++) {
        const link = CRETACEOUS_SEAWAY_LINKS[li];
        const cA = resolvePinCoords(link.from);
        const cB = resolvePinCoords(link.to);
        if (!cA || !cB) continue;
        const vA = latLonToVec3(cA.lat, cA.lon, 1.0).normalize();
        const vB = latLonToVec3(cB.lat, cB.lon, 1.0).normalize();
        const angularDist = Math.acos(Math.max(-1, Math.min(1, vA.dot(vB))));
        const arcLift = 0.024 + Math.min(0.11, angularDist * 0.055);
        const pts: THREE.Vector3[] = [];
        const segs = 24;
        for (let s = 0; s <= segs; s++) {
          const t = s / segs;
          const v = vA.clone().lerp(vB, t).normalize();
          const lift = 1.016 + Math.sin(t * Math.PI) * arcLift;
          pts.push(v.multiplyScalar(lift));
        }

        const curve = new THREE.CatmullRomCurve3(pts);
        const inActiveCorridor = activeCorridorId !== null && link.corridorId === activeCorridorId;
        const activeTargetId =
          selectedPin.regionId === 'eromanga_winton' && selectedCretaceousSectorId !== 'winton_qld'
            ? selectedCretaceousSectorId
            : selectedPin.regionId;
        const touchesSelected = link.from === activeTargetId || link.to === activeTargetId;
        const isHighlighted = activeCorridorId !== null ? inActiveCorridor : touchesSelected;
        const isDimmed = activeCorridorId !== null && !inActiveCorridor;
        const arcColor = new THREE.Color(link.colorHex).getHex();

        // Bright core glowing tube
        const coreGeo = new THREE.TubeGeometry(
          curve,
          24,
          isHighlighted ? 0.0085 : isDimmed ? 0.003 : 0.0052,
          6,
          false
        );
        const coreMat = new THREE.MeshBasicMaterial({
          color: arcColor,
          transparent: true,
          opacity: isHighlighted ? 0.96 : isDimmed ? 0.16 : 0.62,
        });
        g.seawayHolder.add(new THREE.Mesh(coreGeo, coreMat));

        // Soft additive outer glow halo tube
        if (!isDimmed) {
          const glowGeo = new THREE.TubeGeometry(
            curve,
            24,
            isHighlighted ? 0.019 : 0.011,
            6,
            false
          );
          const glowMat = new THREE.MeshBasicMaterial({
            color: arcColor,
            transparent: true,
            opacity: isHighlighted ? 0.34 : 0.16,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          g.seawayHolder.add(new THREE.Mesh(glowGeo, glowMat));
        }

        // Animated light pulse traveling along highlighted bridges
        if (isHighlighted) {
          const beadGeo = new THREE.SphereGeometry(0.019, 8, 8);
          const beadMat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.95,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          const bead = new THREE.Mesh(beadGeo, beadMat);
          const phase = (li * 0.19) % 1.0;
          curve.getPointAt(phase, bead.position);
          g.seawayHolder.add(bead);
          nextPulses.push({ mesh: bead, curve, phase, speed: 0.24 });
        }
      }
      bridgePulsesRef.current = nextPulses;
    }

    // Immediate offline plate reconstruction so scrubbing feels 60fps instant
    const applyRings = (rings: LonLatRing[]) => {
      const cur = globeStateRef.current;
      if (!cur) return;
      while (cur.continentHolder.children.length > 0) {
        const ch = cur.continentHolder.children[0] as THREE.Group;
        disposeLineGroup(ch);
        cur.continentHolder.remove(ch);
      }
      const lineGroup = buildRingsLineGroup(rings, 1.006, 0x86efac, 0.92);
      cur.continentHolder.add(lineGroup);
    };

    applyRings(getOfflineReconstructedCoastlines(selectedMa));

    let cancelled = false;
    const timer = window.setTimeout(() => {
      fetchGPlatesCoastlines(selectedMa).then((res) => {
        if (cancelled) return;
        setGplatesSource(res.source);
        if (res.source === 'gplates') {
          applyRings(res.rings);
        }
      });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [selectedMa, showBorders, showContinents, showAtmosphere, showSeaways, activeCorridorId, selectedPin, selectedCretaceousSectorId, isOpen, showReferenceTab]);

  if (!isOpen) return null;

  const selectedSiteRecord = getSiteRecord(selectedPin.regionId);
  const selectedTaxaCount = getUniqueSiteTaxa(selectedSiteRecord).length;
  const isPromotedStaticSite = selectedPin.regionId in PROMOTED_SITE_ROSTERS;
  const activeCorridorSpec =
    activeCorridorId ? MISSING_LINK_CORRIDORS.find((c) => c.id === activeCorridorId) ?? null : null;
  const activeUnifiedSector =
    UNIFIED_GLOBE_SECTOR_PINS.find((s) => s.id === selectedCretaceousSectorId) ?? UNIFIED_GLOBE_SECTOR_PINS[0];

  const handleSelectPinFromList = (pin: PaleoWorldPinSpec) => {
    setSelectedPin(pin);
    if (pin.regionId === 'eromanga_winton') {
      setSelectedCretaceousSectorId('winton_qld');
    }
    setSelectedMa(pin.ma);
    const g = globeStateRef.current;
    if (g) {
      const coords = getPinCoordsAtMa(pin, pin.ma);
      g.globePivot.rotation.y = (-coords.lon - 90) * (Math.PI / 180);
      g.globePivot.rotation.x = Math.max(-1.1, Math.min(1.1, coords.lat * 0.55 * (Math.PI / 180)));
    }
  };

  const handleSelectUnifiedSector = (sec: UnifiedGlobeSectorPin) => {
    const cretWorld = PALEO_WORLD_PINS.find((p) => p.regionId === 'eromanga_winton');
    if (cretWorld) setSelectedPin(cretWorld);
    setSelectedCretaceousSectorId(sec.id);
    setSelectedMa(sec.ma);
    const g = globeStateRef.current;
    if (g) {
      g.globePivot.rotation.y = (-sec.paleoLon - 90) * (Math.PI / 180);
      g.globePivot.rotation.x = Math.max(-1.1, Math.min(1.1, sec.paleoLat * 0.55 * (Math.PI / 180)));
    }
  };

  const handleSelectCorridor = (corridor: MissingLinkCorridorSpec) => {
    if (activeCorridorId === corridor.id) {
      setActiveCorridorId(null);
      return;
    }
    setActiveCorridorId(corridor.id);
    setShowSeaways(true);
    setSelectedMa(corridor.focusMa);
    const primaryWorld = PALEO_WORLD_PINS.find((p) => p.regionId === corridor.hubs[0]);
    const primarySector = UNIFIED_GLOBE_SECTOR_PINS.find((s) => s.id === corridor.hubs[0]);
    if (primaryWorld) {
      setSelectedPin(primaryWorld);
    } else if (primarySector) {
      const cretWorld = PALEO_WORLD_PINS.find((p) => p.regionId === 'eromanga_winton');
      if (cretWorld) setSelectedPin(cretWorld);
      setSelectedCretaceousSectorId(primarySector.id);
    }
    const g = globeStateRef.current;
    if (g) {
      g.globePivot.rotation.y = (-corridor.focusLon - 90) * (Math.PI / 180);
      g.globePivot.rotation.x = Math.max(-1.1, Math.min(1.1, corridor.focusLat * 0.55 * (Math.PI / 180)));
    }
  };

  const handleSyncClimate = () => {
    onSyncClimateToWorld(climate);
    setSyncedToast(`Synced ${selectedMa === 0 ? 'Today' : `${Math.round(selectedMa)} Ma`} (${climate.tempC}°C) to World Sky & Weather`);
    window.setTimeout(() => setSyncedToast(null), 3200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5 bg-[#06080b]/84 backdrop-blur-md font-['Inter']">
      <div className="relative w-full max-w-[1280px] h-[94vh] sm:h-[92vh] bg-[#0c1014] border border-white/15 rounded-2xl flex flex-col overflow-hidden shadow-2xl">
        {/* Top Bar with Borders, Continents, Atmosphere & Reference Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-3 sm:px-5 py-3 border-b border-white/10 bg-[#121820]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 bg-[#d48b28]/18 border border-[#d48b28]/40 rounded-xl text-[#f4a261] shrink-0">
              <Globe className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-sky-300 truncate">
                PREHISTORIC EARTH · 1:1 TRUE GPS PUZZLE ATLAS · GPLATES
              </div>
              <h2 className="text-sm sm:text-lg font-bold tracking-wide text-white font-['Chakra_Petch'] truncate">
                {selectedMa <= 0.01 ? 'TODAY (0 Ma)' : `${Number(selectedMa.toFixed(1))} Ma`} · {activePeriod.name.toUpperCase()} ({activePeriod.eraGroup.toUpperCase()})
              </h2>
            </div>
          </div>

          {/* Toggles: Borders, Continents, Atmosphere, Reference */}
          <div className="flex flex-wrap items-center gap-1.5 max-w-full">
            <button
              onClick={() => setShowBorders((v) => !v)}
              className={`px-2 py-1 rounded-lg border text-[11px] font-mono font-bold transition-colors cursor-pointer ${
                showBorders
                  ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                  : 'bg-white/5 border-white/15 text-stone-400 hover:text-white'
              }`}
            >
              Borders {showBorders ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={() => setShowContinents((v) => !v)}
              className={`px-2 py-1 rounded-lg border text-[11px] font-mono font-bold transition-colors cursor-pointer ${
                showContinents
                  ? 'bg-emerald-400/20 border-emerald-400 text-emerald-200'
                  : 'bg-white/5 border-white/15 text-stone-400 hover:text-white'
              }`}
            >
              Continents {showContinents ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={() => setShowAtmosphere((v) => !v)}
              className={`px-2 py-1 rounded-lg border text-[11px] font-mono font-bold transition-colors cursor-pointer ${
                showAtmosphere
                  ? 'bg-sky-400/20 border-sky-400 text-sky-200'
                  : 'bg-white/5 border-white/15 text-stone-400 hover:text-white'
              }`}
            >
              Atmosphere {showAtmosphere ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={() => setShowSeaways((v) => !v)}
              className={`px-2 py-1 rounded-lg border text-[11px] font-mono font-bold transition-colors cursor-pointer ${
                showSeaways
                  ? 'bg-cyan-400/20 border-cyan-400 text-cyan-200'
                  : 'bg-white/5 border-white/15 text-stone-400 hover:text-white'
              }`}
            >
              Seaways {showSeaways ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={() => setShowReferenceTab((v) => !v)}
              className={`px-2 py-1 rounded-lg border text-[11px] font-mono font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                showReferenceTab
                  ? 'bg-cyan-400 text-black border-cyan-300'
                  : 'bg-white/5 border-white/15 text-cyan-200 hover:bg-white/10'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reference: Paleo-Earth.com</span>
              <span className="sm:hidden">Reference</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 text-stone-400 hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer ml-0.5"
              aria-label="Close Paleo Earth Globe"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Main Workspace: 3D Globe + Climate Gauges + Collapsible Encyclopedia Drawer */}
        <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
          {showReferenceTab ? (
            <div className="flex-1 flex flex-col bg-[#0b1018]">
              <div className="px-5 py-2.5 bg-[#101824] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <span className="text-stone-300">
                  Interactive Paleo-Earth Reference Viewer (If blocked by remote X-Frame headers, use the external tab link)
                </span>
                <div className="flex items-center gap-2">
                  <a
                    href="https://paleo-earth.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-black font-bold flex items-center gap-1.5"
                  >
                    <span>Open Paleo-Earth.com in New Tab</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    onClick={() => setShowReferenceTab(false)}
                    className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                  >
                    Return to 3D Globe
                  </button>
                </div>
              </div>
              <iframe
                src="https://paleo-earth.com/"
                title="Paleo-Earth Reference"
                sandbox="allow-scripts allow-same-origin allow-popups"
                className="flex-1 w-full bg-white border-0"
              />
            </div>
          ) : (
            <>
              {/* Center-Left: 3D Interactive Paleoglobe + Pin Overlay + Live Climate Cards */}
              <div className="flex-1 relative flex flex-col min-w-0 min-h-[260px] bg-[#060b12]">
                {/* WebGL Canvas Container */}
                <div
                  ref={canvasMountRef}
                  className="flex-1 w-full min-h-0 cursor-grab active:cursor-grabbing"
                />

                {webglError && (
                  <div
                    role="alert"
                    className="absolute inset-0 z-20 flex items-center justify-center p-4 bg-[#060b12]/94"
                  >
                    <div className="max-w-sm w-full bg-[#0e1520] border border-sky-400/45 rounded-xl p-4 text-center flex flex-col items-center gap-2.5 shadow-2xl">
                      <div className="p-2 rounded-lg bg-amber-950/90 border border-amber-400/40 text-amber-300">
                        <AlertTriangle className="w-5 h-5" />
                      </div>
                      <div className="text-sm font-bold font-['Chakra_Petch'] text-white">
                        3D Paleoglobe WebGL Unavailable
                      </div>
                      <p className="text-[11px] text-stone-300 leading-relaxed">
                        {webglError} Climate gauges ({climate.o2Pct}% O₂ · {climate.co2Ppm} ppm CO₂ · {climate.tempC}°C) and the Period Encyclopedia remain active.
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setWebglRetryTick((t) => t + 1)}
                          className="px-3 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-black text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Retry 3D Globe</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowReferenceTab(true)}
                          className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-mono cursor-pointer"
                        >
                          Open Reference Viewer
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Top-Left Live O2 / CO2 / Temp Climate Readout Cards */}
                <div className="absolute top-3 left-3 right-12 sm:right-auto flex flex-col gap-2 pointer-events-auto">
                  <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                    <div className="bg-[#0e1622]/92 border border-sky-400/35 rounded-xl px-2 sm:px-3 py-1.5 sm:py-2 min-w-0 sm:min-w-[96px]">
                      <div className="flex items-center gap-1 text-[10px] font-mono text-sky-300">
                        <Wind className="w-3 h-3" />
                        <span>O₂ %</span>
                      </div>
                      <div className="text-lg font-bold font-mono text-white tabular-nums">
                        {climate.o2Pct}%
                      </div>
                    </div>
                    <div className="bg-[#0e1622]/92 border border-amber-400/35 rounded-xl px-2 sm:px-3 py-1.5 sm:py-2 min-w-0 sm:min-w-[96px]">
                      <div className="flex items-center gap-1 text-[10px] font-mono text-amber-300">
                        <Flame className="w-3 h-3" />
                        <span>CO₂ ppm</span>
                      </div>
                      <div className="text-sm sm:text-lg font-bold font-mono text-white tabular-nums">
                        {climate.co2Ppm}
                      </div>
                    </div>
                    <div className="bg-[#0e1622]/92 border border-rose-400/35 rounded-xl px-2 sm:px-3 py-1.5 sm:py-2 min-w-0 sm:min-w-[96px]">
                      <div className="flex items-center gap-1 text-[10px] font-mono text-rose-300">
                        <Thermometer className="w-3 h-3" />
                        <span>Temp °C</span>
                      </div>
                      <div className="text-lg font-bold font-mono text-white tabular-nums">
                        {climate.tempC}°C
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={handleSyncClimate}
                      className="px-3 py-1.5 rounded-lg bg-sky-400/20 hover:bg-sky-400/35 border border-sky-400/60 text-sky-100 text-[11px] font-mono font-bold cursor-pointer transition-colors"
                    >
                      Sync Era Climate &amp; Temp to World
                    </button>
                    <span className="text-[10px] font-mono px-2 py-1 rounded bg-black/70 border border-white/10 text-stone-300">
                      {gplatesSource === 'gplates' ? 'GPlates PALEOMAP Live' : 'Plate Drift Reconstruction'}
                    </span>
                  </div>

                  {syncedToast && (
                    <div className="bg-emerald-950/95 border border-emerald-400/70 text-emerald-200 px-3 py-1.5 rounded-lg text-[11px] font-mono font-semibold">
                      {syncedToast}
                    </div>
                  )}
                </div>

                {/* Bottom-Left Selected Globe Pin Gate Card */}
                <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-end justify-between gap-3 pointer-events-none">
                  <div className="bg-[#0d141e]/94 border border-cyan-400/45 rounded-xl p-3.5 max-w-md pointer-events-auto shadow-2xl">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                      <span
                        style={{
                          color:
                            selectedPin.regionId === 'eromanga_winton'
                              ? activeUnifiedSector.accentHex
                              : selectedPin.accentHex,
                        }}
                        className="font-bold uppercase"
                      >
                        {selectedPin.regionId === 'eromanga_winton'
                          ? `${activeUnifiedSector.continentLabel.toUpperCase()} · ${activeUnifiedSector.ageLabel}`
                          : `${selectedPin.ageLabel} · ${selectedPin.eraCategory}`}
                      </span>
                      <span className="text-stone-400 shrink-0">
                        {selectedSiteRecord.completenessTier.toUpperCase()} · {selectedTaxaCount} Taxa
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between gap-2 mt-0.5">
                      <div className="text-base font-bold font-['Chakra_Petch'] text-white">
                        {selectedPin.regionId === 'eromanga_winton'
                          ? activeUnifiedSector.name
                          : selectedPin.name}
                      </div>
                      <span className="text-[10px] font-mono text-stone-400 shrink-0">
                        {selectedPin.regionId === 'eromanga_winton'
                          ? `GPS ${activeUnifiedSector.modernLat.toFixed(2)}°, ${activeUnifiedSector.modernLon.toFixed(2)}°`
                          : `${selectedPin.paleoLat.toFixed(1)}°, ${selectedPin.paleoLon.toFixed(1)}°`}
                      </span>
                    </div>
                    <div className="text-[11px] text-stone-300 mt-0.5 leading-snug">
                      {selectedPin.regionId === 'eromanga_winton'
                        ? activeUnifiedSector.highlightSpecies
                        : selectedPin.highlightSpecies}
                    </div>
                    {isPromotedStaticSite && (
                      <div className="text-[10px] font-mono text-emerald-300/95 mt-1 leading-snug">
                        Verified Static Roster ({selectedSiteRecord.stratigraphicHorizons[0]?.unitName})
                        {selectedSiteRecord.stratigraphicHorizons[0]?.exclusionNotes
                          ? ` · ${selectedSiteRecord.stratigraphicHorizons[0].exclusionNotes}`
                          : ''}
                      </div>
                    )}
                    {selectedPin.regionId === 'eromanga_winton' && (
                      <div className="mt-2 pt-2 border-t border-white/10">
                        <div className="text-[9.5px] font-mono uppercase tracking-wider text-cyan-300 mb-1">
                          Prehistoric Earth · 1:1 GPS Puzzle Sectors ({UNIFIED_GLOBE_SECTOR_PINS.length})
                        </div>
                        <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto paleo-scrollbar">
                          {UNIFIED_GLOBE_SECTOR_PINS.map((sec) => {
                            const activeSec = sec.id === activeUnifiedSector.id;
                            return (
                              <button
                                key={sec.id}
                                onClick={() => handleSelectUnifiedSector(sec)}
                                className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono border cursor-pointer transition-colors ${
                                  activeSec
                                    ? 'text-black font-bold'
                                    : 'bg-white/5 border-white/15 text-stone-300 hover:bg-white/10'
                                }`}
                                style={
                                  activeSec
                                    ? { backgroundColor: sec.accentHex, borderColor: sec.accentHex }
                                    : undefined
                                }
                              >
                                {sec.shortName}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    {activeCorridorSpec && (
                      <div className="mt-1.5 px-2 py-1.5 rounded-lg bg-sky-950/75 border border-sky-400/40 text-[10px] font-mono text-sky-100 leading-snug">
                        <span className="font-bold" style={{ color: activeCorridorSpec.colorHex }}>
                          {activeCorridorSpec.name}:
                        </span>{' '}
                        {activeCorridorSpec.summary}
                      </div>
                    )}
                    {(() => {
                      const targetId =
                        selectedPin.regionId === 'eromanga_winton' && selectedCretaceousSectorId !== 'winton_qld'
                          ? selectedCretaceousSectorId
                          : selectedPin.regionId;
                      const adjLinks = CRETACEOUS_SEAWAY_LINKS.filter(
                        (l) => l.from === targetId || l.to === targetId
                      );
                      if (adjLinks.length === 0) return null;
                      return (
                        <div className="mt-2 pt-2 border-t border-white/10">
                          <div className="text-[9.5px] font-mono uppercase tracking-wider text-cyan-300 mb-1">
                            Connected Continental Bridges
                          </div>
                          <div className="flex flex-wrap gap-1 max-h-16 overflow-y-auto paleo-scrollbar">
                            {adjLinks.map((lnk, idx) => {
                              const otherId = lnk.from === targetId ? lnk.to : lnk.from;
                              const otherWorld = PALEO_WORLD_PINS.find((p) => p.regionId === otherId);
                              const otherSec = UNIFIED_GLOBE_SECTOR_PINS.find((s) => s.id === otherId);
                              if (!otherWorld && !otherSec) return null;
                              const labelName = otherSec ? otherSec.shortName : otherWorld!.shortName;
                              return (
                                <button
                                  key={`${lnk.from}-${lnk.to}-${idx}`}
                                  onClick={() => {
                                    setActiveCorridorId(lnk.corridorId);
                                    if (otherSec) handleSelectUnifiedSector(otherSec);
                                    else if (otherWorld) handleSelectPinFromList(otherWorld);
                                  }}
                                  className="px-1.5 py-0.5 rounded bg-cyan-950/75 hover:bg-cyan-400/25 border border-cyan-400/35 text-[9.5px] font-mono text-cyan-100 cursor-pointer transition-colors"
                                  title={`${lnk.corridor} -> ${labelName}`}
                                >
                                  {lnk.corridor}: {labelName}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}
                    <div className="mt-2.5 flex items-center gap-2">
                      <button
                        onClick={() => {
                          onClose();
                          if (selectedPin.regionId === 'eromanga_winton') {
                            onWarpToWorld('eromanga_winton', activeUnifiedSector.worldX, activeUnifiedSector.worldZ);
                          } else {
                            onWarpToWorld(selectedPin.regionId);
                          }
                        }}
                        className="px-3.5 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-black font-['Chakra_Petch'] font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>STEP THROUGH PREHISTORIC GATE</span>
                      </button>
                    </div>
                  </div>

                  {/* Quick Site & Continental Bridges Selector */}
                  <div className="bg-[#0d141e]/92 border border-white/15 rounded-xl p-2 max-w-md pointer-events-auto hidden md:flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2 px-1">
                      <div className="text-[9.5px] font-mono uppercase tracking-wider text-stone-300 flex items-center gap-1">
                        <Compass className="w-3 h-3 text-sky-300" />
                        <span>
                          {pickerMode === 'sites'
                            ? `Playable Worlds (${PALEO_WORLD_PINS.length})`
                            : 'Continental Corridors'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => setPickerMode('sites')}
                          className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono cursor-pointer transition-colors ${
                            pickerMode === 'sites'
                              ? 'bg-sky-400 text-black font-bold'
                              : 'bg-white/5 text-stone-300 hover:bg-white/15'
                          }`}
                        >
                          Worlds ({PALEO_WORLD_PINS.length})
                        </button>
                        <button
                          onClick={() => setPickerMode('corridors')}
                          className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono cursor-pointer transition-colors ${
                            pickerMode === 'corridors'
                              ? 'bg-cyan-400 text-black font-bold'
                              : 'bg-white/5 text-stone-300 hover:bg-white/15'
                          }`}
                        >
                          {MISSING_LINK_CORRIDORS.length} Corridors
                        </button>
                      </div>
                    </div>

                    {pickerMode === 'sites' ? (
                      <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto paleo-scrollbar">
                        {PALEO_WORLD_PINS.map((pin) => {
                          const sel = pin.regionId === selectedPin.regionId;
                          return (
                            <button
                              key={pin.regionId}
                              onClick={() => handleSelectPinFromList(pin)}
                              className={`px-2 py-0.5 rounded text-[10px] font-mono border transition-colors cursor-pointer ${
                                sel
                                  ? 'font-bold text-black'
                                  : 'bg-white/5 border-white/10 text-stone-300 hover:bg-white/10'
                              }`}
                              style={
                                sel
                                  ? { backgroundColor: pin.accentHex, borderColor: pin.accentHex }
                                  : undefined
                              }
                            >
                              {pin.shortName}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-1">
                        {MISSING_LINK_CORRIDORS.map((corridor) => {
                          const active = activeCorridorId === corridor.id;
                          return (
                            <button
                              key={corridor.id}
                              onClick={() => handleSelectCorridor(corridor)}
                              className={`px-2 py-1 rounded text-left text-[10px] font-mono border transition-colors cursor-pointer ${
                                active
                                  ? 'text-black font-bold'
                                  : 'bg-white/5 border-white/10 text-stone-200 hover:bg-white/12'
                              }`}
                              style={
                                active
                                  ? { backgroundColor: corridor.colorHex, borderColor: corridor.colorHex }
                                  : { borderLeftColor: corridor.colorHex, borderLeftWidth: 3 }
                              }
                            >
                              <div className="truncate">{corridor.shortLabel}</div>
                              <div className={`text-[9px] ${active ? 'text-black/75' : 'text-stone-400'}`}>
                                {corridor.ageWindow}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Collapse/Expand Encyclopedia Drawer Button */}
                <button
                  onClick={() => setDrawerOpen((v) => !v)}
                  title={drawerOpen ? 'Collapse Encyclopedia Drawer' : 'Expand Period Encyclopedia'}
                  className="absolute top-4 right-4 p-2 rounded-lg bg-[#0e1622]/92 border border-white/15 text-stone-200 hover:text-white cursor-pointer"
                >
                  {drawerOpen ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                </button>
              </div>

              {/* Right Collapsible Period Encyclopedia Drawer + TTS Voice Narrator */}
              {drawerOpen && (
                <div className="w-full md:w-80 lg:w-96 max-h-[42%] md:max-h-none border-t md:border-t-0 md:border-l border-white/12 bg-[#0d131c] flex flex-col min-h-0">
                  <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-sm shrink-0"
                        style={{ backgroundColor: activePeriod.color }}
                      />
                      <div>
                        <div className="text-sm font-bold font-['Chakra_Petch'] text-white">
                          {activePeriod.name} Period
                        </div>
                        <div className="text-[10px] font-mono text-stone-400">
                          {activePeriod.startMa} – {activePeriod.endMa} Ma · {activePeriod.eraGroup}
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={toggleSpeech}
                      className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-mono font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                        isSpeaking
                          ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                          : 'bg-sky-500/15 border-sky-400/50 text-sky-200 hover:bg-sky-500/25'
                      }`}
                    >
                      {isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                      <span>{isSpeaking ? 'Stop TTS' : 'Narrate'}</span>
                    </button>
                  </div>

                  {/* Encyclopedia Tabs */}
                  <div className="grid grid-cols-5 border-b border-white/10 bg-[#090e15]">
                    {(['overview', 'climate', 'geography', 'flora', 'fauna'] as EncyclopediaTab[]).map((t) => (
                      <button
                        key={t}
                        onClick={() => setEncycTab(t)}
                        className={`py-2 text-[10px] font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                          encycTab === t
                            ? 'text-sky-300 border-b-2 border-sky-400 font-bold bg-white/5'
                            : 'text-stone-400 hover:text-white'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>

                  <div className="flex-1 overflow-y-auto paleo-scrollbar p-4 flex flex-col gap-3 text-xs leading-relaxed text-stone-200">
                    <p>{activePeriod[encycTab]}</p>

                    <div className="mt-2 pt-3 border-t border-white/10 flex flex-col gap-1.5">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-300 flex items-center justify-between gap-1.5">
                        <span className="flex items-center gap-1.5">
                          <Compass className="w-3.5 h-3.5 text-cyan-300" />
                          <span>{MISSING_LINK_CORRIDORS.length} Missing-Link Corridors</span>
                        </span>
                        {activeCorridorId && (
                          <button
                            onClick={() => setActiveCorridorId(null)}
                            className="text-[9.5px] text-stone-400 hover:text-white underline cursor-pointer"
                          >
                            Show All
                          </button>
                        )}
                      </div>
                      {MISSING_LINK_CORRIDORS.map((corridor) => {
                        const isActive = activeCorridorId === corridor.id;
                        return (
                          <button
                            key={corridor.id}
                            onClick={() => handleSelectCorridor(corridor)}
                            className={`p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                              isActive
                                ? 'bg-cyan-950/60 border-cyan-400/75 text-white'
                                : 'bg-[#121924] border-white/10 text-stone-300 hover:border-cyan-400/45'
                            }`}
                          >
                            <div
                              className="text-[10.5px] font-mono font-bold leading-snug"
                              style={{ color: corridor.colorHex }}
                            >
                              {corridor.name}
                            </div>
                            <div className="text-[10px] text-stone-400 mt-0.5 leading-snug">
                              {corridor.summary}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-2 pt-3 border-t border-white/10 flex flex-col gap-2">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-stone-400 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-amber-300" />
                        <span>Major Phanerozoic Mass Extinctions</span>
                      </div>
                      {MASS_EXTINCTIONS.map((mx) => (
                        <button
                          key={mx.id}
                          onClick={() => setSelectedMa(mx.ma)}
                          className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                            Math.abs(selectedMa - mx.ma) <= 2
                              ? 'bg-rose-950/50 border-rose-400/70 text-rose-100'
                              : 'bg-[#121924] border-white/10 text-stone-300 hover:border-rose-400/40'
                          }`}
                        >
                          <div className="text-[11px] font-mono font-bold text-rose-300">{mx.label}</div>
                          <div className="text-[10.5px] text-stone-400 mt-0.5 leading-snug">{mx.summary}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Bottom 540 Ma Geologic Time Scale (GTS) Ribbon */}
        <div className="px-3 sm:px-5 py-2.5 sm:py-3 border-t border-white/12 bg-[#0c1118] flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-stone-400">
            <span className="shrink-0">540 Ma (Cambrian)</span>
            <div className="flex items-center gap-1.5 overflow-x-auto paleo-scrollbar max-w-full">
              {MASS_EXTINCTIONS.slice()
                .reverse()
                .map((mx) => (
                  <button
                    key={mx.id}
                    onClick={() => setSelectedMa(mx.ma)}
                    className="px-1.5 py-0.5 rounded bg-rose-950/70 hover:bg-rose-900/70 border border-rose-500/40 text-rose-200 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    ★ {mx.shortLabel}
                  </button>
                ))}
            </div>
            <span className="shrink-0">270 Ma · Today (0 Ma)</span>
          </div>

          {/* Clickable GTS Period Ribbon (Cambrian € -> Quaternary Q) */}
          <div className="flex items-stretch gap-1 h-8 overflow-x-auto paleo-scrollbar">
            {GTS_PERIODS.slice()
              .reverse()
              .map((p) => {
                const span = Math.max(8, p.startMa - p.endMa);
                const isActive = activePeriod.code === p.code;
                return (
                  <button
                    key={p.code}
                    onClick={() => setSelectedMa(p.midMa)}
                    style={{
                      flexGrow: span,
                      backgroundColor: p.color,
                      opacity: isActive ? 1 : 0.72,
                    }}
                    title={`${p.name} (${p.startMa}–${p.endMa} Ma)`}
                    className={`rounded-md text-black font-mono font-extrabold text-xs flex items-center justify-center transition-all cursor-pointer ${
                      isActive ? 'ring-2 ring-white scale-[1.03]' : 'hover:opacity-95'
                    }`}
                  >
                    {p.code}
                  </button>
                );
              })}
          </div>

          {/* Continuous 540 Ma -> Today Time Scrubber */}
          <input
            type="range"
            min={0}
            max={540}
            step={1}
            value={Math.round(540 - selectedMa)}
            onChange={(e) => setSelectedMa(540 - Number(e.target.value))}
            className="w-full accent-sky-400 cursor-pointer h-1.5"
          />
        </div>
      </div>
    </div>
  );
};
