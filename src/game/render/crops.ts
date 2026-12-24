import * as THREE from 'three';
import { wx, wz } from '../config';
import { dummy, tint } from './gfx';
import { wind } from './shading';
import type { RenderState } from './types';
import type { WorldView } from './world';

const NEAR_FIELD = 15;
const FAR_FIELD_TURNS = 5;
const STUBBLE_UNTIL = 0.3;
const EARS_FROM = 0.8;
const FALL_SECONDS = 0.45;
const fallAxis = new THREE.Vector3();
const topple = new THREE.Quaternion();
const WHITE = new THREE.Color(1, 1, 1);
const UNRIPE = new THREE.Color(0.5, 0.86, 0.42);
const GOLDEN = new THREE.Color(1.9, 1.45, 0.5);

export class CropView {
  private particleMesh: THREE.InstancedMesh;
  private turn = 0;
  private marks = new Map<string, { growth: Float32Array; cutAt: Float32Array }>();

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
    wind.time.value = state.time;
    wind.walker.value.set(wx(state.player.x), wz(state.player.y));
    for (const field of state.fields) {
      const mesh = world.cropMeshes.get(field.id);
      const growing = world.growingMeshes.get(field.id);
      const stubble = world.stubbleMeshes.get(field.id);
      if (!mesh || !growing || !stubble) continue;
      const pop = world.advancePop(field.id, state.dt);
      const middle = mesh.boundingSphere!.center;
      const near = Math.hypot(wind.walker.value.x - middle.x, wind.walker.value.y - middle.z) < NEAR_FIELD;
      this.turn += 1;
      if (field.unlocked && !near && pop === 1 && this.turn % FAR_FIELD_TURNS) continue;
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
      const tallness = field.crop === 'vehna' || field.crop === 'ohra' ? 0.86 : 1.1;
      let marks = this.marks.get(field.id);
      if (!marks || marks.growth.length !== field.stalks.length) {
        marks = { growth: new Float32Array(field.stalks.length), cutAt: new Float32Array(field.stalks.length).fill(-10) };
        this.marks.set(field.id, marks);
      }
      const spread = cropStride > 1 ? 1.3 : 1;
      const limit = mesh.instanceMatrix.count;
      const count = Math.min(field.stalks.length, limit * cropStride);
      for (let i = 0; i < count; i += cropStride) {
        const stalk = field.stalks[i];
        const g = Math.max(0.08, stalk.growth);
        const low = field.crop === 'mansikka' ? 0.92 : 1;
        const vary = 0.92 + ((i * 37) % 17) * 0.01;
        dummy.position.set(wx(stalk.x), 0.05, wz(stalk.y));
        dummy.rotation.set(0, field.crop === 'auringonkukka' ? ((i % 5) - 2) * 0.12 : (i * 7) % 4 * (Math.PI / 2) + (i % 3) * 0.1, 0);
        if (stalk.growth < 0.5 && marks.growth[i] >= 1) marks.cutAt[i] = state.time;
        marks.growth[i] = stalk.growth;
        const fall = (state.time - marks.cutAt[i]) / FALL_SECONDS;
        if (fall >= 0 && fall < 1 && ripeCount < limit) {
          const away = Math.atan2(dummy.position.x - wind.walker.value.x, dummy.position.z - wind.walker.value.y);
          fallAxis.set(Math.cos(away), 0, -Math.sin(away));
          topple.setFromAxisAngle(fallAxis, fall * fall * 1.45);
          dummy.quaternion.premultiply(topple);
          dummy.scale.setScalar(pop * tallness * (1 - fall * fall * 0.6));
          dummy.updateMatrix();
          mesh.setMatrixAt(ripeCount, dummy.matrix);
          mesh.setColorAt(ripeCount++, WHITE);
          dummy.rotation.set(0, i, 0);
        }
        if (stalk.growth <= STUBBLE_UNTIL) {
          dummy.scale.setScalar(pop);
          dummy.updateMatrix();
          stubble.setMatrixAt(stubbleCount, dummy.matrix);
          stubble.setColorAt(stubbleCount++, WHITE);
        } else if (stalk.growth < EARS_FROM) {
          const wide = (0.8 + g * 0.25) * pop * spread;
          dummy.scale.set(wide, (0.12 + g * 0.8) * low * vary * pop, wide);
          dummy.updateMatrix();
          growing.setMatrixAt(growingCount, dummy.matrix);
          growing.setColorAt(growingCount++, WHITE);
        } else {
          const ripe = stalk.growth >= 1;
          const golden = Boolean(stalk.golden && ripe);
          const wide = pop * spread * (golden ? 1.1 : 1);
          const tall = tallness * (ripe ? 1 : 0.62 + (stalk.growth - EARS_FROM) * 0.8);
          dummy.scale.set(wide, tall * low * vary * pop * (golden ? 1.16 : 1), wide);
          dummy.updateMatrix();
          mesh.setMatrixAt(ripeCount, dummy.matrix);
          mesh.setColorAt(ripeCount++, golden ? GOLDEN : ripe ? WHITE : UNRIPE);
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
