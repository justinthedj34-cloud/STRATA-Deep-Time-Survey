import * as THREE from 'three';

export interface BBModelResult {
  root: THREE.Group;
  bones: Map<string, THREE.Group>;
  meshes: THREE.Mesh[];
  name: string;
}

/**
 * BBModelLoader
 * Parses Blockbench .bbmodel JSON files into Three.js hierarchical meshes
 * preserving outliner bone hierarchies, pivots, and textures.
 */
export class BBModelLoader {
  public static parse(jsonString: string): BBModelResult {
    const data = JSON.parse(jsonString);
    const root = new THREE.Group();
    root.name = data.name || 'bbmodel_root';

    const bones = new Map<string, THREE.Group>();
    const meshes: THREE.Mesh[] = [];

    // Parse textures if embedded
    let textureMaterial: THREE.Material = new THREE.MeshStandardMaterial({
      color: 0x9c6644,
      roughness: 0.8,
      metalness: 0.05,
    });

    if (data.textures && data.textures.length > 0 && data.textures[0].source) {
      const img = new Image();
      img.src = data.textures[0].source;
      const tex = new THREE.CanvasTexture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      textureMaterial = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.8,
        metalness: 0.05,
      });
    }

    // Build map of elements by UUID or index
    const elementMap = new Map<string, any>();
    if (data.elements) {
      data.elements.forEach((elem: any, idx: number) => {
        const id = elem.uuid || idx.toString();
        elementMap.set(id, elem);
      });
    }

    // Parse outliner hierarchy or flat elements
    if (data.outliner && Array.isArray(data.outliner) && data.outliner.length > 0) {
      data.outliner.forEach((node: any) => {
        this.parseOutlinerNode(node, root, elementMap, textureMaterial, bones, meshes);
      });
    } else if (data.elements) {
      // Flat list fallback
      data.elements.forEach((elem: any) => {
        const mesh = this.createElementMesh(elem, textureMaterial);
        if (mesh) {
          root.add(mesh);
          meshes.push(mesh);
        }
      });
    }

    // Blockbench models are usually 16 pixels = 1 meter, scale to real world
    root.scale.set(1 / 16, 1 / 16, 1 / 16);

    return { root, bones, meshes, name: data.name || 'Imported Model' };
  }

  private static parseOutlinerNode(
    node: any,
    parentGroup: THREE.Group,
    elementMap: Map<string, any>,
    material: THREE.Material,
    bones: Map<string, THREE.Group>,
    meshes: THREE.Mesh[]
  ) {
    if (typeof node === 'string') {
      // Element UUID reference
      const elem = elementMap.get(node);
      if (elem) {
        const mesh = this.createElementMesh(elem, material);
        if (mesh) {
          parentGroup.add(mesh);
          meshes.push(mesh);
        }
      }
      return;
    }

    // Bone / Group Node
    const group = new THREE.Group();
    group.name = node.name || 'bone';

    if (node.origin) {
      group.position.set(node.origin[0], node.origin[1], node.origin[2]);
    }
    if (node.rotation) {
      // Blockbench degrees to radians
      group.rotation.set(
        THREE.MathUtils.degToRad(node.rotation[0] || 0),
        THREE.MathUtils.degToRad(node.rotation[1] || 0),
        THREE.MathUtils.degToRad(node.rotation[2] || 0)
      );
    }

    parentGroup.add(group);
    bones.set(group.name, group);

    if (node.children && Array.isArray(node.children)) {
      node.children.forEach((child: any) => {
        this.parseOutlinerNode(child, group, elementMap, material, bones, meshes);
      });
    }
  }

  private static createElementMesh(elem: any, material: THREE.Material): THREE.Mesh | null {
    if (!elem.from || !elem.to) return null;

    const dx = Math.abs(elem.to[0] - elem.from[0]);
    const dy = Math.abs(elem.to[1] - elem.from[1]);
    const dz = Math.abs(elem.to[2] - elem.from[2]);

    const geo = new THREE.BoxGeometry(dx || 0.1, dy || 0.1, dz || 0.1);
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = elem.name || 'block';
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    // Position element center relative to origin
    const cx = (elem.from[0] + elem.to[0]) / 2;
    const cy = (elem.from[1] + elem.to[1]) / 2;
    const cz = (elem.from[2] + elem.to[2]) / 2;
    mesh.position.set(cx, cy, cz);

    return mesh;
  }
}
