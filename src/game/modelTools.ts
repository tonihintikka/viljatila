import * as THREE from 'three';
import { bake } from './modelBake';
import { BLADE, GOLD, MAT, SLASH, STEEL, ball, box, cylinder, lambert, mesh } from './modelKit';

export function makeHarvestTool(level: number): THREE.Group {
  const tool = new THREE.Group();
  tool.name = 'tool';
  tool.position.set(0.38, 0.7, 0.08);
  const n = Math.max(0, Math.floor(level));
  const tier = n <= 0 ? 0 : n === 1 ? 1 : n === 2 ? 2 : n <= 4 ? 3 : 4;
  if (tier === 0) {
    const handle = mesh(cylinder(0.022, 0.022, 0.42), MAT.woodLight, 0, 0.04, 0);
    handle.rotation.z = 0.55;
    const blade = mesh(new THREE.TorusGeometry(0.12, 0.02, 4, 8, Math.PI), lambert(0xc4b48a), 0.1, 0.26, 0);
    blade.rotation.z = -0.55;
    tool.add(handle, blade);
  } else if (tier === 1) {
    const handle = mesh(cylinder(0.028, 0.028, 1.05), MAT.woodLight, 0, 0.18, 0);
    handle.rotation.z = 0.22;
    const blade = mesh(new THREE.TorusGeometry(0.26, 0.026, 4, 10, Math.PI * 0.95), BLADE, 0.2, 0.68, 0);
    blade.rotation.z = -0.28;
    const grip = mesh(cylinder(0.03, 0.03, 0.16), MAT.wood, -0.08, 0.02, 0);
    tool.add(handle, blade, grip);
  } else {
    tool.visible = false;
  }
  ownMaterials(tool);
  tool.userData.tier = tier;
  tool.userData.level = n;
  return tool;
}

function makeScytheBlade(gold: boolean): THREE.Group {
  const g = new THREE.Group();
  const handle = mesh(cylinder(0.03, 0.03, 0.95), gold ? GOLD : MAT.woodLight, 0, 0, 0);
  handle.rotation.z = Math.PI / 2;
  const blade = mesh(
    new THREE.TorusGeometry(0.32, 0.038, 5, 12, Math.PI * 0.98),
    gold ? GOLD : STEEL,
    0.52,
    0.1,
    0,
  );
  blade.rotation.z = -0.35;
  g.add(handle, blade);
  return g;
}

export function makeOrbitTools(level: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'orbitTools';
  const n = Math.max(0, Math.floor(level));
  const count = n >= 5 ? 4 : n >= 3 ? 3 : n >= 2 ? 2 : 0;
  g.userData.tier = n >= 5 ? 4 : n >= 3 ? 3 : n >= 2 ? 2 : 0;
  g.userData.level = n;
  for (let i = 0; i < count; i++) {
    const arm = new THREE.Group();
    arm.name = `orbit-${i}`;
    arm.rotation.y = (i * Math.PI * 2) / count;
    const scythe = makeScytheBlade(true);
    scythe.position.set(n >= 5 ? 1.28 : 1.12, 0.78, 0);
    arm.add(scythe);
    g.add(arm);
  }
  const trail = mesh(
    new THREE.TorusGeometry(n >= 5 ? 1.52 : n >= 3 ? 1.38 : 1.18, n >= 3 ? 0.055 : 0.042, 6, 24),
    SLASH,
    0,
    0.7,
    0,
  );
  trail.rotation.x = Math.PI / 2;
  trail.name = 'slashTrail';
  trail.visible = count > 0;
  g.add(trail);
  ownMaterials(g);
  g.visible = count > 0;
  return g;
}

export function makeBackpack(level: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'backpack';
  const n = Math.max(0, Math.floor(level));
  const tier = n <= 0 ? 0 : n <= 2 ? 1 : n <= 4 ? 2 : n <= 6 ? 3 : n <= 8 ? 4 : n <= 10 ? 5 : 6;
  g.userData.tier = tier;
  g.userData.level = n;
  if (tier === 0) {
    const sack = mesh(ball(0.24), lambert(0xc4b48a), 0, 0.78, -0.34);
    sack.scale.set(1.1, 1.2, 0.78);
    const tie = mesh(new THREE.TorusGeometry(0.09, 0.02, 4, 8), MAT.wood, 0, 0.98, -0.3);
    tie.rotation.x = Math.PI / 2;
    g.add(sack, tie);
  } else if (tier === 1) {
    const body = mesh(box(0.46, 0.5, 0.28), lambert(0x7a4a28), 0, 0.8, -0.38);
    const flap = mesh(box(0.48, 0.14, 0.3), lambert(0x5a3418), 0, 1.06, -0.38);
    const strapL = mesh(box(0.06, 0.48, 0.05), lambert(0x3b2a1a), -0.14, 0.94, -0.18);
    const strapR = mesh(box(0.06, 0.48, 0.05), lambert(0x3b2a1a), 0.14, 0.94, -0.18);
    g.add(body, flap, strapL, strapR);
  } else if (tier === 2) {
    const frame = mesh(box(0.54, 0.6, 0.1), MAT.wood, 0, 0.84, -0.46);
    const body = mesh(box(0.5, 0.56, 0.3), lambert(0x6b4a32), 0, 0.84, -0.36);
    const strapL = mesh(box(0.065, 0.56, 0.05), lambert(0x3b2a1a), -0.16, 0.96, -0.16);
    const strapR = mesh(box(0.065, 0.56, 0.05), lambert(0x3b2a1a), 0.16, 0.96, -0.16);
    g.add(frame, body, strapL, strapR);
  } else if (tier === 3) {
    const frame = mesh(box(0.6, 0.68, 0.1), lambert(0x8d939c), 0, 0.86, -0.5);
    const body = mesh(box(0.54, 0.62, 0.32), lambert(0x5a3a22), 0, 0.86, -0.36);
    const pouchL = mesh(box(0.18, 0.28, 0.2), lambert(0x7a4a28), -0.36, 0.74, -0.32);
    const pouchR = mesh(box(0.18, 0.28, 0.2), lambert(0x7a4a28), 0.36, 0.74, -0.32);
    const strapL = mesh(box(0.07, 0.6, 0.05), lambert(0x2a1c10), -0.17, 0.98, -0.16);
    const strapR = mesh(box(0.07, 0.6, 0.05), lambert(0x2a1c10), 0.17, 0.98, -0.16);
    g.add(frame, body, pouchL, pouchR, strapL, strapR);
  } else if (tier === 4) {
    const frame = mesh(box(0.64, 0.72, 0.1), GOLD, 0, 0.88, -0.52);
    const body = mesh(box(0.58, 0.66, 0.34), lambert(0x4a2e18), 0, 0.88, -0.36);
    const pouchL = mesh(box(0.2, 0.3, 0.22), lambert(0x6b4a32), -0.4, 0.76, -0.32);
    const pouchR = mesh(box(0.2, 0.3, 0.22), lambert(0x6b4a32), 0.4, 0.76, -0.32);
    const trim = mesh(box(0.6, 0.07, 0.36), GOLD, 0, 1.22, -0.36);
    const strapL = mesh(box(0.07, 0.64, 0.05), GOLD, -0.18, 1.0, -0.16);
    const strapR = mesh(box(0.07, 0.64, 0.05), GOLD, 0.18, 1.0, -0.16);
    g.add(frame, body, pouchL, pouchR, trim, strapL, strapR);
  } else if (tier === 5) {
    const frame = mesh(box(0.68, 0.76, 0.1), lambert(0x7ec8ff), 0, 0.9, -0.54);
    const body = mesh(box(0.6, 0.7, 0.36), lambert(0x2f4a6b), 0, 0.9, -0.36);
    const star = mesh(new THREE.OctahedronGeometry(0.1, 0), GOLD, 0, 1.18, -0.52);
    const strapL = mesh(box(0.07, 0.66, 0.05), GOLD, -0.18, 1.02, -0.16);
    const strapR = mesh(box(0.07, 0.66, 0.05), GOLD, 0.18, 1.02, -0.16);
    g.add(frame, body, star, strapL, strapR);
  } else {
    const frame = mesh(box(0.72, 0.8, 0.12), GOLD, 0, 0.92, -0.56);
    const body = mesh(box(0.64, 0.74, 0.38), lambert(0x3a2416), 0, 0.92, -0.36);
    const crown = mesh(new THREE.ConeGeometry(0.12, 0.16, 5), GOLD, 0, 1.38, -0.4);
    const strapL = mesh(box(0.075, 0.7, 0.05), GOLD, -0.2, 1.04, -0.16);
    const strapR = mesh(box(0.075, 0.7, 0.05), GOLD, 0.2, 1.04, -0.16);
    g.add(frame, body, crown, strapL, strapR);
  }
  return bake(g);
}

// Fever tints these materials, so the tools cannot share the painted ones.
function ownMaterials(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) o.material = (o.material as THREE.Material).clone();
  });
}
