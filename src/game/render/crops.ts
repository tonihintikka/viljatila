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
      const growing = world.growingMeshes.get(field.id);
      const stubble = world.stubbleMeshes.get(field.id);
      if (!mesh || !growing || !stubble) continue;
      const pop = world.advancePop(field.id, state.dt);
      mesh.visible = field.unlocked;
      growing.visible = field.unlocked;
      stubble.visible = field.unlocked;
      if (!field.unlocked) {
        mesh.count = 0;
        growing.count = 0;
        stubble.count = 0;
        continue;
      }
      let ripeCount = 0;
      let growingCount = 0;
      let stubbleCount = 0;
      for (let i = 0; i < field.stalks.length; i += cropStride) {
        const stalk = field.stalks[i];
        const g = Math.max(0.08, stalk.growth);
        const swayAmt = field.crop === 'mansikka' ? 0.04 : field.crop === 'auringonkukka' ? 0.08 : 0.13;
        const sway = Math.sin(state.time * 2.1 + stalk.x * 0.07 + stalk.y * 0.03) * swayAmt * g;
        dummy.position.set(wx(stalk.x), 0.04, wz(stalk.y));
        dummy.rotation.set(sway * 0.4, field.crop === 'auringonkukka' ? 0.2 : 0, sway);
        dummy.updateMatrix();
        if (stalk.growth <= 0.04) {
          dummy.scale.set(pop, pop, pop);
          dummy.updateMatrix();
          stubble.setMatrixAt(stubbleCount, dummy.matrix);
          tint.set('#c4a05a');
          stubble.setColorAt(stubbleCount, tint);
          stubbleCount++;
        } else if (stalk.growth < 0.72) {
          const tall = field.crop === 'mansikka' ? 0.9 : 1;
          dummy.scale.set((0.78 + g * 0.22) * pop, (0.42 + g * 0.5) * tall * pop, (0.78 + g * 0.22) * pop);
          dummy.updateMatrix();
          growing.setMatrixAt(growingCount, dummy.matrix);
          tint.set(stalk.growth > 0.5 ? CROPS[field.crop].stem : '#6aa33a');
          growing.setColorAt(growingCount, tint);
          growingCount++;
        } else {
          const ripe = stalk.growth >= 1;
          const tall = field.crop === 'mansikka' ? 0.92 : 1;
          const golden = Boolean(stalk.golden && ripe);
          const goldScale = golden ? 1.18 + Math.sin(state.time * 6 + stalk.x * 0.1) * 0.04 : 1;
          const h = ripe ? 1.22 : 0.92 + (stalk.growth - 0.72) * 0.7;
          dummy.scale.set((ripe ? 1.08 : 0.96) * pop * goldScale, h * tall * pop * goldScale, (ripe ? 1.08 : 0.96) * pop * goldScale);
          dummy.updateMatrix();
          mesh.setMatrixAt(ripeCount, dummy.matrix);
          if (golden) tint.set('#ffd24a');
          else if (ripe) tint.set('#ffffff');
          else tint.set('#f0e2a0');
          mesh.setColorAt(ripeCount, tint);
          ripeCount++;
        }
        if (
          ripeCount >= mesh.instanceMatrix.count ||
          growingCount >= growing.instanceMatrix.count ||
          stubbleCount >= stubble.instanceMatrix.count
        ) {
          break;
        }
      }
      mesh.count = ripeCount;
      growing.count = growingCount;
      stubble.count = stubbleCount;
      mesh.instanceMatrix.needsUpdate = true;
      growing.instanceMatrix.needsUpdate = true;
      stubble.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      if (growing.instanceColor) growing.instanceColor.needsUpdate = true;
      if (stubble.instanceColor) stubble.instanceColor.needsUpdate = true;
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
