import * as THREE from 'three';
import { wx, wz } from '../config';
import { setLabelZoom } from '../models';
import type { Quality, RenderState } from './types';

const SAMPLE_FRAMES = 60;
const SLOW_FRAME_MS = 37;
const SLOW_WORK_MS = 22;
const LONG_GAP_MS = 250;

const average = (values: number[]): number => values.reduce((a, b) => a + b, 0) / values.length;

export interface Look {
  sky: number;
  hemiSky: number;
  hemiGround: number;
  hemi: number;
  sun: number;
  sunIntensity: number;
}

const DEFAULT_LOOK: Look = { sky: 0xbfe3ee, hemiSky: 0xe6f1ff, hemiGround: 0xa8b880, hemi: 1.9, sun: 0xffe8c4, sunIntensity: 2.5 };

const LOOKS: Record<string, Look> = {
  aurinkorinne: { sky: 0xffe0a6, hemiSky: 0xfff0cf, hemiGround: 0xb0b070, hemi: 1.9, sun: 0xffe0a0, sunIntensity: 2.7 },
  vientisatama: { sky: 0xb4dcf2, hemiSky: 0xe2f2ff, hemiGround: 0x9cb898, hemi: 2, sun: 0xfff0d8, sunIntensity: 2.3 },
  mestaritila: { sky: 0xffcf9a, hemiSky: 0xffe6cc, hemiGround: 0xb09a70, hemi: 1.8, sun: 0xffcf94, sunIntensity: 2.6 },
  tilaketju: { sky: 0xe6e4c0, hemiSky: 0xfff4dc, hemiGround: 0xa8b880, hemi: 1.9, sun: 0xffe4b0, sunIntensity: 2.5 },
};

export class SceneRig {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly sun: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  readonly quality: Quality = { dpr: 2, shadows: true, lazyShadows: false, cropStride: 1, decor: true };
  private follow = new THREE.Vector3();
  private look = new THREE.Vector3();
  private cameraReady = false;
  private frameMs: number[] = [];
  private workMs: number[] = [];
  private lastFrameAt = 0;
  private slowSpells = 0;
  private frame = 0;
  private canvas: HTMLCanvasElement;
  private currentLook: Look | null = null;
  zoom = 1;
  private zoomNow = 0;
  cameraPreset: 'follow' | 'field' | 'stall' = 'follow';

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.setClearColor(DEFAULT_LOOK.sky, 1);

    this.camera = new THREE.PerspectiveCamera(48, 1, 1, 360);
    this.scene.fog = new THREE.Fog(DEFAULT_LOOK.sky, 48, 168);
    this.scene.background = new THREE.Color(DEFAULT_LOOK.sky);

    this.hemi = new THREE.HemisphereLight(DEFAULT_LOOK.hemiSky, DEFAULT_LOOK.hemiGround, DEFAULT_LOOK.hemi);
    this.sun = new THREE.DirectionalLight(DEFAULT_LOOK.sun, DEFAULT_LOOK.sunIntensity);
    this.sun.position.set(24, 22, 10);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 2;
    this.sun.shadow.camera.far = 80;
    this.sun.shadow.camera.left = -28;
    this.sun.shadow.camera.right = 28;
    this.sun.shadow.camera.top = 28;
    this.sun.shadow.camera.bottom = -28;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.radius = 4;
    this.sun.shadow.intensity = 0.66;
    this.scene.add(this.hemi, this.sun, this.sun.target);
  }

  resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, this.quality.dpr);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.fov = w < 520 ? 52 : 46;
    this.camera.updateProjectionMatrix();
  }

  applyEstateTheme(theme: string): void {
    this.applyLook(LOOKS[theme] ?? DEFAULT_LOOK);
  }

  applyLook(look: Look): void {
    if (look === this.currentLook) return;
    this.currentLook = look;
    this.renderer.setClearColor(look.sky, 1);
    (this.scene.background as THREE.Color).setHex(look.sky);
    if (this.scene.fog instanceof THREE.Fog) this.scene.fog.color.setHex(look.sky);
    this.hemi.color.setHex(look.hemiSky);
    this.hemi.groundColor.setHex(look.hemiGround);
    this.hemi.intensity = look.hemi;
    this.sun.color.setHex(look.sun);
    this.sun.intensity = look.sunIntensity;
  }

  updateCamera(state: RenderState): void {
    let fx = state.player.x;
    let fy = state.player.y;
    if (this.cameraPreset === 'field') {
      fx = 850;
      fy = 735;
    } else if (this.cameraPreset === 'stall') {
      fx = 950;
      fy = 455;
    }
    const px = wx(fx);
    const pz = wz(fy);
    if (this.zoomNow <= 0) this.zoomNow = this.zoom;
    this.zoomNow += (this.zoom - this.zoomNow) * Math.min(1, state.dt * 8);
    const z = this.zoomNow;
    setLabelZoom(Math.pow(Math.max(1, z), 0.75));
    const dist = (state.canvasW < 520 ? 18.4 : 20.2) * z;
    const height = (state.canvasW < 520 ? 14.6 : 16.1) * z;
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.near = 48 * Math.max(1, z);
      this.scene.fog.far = 168 * Math.max(1, z);
    }
    this.updateShadowRange(28 * Math.max(1, z));
    const target = new THREE.Vector3(px + dist * 0.4, height, pz + dist * 0.62);
    const lookTarget = new THREE.Vector3(px, 1.15, pz - 1.6);
    if (!this.cameraReady) {
      this.follow.copy(target);
      this.look.copy(lookTarget);
      this.cameraReady = true;
    } else {
      this.follow.lerp(target, Math.min(1, state.dt * 3.8));
      this.look.lerp(lookTarget, Math.min(1, state.dt * 5.2));
    }
    this.camera.position.copy(this.follow);
    this.camera.lookAt(this.look);
    const s = Math.max(1, z);
    this.sun.position.set(px + 24 * s, 22 * s, pz + 10 * s);
    this.sun.target.position.set(px, 0, pz);
    this.sun.target.updateMatrixWorld();
  }

  private updateShadowRange(range: number): void {
    const cam = this.sun.shadow.camera;
    if (Math.abs(cam.right - range) < 0.25) return;
    cam.left = -range;
    cam.right = range;
    cam.top = range;
    cam.bottom = -range;
    cam.far = 80 * (range / 28);
    cam.updateProjectionMatrix();
  }

  renderFrame(): void {
    this.frame += 1;
    this.renderer.shadowMap.needsUpdate = !this.quality.lazyShadows || this.frame % 2 === 0;
    this.renderer.render(this.scene, this.camera);
  }

  // A 30 fps low-power cap keeps frames near 33 ms, and lowering quality would not make those faster.
  trackQuality(now: number, workMs: number): void {
    const interval = now - this.lastFrameAt;
    this.lastFrameAt = now;
    if (interval <= 0 || interval > LONG_GAP_MS) return;
    this.frameMs.push(interval);
    this.workMs.push(workMs);
    if (this.frameMs.length < SAMPLE_FRAMES) return;
    const slow = average(this.frameMs) > SLOW_FRAME_MS || average(this.workMs) > SLOW_WORK_MS;
    this.frameMs = [];
    this.workMs = [];
    this.slowSpells = slow ? this.slowSpells + 1 : 0;
    if (this.slowSpells < 2) return;
    this.slowSpells = 0;
    this.lowerQuality();
  }

  private lowerQuality(): void {
    const q = this.quality;
    if (q.dpr > 1.5) q.dpr = 1.5;
    else if (!q.lazyShadows) {
      q.lazyShadows = true;
      this.sun.shadow.mapSize.set(1024, 1024);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    } else if (q.decor) q.decor = false;
    else if (q.dpr > 1.15) q.dpr = 1.15;
    else if (q.cropStride < 2) q.cropStride = 2;
    else if (q.shadows) {
      q.shadows = false;
      this.sun.castShadow = false;
    } else return;
    this.resize();
  }

  worldToScreen(x: number, y: number): { x: number; y: number } {
    const v = new THREE.Vector3(wx(x), 0.6, wz(y));
    v.project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight,
    };
  }
}
