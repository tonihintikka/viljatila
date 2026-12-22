import * as THREE from 'three';
import { wx, wz } from '../config';
import { bundleGeometry, makeCustomer, makeFreightTruck, makeTruck, makeVan } from '../models';
import { disposeRig } from './gfx';
import type { RenderState } from './types';

export class BuyerView {
  private buyerRigs = new Map<number, THREE.Group>();

  sync(state: RenderState, scene: THREE.Scene): void {
    const liveBuyers = new Set(state.buyers.map((b) => b.id));
    for (const buyer of state.buyers) {
      if (!this.buyerRigs.has(buyer.id)) {
        const rig =
          buyer.kind === 'asiakas'
            ? makeCustomer(buyer.outfit)
            : buyer.kind === 'pakettiauto'
              ? makeVan()
              : buyer.kind === 'vientirekka'
                ? makeFreightTruck()
                : makeTruck();
        rig.traverse((o) => {
          o.frustumCulled = false;
        });
        this.buyerRigs.set(buyer.id, rig);
        scene.add(rig);
      }
    }
    for (const [id, rig] of this.buyerRigs) {
      if (!liveBuyers.has(id)) {
        scene.remove(rig);
        disposeRig(rig);
        this.buyerRigs.delete(id);
      }
    }
  }

  update(state: RenderState): void {
    for (const buyer of state.buyers) {
      const rig = this.buyerRigs.get(buyer.id);
      if (!rig) continue;
      const moving = buyer.phase !== 'buy';
      rig.position.set(wx(buyer.x), 0, wz(buyer.y));
      rig.rotation.y = Math.PI / 2 - buyer.facing;
      if (buyer.kind === 'asiakas') {
        const swing = moving ? Math.sin(state.time * 10 + buyer.id) * 0.55 : 0;
        const leftLeg = rig.getObjectByName('leftLeg');
        const rightLeg = rig.getObjectByName('rightLeg');
        const leftArm = rig.getObjectByName('leftArm');
        const rightArm = rig.getObjectByName('rightArm');
        if (leftLeg) leftLeg.rotation.x = swing;
        if (rightLeg) rightLeg.rotation.x = -swing;
        if (leftArm) leftArm.rotation.x = -swing * 0.7;
        if (rightArm) rightArm.rotation.x = swing * 0.7;
        const bag = rig.getObjectByName('bag');
        if (bag) bag.visible = buyer.carrying;
      } else {
        rig.traverse((o) => {
          if (o.name === 'wheel' && o instanceof THREE.Mesh && moving) o.rotateY(0.28);
        });
        const cargo = rig.getObjectByName('cargo') as THREE.Group | undefined;
        if (cargo) {
          const want = buyer.carrying || buyer.phase === 'buy' ? (buyer.kind === 'kuormaauto' ? 6 : 4) : 0;
          while (cargo.children.length < want) {
            const box = new THREE.Mesh(
              bundleGeometry(),
              new THREE.MeshLambertMaterial({ color: 0xe8c547, flatShading: true }),
            );
            box.userData.owned = true;
            cargo.add(box);
          }
          cargo.children.forEach((child, i) => {
            child.position.set((i % 2) * 0.28 - 0.14, Math.floor(i / 2) * 0.16, 0);
          });
        }
      }
    }
  }
}
