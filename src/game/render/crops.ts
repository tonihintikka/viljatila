import * as THREE from 'three';
import { CROPS, wx, wz } from '../config';
import { dummy, tint } from './gfx';
import type { RenderState } from './types';
import type { WorldView } from './world';

export class CropView {
  private particleMesh: THREE.InstancedMesh;

  constructor(scene: THREE.Scene) {
    this.particleMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.08, 5, 4),
      new THREE.MeshLambertMaterial({ flatShading: true }),
      128,
    );
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    scene.add(this.particleMesh);
  }

  updateCrops(state: RenderState, world: WorldView, cropStride: number): void {
    for (const field of state.fields) {
      const mesh = world.cropMeshes.get(field.id);
      if (!mesh) continue;
      const pop = world.advancePop(field.id, state.dt);
      mesh.visible = field.unlocked;
      if (!field.unlocked) {
        mesh.count = 0;
        continue;
      }
      let count = 0;
      for (let i = 0; i < field.stalks.length; i += cropStride) {
        const stalk = field.stalks[i];
        const g = Math.max(0.08, stalk.growth);
        const sway = Math.sin(state.time * 2.1 + stalk.x * 0.07 + stalk.y * 0.03) * 0.12 * g;
        dummy.position.set(wx(stalk.x), 0.04, wz(stalk.y));
        dummy.rotation.set(sway * 0.4, 0, sway);
        dummy.scale.set(1.15 * pop, (0.28 + g * 1.35) * pop, 1.15 * pop);
        dummy.updateMatrix();
        mesh.setMatrixAt(count, dummy.matrix);
        tint.set(stalk.growth >= 1 ? CROPS[field.crop].head : stalk.growth > 0.35 ? '#b7c45a' : CROPS[field.crop].stem);
        mesh.setColorAt(count, tint);
        count++;
        if (count >= mesh.instanceMatrix.count) break;
      }
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  updateParticles(state: RenderState): void {
    const n = Math.min(128, state.particles.length);
    for (let i = 0; i < 128; i++) {
      if (i >= n) {
        dummy.scale.set(0, 0, 0);
      } else {
        const p = state.particles[i];
        dummy.position.set(wx(p.x), 0.4 + (1 - p.life / p.maxLife) * 0.8, wz(p.y));
        dummy.scale.setScalar(Math.max(0.2, p.life / p.maxLife) * (p.kind === 'coin' ? 1.3 : 1));
        tint.set(p.color);
        this.particleMesh.setColorAt(i, tint);
      }
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, dummy.matrix);
    }
    this.particleMesh.count = 128;
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }
}
