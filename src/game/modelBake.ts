import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const PAINTED = new THREE.MeshLambertMaterial({ vertexColors: true });
PAINTED.userData.shared = true;

interface Bucket {
  material: THREE.Material;
  parts: THREE.BufferGeometry[];
  casts: boolean;
}

// Named nodes are the ones the game moves, so everything between them can become one draw call.
export function bake<T extends THREE.Object3D>(root: T): T {
  const buckets = new Map<string, Bucket>();
  if (root instanceof THREE.Mesh) collect(root, new THREE.Matrix4(), buckets);
  absorb(root, new THREE.Matrix4(), buckets);
  let self = root instanceof THREE.Mesh ? root : null;
  for (const { material, parts, casts } of buckets.values()) {
    const geometry = mergeGeometries(parts);
    parts.forEach((part) => part.dispose());
    if (self) {
      self.geometry = geometry;
      self.material = material;
      self = null;
      continue;
    }
    const merged = new THREE.Mesh(geometry, material);
    merged.castShadow = casts;
    merged.receiveShadow = true;
    merged.userData.owned = false;
    root.add(merged);
  }
  return root;
}

const TEMPLATES = new Map<string, THREE.Object3D>();

export function stamp<T extends THREE.Object3D>(key: string, build: () => T): T {
  let template = TEMPLATES.get(key) as T | undefined;
  if (!template) {
    template = bake(build());
    template.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.userData.shared = true;
    });
    TEMPLATES.set(key, template);
  }
  return template.clone(true);
}

function absorb(node: THREE.Object3D, matrix: THREE.Matrix4, buckets: Map<string, Bucket>): void {
  for (const child of [...node.children]) {
    if (child instanceof THREE.Sprite) continue;
    if (child.name) {
      bake(child);
      continue;
    }
    child.updateMatrix();
    const local = matrix.clone().multiply(child.matrix);
    if (child instanceof THREE.Mesh) collect(child, local, buckets);
    absorb(child, local, buckets);
    node.remove(child);
  }
}

function collect(mesh: THREE.Mesh, matrix: THREE.Matrix4, buckets: Map<string, Bucket>): void {
  const source = mesh.material as THREE.MeshLambertMaterial;
  const painted = Boolean(source.userData.shared) && source !== PAINTED;
  const part = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  part.applyMatrix4(matrix);
  part.deleteAttribute('uv');
  if (painted) {
    const { r, g, b } = source.color;
    const colors = new Float32Array(part.getAttribute('position').count * 3);
    for (let i = 0; i < colors.length; i += 3) colors.set([r, g, b], i);
    part.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  const key = painted ? 'painted' : source.uuid;
  const bucket = buckets.get(key) ?? { material: painted ? PAINTED : source, parts: [], casts: false };
  bucket.parts.push(part);
  bucket.casts ||= mesh.castShadow;
  buckets.set(key, bucket);
}
