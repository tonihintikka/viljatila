import * as THREE from 'three';
import { wx, wz } from '../config';
import { dummy } from './gfx';
import type { RenderState } from './types';

const SPARK_POOL = 48;

export class GoldenCropView {
  private sparks: THREE.InstancedMesh;

  constructor(scene: THREE.Scene) {
    this.sparks = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(0.07, 0),
      new THREE.MeshLambertMaterial({
        color: 0xffe08a,
        emissive: 0xf0c43a,
        emissiveIntensity: 0.85,
        flatShading: true,
      }),
      SPARK_POOL,
    );
    this.sparks.frustumCulled = false;
    this.sparks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sparks.count = 0;
    scene.add(this.sparks);
  }

  update(state: RenderState): void {
    let n = 0;
    for (const field of state.fields) {
      if (!field.unlocked) continue;
      for (const stalk of field.stalks) {
        if (!stalk.golden || stalk.growth < 1) continue;
        if (n >= SPARK_POOL) break;
        const bob = 0.92 + Math.sin(state.time * 5.2 + stalk.x * 0.08) * 0.12;
        dummy.position.set(wx(stalk.x), bob, wz(stalk.y));
        dummy.rotation.set(state.time * 2.4, state.time * 3.1 + stalk.y * 0.05, 0.4);
        const pulse = 0.85 + Math.sin(state.time * 7 + stalk.x) * 0.18;
        dummy.scale.setScalar(pulse);
        dummy.updateMatrix();
        this.sparks.setMatrixAt(n, dummy.matrix);
        n += 1;
      }
      if (n >= SPARK_POOL) break;
    }
    for (let i = n; i < SPARK_POOL; i++) {
      dummy.scale.set(0, 0, 0);
      dummy.updateMatrix();
      this.sparks.setMatrixAt(i, dummy.matrix);
    }
    this.sparks.count = SPARK_POOL;
    this.sparks.instanceMatrix.needsUpdate = true;
  }
}
