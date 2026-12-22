import * as THREE from 'three';
import { wx, wz } from '../config';
import { makeUnlockPad, updateLabelSprite } from '../models';
import { currentPadCost, padGateMet, padLockLabel, padShown } from '../systems/progression';
import { damp } from './motion';
import { placeEdgeArrow } from './playfield';
import type { SceneRig } from './scene';
import type { RenderState } from './types';

export class OverlayView {
  private padRigs = new Map<string, THREE.Group>();
  private arrowEl: HTMLDivElement;
  private floaterRoot: HTMLDivElement;
  private goalEl: HTMLDivElement;

  constructor() {
    this.arrowEl = document.createElement('div');
    this.arrowEl.id = 'nav-arrow';
    this.arrowEl.hidden = true;
    document.getElementById('app')!.appendChild(this.arrowEl);

    this.floaterRoot = document.createElement('div');
    this.floaterRoot.id = 'floaters';
    document.getElementById('app')!.appendChild(this.floaterRoot);

    this.goalEl = document.getElementById('goal-banner') as HTMLDivElement;
  }

  sync(state: RenderState, scene: THREE.Scene): void {
    for (const pad of state.pads) {
      if (!this.padRigs.has(pad.id)) {
        const rig = makeUnlockPad();
        this.padRigs.set(pad.id, rig);
        scene.add(rig);
      }
    }
  }

  updatePads(state: RenderState): void {
    for (const pad of state.pads) {
      const rig = this.padRigs.get(pad.id);
      if (!rig) continue;
      const visible = padShown(state.pads, pad);
      rig.visible = visible;
      if (!visible) continue;
      rig.position.set(wx(pad.x), 0, wz(pad.y));
      const cost = Math.max(1, currentPadCost(pad));
      const progress = Math.min(1, 1 - pad.remaining / cost);
      const fill = rig.getObjectByName('fill');
      if (fill) {
        const size = damp(fill.scale.x, Math.max(0.08, progress), 12, state.dt);
        fill.scale.set(size, 1, size);
      }
      const label = rig.getObjectByName('label') as THREE.Sprite | undefined;
      const gated = !padGateMet(state.harvestLevel, pad);
      if (label) {
        if (gated) updateLabelSprite(label, pad.label, padLockLabel(pad));
        else updateLabelSprite(label, pad.label, `${Math.ceil(pad.remaining)} €`);
      }
    }
  }

  updateFloaters(state: RenderState, sceneRig: SceneRig): void {
    const nodes = this.floaterRoot.children;
    while (nodes.length > state.floaters.length) this.floaterRoot.removeChild(nodes[nodes.length - 1]);
    state.floaters.forEach((f, i) => {
      let el = nodes[i] as HTMLDivElement | undefined;
      if (!el) {
        el = document.createElement('div');
        el.className = 'floater';
        this.floaterRoot.appendChild(el);
      }
      const p = sceneRig.worldToScreen(f.x, f.y);
      el.textContent = f.text;
      el.style.color = f.color;
      el.style.opacity = String(Math.max(0, f.life));
      el.style.transform = `translate(${p.x}px, ${p.y}px)`;
    });
  }

  updateArrow(state: RenderState, sceneRig: SceneRig): void {
    const goal = state.nextGoal;
    if (!goal) {
      this.arrowEl.hidden = true;
      return;
    }
    const p = sceneRig.worldToScreen(goal.x, goal.y);
    const placed = placeEdgeArrow(p.x, p.y, state.canvasW, state.canvasH);
    if (placed.onScreen) {
      this.arrowEl.hidden = true;
      return;
    }
    this.arrowEl.hidden = false;
    this.arrowEl.style.transform = `translate(${placed.x}px, ${placed.y}px) rotate(${placed.ang}rad)`;
  }

  updateGoal(state: RenderState): void {
    if (!this.goalEl) return;
    this.goalEl.hidden = !state.nextGoal;
  }
}
