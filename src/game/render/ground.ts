import * as THREE from 'three';
import {
  OBSTACLES,
  CASH_PAD,
  FIELD_DEFS,
  LICENSE_PAD,
  MARKET_STALL,
  ROAD,
  SILO,
  WORKSHOP_PAD,
  WORLD,
  WORLD_SCALE,
  wx,
  wz,
} from '../config';
import { MAT } from '../modelKit';
import { flowerGeometry, grassGeometry } from './cropMeshes';
import { dummy, tint } from './gfx';
import { flatRect, plantMaterial } from './shading';

type Rect = [x: number, y: number, w: number, h: number];

const PATHS: Rect[] = [
  [ROAD.x, ROAD.y, ROAD.w, ROAD.h],
  [860, 400, 180, 860],
  [430, 500, 980, 70],
  [500, 860, 980, 54],
  [860, 1140, 180, 140],
  [80, 640, 520, 54],
  [300, 640, 54, 520],
  [1680, 500, 54, 620],
  [1680, 700, 420, 54],
  [1980, 418, 54, 200],
  [860, 1460, 180, 180],
  [700, 1500, 760, 54],
  [2100, 760, 54, 320],
];

const TUFT_STEP = 27;
const CHUNKS_X = 5;
const CHUNKS_Y = 5;
const FLOWER_COLORS = [0xffffff, 0xffd84a, 0xff9ab8, 0xb9a4ff];

export function layPaths(scene: THREE.Scene): void {
  for (const [x, y, w, h] of PATHS) {
    scene.add(slab([x - 6, y - 6, w + 12, h + 12], 0.022, MAT.pathEdge, 1.5), slab([x, y, w, h], 0.036, MAT.dirt, 1.2));
  }
}

export function slab([x, y, w, h]: Rect, lift: number, material: THREE.Material, radius: number): THREE.Mesh {
  const mesh = new THREE.Mesh(flatRect(w * WORLD_SCALE, h * WORLD_SCALE, radius), material);
  mesh.position.set(wx(x + w / 2), lift, wz(y + h / 2));
  mesh.receiveShadow = true;
  return mesh;
}

export function plantMeadow(parent: THREE.Object3D, pads: { x: number; y: number }[]): void {
  const taken: Rect[] = [
    ...PATHS.map((r) => grown(r, 14)),
    ...FIELD_DEFS.map((f) => grown([f.x, f.y, f.w, f.h], 24)),
    ...OBSTACLES.map((b) => grown([b.x, b.y, b.w, b.h], 16)),
    ...[SILO, CASH_PAD].map((b) => grown([b.x, b.y, b.w, b.h], 14)),
    ...[MARKET_STALL, WORKSHOP_PAD, LICENSE_PAD].map((p): Rect => [p.x - 50, p.y - 40, 100, 80]),
    ...pads.map((p): Rect => [p.x - 30, p.y - 30, 60, 60]),
  ];
  const chunks = Array.from({ length: CHUNKS_X * CHUNKS_Y }, () => ({
    grass: [] as [number, number, number][],
    flowers: [] as [number, number, number][],
  }));
  let n = 0;
  for (let gy = 20; gy < WORLD.h; gy += TUFT_STEP) {
    for (let gx = 20; gx < WORLD.w; gx += TUFT_STEP) {
      n += 1;
      const x = gx + ((n * 7919) % 29) - 14;
      const y = gy + ((n * 6101) % 31) - 15;
      if (taken.some(([rx, ry, rw, rh]) => x > rx && x < rx + rw && y > ry && y < ry + rh)) continue;
      const chunk = chunks[
        Math.min(CHUNKS_X - 1, Math.floor((x / WORLD.w) * CHUNKS_X)) +
          CHUNKS_X * Math.min(CHUNKS_Y - 1, Math.floor((y / WORLD.h) * CHUNKS_Y))
      ];
      if (n % 11 === 0) chunk.flowers.push([x, y, n]);
      else if ((n * 31) % 10 < 8) chunk.grass.push([x, y, n]);
    }
  }
  const grass = grassGeometry();
  const flower = flowerGeometry();
  const material = plantMaterial(0.16);
  for (const chunk of chunks) {
    for (const [geometry, spots] of [
      [grass, chunk.grass],
      [flower, chunk.flowers],
    ] as const) {
      if (!spots.length) continue;
      const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
      spots.forEach(([x, y, seed], i) => {
        dummy.position.set(wx(x), 0, wz(y));
        dummy.rotation.set(0, seed * 1.7, 0);
        dummy.scale.setScalar(0.8 + (seed % 7) * 0.08);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        if (geometry === flower) mesh.setColorAt(i, tint.setHex(FLOWER_COLORS[(seed * 5) % FLOWER_COLORS.length]));
      });
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      parent.add(mesh);
    }
  }
}

export function fencePosts(x: number, y: number, w: number, h: number): THREE.InstancedMesh {
  const spots: [number, number][] = [];
  for (let px = x - 12; px <= x + w + 12; px += 28) spots.push([px, y - 12], [px, y + h + 12]);
  for (let py = y + 16; py <= y + h; py += 28) spots.push([x - 12, py], [x + w + 12, py]);
  const geometry = new THREE.CapsuleGeometry(0.09, 0.5, 3, 8);
  geometry.translate(0, 0.28, 0);
  const posts = new THREE.InstancedMesh(geometry, MAT.woodLight, spots.length);
  spots.forEach(([px, py], i) => {
    dummy.position.set(wx(px), 0, wz(py));
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    posts.setMatrixAt(i, dummy.matrix);
  });
  posts.castShadow = true;
  posts.receiveShadow = true;
  posts.computeBoundingSphere();
  return posts;
}

function grown([x, y, w, h]: Rect, by: number): Rect {
  return [x - by, y - by, w + by * 2, h + by * 2];
}
