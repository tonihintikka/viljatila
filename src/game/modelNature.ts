import * as THREE from 'three';
import { MAT, ball, cylinder, mesh } from './modelKit';

export function makeTree(variant = 0): THREE.Group {
  const g = new THREE.Group();
  const main = variant % 2 === 0 ? MAT.leaf : MAT.leafLite;
  const size = 1 + (variant % 3) * 0.14;
  g.add(mesh(cylinder(0.13, 0.22, 1.3), MAT.wood, 0, 0.65, 0));
  if (variant % 4 === 0) {
    for (let i = 0; i < 3; i++) {
      const tier = new THREE.ConeGeometry((1.05 - i * 0.25) * size, 1.25, 20);
      g.add(mesh(tier, i === 1 ? MAT.leafLite : MAT.leaf, 0, 1.45 + i * 0.72, 0));
    }
    return g;
  }
  g.add(mesh(ball(0.95 * size), main, 0, 2.05, 0));
  g.add(mesh(ball(0.62 * size), MAT.leafLite, 0.55, 2.45, 0.3));
  g.add(mesh(ball(0.58 * size), main, -0.58, 1.8, 0.25));
  return g;
}

export function makeBush(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(ball(0.46), MAT.leaf, 0, 0.3, 0));
  g.add(mesh(ball(0.34), MAT.leafLite, 0.36, 0.24, 0.12));
  g.add(mesh(ball(0.28), MAT.leafLite, -0.32, 0.2, 0.16));
  return g;
}

export function makeRock(): THREE.Mesh {
  const rock = mesh(ball(0.4), MAT.rock, 0, 0.14, 0);
  rock.scale.set(1.2, 0.72, 0.95);
  return rock;
}
