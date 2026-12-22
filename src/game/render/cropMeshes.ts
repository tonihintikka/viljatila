import * as THREE from 'three';
import type { CropId } from '../types';

function paint(geo: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const count = g.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  const c = new THREE.Color(hex);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

function merge(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = new THREE.BufferGeometry();
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  for (const geo of geos) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const pos = g.getAttribute('position');
    const nor = g.getAttribute('normal');
    const col = g.getAttribute('color');
    for (let i = 0; i < pos.count; i++) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      normals.push(nor.getX(i), nor.getY(i), nor.getZ(i));
      if (col) colors.push(col.getX(i), col.getY(i), col.getZ(i));
      else colors.push(1, 1, 1);
    }
  }
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  merged.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return merged;
}

function wheatGeometry(): THREE.BufferGeometry {
  const stem = paint(new THREE.CylinderGeometry(0.028, 0.042, 0.92, 5), 0xc9a24a);
  stem.translate(0, 0.46, 0);
  const ear = paint(new THREE.ConeGeometry(0.12, 0.46, 6), 0xe8c547);
  ear.translate(0, 1.12, 0);
  const tip = paint(new THREE.SphereGeometry(0.07, 5, 4), 0xf0d56a);
  tip.scale(0.85, 1.35, 0.85);
  tip.translate(0, 1.36, 0);
  const awnL = paint(new THREE.CylinderGeometry(0.008, 0.012, 0.22, 4), 0xf3e0a0);
  awnL.rotateZ(0.45);
  awnL.translate(-0.05, 1.32, 0);
  const awnR = paint(new THREE.CylinderGeometry(0.008, 0.012, 0.22, 4), 0xf3e0a0);
  awnR.rotateZ(-0.45);
  awnR.translate(0.05, 1.32, 0);
  return merge([stem, ear, tip, awnL, awnR]);
}

function barleyGeometry(): THREE.BufferGeometry {
  const stem = paint(new THREE.CylinderGeometry(0.026, 0.038, 0.98, 5), 0xb7c46a);
  stem.translate(0, 0.49, 0);
  const parts: THREE.BufferGeometry[] = [stem];
  for (let i = 0; i < 5; i++) {
    const whisker = paint(new THREE.ConeGeometry(0.018, 0.34, 4), 0xe6d7a2);
    const a = (i / 5) * Math.PI * 2;
    whisker.rotateZ(0.95);
    whisker.rotateY(a);
    whisker.translate(Math.cos(a) * 0.08, 1.02, Math.sin(a) * 0.08);
    parts.push(whisker);
  }
  const head = paint(new THREE.SphereGeometry(0.07, 5, 4), 0xd9c27a);
  head.scale(0.7, 1.4, 0.7);
  head.translate(0, 1.05, 0);
  parts.push(head);
  return merge(parts);
}

function cornGeometry(): THREE.BufferGeometry {
  const stem = paint(new THREE.CylinderGeometry(0.045, 0.06, 1.18, 5), 0x4f8f32);
  stem.translate(0, 0.59, 0);
  const leafL = paint(new THREE.ConeGeometry(0.08, 0.42, 4), 0x3f7d2c);
  leafL.rotateZ(1.15);
  leafL.translate(-0.16, 0.62, 0);
  const leafR = paint(new THREE.ConeGeometry(0.08, 0.42, 4), 0x5aa03a);
  leafR.rotateZ(-1.15);
  leafR.translate(0.16, 0.78, 0);
  const cob = paint(new THREE.CylinderGeometry(0.055, 0.06, 0.28, 6), 0xf0d24a);
  cob.rotateZ(Math.PI / 2);
  cob.translate(0.12, 0.72, 0.02);
  const husk = paint(new THREE.ConeGeometry(0.05, 0.16, 5), 0x6aa33a);
  husk.rotateZ(-Math.PI / 2);
  husk.translate(0.28, 0.72, 0.02);
  const tassel = paint(new THREE.ConeGeometry(0.05, 0.2, 5), 0xe8d48a);
  tassel.translate(0, 1.26, 0);
  return merge([stem, leafL, leafR, cob, husk, tassel]);
}

function sunflowerGeometry(): THREE.BufferGeometry {
  const stem = paint(new THREE.CylinderGeometry(0.05, 0.07, 1.28, 5), 0x3f7d2c);
  stem.translate(0, 0.64, 0);
  const leafL = paint(new THREE.SphereGeometry(0.16, 5, 4), 0x2f7a34);
  leafL.scale(1.5, 0.28, 0.7);
  leafL.translate(-0.2, 0.62, 0);
  const leafR = paint(new THREE.SphereGeometry(0.16, 5, 4), 0x3f8a32);
  leafR.scale(1.5, 0.28, 0.7);
  leafR.translate(0.2, 0.86, 0);
  const disk = paint(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 8), 0x5a3214);
  disk.rotateX(Math.PI / 2);
  disk.translate(0, 1.38, 0.04);
  const parts: THREE.BufferGeometry[] = [stem, leafL, leafR, disk];
  for (let i = 0; i < 8; i++) {
    const petal = paint(new THREE.ConeGeometry(0.055, 0.2, 4), 0xf2b21b);
    const a = (i / 8) * Math.PI * 2;
    petal.rotateX(Math.PI / 2);
    petal.rotateZ(a);
    petal.translate(Math.cos(a) * 0.2, 1.38, Math.sin(a) * 0.2 + 0.04);
    parts.push(petal);
  }
  return merge(parts);
}

function rapeseedGeometry(): THREE.BufferGeometry {
  const stem = paint(new THREE.CylinderGeometry(0.03, 0.045, 0.72, 5), 0x2f6a28);
  stem.translate(0, 0.36, 0);
  const branchL = paint(new THREE.CylinderGeometry(0.018, 0.024, 0.38, 4), 0x3a7a30);
  branchL.rotateZ(0.7);
  branchL.translate(-0.12, 0.52, 0);
  const branchR = paint(new THREE.CylinderGeometry(0.018, 0.024, 0.38, 4), 0x3a7a30);
  branchR.rotateZ(-0.7);
  branchR.translate(0.12, 0.56, 0);
  const parts: THREE.BufferGeometry[] = [stem, branchL, branchR];
  const blooms: [number, number, number][] = [
    [0, 0.82, 0],
    [-0.16, 0.7, 0.04],
    [0.16, 0.74, -0.03],
    [-0.08, 0.9, 0.06],
    [0.1, 0.92, -0.05],
    [0.02, 0.74, 0.1],
  ];
  for (const [x, y, z] of blooms) {
    const flower = paint(new THREE.SphereGeometry(0.07, 5, 4), 0xffe14a);
    flower.scale(1.15, 0.7, 1.15);
    flower.translate(x, y, z);
    parts.push(flower);
  }
  return merge(parts);
}

function strawberryGeometry(): THREE.BufferGeometry {
  const bush = paint(new THREE.SphereGeometry(0.22, 6, 5), 0x2f7a34);
  bush.scale(1.4, 0.55, 1.25);
  bush.translate(0, 0.16, 0);
  const leaf = paint(new THREE.SphereGeometry(0.13, 5, 4), 0x4ea33c);
  leaf.scale(1.4, 0.38, 1.05);
  leaf.translate(0.12, 0.24, 0.04);
  const leaf2 = paint(new THREE.SphereGeometry(0.11, 5, 4), 0x3f8a32);
  leaf2.scale(1.25, 0.34, 1);
  leaf2.translate(-0.12, 0.22, -0.05);
  const parts: THREE.BufferGeometry[] = [bush, leaf, leaf2];
  const flowers: [number, number, number][] = [
    [-0.1, 0.3, 0.1],
    [0.12, 0.28, -0.08],
  ];
  for (const [x, y, z] of flowers) {
    const bloom = paint(new THREE.SphereGeometry(0.04, 5, 4), 0xf7f3e8);
    bloom.translate(x, y, z);
    parts.push(bloom);
  }
  const berries: [number, number, number][] = [
    [-0.12, 0.28, 0.12],
    [0.12, 0.27, 0.12],
    [0.0, 0.3, -0.12],
    [0.14, 0.29, -0.02],
    [-0.14, 0.28, -0.04],
    [0.02, 0.32, 0.06],
  ];
  for (const [x, y, z] of berries) {
    const berry = paint(new THREE.SphereGeometry(0.085, 6, 5), 0xff1a1a);
    berry.scale(1, 1.15, 1);
    berry.translate(x, y, z);
    parts.push(berry);
  }
  return merge(parts);
}

export function sproutGeometry(): THREE.BufferGeometry {
  const stem = paint(new THREE.CylinderGeometry(0.02, 0.03, 0.28, 4), 0x6aa33a);
  stem.translate(0, 0.14, 0);
  const leaf = paint(new THREE.SphereGeometry(0.07, 5, 4), 0x7cbc4a);
  leaf.scale(1.2, 0.45, 0.7);
  leaf.translate(0.04, 0.26, 0);
  return merge([stem, leaf]);
}

let STUBBLE: THREE.BufferGeometry | null = null;

export function stubbleGeometry(): THREE.BufferGeometry {
  if (STUBBLE) return STUBBLE;
  const cut = paint(new THREE.CylinderGeometry(0.03, 0.038, 0.16, 5), 0xc4a05a);
  cut.translate(0, 0.08, 0);
  const nick = paint(new THREE.CylinderGeometry(0.018, 0.022, 0.07, 4), 0xd8bc72);
  nick.translate(0.05, 0.05, 0.02);
  STUBBLE = merge([cut, nick]);
  return STUBBLE;
}

function growingWheat(): THREE.BufferGeometry {
  const stem = paint(new THREE.CylinderGeometry(0.022, 0.034, 0.52, 5), 0x5f9a38);
  stem.translate(0, 0.26, 0);
  const leaf = paint(new THREE.SphereGeometry(0.08, 5, 4), 0x6aaa40);
  leaf.scale(1.3, 0.35, 0.55);
  leaf.translate(0.06, 0.34, 0);
  const bud = paint(new THREE.SphereGeometry(0.05, 5, 4), 0x8fbf4a);
  bud.scale(0.7, 1.1, 0.7);
  bud.translate(0, 0.54, 0);
  return merge([stem, leaf, bud]);
}

function growingFor(crop: CropId): THREE.BufferGeometry {
  if (crop === 'mansikka') {
    const bush = paint(new THREE.SphereGeometry(0.16, 6, 5), 0x3f8a32);
    bush.scale(1.3, 0.45, 1.15);
    bush.translate(0, 0.12, 0);
    return merge([bush]);
  }
  if (crop === 'auringonkukka') {
    const stem = paint(new THREE.CylinderGeometry(0.035, 0.05, 0.62, 5), 0x3f7d2c);
    stem.translate(0, 0.31, 0);
    const bud = paint(new THREE.SphereGeometry(0.08, 5, 4), 0x6a9a32);
    bud.translate(0, 0.66, 0);
    return merge([stem, bud]);
  }
  if (crop === 'maissi') {
    const stem = paint(new THREE.CylinderGeometry(0.035, 0.048, 0.7, 5), 0x4f8f32);
    stem.translate(0, 0.35, 0);
    const leaf = paint(new THREE.ConeGeometry(0.07, 0.28, 4), 0x3f7d2c);
    leaf.rotateZ(1.1);
    leaf.translate(-0.12, 0.38, 0);
    return merge([stem, leaf]);
  }
  return growingWheat();
}

const CACHE = new Map<CropId, THREE.BufferGeometry>();
const GROWING = new Map<CropId, THREE.BufferGeometry>();

export function growingGeometryFor(crop: CropId): THREE.BufferGeometry {
  const hit = GROWING.get(crop);
  if (hit) return hit;
  const geo = growingFor(crop);
  GROWING.set(crop, geo);
  return geo;
}

export function cropGeometryFor(crop: CropId): THREE.BufferGeometry {
  const hit = CACHE.get(crop);
  if (hit) return hit;
  const geo =
    crop === 'vehna'
      ? wheatGeometry()
      : crop === 'ohra'
        ? barleyGeometry()
        : crop === 'maissi'
          ? cornGeometry()
          : crop === 'auringonkukka'
            ? sunflowerGeometry()
            : crop === 'rypsi'
              ? rapeseedGeometry()
              : strawberryGeometry();
  CACHE.set(crop, geo);
  return geo;
}
