import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ITEMS, wx, wz } from '../config';
import type { ProductFlow } from '../systems/chains';
import { dummy, tint } from './gfx';
import type { RenderState } from './types';

const DOT_POOL = 420;
const DOT_GAP = 34;
const DOT_SPEED = 42;

function arrow(size: number, lift: number, light: number): THREE.BufferGeometry {
  const cone = new THREE.ConeGeometry(0.2 * size, 0.46 * size, 3);
  cone.rotateX(Math.PI / 2);
  cone.scale(1, 0.25, 1);
  cone.translate(0, lift, 0);
  const colors = new Float32Array(cone.getAttribute('position').count * 3).fill(light);
  cone.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return cone;
}

export class FlowView {
  private dots: THREE.InstancedMesh;

  constructor(scene: THREE.Scene) {
    const material = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    this.dots = new THREE.InstancedMesh(mergeGeometries([arrow(1.5, -0.05, 0.3), arrow(1, 0.02, 1)]), material, DOT_POOL);
    this.dots.frustumCulled = false;
    this.dots.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.dots);
  }

  update(state: RenderState): void {
    let n = 0;
    for (const flow of state.flows) n = this.placeFlow(flow, state.time, n);
    this.dots.count = n;
    this.dots.instanceMatrix.needsUpdate = true;
    if (this.dots.instanceColor) this.dots.instanceColor.needsUpdate = true;
  }

  private placeFlow(flow: ProductFlow, time: number, start: number): number {
    let n = start;
    let next = flow.moving ? (time * DOT_SPEED) % DOT_GAP : 0;
    const size = flow.moving ? 1 : 0.55;
    tint.set(ITEMS[flow.item].color);
    if (!flow.moving) tint.multiplyScalar(0.6);
    for (let i = 1; i < flow.path.length; i++) {
      const [ax, ay] = flow.path[i - 1];
      const [bx, by] = flow.path[i];
      const length = Math.hypot(bx - ax, by - ay);
      while (next < length && n < DOT_POOL) {
        const u = next / length;
        dummy.position.set(wx(ax + (bx - ax) * u), 0.14, wz(ay + (by - ay) * u));
        dummy.rotation.set(0, Math.atan2(bx - ax, by - ay), 0);
        dummy.scale.setScalar(size);
        dummy.updateMatrix();
        this.dots.setMatrixAt(n, dummy.matrix);
        this.dots.setColorAt(n, tint);
        n += 1;
        next += DOT_GAP;
      }
      next -= length;
    }
    return n;
  }
}
