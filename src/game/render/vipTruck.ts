import * as THREE from 'three';
import { wx, wz } from '../config';
import { disposeRig } from './gfx';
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
    this.rig.position.set(wx(state.vipX), 0, wz(state.vipY));
    this.rig.rotation.y = Math.PI / 2 - state.vipFacing;
    const moving = state.vipMoving;
    this.rig.traverse((o) => {
      if (o.name === 'wheel' && o instanceof THREE.Mesh && moving) o.rotateY(0.28);
    });
    const shimmer = 1 + Math.sin(state.time * 5) * 0.015;
    this.rig.scale.setScalar(shimmer);
  }
}
