import * as THREE from 'three';
import { wx, wz } from '../config';
import { currentPadCost } from '../systems/progression';
import type { RenderState } from './types';

export class GoalGhostView {
  private ghost: THREE.Group;
  private ring: THREE.Mesh;
  private fill: THREE.Mesh;
  private silhouette: THREE.Mesh;

  constructor(scene: THREE.Scene) {
    this.ghost = new THREE.Group();
    this.silhouette = new THREE.Mesh(
      new THREE.BoxGeometry(2.15, 1.85, 1.7),
      new THREE.MeshLambertMaterial({
        color: 0xfff1b0,
        transparent: true,
        opacity: 0.58,
        flatShading: true,
      }),
    );
    this.silhouette.position.y = 1.15;
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(1.55, 0.85, 4),
      new THREE.MeshLambertMaterial({
        color: 0xf0c43a,
        transparent: true,
        opacity: 0.52,
        flatShading: true,
      }),
    );
    roof.position.y = 2.35;
    roof.rotation.y = Math.PI / 4;
    this.ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.28, 0.055, 8, 28),
      new THREE.MeshLambertMaterial({
        color: 0xf0c43a,
        emissive: 0xf0c43a,
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.85,
        flatShading: true,
      }),
    );
    this.ring.rotation.x = Math.PI / 2;
    this.ring.position.y = 0.16;
    this.fill = new THREE.Mesh(
      new THREE.RingGeometry(0.92, 1.18, 28, 1, 0, Math.PI * 2),
      new THREE.MeshLambertMaterial({
        color: 0xffe08a,
        emissive: 0xf0c43a,
        emissiveIntensity: 0.25,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        flatShading: true,
      }),
    );
    this.fill.rotation.x = -Math.PI / 2;
    this.fill.position.y = 0.15;
    this.ghost.add(this.silhouette, roof, this.ring, this.fill);
    this.ghost.visible = false;
    scene.add(this.ghost);
  }

  update(state: RenderState): void {
    const pad = state.ghostPad ?? state.nextPad;
    if (!pad) {
      this.ghost.visible = false;
      return;
    }
    const cost = Math.max(1, currentPadCost(pad));
    const progress = Math.max(0.04, Math.min(1, 1 - pad.remaining / cost));
    this.ghost.visible = true;
    this.ghost.position.set(wx(pad.x), 0, wz(pad.y));
    this.fill.scale.set(progress, progress, 1);
    this.ring.scale.setScalar(1 + Math.sin(state.time * (progress >= 0.8 ? 6 : 2.4)) * (progress >= 0.8 ? 0.05 : 0.02));
    const mat = this.ring.material as THREE.MeshLambertMaterial;
    mat.emissiveIntensity = progress >= 1 ? 0.85 : progress >= 0.8 ? 0.62 : 0.32;
    this.silhouette.scale.set(pad.kind === 'field' || pad.kind === 'land' ? 1.5 : 1, pad.kind === 'field' ? 0.35 : 1, 1);
  }
}
