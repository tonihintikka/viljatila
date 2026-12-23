import * as THREE from 'three';
import type { CropId } from '../types';

type Point = [x: number, y: number, z: number];

const UP = new THREE.Vector3(0, 1, 0);

function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

// Plants are painted dark at the root and light at the tip, which reads as shade between the stems.
class Tuft {
  private positions: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];

  blade(from: Point, to: Point, width: number, turn: number, dark: number, light: number, fold = 0): void {
    const sx = (Math.cos(turn) * width) / 2;
    const sz = (Math.sin(turn) * width) / 2;
    const low = new THREE.Color(dark);
    const high = new THREE.Color(light);
    const a: Point = [from[0] - sx, from[1], from[2] - sz];
    const b: Point = [from[0] + sx, from[1], from[2] + sz];
    if (!fold) {
      this.triangle(a, b, to, low, low, high);
      return;
    }
    const mid = low.clone().lerp(high, 0.7);
    const mx = from[0] + (to[0] - from[0]) * 0.45;
    const mz = from[2] + (to[2] - from[2]) * 0.45;
    const c: Point = [mx - sx, from[1] + fold, mz - sz];
    const d: Point = [mx + sx, from[1] + fold, mz + sz];
    this.triangle(a, b, d, low, low, mid);
    this.triangle(a, d, c, low, mid, mid);
    this.triangle(c, d, to, mid, mid, high);
  }

  petal(root: Point, left: Point, tip: Point, right: Point, dark: number, light: number): void {
    const low = new THREE.Color(dark);
    const high = new THREE.Color(light);
    this.triangle(root, left, tip, low, high, high);
    this.triangle(root, tip, right, low, high, high);
  }

  solid(geo: THREE.BufferGeometry, at: Point, scale: Point, dark: number, light: number, tilt = 0, turn = 0): void {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const pos = g.getAttribute('position');
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    const spin = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, tilt, 'YXZ'));
    const low = new THREE.Color(dark);
    const high = new THREE.Color(light);
    const p = new THREE.Vector3();
    const n = new THREE.Vector3();
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      c.copy(low).lerp(high, (p.y - min.y) / Math.max(1e-3, max.y - min.y));
      n.copy(p).normalize().applyQuaternion(spin).addScaledVector(UP, 0.55).normalize();
      p.set(p.x * scale[0], p.y * scale[1], p.z * scale[2]).applyQuaternion(spin);
      this.positions.push(p.x + at[0], p.y + at[1], p.z + at[2]);
      this.normals.push(n.x, n.y, n.z);
      this.colors.push(c.r, c.g, c.b);
    }
  }

  build(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    return geo;
  }

  private triangle(a: Point, b: Point, c: Point, ca: THREE.Color, cb: THREE.Color, cc: THREE.Color): void {
    this.positions.push(...a, ...b, ...c);
    for (const color of [ca, cb, cc]) {
      this.normals.push(0, 1, 0);
      this.colors.push(color.r, color.g, color.b);
    }
  }
}

const GEM = new THREE.OctahedronGeometry(1, 0);
const BLOB = new THREE.IcosahedronGeometry(1, 0);
const DISC = new THREE.CylinderGeometry(1, 1, 0.4, 9);

function scatter(count: number, spreadX: number, spreadZ: number, seed: number, plant: (x: number, z: number, rnd: () => number, i: number) => void): void {
  const rnd = seeded(seed);
  const cols = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / cols);
  for (let i = 0; i < count; i++) {
    const x = (((i % cols) + 0.2 + rnd() * 0.6) / cols - 0.5) * spreadX;
    const z = ((Math.floor(i / cols) + 0.2 + rnd() * 0.6) / rows - 0.5) * spreadZ;
    plant(x, z, rnd, i);
  }
}

function wheatGeometry(): THREE.BufferGeometry {
  const t = new Tuft();
  scatter(20, 1.2, 1.3, 11, (x, z, rnd) => {
    const h = 0.86 + rnd() * 0.24;
    const lx = (rnd() - 0.5) * 0.18;
    const lz = (rnd() - 0.5) * 0.18;
    t.blade([x, 0, z], [x + lx, h, z + lz], 0.12, rnd() * 3, 0xa87a2a, 0xf6cb58);
    t.blade([x, 0.05, z], [x - lx * 2.4, h * 0.72, z - lz * 2.4], 0.15, rnd() * 3, 0xa8842e, 0xeec456);
    t.solid(GEM, [x + lx * 1.15, h + 0.1, z + lz * 1.15], [0.095, 0.27, 0.095], 0xe8ac38, 0xffe58c, (rnd() - 0.5) * 0.5, rnd() * 6);
  });
  return t.build();
}

function barleyGeometry(): THREE.BufferGeometry {
  const t = new Tuft();
  scatter(18, 1.2, 1.3, 23, (x, z, rnd) => {
    const h = 0.84 + rnd() * 0.22;
    const lx = (rnd() - 0.5) * 0.26;
    const lz = (rnd() - 0.5) * 0.26;
    const turn = rnd() * 6;
    t.blade([x, 0, z], [x + lx, h, z + lz], 0.14, rnd() * 3, 0x8a8838, 0xe2dc98);
    t.solid(GEM, [x + lx, h + 0.05, z + lz], [0.085, 0.2, 0.085], 0xcdb868, 0xf4e8b4, 0.35, turn);
    for (let i = 0; i < 3; i++) {
      const a = turn + i * 2.1;
      t.blade([x + lx, h + 0.08, z + lz], [x + lx + Math.cos(a) * 0.16, h + 0.46, z + lz + Math.sin(a) * 0.16], 0.035, a, 0xe4d594, 0xfff6cf);
    }
  });
  return t.build();
}

function cornGeometry(): THREE.BufferGeometry {
  const t = new Tuft();
  scatter(5, 1.55, 1.65, 37, (x, z, rnd) => {
    const h = 1.18 + rnd() * 0.2;
    const turn = rnd() * 6;
    t.solid(DISC, [x, h / 2, z], [0.045, h * 2.4, 0.045], 0x3f7a2c, 0x79b548);
    for (let i = 0; i < 5; i++) {
      const a = turn + i * 2.4;
      const y = 0.22 + i * 0.19;
      t.blade([x, y, z], [x + Math.cos(a) * 0.5, y + 0.14, z + Math.sin(a) * 0.5], 0.14, a + Math.PI / 2, 0x3f8a34, 0x8ccb52, 0.24);
    }
    t.solid(BLOB, [x + Math.cos(turn) * 0.13, h * 0.62, z + Math.sin(turn) * 0.13], [0.085, 0.2, 0.085], 0xeab42e, 0xffe066, -0.25, -turn);
    for (let i = 0; i < 3; i++) {
      const a = turn + i * 2.1;
      t.blade([x, h - 0.04, z], [x + Math.cos(a) * 0.13, h + 0.26, z + Math.sin(a) * 0.13], 0.06, a, 0xd9b45e, 0xf7e2a0);
    }
  });
  return t.build();
}

function sunflowerGeometry(): THREE.BufferGeometry {
  const t = new Tuft();
  scatter(3, 1.5, 1.5, 51, (x, z, rnd, n) => {
    const h = 1.12 + n * 0.12 + rnd() * 0.1;
    t.solid(DISC, [x, h / 2, z], [0.045, h * 2.4, 0.045], 0x3c7a30, 0x6fae46);
    for (let i = 0; i < 4; i++) {
      const a = rnd() * 0.8 + i * 1.6;
      const y = 0.25 + i * 0.17;
      t.blade([x, y, z], [x + Math.cos(a) * 0.42, y + 0.02, z + Math.sin(a) * 0.42], 0.24, a + Math.PI / 2, 0x3f8a38, 0x86c650, 0.12);
    }
    const face = 0.75;
    const tilt = new THREE.Euler(face, 0.35 + (rnd() - 0.5) * 0.4, 0, 'YXZ');
    const out = new THREE.Vector3();
    const at = (r: number, a: number, lift: number): Point => {
      out.set(Math.cos(a) * r, lift, Math.sin(a) * r).applyEuler(tilt);
      return [x + out.x, h + 0.04 + out.y, z + 0.05 + out.z];
    };
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const root = at(0.12, a, 0.02);
      const tip = at(0.34, a, 0.05);
      const side = at(0.22, a + 0.28, 0.03);
      const other = at(0.22, a - 0.28, 0.03);
      t.petal(root, side, tip, other, 0xf2a01c, 0xffd640);
    }
    const heart = at(0, 0, 0.05);
    t.solid(BLOB, heart, [0.16, 0.1, 0.16], 0x4a2a14, 0x8a5228);
  });
  return t.build();
}

function rapeseedGeometry(): THREE.BufferGeometry {
  const t = new Tuft();
  scatter(12, 1.4, 1.4, 67, (x, z, rnd) => {
    const h = 0.6 + rnd() * 0.2;
    const lx = (rnd() - 0.5) * 0.2;
    const lz = (rnd() - 0.5) * 0.2;
    t.blade([x, 0, z], [x + lx, h, z + lz], 0.1, rnd() * 3, 0x3a7a34, 0x86c04c);
    t.blade([x, 0.04, z], [x - lx * 2, h * 0.7, z - lz * 2], 0.16, rnd() * 3, 0x37762f, 0x7dbb48);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + rnd();
      const r = i ? 0.1 : 0;
      t.solid(GEM, [x + lx + Math.cos(a) * r, h + 0.1 - (i ? 0.06 : 0), z + lz + Math.sin(a) * r], [0.105, 0.095, 0.105], 0xf0c21e, 0xfff25a, 0, a);
    }
  });
  return t.build();
}

function strawberryGeometry(): THREE.BufferGeometry {
  const t = new Tuft();
  const rnd = seeded(83);
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4;
    const r = 0.16 + (i / 15) * 0.36;
    const y = 0.34 - r * 0.34 + rnd() * 0.05;
    t.solid(GEM, [Math.cos(a) * r, y, Math.sin(a) * r], [0.2, 0.07, 0.15], 0x2f7d36, 0x74c04e, 0.35, -a);
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + 0.9;
    const r = 0.24 + (i % 3) * 0.13;
    t.solid(BLOB, [Math.cos(a) * r, 0.34 - r * 0.26, Math.sin(a) * r], [0.095, 0.12, 0.095], 0xb8141c, 0xff4a48, 0.3, a);
  }
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1;
    t.solid(GEM, [Math.cos(a) * 0.2, 0.42, Math.sin(a) * 0.2], [0.07, 0.035, 0.07], 0xffffff, 0xffffff);
  }
  return t.build();
}

function growingFor(crop: CropId): THREE.BufferGeometry {
  const t = new Tuft();
  if (crop === 'mansikka') {
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4;
      const r = 0.08 + (i / 10) * 0.28;
      t.solid(GEM, [Math.cos(a) * r, 0.24 - r * 0.3, Math.sin(a) * r], [0.16, 0.06, 0.12], 0x3a8a3c, 0x86cc58, 0.35, -a);
    }
  } else if (crop === 'maissi' || crop === 'auringonkukka') {
    scatter(crop === 'maissi' ? 4 : 3, 1.5, 1.5, 37, (x, z, rnd) => {
      t.blade([x, 0, z], [x, 0.72, z], 0.08, rnd() * 3, 0x3f8a34, 0x8ccb52);
      for (let i = 0; i < 4; i++) {
        const a = rnd() + i * 1.6;
        t.blade([x, 0.1 + i * 0.12, z], [x + Math.cos(a) * 0.34, 0.26 + i * 0.12, z + Math.sin(a) * 0.34], 0.15, a + Math.PI / 2, 0x3f8a34, 0x9ad65c, 0.16);
      }
    });
  } else {
    scatter(14, 1.18, 1.24, 95, (x, z, rnd) => {
      for (let i = 0; i < 2; i++) {
        t.blade([x, 0, z], [x + (rnd() - 0.5) * 0.4, 0.48 + rnd() * 0.24, z + (rnd() - 0.5) * 0.4], 0.09, rnd() * 3, 0x4a8a34, 0xa4d860);
      }
    });
  }
  return t.build();
}

let STUBBLE: THREE.BufferGeometry | null = null;

export function stubbleGeometry(): THREE.BufferGeometry {
  if (STUBBLE) return STUBBLE;
  const t = new Tuft();
  scatter(10, 1.1, 1.2, 7, (x, z, rnd) => {
    t.blade([x, 0, z], [x + (rnd() - 0.5) * 0.08, 0.13 + rnd() * 0.08, z], 0.07, rnd() * 3, 0xa87c3a, 0xf0d48a);
  });
  STUBBLE = t.build();
  return STUBBLE;
}

export function grassGeometry(): THREE.BufferGeometry {
  const t = new Tuft();
  const rnd = seeded(131);
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4;
    const r = 0.06 + rnd() * 0.46;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    t.blade([x, 0, z], [x * 1.45, 0.2 + rnd() * 0.26, z * 1.45], 0.15, rnd() * 3, 0x86ba5c, 0xb2dc78);
  }
  return t.build();
}

export function flowerGeometry(): THREE.BufferGeometry {
  const t = new Tuft();
  scatter(4, 0.8, 0.8, 149, (x, z, rnd) => {
    const h = 0.24 + rnd() * 0.14;
    t.blade([x, 0, z], [x, h, z], 0.05, rnd() * 3, 0x6aa84c, 0x9ed068);
    t.solid(GEM, [x, h, z], [0.085, 0.045, 0.085], 0xffffff, 0xffffff, 0, rnd());
  });
  return t.build();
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

const RIPE: Record<CropId, () => THREE.BufferGeometry> = {
  vehna: wheatGeometry,
  ohra: barleyGeometry,
  maissi: cornGeometry,
  auringonkukka: sunflowerGeometry,
  rypsi: rapeseedGeometry,
  mansikka: strawberryGeometry,
};

export function cropGeometryFor(crop: CropId): THREE.BufferGeometry {
  const hit = CACHE.get(crop);
  if (hit) return hit;
  const geo = RIPE[crop]();
  CACHE.set(crop, geo);
  return geo;
}
