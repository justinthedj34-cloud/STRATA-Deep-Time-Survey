import * as THREE from 'three';
import { AssetCache } from './AssetCache';
import { FoliageWindShader } from './FoliageWindShader';

interface ColoredCuboidPart {
  geo: THREE.BufferGeometry;
  color: THREE.Color;
  isLeaf?: boolean;
}

export type HoodooVariant = 'sentinel' | 'twin' | 'stub';

/**
 * BlockbenchFloraFactory.ts
 * 100% STRICT Blockbench Flora, Trees, Boulders & Monumental Drumheller Hoodoos:
 * Built EXCLUSIVELY from THREE.BoxGeometry cuboids + crossed alpha-cutout THREE.PlaneGeometry
 * cards with crisp THREE.NearestFilter pixel-art PBR textures.
 * ZERO SphereGeometry, ZERO CapsuleGeometry, ZERO CylinderGeometry, ZERO ConeGeometry,
 * ZERO DodecahedronGeometry, ZERO LatheGeometry anywhere!
 */
export class BlockbenchFloraFactory {
  private static initialized = false;

  public static sagebrushGeo: THREE.BufferGeometry = null!;
  public static juniperGeo: THREE.BufferGeometry = null!;
  public static cactusGeo: THREE.BufferGeometry = null!;
  public static grassCardGeo: THREE.BufferGeometry = null!;
  public static cattailCardGeo: THREE.BufferGeometry = null!;
  public static whiteSpruceGeo: THREE.BufferGeometry = null!;
  public static aspenGeo: THREE.BufferGeometry = null!;
  public static cottonwoodGeo: THREE.BufferGeometry = null!;
  public static willowGeo: THREE.BufferGeometry = null!;

  // 3 Distinct Monumental Drumheller Hoodoo Archetypes (4.5m – 9.0m tall, -1.8m flared talus embed)
  public static hoodooSentinelGeo: THREE.BufferGeometry = null!;
  public static hoodooTwinGeo: THREE.BufferGeometry = null!;
  public static hoodooStubGeo: THREE.BufferGeometry = null!;
  public static hoodooGeo: THREE.BufferGeometry = null!; // alias -> hoodooSentinelGeo

  public static boulderGeo: THREE.BufferGeometry = null!;

  public static foliageCuboidMat: THREE.MeshStandardMaterial = null!;
  public static grassCardMat: THREE.MeshStandardMaterial = null!;
  public static cattailCardMat: THREE.MeshStandardMaterial = null!;
  public static strataRockMat: THREE.MeshStandardMaterial = null!;

  private static textures: THREE.Texture[] = [];

  private static makeRng(seed: number): () => number {
    let s = seed | 0;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  private static addBoxPart(
    parts: ColoredCuboidPart[],
    w: number,
    h: number,
    d: number,
    pos: [number, number, number],
    rot: [number, number, number],
    color: THREE.Color,
    uvTilesPerMeter = 0,
    isLeaf = false
  ) {
    const geo = new THREE.BoxGeometry(w, h, d);

    // Tile pixel-art UVs proportionally to cuboid dimensions (repeat.y proportional to trunk height!)
    // so tall tree trunks and wide root collars show crisp square pixels instead of stretched planks.
    if (uvTilesPerMeter > 0) {
      const uvAttr = geo.attributes.uv;
      const normAttr = geo.attributes.normal;
      for (let i = 0; i < uvAttr.count; i++) {
        const ax = Math.abs(normAttr.getX(i));
        const ay = Math.abs(normAttr.getY(i));
        const u = uvAttr.getX(i);
        const v = uvAttr.getY(i);
        if (ax > 0.5) {
          // +X / -X side faces: width = d, height = h
          uvAttr.setXY(i, u * Math.max(0.5, d * uvTilesPerMeter), v * Math.max(0.5, h * uvTilesPerMeter));
        } else if (ay > 0.5) {
          // +Y / -Y top/bottom faces: width = w, depth = d
          uvAttr.setXY(i, u * Math.max(0.5, w * uvTilesPerMeter), v * Math.max(0.5, d * uvTilesPerMeter));
        } else {
          // +Z / -Z front/back faces: width = w, height = h
          uvAttr.setXY(i, u * Math.max(0.5, w * uvTilesPerMeter), v * Math.max(0.5, h * uvTilesPerMeter));
        }
      }
      uvAttr.needsUpdate = true;
    }

    const mat4 = new THREE.Matrix4().compose(
      new THREE.Vector3(pos[0], pos[1], pos[2]),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])),
      new THREE.Vector3(1, 1, 1)
    );
    geo.applyMatrix4(mat4);
    parts.push({ geo, color, isLeaf });
  }

  /**
   * Merge colored cuboid parts and encode per-vertex aWindData = vec2(leafWeight, bendScale).
   * When `worldStrataUV = true`, projects horizontal level UVs from (x, y, z) so sedimentary rock
   * strata bands and bump seams run seamlessly horizontal at uniform pixel density across every tier.
   */
  private static mergeColoredParts(
    parts: ColoredCuboidPart[],
    preserveExactUV = false,
    worldStrataUV = false,
    bendScale = 0
  ): THREE.BufferGeometry {
    const nonIndexed = parts.map((p) => ({
      geo: p.geo.index ? p.geo.toNonIndexed() : p.geo,
      color: p.color,
      isLeaf: !!p.isLeaf,
    }));

    let totalVerts = 0;
    nonIndexed.forEach((p) => {
      totalVerts += p.geo.attributes.position.count;
    });

    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    const uvs = new Float32Array(totalVerts * 2);
    const colors = new Float32Array(totalVerts * 3);
    const windData = new Float32Array(totalVerts * 2);

    let offset = 0;
    for (const part of nonIndexed) {
      const posAttr = part.geo.attributes.position;
      if (!part.geo.attributes.normal) part.geo.computeVertexNormals();
      const normAttr = part.geo.attributes.normal;
      const uvAttr = part.geo.attributes.uv;
      const count = posAttr.count;
      const leafWeight = part.isLeaf ? 1.0 : 0.0;

      for (let i = 0; i < count; i++) {
        const i3 = (offset + i) * 3;
        const i2 = (offset + i) * 2;
        const px = posAttr.getX(i);
        const py = posAttr.getY(i);
        const pz = posAttr.getZ(i);
        const nx = normAttr.getX(i);
        const ny = normAttr.getY(i);
        const nz = normAttr.getZ(i);

        positions[i3] = px;
        positions[i3 + 1] = py;
        positions[i3 + 2] = pz;

        normals[i3] = nx;
        normals[i3 + 1] = ny;
        normals[i3 + 2] = nz;

        if (worldStrataUV) {
          // Triplanar-style crisp horizontal strata UV projection
          const ax = Math.abs(nx);
          const ay = Math.abs(ny);
          const az = Math.abs(nz);
          if (ay >= ax && ay >= az) {
            uvs[i2] = px * 0.38;
            uvs[i2 + 1] = pz * 0.38;
          } else if (ax >= az) {
            uvs[i2] = pz * 0.38;
            uvs[i2 + 1] = py * 0.42;
          } else {
            uvs[i2] = px * 0.38;
            uvs[i2 + 1] = py * 0.42;
          }
        } else if (uvAttr) {
          uvs[i2] = uvAttr.getX(i);
          uvs[i2 + 1] = uvAttr.getY(i);
        }

        // Subtle sunlit vertical AO gradient (richer grounded shadow at base, brighter crown)
        const yTint = preserveExactUV
          ? 1.0
          : worldStrataUV
            ? 0.90 + Math.min(0.16, Math.max(-0.08, py * 0.02))
            : 0.86 + Math.min(0.24, Math.max(-0.08, py * 0.032));
        colors[i3] = Math.min(1, part.color.r * yTint);
        colors[i3 + 1] = Math.min(1, part.color.g * yTint);
        colors[i3 + 2] = Math.min(1, part.color.b * yTint);

        windData[i2] = leafWeight;
        windData[i2 + 1] = bendScale;
      }
      offset += count;
      part.geo.dispose();
    }

    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    if (bendScale > 0) {
      merged.setAttribute('aWindData', new THREE.BufferAttribute(windData, 2));
    }
    return merged;
  }

  public static init() {
    if (this.initialized) return;
    this.initialized = true;

    // 1. BADLANDS SAGEBRUSH — Woody angled stem cuboids + crisp stepped cuboid silvery-sage leaf clusters
    {
      const parts: ColoredCuboidPart[] = [];
      const bark = new THREE.Color(0x5b4938);
      const sageDark = new THREE.Color(0x5d725b);
      const sageMid = new THREE.Color(0x788e74);
      const sageLight = new THREE.Color(0x93a88d);

      this.addBoxPart(parts, 0.14, 0.36, 0.14, [0, 0.06, 0], [0, 0.3, 0], bark);

      for (let b = 0; b < 5; b++) {
        const ang = (b / 5) * Math.PI * 2 + 0.25;
        const dx = Math.cos(ang);
        const dz = Math.sin(ang);
        this.addBoxPart(parts, 0.08, 0.56, 0.08, [dx * 0.16, 0.30, dz * 0.16], [dz * 0.45, ang, -dx * 0.45], bark, 0, false);

        const dist = 0.28 + (b % 2) * 0.12;
        const h = 0.48 + (b % 3) * 0.1;
        this.addBoxPart(parts, 0.42, 0.26, 0.38, [dx * dist, h, dz * dist], [0.1, ang + 0.3, -0.08], b % 2 === 0 ? sageDark : sageMid, 0, true);
        this.addBoxPart(parts, 0.28, 0.20, 0.28, [dx * (dist + 0.1), h + 0.16, dz * (dist + 0.1)], [-0.08, ang + 0.8, 0.1], sageLight, 0, true);
      }
      this.addBoxPart(parts, 0.44, 0.28, 0.44, [0, 0.62, 0], [0, 0.5, 0], sageMid, 0, true);
      this.addBoxPart(parts, 0.28, 0.18, 0.28, [0.04, 0.78, -0.03], [0, 1.1, 0], sageLight, 0, true);
      this.sagebrushGeo = this.mergeColoredParts(parts, false, false, 3.1);
    }

    // 2. CREEPING JUNIPER — Flat stepped evergreen branch & needle mat cuboids hugged to ground
    {
      const parts: ColoredCuboidPart[] = [];
      const bark = new THREE.Color(0x4b3828);
      const junDark = new THREE.Color(0x274933);
      const junMid = new THREE.Color(0x366043);
      const junTip = new THREE.Color(0x487654);

      this.addBoxPart(parts, 0.22, 0.20, 0.22, [0, 0.02, 0], [0, 0.4, 0], bark, 0, false);
      for (let b = 0; b < 6; b++) {
        const ang = (b / 6) * Math.PI * 2;
        const dx = Math.cos(ang);
        const dz = Math.sin(ang);
        this.addBoxPart(parts, 0.72, 0.08, 0.10, [dx * 0.34, 0.08, dz * 0.34], [0, -ang, 0.08], bark, 0, false);
        this.addBoxPart(parts, 0.56, 0.16, 0.44, [dx * 0.48, 0.15, dz * 0.48], [0, -ang + 0.2, 0], b % 2 === 0 ? junDark : junMid, 0, true);
        this.addBoxPart(parts, 0.36, 0.12, 0.32, [dx * 0.66, 0.23, dz * 0.66], [0, -ang + 0.5, 0], junTip, 0, true);
      }
      this.addBoxPart(parts, 0.48, 0.20, 0.48, [0, 0.22, 0], [0, 0.7, 0], junMid, 0, true);
      this.juniperGeo = this.mergeColoredParts(parts, false, false, 1.8);
    }

    // 3. PRICKLY-PEAR CACTUS — Stacked, rotated flat rectangular paddle cuboids + yellow pixel blossoms
    {
      const parts: ColoredCuboidPart[] = [];
      const padDark = new THREE.Color(0x467335);
      const padLight = new THREE.Color(0x5b8b43);
      const bloomCol = new THREE.Color(0xf4c430);

      this.addBoxPart(parts, 0.26, 0.28, 0.12, [0, 0.08, 0], [0, 0.2, 0], padDark, 0, false);

      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2 + 0.3;
        const dx = Math.cos(ang);
        const dz = Math.sin(ang);
        this.addBoxPart(parts, 0.34, 0.36, 0.09, [dx * 0.22, 0.20, dz * 0.22], [0.22, -ang, 0.12], i % 2 === 0 ? padDark : padLight, 0, false);
        this.addBoxPart(parts, 0.28, 0.30, 0.08, [dx * 0.36, 0.46, dz * 0.36], [-0.15, -ang + 0.45, -0.18], padLight, 0, false);

        if (i % 2 === 0) {
          this.addBoxPart(parts, 0.10, 0.09, 0.10, [dx * 0.38, 0.64, dz * 0.38], [0, ang, 0], bloomCol, 0, true);
        }
      }
      this.cactusGeo = this.mergeColoredParts(parts, false, false, 0.45);
    }

    // 4. WHITE SPRUCE — Deeply rooted (-1.25m) cuboid bark trunk + root collar + 6 stepped conifer bough slabs (ZERO cones!)
    {
      const parts: ColoredCuboidPart[] = [];
      const bark = new THREE.Color(0x4a3425);
      const barkRoot = new THREE.Color(0x3a281c);
      const needleDeep = new THREE.Color(0x1b3f2f);
      const needleMid = new THREE.Color(0x275740);
      const needleTop = new THREE.Color(0x366f51);
      const tile = 0.78;

      // Flared root-base collar & subterranean trunk extension (-1.25m deep so slopes never expose trunk underside!)
      this.addBoxPart(parts, 1.16, 1.65, 1.16, [0, -0.42, 0], [0, 0.2, 0], barkRoot, tile, false);
      this.addBoxPart(parts, 0.74, 4.75, 0.74, [0, 1.12, 0], [0, 0, 0], bark, tile, false);
      this.addBoxPart(parts, 0.54, 4.4, 0.54, [0, 5.2, 0], [0, 0.1, 0], bark, tile, false);
      this.addBoxPart(parts, 0.34, 4.2, 0.34, [0, 9.2, 0], [0, 0.2, 0], bark, tile, false);

      for (let tier = 0; tier < 6; tier++) {
        const y = 2.5 + tier * 1.55;
        const w = 4.6 - tier * 0.62;
        const h = 1.05 - tier * 0.06;
        const col = tier < 2 ? needleDeep : tier < 4 ? needleMid : needleTop;
        const rotY = tier * 0.42;

        this.addBoxPart(parts, w, h, w * 0.62, [0, y, 0], [0, rotY, 0], col, tile, true);
        this.addBoxPart(parts, w * 0.62, h, w, [0, y + 0.08, 0], [0, rotY, 0], col, tile, true);
        this.addBoxPart(parts, w * 0.66, h * 0.75, w * 0.66, [0, y + h * 0.68, 0], [0, rotY + Math.PI / 4, 0], needleMid, tile, true);
      }
      this.addBoxPart(parts, 0.95, 1.25, 0.95, [0, 11.4, 0], [0, 0.3, 0], needleTop, tile, true);
      this.addBoxPart(parts, 0.46, 1.1, 0.46, [0, 12.25, 0], [0, 0.7, 0], needleTop, tile, true);

      this.whiteSpruceGeo = this.mergeColoredParts(parts, false, false, 0.50);
    }

    // 5. TREMBLING ASPEN — Deeply rooted (-1.25m) white bark trunk + root collar + tightly connected cuboid leaf crown
    {
      const parts: ColoredCuboidPart[] = [];
      const whiteBark = new THREE.Color(0xdad4c8);
      const rootBark = new THREE.Color(0x9a9285);
      const barkKnot = new THREE.Color(0x3a3631);
      const leaf1 = new THREE.Color(0x639444);
      const leaf2 = new THREE.Color(0x88ae4d);
      const leafGold = new THREE.Color(0xc9b34a);
      const tile = 0.85;

      // Flared root collar & deep -1.25m subterranean trunk embed
      this.addBoxPart(parts, 0.72, 1.55, 0.72, [0, -0.48, 0], [0, 0.35, 0], rootBark, tile, false);
      this.addBoxPart(parts, 0.40, 4.95, 0.40, [0, 1.22, 0], [0.02, 0, -0.02], whiteBark, tile, false);
      this.addBoxPart(parts, 0.30, 4.45, 0.30, [0.05, 5.72, 0.03], [-0.02, 0.1, 0.02], whiteBark, tile, false);
      for (let k = 0; k < 4; k++) {
        this.addBoxPart(parts, 0.43 - k * 0.02, 0.12, 0.43 - k * 0.02, [0.02 * k, 1.1 + k * 1.25, 0], [0, k * 0.4, 0], barkKnot, tile, false);
      }

      for (let b = 0; b < 5; b++) {
        const ang = (b / 5) * Math.PI * 2 + 0.15;
        const dx = Math.cos(ang);
        const dz = Math.sin(ang);
        const by = 4.6 + (b % 3) * 0.72;

        // Branch extends solidly from trunk center out into leaf cluster
        this.addBoxPart(parts, 0.16, 2.25, 0.16, [dx * 0.58, by + 0.62, dz * 0.58], [dz * 0.50, ang, -dx * 0.50], whiteBark, tile, false);

        const col = b % 3 === 0 ? leafGold : b % 2 === 0 ? leaf1 : leaf2;
        const cx = dx * 1.10;
        const cz = dz * 1.10;
        const cy = by + 1.32;
        this.addBoxPart(parts, 1.90, 1.32, 1.72, [cx, cy, cz], [0, ang * 0.5, 0], col, tile, true);
        // Tightly overlapping upper leaf block (zero detached cubes!)
        this.addBoxPart(parts, 1.30, 0.98, 1.30, [cx * 0.92, cy + 0.68, cz * 0.92], [0, ang + 0.5, 0], leaf2, tile, true);
      }
      // Central crown firmly overlapping upper trunk top (7.94m)
      this.addBoxPart(parts, 2.55, 1.65, 2.45, [0.04, 7.85, 0.02], [0, 0.35, 0], leaf2, tile, true);
      this.addBoxPart(parts, 1.60, 1.12, 1.60, [0.08, 8.85, -0.06], [0, 0.85, 0], leafGold, tile, true);

      this.aspenGeo = this.mergeColoredParts(parts, false, false, 0.74);
    }

    // 6. PLAINS COTTONWOOD — Deeply rooted (-1.25m) riparian giant with flared root collar, tiled bark & 100% connected lush canopy
    {
      const parts: ColoredCuboidPart[] = [];
      const bark = new THREE.Color(0x524133);
      const barkDark = new THREE.Color(0x3c2e24);
      const leafDeep = new THREE.Color(0x2f5924);
      const leafMid = new THREE.Color(0x467930);
      const leafSun = new THREE.Color(0x63973d);
      const tile = 0.72;

      // Wide Blockbench flared root-base collar extending -1.25m below ground (zero hovering corners on sloped riverbanks!)
      this.addBoxPart(parts, 2.15, 1.85, 2.10, [0, -0.35, 0], [0, 0.24, 0], barkDark, tile, false);
      for (let r = 0; r < 4; r++) {
        const a = (r / 4) * Math.PI * 2 + 0.4;
        this.addBoxPart(
          parts,
          0.66,
          2.65,
          0.66,
          [Math.cos(a) * 0.78, 0.05, Math.sin(a) * 0.78],
          [Math.sin(a) * 0.30, a, -Math.cos(a) * 0.30],
          barkDark,
          tile,
          false
        );
      }
      // Lower & upper trunks embedded -1.25m deep and reaching solidly into the central crown (y = 9.4m)
      this.addBoxPart(parts, 1.36, 5.65, 1.32, [0, 1.57, 0], [0.03, 0, -0.02], bark, tile, false);
      this.addBoxPart(parts, 1.06, 5.45, 1.06, [0.10, 6.65, -0.06], [-0.03, 0.18, 0.03], bark, tile, false);

      for (let b = 0; b < 6; b++) {
        const ang = (b / 6) * Math.PI * 2 + 0.22;
        const dx = Math.cos(ang);
        const dz = Math.sin(ang);

        // Sturdy angled bough anchored cleanly inside upper trunk & reaching into canopy block center
        this.addBoxPart(parts, 0.48, 4.15, 0.48, [dx * 1.15, 7.15, dz * 1.15], [dz * 0.58, ang, -dx * 0.58], bark, tile, false);

        // Tightened canopy offsets so every single outer & sun cuboid deeply overlaps its branch and central crown!
        const cx = dx * 2.15;
        const cz = dz * 2.15;
        const cy = 8.45 + (b % 3) * 0.42;
        this.addBoxPart(parts, 3.55, 1.95, 3.25, [cx, cy, cz], [0, ang * 0.5, 0], b % 2 === 0 ? leafDeep : leafMid, tile, true);
        this.addBoxPart(parts, 2.55, 1.48, 2.45, [cx * 0.88, cy + 0.96, cz * 0.88], [0, ang + 0.4, 0], leafSun, tile, true);
      }
      // Broad central crown bridging all boughs & upper trunk cleanly with zero gaps
      this.addBoxPart(parts, 4.75, 2.45, 4.55, [0.06, 9.75, -0.04], [0, 0.3, 0], leafMid, tile, true);
      this.addBoxPart(parts, 3.25, 1.65, 3.05, [0.14, 11.25, -0.10], [0, 0.9, 0], leafSun, tile, true);

      this.cottonwoodGeo = this.mergeColoredParts(parts, false, false, 0.56);
    }

    // 6B. RIVERBANK WILLOW — Deeply rooted (-1.25m) leaning riparian trunk, root collar & connected drooping foliage curtains
    {
      const parts: ColoredCuboidPart[] = [];
      const barkDark = new THREE.Color(0x47382b);
      const barkMid = new THREE.Color(0x5c4a38);
      const willowDeep = new THREE.Color(0x3f6b2e);
      const willowMid = new THREE.Color(0x59893a);
      const willowLight = new THREE.Color(0x7aa447);
      const tile = 0.78;

      // Wide root-base collar & subterranean trunk (-1.25m deep so sloped banks never expose underside)
      this.addBoxPart(parts, 1.34, 1.65, 1.30, [0, -0.42, 0], [0, 0.25, 0], barkDark, tile, false);
      this.addBoxPart(parts, 0.82, 3.95, 0.78, [0, 0.72, 0], [0.06, 0.15, -0.04], barkDark, tile, false);
      this.addBoxPart(parts, 0.58, 3.25, 0.58, [0.22, 3.55, -0.12], [0.10, 0.35, -0.10], barkMid, tile, false);
      this.addBoxPart(parts, 0.48, 2.95, 0.48, [-0.24, 3.30, 0.14], [-0.10, -0.25, 0.14], barkMid, tile, false);

      // 6 arching willow boughs with solidly connected upper crowns & overlapping hanging leaf drapes
      for (let b = 0; b < 6; b++) {
        const ang = (b / 6) * Math.PI * 2 + 0.35;
        const dx = Math.cos(ang);
        const dz = Math.sin(ang);

        this.addBoxPart(parts, 0.26, 2.55, 0.26, [dx * 0.85, 4.45, dz * 0.85], [dz * 0.68, ang, -dx * 0.68], barkMid, tile, false);

        const cx = dx * 1.68;
        const cz = dz * 1.68;
        const cy = 5.20 + (b % 2) * 0.38;
        // Upper arching willow crown block seated squarely on branch tip
        this.addBoxPart(parts, 2.55, 1.32, 2.35, [cx, cy, cz], [0, ang * 0.5, 0], b % 2 === 0 ? willowMid : willowLight, tile, true);
        // Hanging drooping curtain cuboids directly overlapping upper crown underside (zero detached cubes!)
        this.addBoxPart(parts, 0.84, 2.35, 0.80, [dx * 2.02, cy - 1.15, dz * 2.02], [0, ang, 0], willowDeep, tile, true);
        this.addBoxPart(parts, 0.68, 2.05, 0.68, [dx * 1.78 - dz * 0.52, cy - 1.05, dz * 1.78 + dx * 0.52], [0, ang + 0.3, 0], willowMid, tile, true);
        this.addBoxPart(parts, 0.58, 1.95, 0.58, [dx * 2.24, cy - 1.55, dz * 2.24], [0, ang + 0.6, 0], willowLight, tile, true);
      }
      // Lush domed willow crown cap overlapping forked trunk & all 6 bough crowns
      this.addBoxPart(parts, 3.55, 1.55, 3.35, [0.06, 6.05, -0.06], [0, 0.4, 0], willowMid, tile, true);
      this.addBoxPart(parts, 2.35, 1.18, 2.25, [0.10, 6.98, -0.08], [0, 0.95, 0], willowLight, tile, true);

      this.willowGeo = this.mergeColoredParts(parts, false, false, 0.86);
    }

    // =========================================================================
    // 7. MONUMENTAL DRUMHELLER HOODOO ARCHETYPES (4.5m – 9.0m Tall, -1.8m Talus Base)
    // Matched directly to the Horseshoe Canyon terrain strata colors!
    // =========================================================================
    const talusEarth = new THREE.Color(0x9a7554); // matches badlands scree slope
    const buffSandstone = new THREE.Color(0xcab087); // pale buff Drumheller sandstone
    const warmOchre = new THREE.Color(0xb8763e); // warm ochre clay band
    const bentoniteClay = new THREE.Color(0x8e8374); // pale grey-beige bentonite undercut
    const ironStreak = new THREE.Color(0x8f4c2c); // oxidized reddish ironstone seam
    const coalSeam = new THREE.Color(0x2a2422); // thin dark Cretaceous coal band
    const capRust = new THREE.Color(0x692f1c); // dark rust-brown overhanging ironstone capstone
    const capDark = new THREE.Color(0x4b2013); // weathered deep terracotta ironstone cap
    const capLedge = new THREE.Color(0x7c3b23); // warm ironstone fracture shelf

    // Helper: Build a wide, sloping flared talus apron embedded -1.8m deep into the hillside
    const addFlaredTalusBase = (
      parts: ColoredCuboidPart[],
      baseW: number,
      baseD: number,
      centerX = 0,
      centerZ = 0
    ) => {
      // Deep subterranean anchor skirt (-1.85m to +0.25m) -> ZERO bottom shadow gap on steep coulees!
      this.addBoxPart(parts, baseW * 1.12, 2.10, baseD * 1.12, [centerX, -0.80, centerZ], [0, 0.08, 0], talusEarth);
      // Sloping earthen talus collar rising smoothly out of the canyon floor (+0.0m to +1.05m)
      this.addBoxPart(parts, baseW * 0.96, 1.05, baseD * 0.94, [centerX + 0.08, 0.52, centerZ - 0.06], [0, -0.14, 0], talusEarth);
      // Side talus buttresses for natural irregular eroded scree cone
      this.addBoxPart(parts, baseW * 0.56, 1.45, baseD * 0.48, [centerX - baseW * 0.34, -0.05, centerZ + baseD * 0.14], [0.06, 0.35, -0.18], warmOchre);
      this.addBoxPart(parts, baseW * 0.52, 1.35, baseD * 0.52, [centerX + baseW * 0.32, -0.12, centerZ - baseD * 0.18], [-0.08, -0.25, 0.16], bentoniteClay);
      this.addBoxPart(parts, baseW * 0.46, 1.25, baseD * 0.46, [centerX + 0.06, -0.18, centerZ + baseD * 0.36], [0.16, 0.12, 0.05], talusEarth);
    };

    // ARCHETYPE A: TALL SENTINEL HOODOO (~7.9m tall, 3.3m flared talus base)
    {
      const parts: ColoredCuboidPart[] = [];
      addFlaredTalusBase(parts, 3.25, 3.05);

      // Irregular carved sedimentary shaft with horizontal erosion notches & coal/iron streaks
      this.addBoxPart(parts, 2.48, 1.05, 2.34, [-0.06, 1.42, 0.05], [0, 0.18, 0], buffSandstone);
      this.addBoxPart(parts, 2.15, 0.85, 2.02, [0.10, 2.28, -0.08], [0, -0.12, 0], warmOchre);
      this.addBoxPart(parts, 2.28, 0.30, 2.10, [0.04, 2.82, -0.04], [0, 0.05, 0], coalSeam); // thin dark coal streak
      // Deep horizontal erosion undercut in soft bentonite layer
      this.addBoxPart(parts, 1.72, 0.92, 1.66, [-0.08, 3.38, 0.08], [0, 0.28, 0], bentoniteClay);
      this.addBoxPart(parts, 1.98, 0.78, 1.88, [0.08, 4.18, -0.05], [0, -0.22, 0], buffSandstone);
      this.addBoxPart(parts, 1.86, 0.28, 1.78, [0.02, 4.68, -0.02], [0, 0.14, 0], ironStreak);
      // Narrow eroded pinch neck right beneath heavy ironstone capstone
      this.addBoxPart(parts, 1.42, 0.86, 1.38, [-0.06, 5.20, 0.06], [0, -0.18, 0], bentoniteClay);
      this.addBoxPart(parts, 1.32, 0.78, 1.34, [0.04, 5.96, -0.04], [0, 0.24, 0], buffSandstone);

      // Heavy, Craggy, Asymmetric Overhanging Ironstone Capstone (1.15m thick, jutting unevenly!)
      this.addBoxPart(parts, 3.10, 0.46, 2.85, [0.16, 6.52, 0.12], [0.04, 0.14, -0.05], capDark);
      this.addBoxPart(parts, 3.55, 0.52, 3.18, [-0.14, 6.96, -0.08], [-0.03, -0.10, 0.04], capRust);
      // Jagged stepped overhanging fracture shelf jutting to one side
      this.addBoxPart(parts, 1.65, 0.42, 2.25, [1.18, 6.84, 0.28], [0.06, 0.22, -0.09], capLedge);
      this.addBoxPart(parts, 2.45, 0.42, 2.30, [-0.10, 7.38, 0.04], [0.02, 0.30, -0.02], capDark);
      this.addBoxPart(parts, 1.45, 0.30, 1.38, [0.18, 7.70, -0.12], [-0.04, -0.18, 0.03], capRust);

      this.hoodooSentinelGeo = this.mergeColoredParts(parts, false, true);
      this.hoodooGeo = this.hoodooSentinelGeo;
    }

    // ARCHETYPE B: TWIN-NECKED BADLANDS COLUMN (~6.8m tall primary + ~4.8m companion on shared 3.7m talus base)
    {
      const parts: ColoredCuboidPart[] = [];
      addFlaredTalusBase(parts, 3.85, 2.85, 0, 0);

      // Shared eroded sandstone pedestal bridge
      this.addBoxPart(parts, 3.15, 0.95, 2.15, [0, 1.32, 0], [0, 0.08, 0], buffSandstone);
      this.addBoxPart(parts, 2.95, 0.28, 2.02, [0.05, 1.90, -0.04], [0, -0.06, 0], coalSeam);

      // LEFT TALLER COLUMN (rises to ~6.85m)
      this.addBoxPart(parts, 1.68, 1.05, 1.62, [-0.82, 2.52, 0.08], [0, 0.22, 0], warmOchre);
      this.addBoxPart(parts, 1.36, 0.95, 1.32, [-0.90, 3.45, -0.06], [0, -0.16, 0], bentoniteClay);
      this.addBoxPart(parts, 1.52, 0.82, 1.48, [-0.84, 4.28, 0.04], [0, 0.30, 0], buffSandstone);
      this.addBoxPart(parts, 1.18, 0.85, 1.16, [-0.88, 5.08, 0.02], [0, -0.24, 0], bentoniteClay);
      // Canted heavy ironstone cap on taller column
      this.addBoxPart(parts, 2.68, 0.50, 2.48, [-0.95, 5.72, 0.08], [0.05, 0.16, 0.06], capRust);
      this.addBoxPart(parts, 2.92, 0.46, 2.64, [-0.78, 6.16, -0.06], [-0.04, -0.14, -0.04], capDark);
      this.addBoxPart(parts, 1.75, 0.36, 1.72, [-0.86, 6.54, 0.04], [0, 0.35, 0], capLedge);

      // RIGHT COMPANION COLUMN (rises to ~4.85m)
      this.addBoxPart(parts, 1.42, 0.92, 1.40, [0.95, 2.45, -0.12], [0, -0.25, 0], buffSandstone);
      this.addBoxPart(parts, 1.12, 0.88, 1.14, [1.02, 3.28, -0.08], [0, 0.18, 0], bentoniteClay);
      this.addBoxPart(parts, 1.24, 0.24, 1.20, [0.98, 3.80, -0.10], [0, -0.10, 0], ironStreak);
      // Smaller jagged overhanging caprock slab on companion column
      this.addBoxPart(parts, 2.12, 0.46, 2.02, [1.08, 4.18, -0.12], [-0.06, 0.24, -0.08], capDark);
      this.addBoxPart(parts, 1.65, 0.36, 1.56, [0.96, 4.56, -0.06], [0.04, -0.12, -0.05], capRust);

      this.hoodooTwinGeo = this.mergeColoredParts(parts, false, true);
    }

    // ARCHETYPE C: ERODED DRUMHELLER STUB HOODOO (~5.1m tall, 2.6m flared talus base, chunky overhanging cap)
    {
      const parts: ColoredCuboidPart[] = [];
      addFlaredTalusBase(parts, 2.65, 2.55);

      this.addBoxPart(parts, 2.05, 0.92, 1.98, [0.06, 1.38, -0.05], [0, -0.20, 0], warmOchre);
      this.addBoxPart(parts, 1.78, 0.76, 1.72, [-0.08, 2.16, 0.06], [0, 0.26, 0], buffSandstone);
      this.addBoxPart(parts, 1.86, 0.26, 1.80, [-0.04, 2.64, 0.04], [0, -0.08, 0], coalSeam);
      // Strong eroded undercut waist
      this.addBoxPart(parts, 1.32, 0.88, 1.28, [0.05, 3.18, -0.04], [0, 0.18, 0], bentoniteClay);
      this.addBoxPart(parts, 1.22, 0.56, 1.24, [-0.04, 3.82, 0.02], [0, -0.26, 0], buffSandstone);
      // Broad uneven dark ironstone capstone slab (~0.9m thick)
      this.addBoxPart(parts, 2.75, 0.48, 2.58, [0.12, 4.28, -0.08], [-0.05, 0.12, 0.06], capRust);
      this.addBoxPart(parts, 2.42, 0.42, 2.26, [-0.14, 4.68, 0.10], [0.04, -0.24, -0.04], capDark);
      this.addBoxPart(parts, 1.38, 0.28, 1.44, [0.08, 4.98, -0.04], [0, 0.42, 0], capLedge);

      this.hoodooStubGeo = this.mergeColoredParts(parts, false, true);
    }

    // 8. CHISELED STEPPED STRATA SCREE BOULDER (Multi-cuboid sedimentary rock outcrop — ZERO dodecahedrons!)
    {
      const parts: ColoredCuboidPart[] = [];
      const rockMain = new THREE.Color(0x9b795a);
      const rockWarm = new THREE.Color(0xb8895b);
      const rockDark = new THREE.Color(0x663826);

      // Base extends down to -0.35m so hillside boulders never float
      this.addBoxPart(parts, 1.72, 0.96, 1.42, [0, 0.14, 0], [0, 0.2, 0], rockMain);
      this.addBoxPart(parts, 1.26, 0.62, 1.18, [0.22, 0.58, -0.14], [0.06, 0.65, -0.08], rockWarm);
      this.addBoxPart(parts, 0.92, 0.44, 0.94, [-0.36, 0.48, 0.24], [-0.05, -0.3, 0.08], rockDark);

      this.boulderGeo = this.mergeColoredParts(parts, false, true);
    }

    // 9. PRAIRIE FESCUE GRASS & RIVER CATTAILS — Crossed PlaneGeometry alpha-cutout pixel-art cards!
    {
      const buildCrossedCards = (w: number, h: number, tint: THREE.Color) => {
        const parts: ColoredCuboidPart[] = [];
        for (let i = 0; i < 3; i++) {
          const p = new THREE.PlaneGeometry(w, h);
          p.translate(0, h * 0.46, 0);
          p.rotateY((i / 3) * Math.PI);
          parts.push({ geo: p, color: tint });
        }
        return this.mergeColoredParts(parts, true);
      };
      this.grassCardGeo = buildCrossedCards(0.95, 0.78, new THREE.Color(0xffffff));
      this.cattailCardGeo = buildCrossedCards(0.85, 1.45, new THREE.Color(0xffffff));
    }

    this.initMaterials();
  }

  private static initMaterials() {
    // 1. Crisp 32x32 RepeatWrapping NearestFilter pixel-art tile for bark & foliage cuboids
    const leafNoiseTex = this.createTileTexture(32, 11923, (ctx, size, rand) => {
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const n = rand();
          // Crisp Blockbench pixel grain with subtle vertical bark/leaf-cluster texture
          const ridge = (x % 4 === 0 && (y + x) % 3 !== 0) ? -14 : (x % 4 === 2 ? 6 : 0);
          const v = Math.round(224 + (n - 0.5) * 42 + ridge - ((x + y) % 5 === 0 ? 8 : 0));
          const c = Math.max(158, Math.min(255, v));
          ctx.fillStyle = `rgb(${c},${c},${Math.max(148, c - 4)})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }, true);

    // 2. Crisp 64x64 NearestFilter horizontal sedimentary rock strata albedo + matched bumpMap for Hoodoos & Boulders
    const strataTex = this.createTileTexture(64, 55201, (ctx, size, rand) => {
      for (let y = 0; y < size; y++) {
        // Horizontal sedimentary bedding variation matching terrain strata
        const strataWave = Math.sin(y * 0.42) * 16 + Math.cos(y * 1.15) * 10 + Math.sin(y * 2.4) * 5;
        const isHardSeam = y % 13 === 0 || y % 29 === 5;
        const isIronStreak = y % 19 === 11;
        for (let x = 0; x < size; x++) {
          const n = rand();
          let v = 224 + strataWave + (n - 0.5) * 26;
          if (isHardSeam && n > 0.2) v -= 38;
          let r = v;
          let g = v - 4;
          let b = v - 9;
          if (isIronStreak) {
            r += 8;
            g -= 12;
            b -= 22;
          }
          const cr = Math.max(115, Math.min(255, Math.round(r)));
          const cg = Math.max(108, Math.min(255, Math.round(g)));
          const cb = Math.max(100, Math.min(255, Math.round(b)));
          ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }, true);

    const strataBumpTex = this.createTileTexture(64, 55201, (ctx, size, rand) => {
      for (let y = 0; y < size; y++) {
        const ledge = Math.sin(y * 0.42) * 35 + Math.cos(y * 1.15) * 24;
        const isCrevice = y % 13 === 0 || y % 29 === 5;
        for (let x = 0; x < size; x++) {
          const n = rand();
          let h = 148 + ledge + (n - 0.5) * 42;
          if (isCrevice) h -= 75;
          if (x % 17 === 0 && n > 0.65) h -= 32; // vertical erosion fracture
          const c = Math.max(20, Math.min(250, Math.round(h)));
          ctx.fillStyle = `rgb(${c},${c},${c})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }, true, false);

    // 3. Crisp 32x32 NearestFilter alpha-cutout Prairie Fescue Grass card texture
    const grassTex = this.createTileTexture(32, 7731, (ctx, s, rand) => {
      ctx.clearRect(0, 0, s, s);
      const blades = [
        { x: 4, h: 18, tilt: -0.25 },
        { x: 8, h: 24, tilt: -0.15 },
        { x: 11, h: 27, tilt: -0.05 },
        { x: 15, h: 29, tilt: 0.04 },
        { x: 19, h: 26, tilt: 0.12 },
        { x: 23, h: 22, tilt: 0.22 },
        { x: 27, h: 16, tilt: 0.3 },
      ];
      for (const b of blades) {
        for (let step = 0; step < b.h; step++) {
          const t = step / b.h;
          const px = Math.round(b.x + b.tilt * step * 1.15);
          const py = s - 1 - step;
          if (px < 0 || px >= s || py < 0) continue;
          const r = Math.round(120 + t * 88 + (rand() - 0.5) * 14);
          const g = Math.round(115 + t * 65 + (rand() - 0.5) * 14);
          const bl = Math.round(54 + t * 44);
          ctx.fillStyle = `rgb(${r},${g},${bl})`;
          ctx.fillRect(px, py, step < b.h * 0.45 ? 2 : 1, 1);
        }
      }
    });

    // 4. Crisp 32x32 NearestFilter alpha-cutout River Cattails & Reeds card texture
    const cattailTex = this.createTileTexture(32, 9915, (ctx, s) => {
      ctx.clearRect(0, 0, s, s);
      const stalks = [6, 11, 16, 21, 25];
      stalks.forEach((sx, idx) => {
        const h = idx % 2 === 0 ? 29 : 23;
        for (let y = 0; y < h; y++) {
          const px = sx + Math.round(Math.sin(y * 0.09 + idx) * 1.2);
          ctx.fillStyle = y > h * 0.6 ? '#5e8c3c' : '#396127';
          ctx.fillRect(px, s - 1 - y, 2, 1);
        }
        if (idx === 0 || idx === 2 || idx === 4) {
          ctx.fillStyle = '#5c331c';
          ctx.fillRect(sx - 1, s - h + 2, 3, 7);
          ctx.fillStyle = '#734226';
          ctx.fillRect(sx, s - h + 3, 1, 5);
        }
      });
    });

    const windUniforms = {
      uTime: AssetCache.timeUniform,
      uWindDir: AssetCache.windDirUniform,
      uWindSpeed: AssetCache.windSpeedUniform,
    };

    this.foliageCuboidMat = new THREE.MeshStandardMaterial({
      map: leafNoiseTex,
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.02,
    });
    FoliageWindShader.apply(this.foliageCuboidMat, windUniforms, {
      bendScale: 0.036,
      flutterAmp: 0.055,
      isCardFoliage: false,
      cacheKey: 'cuboid_trees_shrubs',
    });

    this.grassCardMat = new THREE.MeshStandardMaterial({
      map: grassTex,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.88,
      metalness: 0.0,
    });
    FoliageWindShader.apply(this.grassCardMat, windUniforms, {
      bendScale: 0.28,
      flutterAmp: 0.048,
      isCardFoliage: true,
      cacheKey: 'prairie_grass_cards',
    });

    this.cattailCardMat = new THREE.MeshStandardMaterial({
      map: cattailTex,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.86,
      metalness: 0.0,
    });
    FoliageWindShader.apply(this.cattailCardMat, windUniforms, {
      bendScale: 0.19,
      flutterAmp: 0.042,
      isCardFoliage: true,
      cacheKey: 'river_cattail_cards',
    });

    this.strataRockMat = new THREE.MeshStandardMaterial({
      ...(strataTex ? { map: strataTex } : {}),
      ...(strataBumpTex ? { bumpMap: strataBumpTex, bumpScale: 0.09 } : {}),
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.03,
    });
  }

  private static createTileTexture(
    size: number,
    seed: number,
    draw: (ctx: CanvasRenderingContext2D, size: number, rand: () => number) => void,
    repeatWrap = false,
    isSRGB = true
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    draw(ctx, size, this.makeRng(seed));

    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    if (repeatWrap) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    }
    if (isSRGB) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    this.textures.push(tex);
    return tex;
  }

  public static getHoodooGeometry(variant: HoodooVariant): THREE.BufferGeometry {
    this.init();
    if (variant === 'twin') return this.hoodooTwinGeo;
    if (variant === 'stub') return this.hoodooStubGeo;
    return this.hoodooSentinelGeo;
  }

  public static dispose() {
    if (!this.initialized) return;
    this.sagebrushGeo.dispose();
    this.juniperGeo.dispose();
    this.cactusGeo.dispose();
    this.grassCardGeo.dispose();
    this.cattailCardGeo.dispose();
    this.whiteSpruceGeo.dispose();
    this.aspenGeo.dispose();
    this.cottonwoodGeo.dispose();
    this.willowGeo.dispose();
    this.hoodooSentinelGeo.dispose();
    this.hoodooTwinGeo.dispose();
    this.hoodooStubGeo.dispose();
    this.boulderGeo.dispose();
    this.foliageCuboidMat.dispose();
    this.grassCardMat.dispose();
    this.cattailCardMat.dispose();
    this.strataRockMat.dispose();
    this.textures.forEach((t) => t.dispose());
    this.textures = [];
    this.initialized = false;
  }
}
