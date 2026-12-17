/**
 * SpecimenMiniCanvas.tsx
 * Interactive 3D Blockbench turntable viewer for unlocked Field-Camp Museum Specimens
 * inside the [G] Compendium Showcase Shelf. Strictly zero undefined material maps.
 */

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { MuseumSpecimenVisualKind } from '../data/museumSpecimens';

interface SpecimenMiniCanvasProps {
  visualKind: MuseumSpecimenVisualKind;
  locked?: boolean;
}

function buildSpecimenMesh(visualKind: MuseumSpecimenVisualKind, locked: boolean): THREE.Group {
  const root = new THREE.Group();

  const rockMat = new THREE.MeshStandardMaterial({
    color: locked ? 0x262930 : 0x7b6a56,
    roughness: 0.9,
    metalness: 0.04,
  });
  const boneMat = new THREE.MeshStandardMaterial({
    color: locked ? 0x3b4048 : 0xe4d5b7,
    roughness: 0.58,
    metalness: 0.06,
  });

  // Museum brass & walnut display plinth
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.16, 1.5),
    new THREE.MeshStandardMaterial({ color: 0x2b2018, roughness: 0.65, metalness: 0.15 })
  );
  plinth.position.y = -0.58;
  plinth.receiveShadow = true;
  root.add(plinth);

  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.09, 0.04),
    new THREE.MeshStandardMaterial({ color: locked ? 0x4b5563 : 0xd4a03a, roughness: 0.35, metalness: 0.72 })
  );
  plaque.position.set(0, -0.57, 0.76);
  root.add(plaque);

  if (visualKind === 'opal_ammonite') {
    // Iridescent opalized ammonite coil
    const opalMat = new THREE.MeshStandardMaterial({
      color: locked ? 0x3f4754 : 0x38bdf8,
      emissive: locked ? 0x000000 : 0x0e4d6c,
      emissiveIntensity: locked ? 0 : 0.45,
      roughness: 0.18,
      metalness: 0.35,
    });
    const flashMat = new THREE.MeshStandardMaterial({
      color: locked ? 0x333a45 : 0x34d399,
      emissive: locked ? 0x000000 : 0x115e59,
      emissiveIntensity: locked ? 0 : 0.4,
      roughness: 0.16,
      metalness: 0.38,
    });
    const coil = new THREE.Group();
    for (let i = 0; i < 20; i++) {
      const a = i * 0.42;
      const r = 0.12 + i * 0.032;
      const s = 0.09 + i * 0.015;
      const seg = new THREE.Mesh(new THREE.BoxGeometry(s * 1.1, s * 1.1, s * 0.85), i % 3 === 0 ? flashMat : opalMat);
      seg.position.set(Math.cos(a) * r, Math.sin(a) * r + 0.08, 0);
      seg.rotation.z = a;
      seg.castShadow = true;
      coil.add(seg);
    }
    coil.rotation.x = -0.18;
    root.add(coil);
  } else if (visualKind === 'ediacaran_cast') {
    // Quartzite slab with quilted Dickinsonia impression
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.24, 1.25),
      new THREE.MeshStandardMaterial({ color: locked ? 0x2a2d33 : 0x9c6e49, roughness: 0.86, metalness: 0.05 })
    );
    slab.position.y = -0.34;
    slab.castShadow = true;
    root.add(slab);

    const quiltMat = new THREE.MeshStandardMaterial({
      color: locked ? 0x3f4550 : 0xd8a878,
      roughness: 0.62,
      metalness: 0.05,
    });
    for (let i = -5; i <= 5; i++) {
      const t = i / 5.5;
      const width = Math.max(0.22, Math.sqrt(Math.max(0, 1 - t * t)) * 0.88);
      const lobe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, width), quiltMat);
      lobe.position.set(i * 0.125, -0.19, 0);
      lobe.castShadow = true;
      root.add(lobe);
    }
  } else if (visualKind === 'triassic_skull') {
    // Parabolic flat Paracyclotosaurus skull on ironstone cradle
    const skullMat = new THREE.MeshStandardMaterial({
      color: locked ? 0x3b4048 : 0xc5a880,
      roughness: 0.62,
      metalness: 0.08,
    });
    const cranium = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.22, 0.96), skullMat);
    cranium.position.set(0, -0.16, 0);
    cranium.castShadow = true;
    root.add(cranium);

    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.18, 0.66), skullMat);
    snout.position.set(0.55, -0.18, 0);
    snout.castShadow = true;
    root.add(snout);

    const eyeSocketMat = new THREE.MeshStandardMaterial({ color: 0x161412, roughness: 0.9 });
    for (const side of [-1, 1]) {
      const orbit = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.18), eyeSocketMat);
      orbit.position.set(0.08, -0.06, side * 0.24);
      root.add(orbit);
    }
  } else if (visualKind === 'jurassic_fish_shale') {
    // Pale cream volcanic-ash Talbragar shale with dark fossil fish & conifer frond
    const shale = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.2, 1.2),
      new THREE.MeshStandardMaterial({ color: locked ? 0x2d3138 : 0xe5d8ba, roughness: 0.78, metalness: 0.03 })
    );
    shale.position.y = -0.34;
    shale.castShadow = true;
    root.add(shale);

    const fishMat = new THREE.MeshStandardMaterial({
      color: locked ? 0x444b54 : 0x5c3c24,
      roughness: 0.55,
      metalness: 0.1,
    });
    for (let f = 0; f < 3; f++) {
      const fx = -0.42 + f * 0.44;
      const fz = (f - 1) * 0.24;
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.14), fishMat);
      body.position.set(fx, -0.22, fz);
      body.rotation.y = f * 0.22 - 0.15;
      root.add(body);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.22), fishMat);
      tail.position.set(fx - 0.24, -0.22, fz);
      root.add(tail);
    }
  } else if (visualKind === 'kpg_iridium_core') {
    // Stratigraphic cylinder showing coal, golden ejecta spherules, and rust-grey Iridium clay
    const coal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.34, 16),
      new THREE.MeshStandardMaterial({ color: locked ? 0x1f2228 : 0x201d1b, roughness: 0.92 })
    );
    coal.position.y = -0.32;
    root.add(coal);

    const iridiumClay = new THREE.Mesh(
      new THREE.CylinderGeometry(0.47, 0.47, 0.16, 16),
      new THREE.MeshStandardMaterial({
        color: locked ? 0x3c414a : 0xb45309,
        emissive: locked ? 0x000000 : 0x7c2d12,
        emissiveIntensity: locked ? 0 : 0.35,
        roughness: 0.55,
        metalness: 0.28,
      })
    );
    iridiumClay.position.y = -0.07;
    root.add(iridiumClay);

    const paleoceneCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.34, 16),
      new THREE.MeshStandardMaterial({ color: locked ? 0x2e3239 : 0x8f826f, roughness: 0.85 })
    );
    paleoceneCap.position.y = 0.18;
    root.add(paleoceneCap);

    // Golden ejecta spherule grains studded along the boundary band
    const spheruleMat = new THREE.MeshStandardMaterial({
      color: locked ? 0x4b5563 : 0xfbbf24,
      emissive: locked ? 0x000000 : 0xb45309,
      emissiveIntensity: locked ? 0 : 0.5,
      roughness: 0.25,
      metalness: 0.6,
    });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const bead = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), spheruleMat);
      bead.position.set(Math.cos(a) * 0.47, -0.07, Math.sin(a) * 0.47);
      root.add(bead);
    }
  } else {
    // Articulated Bonebed / Marsupial / Diprotodon fossil slab
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.26, 1.25), rockMat);
    slab.position.y = -0.34;
    slab.castShadow = true;
    root.add(slab);

    // Articulated vertebrae & ribs protruding from matrix
    for (let v = -3; v <= 3; v++) {
      const vert = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.18), boneMat);
      vert.position.set(v * 0.21, -0.14, Math.sin(v * 0.45) * 0.14);
      vert.castShadow = true;
      root.add(vert);

      if (v >= -2 && v <= 2) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.62), boneMat);
        rib.position.set(v * 0.21, -0.17, 0.26);
        rib.rotation.y = 0.28;
        rib.castShadow = true;
        root.add(rib);
      }
    }
  }

  return root;
}

export const SpecimenMiniCanvas: React.FC<SpecimenMiniCanvasProps> = ({ visualKind, locked = false }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const width = el.clientWidth || 220;
    const height = el.clientHeight || 150;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(locked ? 0x111318 : 0x161411);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 30);
    camera.position.set(0, 1.05, 2.75);
    camera.lookAt(0, -0.18, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    el.appendChild(renderer.domElement);

    const hemi = new THREE.HemisphereLight(0xfef3c7, 0x2c241d, 0.85);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff1d0, 1.75);
    key.position.set(3, 5, 3);
    key.castShadow = true;
    key.shadow.mapSize.set(512, 512);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x7dd3fc, 0.65);
    rim.position.set(-3, 2, -2);
    scene.add(rim);

    const specimen = buildSpecimenMesh(visualKind, locked);
    scene.add(specimen);

    let dragging = false;
    let lastX = 0;
    let rotY = 0.4;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      rotY += (e.clientX - lastX) * 0.014;
      lastX = e.clientX;
    };
    const onUp = () => {
      dragging = false;
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (!dragging) rotY += 0.008;
      specimen.rotation.y = rotY;
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      renderer.dispose();
      if (dom.parentNode === el) el.removeChild(dom);
    };
  }, [visualKind, locked]);

  return (
    <div
      ref={containerRef}
      className="w-full h-36 rounded-lg overflow-hidden border border-white/10 cursor-grab active:cursor-grabbing bg-[#141210]"
      title="Drag to inspect 3D specimen"
    />
  );
};
