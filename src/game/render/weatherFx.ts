import * as THREE from 'three';
import { WORLD, WORLD_SCALE, wx, wz } from '../config';
import type { SceneRig } from './scene';
import type { RenderState } from './types';

const RAIN_COUNT = 90;

export class WeatherFxView {
  private rain: THREE.Points;
  private rainPos: Float32Array;
  private crate: THREE.Group | null = null;
  private makeCrate: () => THREE.Group;

  constructor(scene: THREE.Scene, makeCrate: () => THREE.Group) {
    this.makeCrate = makeCrate;
    this.rainPos = new Float32Array(RAIN_COUNT * 3);
    for (let i = 0; i < RAIN_COUNT; i++) this.resetDrop(i, true);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
    this.rain = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: 0xb9dcff,
        size: 0.12,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    );
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    scene.add(this.rain);
  }

  update(state: RenderState, sceneRig: SceneRig, scene: THREE.Scene): void {
    this.applySky(state, sceneRig);
    this.updateRain(state);
    this.updateCrate(state, scene);
  }

  private applySky(state: RenderState, sceneRig: SceneRig): void {
    const kind = state.weatherKind;
    if (kind === 'sun') {
      sceneRig.sun.color.setHex(0xffe08a);
      sceneRig.sun.intensity = 1.72;
      sceneRig.hemi.color.setHex(0xffe7b0);
      sceneRig.hemi.intensity = 1.12;
      sceneRig.renderer.setClearColor(0xf6d27a, 1);
      if (sceneRig.scene.fog instanceof THREE.Fog) sceneRig.scene.fog.color.setHex(0xf6d27a);
      sceneRig.scene.background = new THREE.Color(0xf6d27a);
      return;
    }
    if (kind === 'rain') {
      sceneRig.sun.color.setHex(0xc5d4c8);
      sceneRig.sun.intensity = 0.92;
      sceneRig.hemi.color.setHex(0xb7cfc0);
      sceneRig.hemi.intensity = 0.88;
      sceneRig.renderer.setClearColor(0x8eae96, 1);
      if (sceneRig.scene.fog instanceof THREE.Fog) sceneRig.scene.fog.color.setHex(0x8eae96);
      sceneRig.scene.background = new THREE.Color(0x8eae96);
      return;
    }
    sceneRig.sun.color.setHex(0xffd19a);
    sceneRig.sun.intensity = 1.35;
    sceneRig.hemi.color.setHex(0xffe2b0);
    sceneRig.hemi.intensity = 0.95;
    sceneRig.renderer.setClearColor(0xf0c98a, 1);
    if (sceneRig.scene.fog instanceof THREE.Fog) sceneRig.scene.fog.color.setHex(0xf0c98a);
    sceneRig.scene.background = new THREE.Color(0xf0c98a);
  }

  private updateRain(state: RenderState): void {
    const raining = state.weatherKind === 'rain';
    this.rain.visible = raining;
    if (!raining) return;
    const attr = this.rain.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < RAIN_COUNT; i++) {
      this.rainPos[i * 3 + 1] -= state.dt * (7.5 + (i % 5));
      this.rainPos[i * 3] += state.dt * 0.6;
      if (this.rainPos[i * 3 + 1] < 0) this.resetDrop(i, false, state.player.x, state.player.y);
      attr.setXYZ(i, this.rainPos[i * 3], this.rainPos[i * 3 + 1], this.rainPos[i * 3 + 2]);
    }
    attr.needsUpdate = true;
  }

  private resetDrop(i: number, anywhere: boolean, px = 900, py = 700): void {
    const span = 18;
    const cx = anywhere ? Math.random() * WORLD.w * WORLD_SCALE : wx(px);
    const cz = anywhere ? Math.random() * WORLD.h * WORLD_SCALE : wz(py);
    this.rainPos[i * 3] = cx + (Math.random() - 0.5) * span;
    this.rainPos[i * 3 + 1] = 4 + Math.random() * 10;
    this.rainPos[i * 3 + 2] = cz + (Math.random() - 0.5) * span;
  }

  private updateCrate(state: RenderState, scene: THREE.Scene): void {
    if (!state.crateActive) {
      if (this.crate) this.crate.visible = false;
      return;
    }
    if (!this.crate) {
      this.crate = this.makeCrate();
      scene.add(this.crate);
    }
    this.crate.visible = true;
    const bob = Math.sin(state.time * 3.4) * 0.06;
    this.crate.position.set(wx(state.crateX), 0.02 + bob, wz(state.crateY));
    this.crate.rotation.y = state.time * 0.7;
    const glow = 1 + Math.sin(state.time * 6) * 0.05;
    this.crate.scale.setScalar(glow);
  }
}
