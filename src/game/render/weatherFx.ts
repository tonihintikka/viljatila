import * as THREE from 'three';
import { WORLD, WORLD_SCALE, wx, wz } from '../config';
import type { Look, SceneRig } from './scene';
import type { RenderState } from './types';

const RAIN_COUNT = 90;

const SUNNY: Look = { sky: 0xffe6a8, hemiSky: 0xfff3d4, hemiGround: 0xb4bc78, hemi: 2, sun: 0xffe6a0, sunIntensity: 3 };
const RAINY: Look = { sky: 0xa9c4c8, hemiSky: 0xd4e2e8, hemiGround: 0x8aa08a, hemi: 1.9, sun: 0xdce6ea, sunIntensity: 1.3 };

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
        color: 0xe4f3ff,
        size: 0.17,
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
    if (state.weatherKind === 'sun') return sceneRig.applyLook(SUNNY);
    if (state.weatherKind === 'rain') return sceneRig.applyLook(RAINY);
    sceneRig.applyEstateTheme(state.estateTheme);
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
