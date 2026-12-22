import * as THREE from 'three';
import { wx, wz } from '../config';
import { makeUnlockPad, updateLabelSprite } from '../models';
import type { UnlockPad } from '../types';
import type { SceneRig } from './scene';
import type { RenderState } from './types';

function padCost(pad: UnlockPad): number {
  if (!pad.repeatable) return pad.cost;
  return Math.round(pad.cost * Math.pow(1.7, pad.level));
}

function padVisible(pad: UnlockPad, pads: UnlockPad[]): boolean {
  if (pad.repeatable && pad.level >= pad.maxLevel) return false;
  if (!pad.repeatable && pad.unlocked) return false;
  return pad.requires.every((id) => {
    const req = pads.find((p) => p.id === id);
    return Boolean(req && (req.unlocked || req.level > 0));
  });
}

export class OverlayView {
  private padRigs = new Map<string, THREE.Group>();
  private arrowEl: HTMLDivElement;
  private floaterRoot: HTMLDivElement;

  constructor() {
    this.arrowEl = document.createElement('div');
    this.arrowEl.id = 'nav-arrow';
    this.arrowEl.hidden = true;
    document.getElementById('app')!.appendChild(this.arrowEl);

    this.floaterRoot = document.createElement('div');
    this.floaterRoot.id = 'floaters';
    document.getElementById('app')!.appendChild(this.floaterRoot);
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
      const visible = padVisible(pad, state.pads);
      rig.visible = visible;
      if (!visible) continue;
      rig.position.set(wx(pad.x), 0, wz(pad.y));
      const cost = Math.max(1, padCost(pad));
      const progress = Math.min(1, 1 - pad.remaining / cost);
      const fill = rig.getObjectByName('fill');
      if (fill) fill.scale.set(Math.max(0.08, progress), 1, Math.max(0.08, progress));
      const label = rig.getObjectByName('label') as THREE.Sprite | undefined;
      if (label) updateLabelSprite(label, pad.label, `${Math.ceil(pad.remaining)} €`);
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
    const pad = state.nextPad;
    if (!pad) {
      this.arrowEl.hidden = true;
      return;
    }
    const p = sceneRig.worldToScreen(pad.x, pad.y);
    const margin = 36;
    if (p.x > margin && p.x < state.canvasW - margin && p.y > 90 && p.y < state.canvasH - margin) {
      this.arrowEl.hidden = true;
      return;
    }
    const cx = state.canvasW / 2;
    const cy = state.canvasH / 2;
    const ang = Math.atan2(p.y - cy, p.x - cx);
    const rx = state.canvasW / 2 - 28;
    const ry = state.canvasH / 2 - 70;
    const x = cx + Math.cos(ang) * rx * 0.92;
    const y = cy + Math.sin(ang) * ry * 0.86;
    this.arrowEl.hidden = false;
    this.arrowEl.style.transform = `translate(${x}px, ${y}px) rotate(${ang}rad)`;
  }
}
