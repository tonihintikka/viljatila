import * as THREE from 'three';
import { makeLabelSprite } from '../models';

export const dummy = new THREE.Object3D();
export const tint = new THREE.Color();

export function setGhost(root: THREE.Object3D, ghost: boolean): void {
  if (root.userData.ghost === ghost) return;
  root.userData.ghost = ghost;
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (!o.userData.ghostReady) {
      const src = o.material;
      o.material = Array.isArray(src) ? src.map((m) => m.clone()) : src.clone();
      o.userData.ghostReady = true;
    }
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const mat of mats) {
      const lambert = mat as THREE.MeshLambertMaterial;
      lambert.transparent = ghost;
      lambert.opacity = ghost ? 0.42 : 1;
      lambert.needsUpdate = true;
    }
  });
}

export function disposeRig(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (!o.geometry.userData.shared) o.geometry.dispose();
    if (!o.userData.owned) return;
    const mats: THREE.Material[] = Array.isArray(o.material) ? o.material : [o.material];
    for (const mat of mats) if (!mat.userData.shared) mat.dispose();
  });
}

export function makeStationLabel(text: string): THREE.Sprite {
  const sprite = makeLabelSprite(text);
  sprite.scale.set(2.4, 0.9, 1);
  sprite.userData.fullScaleX = 2.4;
  sprite.userData.fullScaleY = 0.9;
  return sprite;
}

export function itemKind(item: string): 'grain' | 'sack' | 'loaf' | 'crate' | 'bottle' {
  if (item === 'jauho' || item === 'rypsi') return 'sack';
  if (item === 'leipa') return 'loaf';
  if (item === 'oljy' || item === 'tilajuoma') return 'bottle';
  if (item === 'mansikka' || item === 'auringonkukka') return 'crate';
  return 'grain';
}
