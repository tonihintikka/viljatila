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
      const sprouts = world.sproutMeshes.get(field.id);
      if (!mesh || !sprouts) continue;
      const pop = world.advancePop(field.id, state.dt);
      mesh.visible = field.unlocked;
      sprouts.visible = field.unlocked;
      if (!field.unlocked) {
        mesh.count = 0;
        sprouts.count = 0;
        continue;
      }
      let ripeCount = 0;
      let sproutCount = 0;
      for (let i = 0; i < field.stalks.length; i += cropStride) {
        const stalk = field.stalks[i];
        const g = Math.max(0.08, stalk.growth);
        const swayAmt = field.crop === 'mansikka' ? 0.04 : field.crop === 'auringonkukka' ? 0.08 : 0.13;
        const sway = Math.sin(state.time * 2.1 + stalk.x * 0.07 + stalk.y * 0.03) * swayAmt * g;
        dummy.position.set(wx(stalk.x), 0.04, wz(stalk.y));
        dummy.rotation.set(sway * 0.4, field.crop === 'auringonkukka' ? 0.2 : 0, sway);
        dummy.updateMatrix();
        if (stalk.growth < 0.32) {
          dummy.scale.set((0.7 + g) * pop, (0.45 + g * 1.1) * pop, (0.7 + g) * pop);
          dummy.updateMatrix();
          sprouts.setMatrixAt(sproutCount, dummy.matrix);
          tint.set(CROPS[field.crop].stem);
          sprouts.setColorAt(sproutCount, tint);
          sproutCount++;
        } else {
          const tall = field.crop === 'mansikka' ? 0.85 : 1;
          const golden = Boolean(stalk.golden && stalk.growth >= 1);
          const goldScale = golden ? 1.18 + Math.sin(state.time * 6 + stalk.x * 0.1) * 0.04 : 1;
          dummy.scale.set(
            (0.72 + g * 0.42) * pop * goldScale,
            (0.38 + g * 0.95) * tall * pop * goldScale,
            (0.72 + g * 0.42) * pop * goldScale,
          );
          dummy.updateMatrix();
          mesh.setMatrixAt(ripeCount, dummy.matrix);
          if (golden) tint.set('#ffd24a');
          else if (stalk.growth >= 1) tint.set('#ffffff');
          else tint.set(stalk.growth > 0.62 ? '#e8f0b0' : '#b7c45a');
          mesh.setColorAt(ripeCount, tint);
          ripeCount++;
        }
        if (ripeCount >= mesh.instanceMatrix.count || sproutCount >= sprouts.instanceMatrix.count) break;
      }
      mesh.count = ripeCount;
      sprouts.count = sproutCount;
      mesh.instanceMatrix.needsUpdate = true;
      sprouts.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      if (sprouts.instanceColor) sprouts.instanceColor.needsUpdate = true;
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
