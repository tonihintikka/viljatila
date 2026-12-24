import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { groundMaterial } from './render/shading';

const PAINT = new Map<number, THREE.MeshLambertMaterial>();

export function lambert(color: number, extras?: THREE.MeshLambertMaterialParameters): THREE.MeshLambertMaterial {
  if (extras) return new THREE.MeshLambertMaterial({ color, ...extras });
  let mat = PAINT.get(color);
  if (!mat) {
    mat = new THREE.MeshLambertMaterial({ color });
    mat.userData.shared = true;
    PAINT.set(color, mat);
  }
  return mat;
}

export function box(w: number, h: number, d: number): THREE.BufferGeometry {
  const thin = Math.min(w, h, d);
  if (thin < 0.09) return new THREE.BoxGeometry(w, h, d);
  return new RoundedBoxGeometry(w, h, d, thin > 0.5 ? 2 : 1, Math.min(0.2, thin * 0.3));
}

export function cylinder(top: number, bottom: number, h: number): THREE.BufferGeometry {
  const r = Math.max(top, bottom);
  return new THREE.CylinderGeometry(top, bottom, h, r > 0.6 ? 28 : r > 0.2 ? 18 : 8);
}

export function ball(r: number): THREE.BufferGeometry {
  return r > 0.4 ? new THREE.SphereGeometry(r, 16, 12) : r > 0.15 ? new THREE.SphereGeometry(r, 14, 10) : new THREE.SphereGeometry(r, 7, 5);
}

function softDisc(): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const fade = ctx.createRadialGradient(32, 32, 8, 32, 32, 32);
  fade.addColorStop(0, 'rgba(255,255,255,1)');
  fade.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

export const MAT = {
  grass: groundMaterial(0x8fc065, 0.3),
  grassDark: groundMaterial(0x74a854, 0.3),
  dirt: groundMaterial(0xe4c896, 0.16),
  dirtDark: lambert(0xb98350),
  pathEdge: groundMaterial(0xcda56c, 0.16),
  contact: new THREE.MeshBasicMaterial({ map: softDisc(), color: 0x24381c, transparent: true, opacity: 0.42, depthWrite: false }),
  wood: lambert(0x9c6a3e),
  woodLight: lambert(0xd0a068),
  barn: lambert(0xe2654f),
  barnDark: lambert(0xa83a30),
  trim: lambert(0xfff4e0),
  roof: lambert(0x8f4f42),
  skin: lambert(0xffd3ae),
  overalls: lambert(0x3f7fc8),
  straw: lambert(0xe8c547),
  renki: lambert(0x4f9d4a),
  kuljettaja: lambert(0xd07a28),
  hatRenki: lambert(0xc4a574),
  mill: lambert(0xf3e6c8),
  bakery: lambert(0xf0b878),
  silo: lambert(0xcfd6dc),
  siloDark: lambert(0x9aa6b0),
  tractor: lambert(0xe0503c),
  combine: lambert(0xf2b92e),
  tire: lambert(0x35383f),
  cash: new THREE.MeshLambertMaterial({ color: 0x2fbf5a, emissive: 0x146b32, emissiveIntensity: 0.28 }),
  leaf: lambert(0x5aa14c),
  leafLite: lambert(0x82bf58),
  rock: lambert(0xb4b6ae),
  pad: lambert(0xf4ead0),
  padGlow: new THREE.MeshLambertMaterial({
    color: 0xf0c43a,
    emissive: 0xf0c43a,
    emissiveIntensity: 0.35,
  }),
  window: lambert(0xa9dcec, { emissive: 0x4f8fa8, emissiveIntensity: 0.25 }),
  smoke: new THREE.MeshLambertMaterial({ color: 0xf2f2f2, transparent: true, opacity: 0.55 }),
  oil: lambert(0xe9c05a),
  brew: lambert(0xb56a3c),
  shop: lambert(0xf5cf7e),
  exportHall: lambert(0x7ba3c8),
  berry: lambert(0xd62828),
  rape: lambert(0xffe14a),
};

export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function shadowless(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.receiveShadow = true;
  return m;
}

export const GOLD = lambert(0xf0c43a);
export const STEEL = lambert(0xdfe6ee);
export const BLADE = lambert(0xe8d48a);
export const CANVAS_RED = lambert(0xc0392b);
export const CANVAS_CREAM = lambert(0xf4ead0);
export const LANTERN = new THREE.MeshLambertMaterial({
  color: 0xffd27a,
  emissive: 0xf0a030,
  emissiveIntensity: 0.7,
});
export const SLASH = new THREE.MeshLambertMaterial({
  color: 0xf0c43a,
  emissive: 0xf0c43a,
  emissiveIntensity: 0.55,
  transparent: true,
  opacity: 0.55,
});
