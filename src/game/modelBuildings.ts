import * as THREE from 'three';
import { bake } from './modelBake';
import { CANVAS_CREAM, CANVAS_RED, MAT, ball, box, cylinder, lambert, mesh, shadowless } from './modelKit';
import { makeLabelSprite } from './modelLabels';

interface House {
  w: number;
  h: number;
  d: number;
  rise: number;
  wall: THREE.Material;
  roof: number;
}

function makeHouse({ w, h, d, rise, wall, roof }: House): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(box(w + 0.24, 0.36, d + 0.24), MAT.rock, 0, 0.18, 0));
  g.add(mesh(box(w, h, d), wall, 0, h / 2, 0));

  const gable = new THREE.Shape();
  gable.moveTo(-w / 2 + 0.08, 0);
  gable.lineTo(w / 2 - 0.08, 0);
  gable.lineTo(0, rise);
  const attic = new THREE.ExtrudeGeometry(gable, { depth: d - 0.1, bevelEnabled: false });
  attic.translate(0, 0, -(d - 0.1) / 2);
  g.add(mesh(attic, wall, 0, h - 0.06, 0));

  const angle = Math.atan2(rise, w / 2);
  const slope = Math.hypot(w / 2, rise) + 0.55;
  for (const side of [-1, 1]) {
    const mid = slope / 2;
    const slab = mesh(box(slope, 0.26, d + 0.9), lambert(roof), side * Math.cos(angle) * mid, h + rise + 0.1 - Math.sin(angle) * mid, 0);
    slab.rotation.z = -side * angle;
    g.add(slab);
  }
  const ridge = mesh(new THREE.CapsuleGeometry(0.17, d + 0.7, 4, 10), MAT.trim, 0, h + rise + 0.2, 0);
  ridge.rotation.x = Math.PI / 2;
  g.add(ridge);
  return g;
}

function addWindow(g: THREE.Group, x: number, y: number, z: number, w = 1.15, h = 1): void {
  g.add(mesh(box(w + 0.26, h + 0.26, 0.14), MAT.trim, x, y, z));
  g.add(shadowless(box(w, h, 0.12), MAT.window, x, y, z + 0.05));
  g.add(shadowless(box(0.08, h, 0.06), MAT.trim, x, y, z + 0.12));
  g.add(mesh(box(w + 0.4, 0.14, 0.3), MAT.trim, x, y - h / 2 - 0.15, z + 0.08));
}

function addDoor(g: THREE.Group, x: number, z: number, w: number, h: number, color: number): void {
  g.add(mesh(box(w + 0.3, h + 0.16, 0.14), MAT.trim, x, h / 2 + 0.08, z));
  g.add(mesh(box(w, h, 0.14), lambert(color), x, h / 2, z + 0.06));
  g.add(shadowless(ball(0.08), MAT.straw, x + w * 0.34, h * 0.48, z + 0.17));
}

function addAwning(g: THREE.Group, x: number, y: number, z: number, w: number): void {
  const stripes = Math.round(w / 0.5);
  for (let i = 0; i < stripes; i++) {
    const stripe = mesh(box(w / stripes, 0.1, 1.3), i % 2 ? CANVAS_CREAM : CANVAS_RED, x + (i + 0.5 - stripes / 2) * (w / stripes), y, z + 0.55);
    stripe.rotation.x = 0.32;
    g.add(stripe);
  }
}

function addPlanter(g: THREE.Group, x: number, z: number, bloom: number): void {
  g.add(mesh(box(1.1, 0.4, 0.46), MAT.wood, x, 0.24, z));
  for (let i = 0; i < 3; i++) {
    g.add(mesh(ball(0.2), MAT.leafLite, x + (i - 1) * 0.32, 0.52, z));
    g.add(shadowless(ball(0.1), lambert(bloom), x + (i - 1) * 0.32, 0.72, z + 0.06));
  }
}

function addLabel(g: THREE.Group, title: string, sub: string, y: number): void {
  const label = makeLabelSprite(title, sub);
  label.position.set(0, y, 0);
  g.add(label);
}

function addUpgradeBits(g: THREE.Group, color: number, front: number): void {
  const extra = new THREE.Group();
  extra.name = 'upgradeBits';
  extra.visible = false;
  extra.add(mesh(cylinder(0.5, 0.55, 1.7), lambert(color), 3.9, 0.85, -1.2));
  extra.add(mesh(ball(0.5), MAT.siloDark, 3.9, 1.7, -1.2));
  extra.add(mesh(box(1.5, 0.5, 0.12), MAT.woodLight, 0, 3.05, front));
  extra.add(shadowless(ball(0.15), MAT.straw, 0, 3.05, front + 0.08));
  g.add(extra);
}

export function makeBarn(): THREE.Group {
  const g = makeHouse({ w: 8.4, h: 3.5, d: 6.2, rise: 2.3, wall: MAT.barn, roof: 0x94798a });
  addDoor(g, 0, 3.12, 2.3, 2.5, 0xb8453a);
  for (const side of [-1, 1]) {
    const brace = mesh(box(3.05, 0.14, 0.08), MAT.trim, 0, 1.25, 3.28);
    brace.rotation.z = side * 0.82;
    g.add(brace);
    addWindow(g, side * 2.75, 1.95, 3.1);
    g.add(mesh(box(0.26, 3.4, 0.26), MAT.trim, side * 4.12, 1.72, 3.04));
  }
  const loft = mesh(cylinder(0.55, 0.55, 0.16), MAT.trim, 0, 4.25, 3.1);
  loft.rotation.x = Math.PI / 2;
  const glass = shadowless(cylinder(0.42, 0.42, 0.18), MAT.window, 0, 4.25, 3.14);
  glass.rotation.x = Math.PI / 2;
  g.add(loft, glass);
  addLabel(g, 'VILJAVARASTO', 'Myynti', 7.2);
  return bake(g);
}

export function makeMill(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(cylinder(2.35, 2.5, 0.5), MAT.rock, 0, 0.25, 0));
  g.add(mesh(cylinder(1.5, 2.2, 4.3), MAT.mill, 0, 2.4, 0));
  g.add(mesh(cylinder(1.72, 1.72, 0.22), MAT.wood, 0, 4.5, 0));
  g.add(mesh(new THREE.SphereGeometry(1.62, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2), lambert(0xc4614a), 0, 4.55, 0));
  addDoor(g, 0, 2.12, 0.95, 1.7, 0x9c6a3e);
  const hub = new THREE.Group();
  hub.name = 'sails';
  hub.position.set(0, 3.9, 1.95);
  const axle = mesh(cylinder(0.22, 0.22, 0.6), MAT.wood, 0, 0, 0.1);
  axle.rotation.x = Math.PI / 2;
  hub.add(axle);
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    arm.add(mesh(box(0.12, 2.7, 0.1), MAT.wood, 0, 1.35, 0.26));
    arm.add(mesh(box(0.62, 1.9, 0.06), MAT.trim, 0.26, 1.65, 0.24));
    hub.add(arm);
  }
  g.add(hub);
  addUpgradeBits(g, 0xf3e6c8, 2.6);
  addLabel(g, 'Mylly', '', 7);
  return bake(g);
}

export function makeScenicWindmill(): THREE.Group {
  const g = makeMill();
  g.scale.setScalar(0.72);
  return g;
}

export function makeBakery(): THREE.Group {
  const g = makeHouse({ w: 6.6, h: 2.9, d: 5.2, rise: 1.7, wall: MAT.bakery, roof: 0xc4614a });
  addDoor(g, 0, 2.62, 1.3, 2, 0x9a4a30);
  addWindow(g, -2.05, 1.6, 2.6);
  addWindow(g, 2.05, 1.6, 2.6);
  addAwning(g, -2.05, 2.5, 2.6, 1.9);
  addAwning(g, 2.05, 2.5, 2.6, 1.9);
  const chimney = mesh(box(0.85, 2.4, 0.85), MAT.barnDark, 2.1, 4.2, -1.2);
  g.add(chimney, mesh(box(1.05, 0.22, 1.05), MAT.rock, 2.1, 5.4, -1.2));
  const smoke = new THREE.Group();
  smoke.name = 'smoke';
  smoke.position.set(2.1, 5.6, -1.2);
  for (let i = 0; i < 4; i++) {
    const puff = shadowless(ball(0.24 + i * 0.05), MAT.smoke, 0, i * 0.38, 0);
    puff.name = 'puff';
    puff.userData.baseY = i * 0.38;
    smoke.add(puff);
  }
  g.add(smoke);
  addUpgradeBits(g, 0xf0b878, 2.8);
  addLabel(g, 'Leipomo', '', 6.2);
  return bake(g);
}

export function makeSilo(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(cylinder(1.6, 1.7, 0.4), MAT.rock, 0, 0.2, 0));
  g.add(mesh(cylinder(1.35, 1.35, 5.1), MAT.silo, 0, 2.75, 0));
  for (let i = 0; i < 4; i++) g.add(shadowless(cylinder(1.4, 1.4, 0.12), MAT.siloDark, 0, 1.1 + i * 1.15, 0));
  g.add(mesh(new THREE.SphereGeometry(1.42, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2), MAT.siloDark, 0, 5.25, 0));
  g.add(mesh(ball(0.2), MAT.straw, 0, 6.7, 0));
  addLabel(g, 'Siilo', '', 7.4);
  return bake(g);
}

export function makeOffice(): THREE.Group {
  const g = makeHouse({ w: 5.4, h: 2.7, d: 4.2, rise: 1.4, wall: lambert(0xe9e2f0), roof: 0x5878a8 });
  addDoor(g, 0, 2.12, 1.15, 1.85, 0x5878a8);
  addWindow(g, -1.7, 1.5, 2.1, 0.95, 0.9);
  const dial = mesh(cylinder(0.24, 0.24, 0.1), MAT.straw, 1.7, 0.72, 2.62);
  dial.rotation.x = Math.PI / 2;
  g.add(mesh(box(1.05, 1.2, 0.8), lambert(0x71808f), 1.7, 0.68, 2.2), dial);
  addLabel(g, 'TILITOIMISTO', 'Kassakaappi', 5.3);
  return bake(g);
}

export function makeWorkshop(): THREE.Group {
  const g = makeHouse({ w: 4.8, h: 2.3, d: 3.8, rise: 1.3, wall: MAT.woodLight, roof: 0x5f8f86 });
  addDoor(g, -1.1, 1.92, 1.1, 1.65, 0x5f8f86);
  addWindow(g, 1.2, 1.5, 1.9, 1, 0.75);
  g.add(mesh(box(1.7, 0.2, 0.75), MAT.wood, 1.2, 0.72, 2.45));
  g.add(mesh(box(0.55, 0.3, 0.3), lambert(0x7d848c), 1.4, 0.95, 2.45));
  for (const x of [0.5, 1.9]) g.add(mesh(box(0.14, 0.65, 0.6), MAT.wood, x, 0.34, 2.45));
  addLabel(g, 'TYÖKALUPAJA', 'Varusteet', 4.7);
  return bake(g);
}

export function makeOilPress(): THREE.Group {
  const g = makeHouse({ w: 6.2, h: 2.8, d: 5, rise: 1.5, wall: MAT.oil, roof: 0x7a8f4a });
  addDoor(g, 0, 2.52, 1.3, 1.95, 0x7a8f4a);
  addWindow(g, -1.95, 1.55, 2.5);
  g.add(mesh(cylinder(0.85, 0.95, 2.1), lambert(0xc9d0d6), 2.2, 1.05, 2.9));
  g.add(mesh(ball(0.86), lambert(0xc9d0d6), 2.2, 2.1, 2.9));
  const pipe = mesh(cylinder(0.14, 0.14, 1.6), lambert(0xe0b43a), 2.2, 2.55, 2.1);
  pipe.rotation.x = Math.PI / 2;
  g.add(pipe);
  addUpgradeBits(g, 0xe9c05a, 2.7);
  addLabel(g, 'ÖLJYNPURISTAMO', 'Kylmäpuristus', 5.7);
  return bake(g);
}

export function makeBrewery(): THREE.Group {
  const g = makeHouse({ w: 6.6, h: 2.9, d: 5.2, rise: 1.8, wall: MAT.brew, roof: 0x4f6a72 });
  addDoor(g, 0, 2.62, 1.3, 2, 0x4f6a72);
  for (const x of [-2.2, 2.2]) {
    g.add(mesh(cylinder(0.82, 0.82, 1.7), lambert(0xe08a4a), x, 0.95, 3));
    g.add(mesh(new THREE.SphereGeometry(0.82, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), lambert(0xf0a565), x, 1.8, 3));
    for (const y of [0.5, 1.4]) g.add(shadowless(cylinder(0.86, 0.86, 0.1), MAT.straw, x, y, 3));
  }
  addUpgradeBits(g, 0xe08a4a, 2.8);
  addLabel(g, 'KÄSITYÖPANIMO', 'Tilajuoma', 6.1);
  return bake(g);
}

export function makeFarmShop(): THREE.Group {
  const g = makeHouse({ w: 7.2, h: 2.9, d: 5.4, rise: 1.7, wall: MAT.shop, roof: 0x3f9d92 });
  addDoor(g, 0, 2.72, 1.3, 2, 0x3f9d92);
  addWindow(g, -2.25, 1.5, 2.7, 1.4, 1);
  addWindow(g, 2.25, 1.5, 2.7, 1.4, 1);
  addAwning(g, 0, 2.6, 2.7, 6.4);
  addPlanter(g, -2.25, 3.25, 0xff7f9a);
  addPlanter(g, 2.25, 3.25, 0xffd24a);
  addUpgradeBits(g, 0xf5cf7e, 2.9);
  addLabel(g, 'TILAKAUPPA', 'Kahvila', 6);
  return bake(g);
}

export function makeExportTerminal(): THREE.Group {
  const g = makeHouse({ w: 8.4, h: 3.3, d: 5.6, rise: 1.3, wall: MAT.exportHall, roof: 0x3d5878 });
  addDoor(g, 0, 2.82, 2.5, 2.4, 0x3d5878);
  addWindow(g, -2.8, 1.9, 2.8);
  g.add(mesh(box(7.6, 0.3, 2.2), MAT.woodLight, 0, 0.2, 3.6));
  g.add(mesh(box(0.3, 4.4, 0.3), MAT.combine, 3.4, 2.4, 3.6));
  g.add(mesh(box(2.6, 0.26, 0.26), MAT.combine, 2.3, 4.5, 3.6));
  g.add(mesh(box(0.9, 0.7, 0.7), CANVAS_RED, 1.3, 3.1, 3.6));
  addUpgradeBits(g, 0x7ba3c8, 3);
  addLabel(g, 'VIENTITERMINAALI', 'Rahti', 6.1);
  return bake(g);
}
