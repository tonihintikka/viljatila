import * as THREE from 'three';
import { wx, wz } from '../config';
import { setLabelZoom } from '../models';
import type { Quality, RenderState } from './types';

export class SceneRig {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly sun: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  readonly quality: Quality = { dpr: 2, shadows: true, cropStride: 1, decor: true };
  private follow = new THREE.Vector3();
  private look = new THREE.Vector3();
  private cameraReady = false;
  private frameMs: number[] = [];
  private lastQualityCheck = 0;
  private canvas: HTMLCanvasElement;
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
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setClearColor(0xf0c98a, 1);

    this.camera = new THREE.PerspectiveCamera(48, 1, 0.1, 360);
    this.scene.fog = new THREE.Fog(0xf0c98a, 48, 168);
    this.scene.background = new THREE.Color(0xf0c98a);

    this.hemi = new THREE.HemisphereLight(0xffe2b0, 0x3f6a30, 0.82);
    this.sun = new THREE.DirectionalLight(0xffc27a, 1.48);
    this.sun.position.set(26, 16, 8);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.near = 2;
    this.sun.shadow.camera.far = 80;
    this.sun.shadow.camera.left = -28;
    this.sun.shadow.camera.right = 28;
    this.sun.shadow.camera.top = 28;
    this.sun.shadow.camera.bottom = -28;
    this.sun.shadow.bias = -0.0008;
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
    const look = estateLook(theme);
    this.renderer.setClearColor(look.sky, 1);
    this.scene.background = new THREE.Color(look.sky);
    if (this.scene.fog instanceof THREE.Fog) this.scene.fog.color.setHex(look.sky);
    this.hemi.color.setHex(look.hemiSky);
    this.hemi.groundColor.setHex(look.hemiGround);
    this.hemi.intensity = look.hemi;
    this.sun.color.setHex(look.sun);
    this.sun.intensity = look.sunIntensity;
  }

  updateCamera(state: RenderState): void {
    const focus = state.cameraFocus;
    const focusing = Boolean(focus && focus.left > 0);
    let fx = focusing && focus ? focus.x : state.player.x;
    let fy = focusing && focus ? focus.y : state.player.y;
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
    this.sun.position.set(px + 24 * s, 15 * s, pz + 7 * s);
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

  trackQuality(ms: number, time: number): void {
    this.frameMs.push(ms);
    if (this.frameMs.length > 45) this.frameMs.shift();
    if (time - this.lastQualityCheck < 1.6 || this.frameMs.length < 30) return;
    this.lastQualityCheck = time;
    const avg = this.frameMs.reduce((a, b) => a + b, 0) / this.frameMs.length;
    if (avg < 22) return;
    if (this.quality.dpr > 1.25) {
      this.quality.dpr = 1.25;
      this.resize();
      return;
    }
    if (this.quality.shadows) {
      this.quality.shadows = false;
      this.renderer.shadowMap.enabled = false;
      this.sun.castShadow = false;
      return;
    }
    if (this.quality.cropStride < 2) {
      this.quality.cropStride = 2;
      return;
    }
    if (this.quality.decor) this.quality.decor = false;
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

function estateLook(theme: string): {
  sky: number;
  hemiSky: number;
  hemiGround: number;
  hemi: number;
  sun: number;
  sunIntensity: number;
} {
  if (theme === 'aurinkorinne') {
    return { sky: 0xf2c070, hemiSky: 0xffd27a, hemiGround: 0x5a7a28, hemi: 1.02, sun: 0xffc56a, sunIntensity: 1.48 };
  }
  if (theme === 'vientisatama') {
    return { sky: 0x9ec8e0, hemiSky: 0xd7ecf8, hemiGround: 0x3d6a48, hemi: 1.05, sun: 0xffe2a8, sunIntensity: 1.28 };
  }
  if (theme === 'mestaritila') {
    return { sky: 0xe0a060, hemiSky: 0xffc888, hemiGround: 0x6a4a22, hemi: 0.98, sun: 0xffb060, sunIntensity: 1.4 };
  }
  if (theme === 'tilaketju') {
    return { sky: 0xd8b878, hemiSky: 0xffe0a8, hemiGround: 0x3f6a30, hemi: 1.0, sun: 0xffd090, sunIntensity: 1.38 };
  }
  return { sky: 0xf0c98a, hemiSky: 0xffe2b0, hemiGround: 0x4d7a32, hemi: 0.95, sun: 0xffd19a, sunIntensity: 1.35 };
}
