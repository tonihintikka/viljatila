import * as THREE from 'three';
import { bake, stamp } from './modelBake';
import { MAT, ball, box, cylinder, lambert, mesh, shadowless } from './modelKit';

const GLASS = 0x8fcbe0;
const LAMP = lambert(0xfff3c4, { emissive: 0xffdf80, emissiveIntensity: 0.5 });

type Spot = [x: number, z: number, r: number];

function addWheels(g: THREE.Group, spots: Spot[], width: number, hubColor = 0xf4d35e): void {
  for (const [x, z, r] of spots) {
    const wheel = mesh(cylinder(r, r, width), MAT.tire, x, r, z);
    wheel.rotation.z = Math.PI / 2;
    wheel.name = 'wheel';
    wheel.add(shadowless(cylinder(r * 0.55, r * 0.55, width + 0.05), lambert(hubColor)));
    wheel.add(shadowless(box(r * 0.8, width + 0.08, r * 0.16), MAT.tire));
    g.add(wheel);
  }
}

function addLamps(g: THREE.Group, x: number, y: number, z: number, r = 0.12): void {
  for (const side of [-1, 1]) {
    const lamp = shadowless(ball(r), LAMP, side * x, y, z);
    lamp.scale.z = 0.5;
    g.add(lamp);
  }
}

function addCab(g: THREE.Group, w: number, h: number, d: number, y: number, z: number, roof: THREE.Material): void {
  g.add(mesh(box(w, h, d), lambert(GLASS), 0, y, z));
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    g.add(shadowless(box(0.1, h, 0.1), roof, sx * (w / 2 - 0.02), y, z + sz * (d / 2 - 0.02)));
  }
  g.add(mesh(box(w + 0.2, 0.16, d + 0.24), roof, 0, y + h / 2 + 0.06, z));
}

function addCargo(g: THREE.Group, y: number, z: number): void {
  const cargo = new THREE.Group();
  cargo.name = 'cargo';
  cargo.position.set(0, y, z);
  g.add(cargo);
}

function buildVan(): THREE.Group {
  const g = new THREE.Group();
  const paint = lambert(0x4f93d8);
  g.add(mesh(box(1.55, 0.62, 2.9), paint, 0, 0.68, 0));
  addCab(g, 1.4, 0.66, 1, 1.28, 0.6, paint);
  g.add(mesh(box(1.35, 0.16, 1.3), MAT.woodLight, 0, 1.02, -0.72));
  for (const x of [-0.7, 0.7]) g.add(mesh(box(0.12, 0.34, 1.35), paint, x, 1.12, -0.74));
  g.add(mesh(box(1.5, 0.18, 0.16), MAT.trim, 0, 0.48, 1.46));
  addLamps(g, 0.52, 0.78, 1.44);
  addWheels(g, [[-0.74, 0.9, 0.32], [0.74, 0.9, 0.32], [-0.74, -0.95, 0.32], [0.74, -0.95, 0.32]], 0.24, 0xe8edf2);
  addCargo(g, 1.2, -0.7);
  return g;
}

export function makeVan(): THREE.Group {
  return stamp('van', buildVan);
}

function makeLorry(cabPaint: THREE.Material, boxPaint: THREE.Material, stripe: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(box(1.5, 0.24, 4.1), MAT.tire, 0, 0.58, -0.05));
  g.add(mesh(box(1.75, 0.75, 1.25), cabPaint, 0, 0.98, 1.38));
  addCab(g, 1.6, 0.68, 1.05, 1.66, 1.32, cabPaint);
  g.add(mesh(box(1.9, 1.5, 2.8), boxPaint, 0, 1.45, -0.62));
  g.add(shadowless(box(1.94, 0.26, 2.6), stripe, 0, 1.3, -0.62));
  g.add(mesh(box(1.7, 0.2, 0.18), MAT.trim, 0, 0.6, 2.02));
  addLamps(g, 0.6, 0.95, 2, 0.14);
  addWheels(
    g,
    [[-0.84, 1.3, 0.38], [0.84, 1.3, 0.38], [-0.84, -0.35, 0.38], [0.84, -0.35, 0.38], [-0.84, -1.4, 0.38], [0.84, -1.4, 0.38]],
    0.26,
    0xe8edf2,
  );
  addCargo(g, 1.15, -0.4);
  return g;
}

export function makeTruck(): THREE.Group {
  return stamp('truck', () => makeLorry(lambert(0xef7a5a), MAT.trim, lambert(0xef7a5a)));
}

export function makeFreightTruck(): THREE.Group {
  const g = stamp('freight', () => makeLorry(lambert(0x3f8f86), MAT.trim, lambert(0x3f8f86)));
  g.scale.setScalar(1.18);
  return g;
}

export function makeVipTruck(): THREE.Group {
  return stamp('vip', () => {
    const gold = lambert(0xf6c945, { emissive: 0xc4922a, emissiveIntensity: 0.3 });
    const cream = lambert(0xfff1c2, { emissive: 0xf0c43a, emissiveIntensity: 0.12 });
    return makeLorry(gold, cream, gold);
  });
}

export function makeTractor(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(box(0.95, 0.66, 1.6), MAT.tractor, 0, 0.98, 0.62));
  g.add(mesh(box(0.8, 0.42, 0.1), MAT.tire, 0, 0.98, 1.42));
  g.add(mesh(box(1.25, 0.5, 1.2), MAT.tractor, 0, 0.88, -0.6));
  addCab(g, 1.05, 0.92, 0.95, 1.6, -0.5, MAT.tractor);
  for (const x of [-0.86, 0.86]) g.add(mesh(box(0.42, 0.16, 1.15), MAT.tractor, x, 1.32, -0.75));
  g.add(mesh(cylinder(0.06, 0.07, 0.8), MAT.tire, 0.28, 1.66, 0.75));
  addLamps(g, 0.3, 1.12, 1.44, 0.1);
  const header = mesh(box(2.6, 0.26, 0.5), MAT.straw, 0, 0.36, 1.75);
  header.name = 'header';
  g.add(header);
  addWheels(g, [[-0.66, 0.95, 0.4], [0.66, 0.95, 0.4], [-0.86, -0.72, 0.66], [0.86, -0.72, 0.66]], 0.36);
  return bake(g);
}

export function makeCombine(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(box(2, 1.25, 2.9), MAT.combine, 0, 1.25, -0.35));
  g.add(mesh(box(1.7, 0.4, 1.7), lambert(0xfff0c0), 0, 1.98, -0.9));
  addCab(g, 1.35, 0.95, 0.95, 1.95, 0.72, MAT.combine);
  g.add(shadowless(box(2.04, 0.2, 2.5), lambert(0x4f9d4a), 0, 1.05, -0.4));
  const spout = mesh(cylinder(0.12, 0.12, 1.7), MAT.combine, 1.05, 2.3, -0.5);
  spout.rotation.x = 1.15;
  g.add(spout);
  const reel = new THREE.Group();
  reel.name = 'reel';
  reel.position.set(0, 0.78, 1.98);
  const drum = mesh(cylinder(0.14, 0.14, 2.8), MAT.tire);
  drum.rotation.z = Math.PI / 2;
  reel.add(drum);
  for (let i = 0; i < 6; i++) {
    const arm = new THREE.Group();
    arm.rotation.x = (i * Math.PI) / 3;
    arm.add(mesh(box(2.8, 0.08, 0.1), MAT.barn, 0, 0.44, 0));
    for (const x of [-1.3, 1.3]) arm.add(shadowless(box(0.06, 0.44, 0.06), MAT.tire, x, 0.22, 0));
    reel.add(arm);
  }
  g.add(reel, mesh(box(3.1, 0.34, 0.7), MAT.barn, 0, 0.36, 1.6));
  addLamps(g, 0.75, 1.55, 1.12, 0.13);
  addWheels(g, [[-1.08, 0.6, 0.62], [1.08, 0.6, 0.62], [-1.02, -1.3, 0.44], [1.02, -1.3, 0.44]], 0.4);
  return bake(g);
}

export function makeHauler(): THREE.Group {
  const g = new THREE.Group();
  const paint = lambert(0x5b8fe0);
  g.add(mesh(box(1.45, 0.5, 2.6), paint, 0, 0.66, 0));
  addCab(g, 1.3, 0.72, 0.85, 1.25, 0.72, paint);
  g.add(mesh(box(1.35, 0.14, 1.3), MAT.woodLight, 0, 0.95, -0.58));
  for (const x of [-0.68, 0.68]) g.add(mesh(box(0.1, 0.42, 1.35), MAT.wood, x, 1.1, -0.58));
  g.add(mesh(box(1.4, 0.42, 0.1), MAT.wood, 0, 1.1, -1.24));
  addLamps(g, 0.48, 0.74, 1.3);
  addWheels(g, [[-0.7, 0.78, 0.32], [0.7, 0.78, 0.32], [-0.7, -0.82, 0.32], [0.7, -0.82, 0.32]], 0.24);
  return bake(g);
}

export function makeSeeder(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(box(1.5, 0.5, 1.9), MAT.renki, 0, 0.7, 0));
  addCab(g, 1, 0.75, 0.75, 1.3, 0.35, MAT.renki);
  g.add(mesh(box(1.4, 0.62, 0.72), lambert(0xf5cf7e), 0, 1.22, -0.55));
  g.add(mesh(box(2.4, 0.14, 0.24), MAT.wood, 0, 0.4, -1.15));
  for (let i = 0; i < 6; i++) g.add(mesh(cylinder(0.05, 0.03, 0.4), MAT.tire, -1 + i * 0.4, 0.22, -1.15));
  addLamps(g, 0.45, 0.8, 0.95);
  addWheels(g, [[-0.78, 0.6, 0.36], [0.78, 0.6, 0.36], [-0.78, -0.6, 0.36], [0.78, -0.6, 0.36]], 0.24);
  return bake(g);
}
