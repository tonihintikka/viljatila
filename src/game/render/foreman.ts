import * as THREE from 'three';
import { makeForeman } from '../models';
import { disposeRig } from './gfx';
import { glide, growIn, walk } from './motion';
import type { RenderState } from './types';

export class ForemanView {
  private rig: THREE.Group | null = null;

  sync(state: RenderState, scene: THREE.Scene): void {
    if (!state.foremanHired) {
      if (this.rig) {
        scene.remove(this.rig);
        disposeRig(this.rig);
        this.rig = null;
      }
      return;
    }
    if (!this.rig) {
      this.rig = makeForeman();
      this.rig.traverse((o) => {
        o.frustumCulled = false;
      });
      scene.add(this.rig);
    }
    const motion = glide(this.rig, state.foremanX, state.foremanY, Math.PI / 2 - state.foremanFacing, state.dt);
    walk(this.rig, motion, state.dt);
    this.rig.scale.setScalar(1.16 * growIn(this.rig, state.dt));
  }
}
