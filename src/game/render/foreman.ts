import * as THREE from 'three';
import { wx, wz } from '../config';
import { makeForeman } from '../models';
import { disposeRig } from './gfx';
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
    const moving = Math.hypot(state.foremanX - (this.rig.userData.lx ?? state.foremanX), state.foremanY - (this.rig.userData.ly ?? state.foremanY)) > 0.4;
    this.rig.userData.lx = state.foremanX;
    this.rig.userData.ly = state.foremanY;
    const bob = moving ? Math.abs(Math.sin(state.time * 10)) * 0.06 : 0;
    this.rig.position.set(wx(state.foremanX), bob, wz(state.foremanY));
    this.rig.rotation.y = Math.PI / 2 - state.foremanFacing;
    const swing = moving ? Math.sin(state.time * 10) * 0.55 : 0;
    const leftLeg = this.rig.getObjectByName('leftLeg');
    const rightLeg = this.rig.getObjectByName('rightLeg');
    const leftArm = this.rig.getObjectByName('leftArm');
    const rightArm = this.rig.getObjectByName('rightArm');
    if (leftLeg) leftLeg.rotation.x = swing;
    if (rightLeg) rightLeg.rotation.x = -swing;
    if (leftArm) leftArm.rotation.x = -swing * 0.8;
    if (rightArm) rightArm.rotation.x = swing * 0.8;
  }
}
