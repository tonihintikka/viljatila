import * as THREE from 'three';
import { wx, wz } from '../config';
import { makeDutySprite, updateDutySprite } from '../models';
import type { DutyMarker } from '../types';
import type { SceneRig } from './scene';
import type { RenderState } from './types';

export class DutyView {
  private sprites = new Map<string, THREE.Sprite>();
  private rings = new Map<string, THREE.Mesh>();
  private arrowRoot: HTMLDivElement;

  constructor() {
    this.arrowRoot = document.createElement('div');
    this.arrowRoot.id = 'duty-arrows';
    document.getElementById('app')!.appendChild(this.arrowRoot);
  }

  sync(state: RenderState, scene: THREE.Scene): void {
    const live = new Set(state.duties.map((d) => d.id));
    for (const duty of state.duties) {
      if (!this.sprites.has(duty.id)) {
        const sprite = makeDutySprite(duty.icon);
        this.sprites.set(duty.id, sprite);
        scene.add(sprite);
      }
      if (duty.kind === 'service' && !this.rings.has(duty.id)) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.72, 0.06, 6, 20),
          new THREE.MeshLambertMaterial({ color: 0xf0c43a, emissive: 0xf0c43a, emissiveIntensity: 0.4, flatShading: true }),
        );
        ring.rotation.x = Math.PI / 2;
        this.rings.set(duty.id, ring);
        scene.add(ring);
      }
    }
    for (const [id, sprite] of this.sprites) {
      if (!live.has(id)) {
        scene.remove(sprite);
        this.sprites.delete(id);
      }
    }
    for (const [id, ring] of this.rings) {
      if (!live.has(id)) {
        scene.remove(ring);
        this.rings.delete(id);
      }
    }
  }

  update(state: RenderState, sceneRig: SceneRig): void {
    for (const duty of state.duties) {
      const sprite = this.sprites.get(duty.id);
      if (sprite) {
        updateDutySprite(sprite, duty.icon);
        const bob = Math.sin(state.time * 4 + duty.x) * 0.08;
        sprite.position.set(wx(duty.x), 2.35 + bob, wz(duty.y));
      }
      const ring = this.rings.get(duty.id);
      if (ring) {
        ring.position.set(wx(duty.x), 0.18, wz(duty.y));
        const p = Math.max(0.08, duty.progress ?? 0);
        ring.scale.set(p, p, p);
        ring.visible = duty.kind === 'service';
      }
    }
    this.updateArrows(state, sceneRig);
  }

  private updateArrows(state: RenderState, sceneRig: SceneRig): void {
    const urgent = state.duties.filter((d) => d.kind === 'tired' || d.kind === 'service' || d.kind === 'rush' || d.kind === 'cash');
    const nodes = this.arrowRoot.children;
    while (nodes.length > urgent.length) this.arrowRoot.removeChild(nodes[nodes.length - 1]);
    urgent.forEach((duty, i) => {
      let el = nodes[i] as HTMLDivElement | undefined;
      if (!el) {
        el = document.createElement('div');
        el.className = 'duty-arrow';
        this.arrowRoot.appendChild(el);
      }
      this.placeArrow(el, duty, state, sceneRig);
    });
  }

  private placeArrow(el: HTMLDivElement, duty: DutyMarker, state: RenderState, sceneRig: SceneRig): void {
    const p = sceneRig.worldToScreen(duty.x, duty.y);
    const margin = 36;
    if (p.x > margin && p.x < state.canvasW - margin && p.y > 90 && p.y < state.canvasH - margin) {
      el.hidden = true;
      return;
    }
    const cx = state.canvasW / 2;
    const cy = state.canvasH / 2;
    const ang = Math.atan2(p.y - cy, p.x - cx);
    const rx = state.canvasW / 2 - 28;
    const ry = state.canvasH / 2 - 70;
    const x = cx + Math.cos(ang) * rx * 0.92;
    const y = cy + Math.sin(ang) * ry * 0.86;
    el.hidden = false;
    el.dataset.kind = duty.kind;
    el.textContent = duty.icon;
    el.style.transform = `translate(${x}px, ${y}px)`;
  }
}
