import * as THREE from 'three';
import { disposeRig } from './gfx';
import { glide, growIn, rollWheels } from './motion';
import type { RenderState } from './types';

export class VipTruckView {
  private rig: THREE.Group | null = null;
  private makeRig: () => THREE.Group;

  constructor(makeRig: () => THREE.Group) {
    this.makeRig = makeRig;
  }

  sync(state: RenderState, scene: THREE.Scene): void {
    if (!state.vipActive) {
      if (this.rig) {
        scene.remove(this.rig);
        disposeRig(this.rig);
        this.rig = null;
      }
      return;
    }
    if (!this.rig) {
      this.rig = this.makeRig();
      this.rig.traverse((o) => {
        o.frustumCulled = false;
      });
      scene.add(this.rig);
    }
    const motion = glide(this.rig, state.vipX, state.vipY, Math.PI / 2 - state.vipFacing, state.dt);
    rollWheels(this.rig, motion, state.dt);
    const shimmer = 1 + Math.sin(state.time * 5) * 0.015;
    this.rig.scale.setScalar(shimmer * growIn(this.rig, state.dt));
  }
}
