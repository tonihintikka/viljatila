import * as THREE from 'three';
import { bake, stamp } from './modelBake';
import { CANVAS_CREAM, CANVAS_RED, LANTERN, MAT, ball, box, cylinder, lambert, mesh, shadowless } from './modelKit';
import { makeLabelSprite } from './modelLabels';

export { MAT } from './modelKit';
export * from './modelLabels';
export * from './modelTools';
export * from './modelBuildings';
export * from './modelCharacters';
export * from './modelNature';
export * from './modelVehicles';

export function makeUnlockPad(): THREE.Group {
  const g = new THREE.Group();
  const base = shadowless(cylinder(1.15, 1.15, 0.12), MAT.pad, 0, 0.06, 0);
  const ring = shadowless(new THREE.TorusGeometry(1.12, 0.07, 6, 20), MAT.padGlow, 0, 0.14, 0);
  ring.rotation.x = Math.PI / 2;
  const fill = shadowless(cylinder(0.95, 0.95, 0.04), MAT.padGlow, 0, 0.13, 0);
  fill.name = 'fill';
  fill.scale.set(0.05, 1, 0.05);
  g.add(base, ring, fill);
  const label = makeLabelSprite('Avaa', '0 €');
  label.position.set(0, 2.1, 0);
  label.name = 'label';
  g.add(label);
  return g;
}

export function makeCashPad(): THREE.Group {
  const g = new THREE.Group();
  const base = shadowless(box(8.6, 0.12, 5.2), lambert(0x5cc27c), 0, 0.06, 0);
  const rim = shadowless(box(8.9, 0.1, 5.5), MAT.cash, 0, 0.04, 0);
  g.add(rim, base);
  const posts: [number, number][] = [
    [-4.2, -2.4],
    [4.2, -2.4],
    [-4.2, 2.4],
    [4.2, 2.4],
  ];
  for (const [x, z] of posts) {
    g.add(mesh(box(0.16, 0.42, 0.16), MAT.wood, x, 0.22, z));
  }
  const label = makeLabelSprite('Raha-alue', 'Kassa');
  label.name = 'label';
  label.position.set(0, 2.7, 0);
  g.add(label);
  return bake(g);
}

export function makeMarketStall(): THREE.Group {
  const g = new THREE.Group();
  const postGeo = cylinder(0.08, 0.1, 2.35);
  const posts: [number, number][] = [
    [-1.7, -1.05],
    [1.7, -1.05],
    [-1.7, 1.15],
    [1.7, 1.15],
  ];
  for (const [x, z] of posts) g.add(mesh(postGeo, MAT.wood, x, 1.18, z));

  for (let i = 0; i < 10; i++) {
    const stripe = mesh(
      box(0.42, 0.1, 2.85),
      i % 2 === 0 ? CANVAS_RED : CANVAS_CREAM,
      -1.89 + i * 0.42,
      2.52,
      0.08,
    );
    stripe.rotation.x = -0.22;
    g.add(stripe);
  }
  const valance = mesh(box(4.15, 0.28, 0.1), CANVAS_RED, 0, 2.22, 1.42);
  g.add(valance);
  for (let i = 0; i < 8; i++) {
    g.add(mesh(box(0.42, 0.18, 0.08), i % 2 === 0 ? CANVAS_CREAM : CANVAS_RED, -1.47 + i * 0.42, 2.08, 1.44));
  }

  const counter = mesh(box(3.3, 0.16, 0.85), MAT.woodLight, 0, 0.92, 0.55);
  const counterFront = mesh(box(3.3, 0.78, 0.12), MAT.wood, 0, 0.48, 0.96);
  const shelf = mesh(box(3.1, 0.08, 0.7), MAT.wood, 0, 0.42, 0.5);
  g.add(counter, counterFront, shelf);

  const crateA = makeCrate(-1.15, 0.28, -0.55);
  const crateB = makeCrate(1.15, 0.28, -0.55);
  const crateC = makeCrate(0, 0.28, -0.85);
  g.add(crateA, crateB, crateC);

  for (let i = 0; i < 3; i++) {
    const sheaf = mesh(cylinder(0.08, 0.11, 0.42), MAT.straw, -1.15, 0.62, -0.55 + (i - 1) * 0.12);
    sheaf.rotation.z = Math.PI / 2;
    g.add(sheaf);
  }
  g.add(mesh(box(0.28, 0.32, 0.2), lambert(0xf3efe2), 1.05, 0.62, -0.55));
  g.add(mesh(box(0.28, 0.32, 0.2), lambert(0xe8e0cc), 1.28, 0.62, -0.42));
  const loafA = mesh(new THREE.CapsuleGeometry(0.08, 0.22, 3, 6), lambert(0xc9843a), -0.12, 1.08, 0.55);
  loafA.rotation.z = Math.PI / 2;
  const loafB = mesh(new THREE.CapsuleGeometry(0.08, 0.22, 3, 6), lambert(0xb8732e), 0.16, 1.08, 0.55);
  loafB.rotation.z = Math.PI / 2;
  g.add(loafA, loafB);

  const signPost = mesh(cylinder(0.05, 0.05, 1.5), MAT.wood, 2.05, 0.75, 0.9);
  const sign = mesh(box(1.15, 0.55, 0.08), MAT.woodLight, 2.05, 1.55, 0.9);
  const emblem = mesh(cylinder(0.12, 0.12, 0.06), MAT.straw, 2.05, 1.55, 0.96);
  emblem.rotation.x = Math.PI / 2;
  g.add(signPost, sign, emblem);

  g.add(makeLantern(-1.45, 2.05, 1.05), makeLantern(1.45, 2.05, 1.05));

  const border: [number, number, number, number, number][] = [
    [0, 0.08, 2.15, 4.6, 0.16],
    [0, 0.08, -1.55, 4.6, 0.16],
    [-2.3, 0.08, 0.3, 0.16, 3.5],
    [2.3, 0.08, 0.3, 0.16, 3.5],
  ];
  for (const [x, y, z, w, d] of border) {
    g.add(mesh(box(w, 0.12, d), MAT.rock, x, y, z));
  }

  const dropCrate = makeCrate(0, 0.22, 1.82);
  dropCrate.scale.set(1.35, 1.15, 1.25);
  g.add(dropCrate);
  const drop = new THREE.Group();
  drop.name = 'marketDrop';
  drop.position.set(0, 0.48, 1.82);
  g.add(drop);

  const label = makeLabelSprite('MYYNTI', 'Viljatori');
  label.position.set(0, 3.35, 0);
  g.add(label);
  return bake(g);
}

function makeCrate(x: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(box(0.7, 0.38, 0.55), MAT.woodLight, x, y, z));
  g.add(mesh(box(0.74, 0.05, 0.08), MAT.wood, x, y + 0.18, z + 0.24));
  return g;
}

function makeLantern(x: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(cylinder(0.015, 0.015, 0.28), MAT.wood, x, y + 0.18, z));
  g.add(mesh(box(0.16, 0.2, 0.16), LANTERN, x, y, z));
  g.add(mesh(box(0.18, 0.04, 0.18), MAT.wood, x, y + 0.12, z));
  return g;
}

export function makeStationCrate(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(box(1.7, 0.12, 1.15), MAT.woodLight, 0, 0.08, 0));
  g.add(mesh(box(1.78, 0.22, 0.08), MAT.wood, 0, 0.16, 0.54));
  g.add(mesh(box(1.78, 0.22, 0.08), MAT.wood, 0, 0.16, -0.54));
  const stack = new THREE.Group();
  stack.name = 'dropStack';
  stack.position.set(0, 0.18, 0);
  g.add(stack);
  return bake(g);
}

export function makeDropItem(item: string): THREE.Object3D {
  return stamp(`item-${item}`, () => buildDropItem(item));
}

function buildDropItem(item: string): THREE.Group {
  const g = new THREE.Group();
  if (item === 'jauho') {
    g.add(mesh(box(0.28, 0.22, 0.2), lambert(0xf3efe2)));
  } else if (item === 'leipa') {
    const loaf = mesh(new THREE.CapsuleGeometry(0.08, 0.2, 3, 6), lambert(0xc9843a));
    loaf.rotation.z = Math.PI / 2;
    g.add(loaf);
  } else if (item === 'oljy') {
    const crate = mesh(box(0.3, 0.16, 0.22), MAT.woodLight);
    const bottle = mesh(cylinder(0.045, 0.05, 0.2), lambert(0xe0b43a), 0, 0.16, 0);
    g.add(crate, bottle);
  } else if (item === 'tilajuoma') {
    const crate = mesh(box(0.3, 0.14, 0.22), MAT.wood);
    const bottle = mesh(cylinder(0.04, 0.045, 0.22), lambert(0xc47a28), 0, 0.16, 0);
    g.add(crate, bottle);
  } else if (item === 'mansikka') {
    const crate = mesh(box(0.32, 0.12, 0.24), MAT.woodLight);
    const berryA = mesh(ball(0.07), MAT.berry, -0.06, 0.13, 0.02);
    const berryB = mesh(ball(0.065), MAT.berry, 0.06, 0.13, -0.02);
    const berryC = mesh(ball(0.06), lambert(0xff3b3b), 0, 0.16, 0.04);
    g.add(crate, berryA, berryB, berryC);
  } else if (item === 'rypsi') {
    const sack = mesh(box(0.26, 0.2, 0.18), lambert(0xc6d46a));
    const bloom = mesh(ball(0.09), MAT.rape, 0, 0.16, 0);
    const bloomB = mesh(ball(0.06), lambert(0xfff08a), 0.08, 0.14, 0.04);
    g.add(sack, bloom, bloomB);
  } else if (item === 'auringonkukka') {
    const crate = mesh(box(0.28, 0.12, 0.2), MAT.woodLight);
    const head = mesh(cylinder(0.12, 0.12, 0.04), lambert(0xf2b21b), 0, 0.14, 0);
    const disk = mesh(cylinder(0.055, 0.055, 0.05), lambert(0x5a3214), 0, 0.15, 0);
    g.add(crate, head, disk);
  } else if (item === 'maissi') {
    const cob = mesh(cylinder(0.05, 0.055, 0.28), lambert(0xf0d24a));
    cob.rotation.z = Math.PI / 2;
    g.add(cob);
  } else if (item === 'ohra') {
    const sheaf = mesh(cylinder(0.07, 0.1, 0.34), lambert(0xd9c27a));
    sheaf.rotation.z = Math.PI / 2;
    const tie = mesh(new THREE.TorusGeometry(0.06, 0.012, 4, 8), MAT.wood);
    tie.rotation.y = Math.PI / 2;
    g.add(sheaf, tie);
  } else {
    const sheaf = mesh(cylinder(0.07, 0.1, 0.36), lambert(0xe8c547));
    sheaf.rotation.z = Math.PI / 2;
    const tie = mesh(new THREE.TorusGeometry(0.065, 0.014, 4, 8), lambert(0xc4a46a));
    tie.rotation.y = Math.PI / 2;
    g.add(sheaf, tie);
  }
  return g;
}

export function makeCarryItem(item: string): THREE.Object3D {
  const obj = makeDropItem(item);
  obj.scale.setScalar(0.92);
  return obj;
}

export function makeStationPad(color: number): THREE.Mesh {
  return shadowless(box(2.4, 0.08, 1.6), lambert(color), 0, 0.04, 0);
}

export function cropGeometry(): THREE.BufferGeometry {
  const stem = cylinder(0.035, 0.05, 0.78);
  stem.translate(0, 0.39, 0);
  const head = ball(0.11);
  head.scale(0.85, 1.85, 0.85);
  head.translate(0, 0.88, 0);
  return mergeSimple([stem, head]);
}

function mergeSimple(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = new THREE.BufferGeometry();
  const positions: number[] = [];
  const normals: number[] = [];
  for (const geo of geos) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const pos = g.getAttribute('position');
    const nor = g.getAttribute('normal');
    for (let i = 0; i < pos.count; i++) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      normals.push(nor.getX(i), nor.getY(i), nor.getZ(i));
    }
  }
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return merged;
}

export function cashGeometry(): THREE.BufferGeometry {
  return box(0.52, 0.12, 0.3);
}

export function bundleGeometry(): THREE.BufferGeometry {
  return box(0.28, 0.12, 0.18);
}

export function makeMysteryCrate(): THREE.Group {
  const g = new THREE.Group();
  const wood = lambert(0xb07a3c, { emissive: 0xf0c43a, emissiveIntensity: 0.22 });
  const lid = mesh(box(0.92, 0.16, 0.72), lambert(0xd9a441, { emissive: 0xf0c43a, emissiveIntensity: 0.35 }), 0, 0.62, 0);
  const body = mesh(box(0.86, 0.52, 0.66), wood, 0, 0.3, 0);
  const band = mesh(box(0.9, 0.08, 0.7), lambert(0xf0c43a), 0, 0.34, 0);
  g.add(body, lid, band);
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.userData.owned = true;
  });
  return g;
}

export function setBuildingLevelVisual(rig: THREE.Group, level: number): void {
  const bits = rig.getObjectByName('upgradeBits');
  if (bits) bits.visible = level >= 3;
}
