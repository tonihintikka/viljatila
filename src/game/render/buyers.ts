import * as THREE from 'three';
import { bundleGeometry, makeCarryItem, makeCustomer, makeFreightTruck, makeTruck, makeVan } from '../models';
import { disposeWishBubble, makeWishBubble, updateWishBubble, type BubbleTone } from '../modelBubbles';
import { CUSTOMER_PATIENCE, TIP_PATIENCE } from '../systems/demand';
import type { Buyer } from '../types';
import { disposeRig } from './gfx';
import { glide, growIn, rollWheels, walk } from './motion';
import type { RenderState } from './types';

const BUBBLE_HEIGHT = 1.95;
const GOLDEN_OUTFIT = 6;

function bubbleTone(buyer: Buyer): BubbleTone {
  if (buyer.dream) return 'dream';
  if (buyer.orderId) return buyer.outfit === GOLDEN_OUTFIT ? 'golden' : 'order';
  return !buyer.shop && (buyer.patience ?? CUSTOMER_PATIENCE) >= CUSTOMER_PATIENCE - TIP_PATIENCE ? 'tip' : 'plain';
}

export class BuyerView {
  private bubbles = new Map<number, THREE.Sprite>();
  private buyerRigs = new Map<number, THREE.Group>();
  private leaving = new Set<THREE.Group>();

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
        this.dropBubble(id);
        this.leaving.add(rig);
        this.buyerRigs.delete(id);
      }
    }
    for (const rig of this.leaving) {
      rig.scale.multiplyScalar(Math.exp(-12 * state.dt));
      if (rig.scale.x > 0.05) continue;
      scene.remove(rig);
      disposeRig(rig);
      this.leaving.delete(rig);
    }
  }

  update(state: RenderState): void {
    for (const buyer of state.buyers) {
      const rig = this.buyerRigs.get(buyer.id);
      if (!rig) continue;
      const motion = glide(rig, buyer.x, buyer.y, Math.PI / 2 - buyer.facing, state.dt);
      const size = buyer.kind === 'vientirekka' ? 1.18 : buyer.kind === 'asiakas' ? 1.1 : 1;
      rig.scale.setScalar(size * growIn(rig, state.dt));
      if (buyer.kind === 'asiakas') {
        this.updateBubble(buyer, rig);
        walk(rig, motion, state.dt, buyer.item ? 0.2 : 0.7);
        const bag = rig.getObjectByName('bag');
        if (bag) bag.visible = buyer.carrying && !buyer.item;
        if (buyer.item && !rig.getObjectByName('purchase')) {
          const goods = makeCarryItem(buyer.item);
          goods.name = 'purchase';
          goods.scale.multiplyScalar(1.5);
          goods.position.set(0, 0.78, 0.44);
          rig.add(goods);
        }
      } else {
        rollWheels(rig, motion, state.dt);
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

  private updateBubble(buyer: Buyer, rig: THREE.Group): void {
    const item = buyer.dream ?? buyer.want?.item;
    if (!item || buyer.phase === 'depart') {
      this.dropBubble(buyer.id);
      return;
    }
    let bubble = this.bubbles.get(buyer.id);
    if (!bubble) {
      bubble = makeWishBubble();
      this.bubbles.set(buyer.id, bubble);
      rig.parent?.add(bubble);
    }
    const { count, got } = buyer.want ?? { count: 0, got: 0 };
    const text = buyer.orderId ? `${got}/${count}` : got >= count ? '✓' : `×${count - got}`;
    updateWishBubble(bubble, item, text, bubbleTone(buyer));
    bubble.position.set(rig.position.x, rig.position.y + BUBBLE_HEIGHT, rig.position.z);
  }

  private dropBubble(id: number): void {
    const bubble = this.bubbles.get(id);
    if (!bubble) return;
    bubble.removeFromParent();
    disposeWishBubble(bubble);
    this.bubbles.delete(id);
  }
}
