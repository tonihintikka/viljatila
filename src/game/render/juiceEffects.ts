import * as THREE from 'three';
import { CASH_PAD, ITEMS, wx, wz } from '../config';
import { bundleGeometry, cashGeometry, MAT } from '../models';
import { dummy, tint } from './gfx';
import type { RenderState } from './types';

const HARVEST_POOL = 24;
const CASH_POOL = 18;

interface CashBill {
  active: boolean;
  fromX: number;
  fromY: number;
  t: number;
  dur: number;
  lift: number;
}

export class JuiceEffects {
  private harvestMesh: THREE.InstancedMesh;
  private cashMesh: THREE.InstancedMesh;
  private feverGlow: THREE.Mesh;
  private feverTrail: THREE.Mesh;
  private cashBills: CashBill[] = [];
  private lastCashPile = -1;
  private lastPlayer = { x: 0, y: 0 };
  private primed = false;
  private sway = { x: 0, z: 0, vx: 0, vz: 0 };
  private lastFacing = 0;
  private sparkle: THREE.Points;
  private sparkleLife = 0;
  private sparkleArmed = false;

  constructor(scene: THREE.Scene) {
    this.harvestMesh = new THREE.InstancedMesh(
      bundleGeometry(),
      new THREE.MeshLambertMaterial({ flatShading: true }),
      HARVEST_POOL,
    );
    this.harvestMesh.frustumCulled = false;
    this.harvestMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.harvestMesh);

    this.cashMesh = new THREE.InstancedMesh(cashGeometry(), MAT.cash, CASH_POOL);
    this.cashMesh.frustumCulled = false;
    this.cashMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.cashMesh);

    this.feverGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 8, 6),
      new THREE.MeshLambertMaterial({
        color: 0xffd24a,
        emissive: 0xf0c43a,
        emissiveIntensity: 0.85,
        transparent: true,
        opacity: 0.28,
        flatShading: true,
      }),
    );
    this.feverGlow.visible = false;
    scene.add(this.feverGlow);

    this.feverTrail = new THREE.Mesh(
      new THREE.TorusGeometry(0.72, 0.035, 6, 18),
      new THREE.MeshLambertMaterial({
        color: 0xffe08a,
        emissive: 0xf0c43a,
        emissiveIntensity: 0.7,
        transparent: true,
        opacity: 0.55,
        flatShading: true,
      }),
    );
    this.feverTrail.rotation.x = Math.PI / 2;
    this.feverTrail.visible = false;
    scene.add(this.feverTrail);

    const sparkGeo = new THREE.BufferGeometry();
    const sparkPos = new Float32Array(36 * 3);
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    this.sparkle = new THREE.Points(
      sparkGeo,
      new THREE.PointsMaterial({ color: 0xffd24a, size: 0.18, transparent: true, opacity: 0.95 }),
    );
    this.sparkle.visible = false;
    scene.add(this.sparkle);

    for (let i = 0; i < CASH_POOL; i++) {
      this.cashBills.push({ active: false, fromX: 0, fromY: 0, t: 0, dur: 0.42, lift: 0.8 });
    }
  }

  sync(state: RenderState, playerRig: THREE.Group): void {
    if (!this.primed) {
      this.lastCashPile = state.cashPile;
      this.lastPlayer = { x: state.player.x, y: state.player.y };
      this.primed = true;
    }
    this.spawnCashMagnet(state);
    this.updateHarvestPops(state);
    this.updateCashBills(state);
    this.updateFever(state);
    this.applyBackpackSway(state, playerRig);
    this.updateSparkle(state);
    this.lastCashPile = state.cashPile;
    this.lastPlayer = { x: state.player.x, y: state.player.y };
  }

  maybeSparkle(state: RenderState): void {
    if (state.sparkleCash && !this.sparkleArmed) {
      this.sparkleArmed = true;
      this.burstCashSparkle(state.cameraFocus?.x ?? 950, state.cameraFocus?.y ?? 574);
    }
    if (!state.sparkleCash) this.sparkleArmed = false;
  }

  burstCashSparkle(x: number, y: number): void {
    const pos = this.sparkle.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 36; i++) {
      pos.setXYZ(i, wx(x) + (Math.random() - 0.5) * 2.4, 0.4 + Math.random() * 1.6, wz(y) + (Math.random() - 0.5) * 2.4);
    }
    pos.needsUpdate = true;
    this.sparkle.visible = true;
    this.sparkleLife = 1.2;
  }

  private spawnCashMagnet(state: RenderState): void {
    const cx = CASH_PAD.x + CASH_PAD.w / 2;
    const cy = CASH_PAD.y + CASH_PAD.h / 2;
    const near =
      Math.hypot(state.player.x - cx, state.player.y - cy) <= 52 && state.player.y >= CASH_PAD.y - 8;
    const collected = this.lastCashPile - state.cashPile;
    if (!near || collected <= 0) return;
    const n = Math.min(4, Math.max(1, Math.ceil(collected / 4)));
    for (let i = 0; i < n; i++) {
      const slot = this.cashBills.find((bill) => !bill.active);
      if (!slot) break;
      slot.active = true;
      slot.fromX = cx + (Math.random() - 0.5) * 28;
      slot.fromY = cy + (Math.random() - 0.5) * 18;
      slot.t = 0;
      slot.dur = 0.36 + i * 0.04;
      slot.lift = 0.7 + Math.random() * 0.5;
    }
  }

  private updateHarvestPops(state: RenderState): void {
    let n = 0;
    for (const pop of state.harvestPops) {
      if (n >= HARVEST_POOL) break;
      const u = Math.min(1, pop.t / Math.max(0.01, pop.dur));
      const x = pop.fromX + (state.player.x - pop.fromX) * easeOut(u);
      const y = pop.fromY + (state.player.y - pop.fromY) * easeOut(u);
      const h = Math.sin(Math.PI * u) * 1.15;
      dummy.position.set(wx(x), 0.55 + h, wz(y) - 0.18);
      dummy.rotation.set(u * 3.2, u * 5.4, 0.2);
      const s = 1.05 + Math.sin(Math.PI * u) * 0.35;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      this.harvestMesh.setMatrixAt(n, dummy.matrix);
      tint.set(ITEMS[pop.item].color);
      this.harvestMesh.setColorAt(n, tint);
      n++;
    }
    for (let i = n; i < HARVEST_POOL; i++) {
      dummy.scale.set(0, 0, 0);
      dummy.updateMatrix();
      this.harvestMesh.setMatrixAt(i, dummy.matrix);
    }
    this.harvestMesh.count = HARVEST_POOL;
    this.harvestMesh.instanceMatrix.needsUpdate = true;
    if (this.harvestMesh.instanceColor) this.harvestMesh.instanceColor.needsUpdate = true;
  }

  private updateCashBills(state: RenderState): void {
    let n = 0;
    for (const bill of this.cashBills) {
      if (!bill.active) continue;
      bill.t += state.dt;
      const u = Math.min(1, bill.t / bill.dur);
      if (u >= 1) {
        bill.active = false;
        continue;
      }
      const pull = u * u;
      const x = bill.fromX + (state.player.x - bill.fromX) * pull;
      const y = bill.fromY + (state.player.y - bill.fromY) * pull;
      const h = Math.sin(Math.PI * u) * bill.lift + 0.35;
      dummy.position.set(wx(x), h, wz(y));
      dummy.rotation.set(u * 5, u * 7, u * 2);
      dummy.scale.set(1.25, 1.25, 1.25);
      dummy.updateMatrix();
      this.cashMesh.setMatrixAt(n++, dummy.matrix);
    }
    for (let i = n; i < CASH_POOL; i++) {
      dummy.scale.set(0, 0, 0);
      dummy.updateMatrix();
      this.cashMesh.setMatrixAt(i, dummy.matrix);
    }
    this.cashMesh.count = CASH_POOL;
    this.cashMesh.instanceMatrix.needsUpdate = true;
  }

  private updateFever(state: RenderState): void {
    const on = Boolean(state.feverActive);
    this.feverGlow.visible = on;
    this.feverTrail.visible = on;
    if (!on) return;
    this.feverGlow.position.set(wx(state.player.x) + 0.28, 1.05, wz(state.player.y));
    this.feverGlow.scale.setScalar(1 + Math.sin(state.time * 8) * 0.08);
    this.feverTrail.position.set(wx(state.player.x), 0.22, wz(state.player.y));
    this.feverTrail.rotation.z = state.time * 3.4;
    const pulse = 1 + Math.sin(state.time * 10) * 0.06;
    this.feverTrail.scale.set(pulse, pulse, pulse);
  }

  private applyBackpackSway(state: RenderState, playerRig: THREE.Group): void {
    const stack = playerRig.getObjectByName('stack') as THREE.Group | undefined;
    const cashStack = playerRig.getObjectByName('cashStack') as THREE.Group | undefined;
    const moving = Math.hypot(state.player.x - this.lastPlayer.x, state.player.y - this.lastPlayer.y) > 0.35;
    const turned = state.player.facing - this.lastFacing;
    const turn = Math.atan2(Math.sin(turned), Math.cos(turned));
    this.lastFacing = state.player.facing;
    const height = 1 + Math.min(1.4, state.player.carry.length / 10);
    this.sway.vx += (-this.sway.x * 16 - this.sway.vx * 5.4 + turn * 10 * height) * Math.min(0.05, state.dt);
    this.sway.vz += (-this.sway.z * 16 - this.sway.vz * 5.4 + (moving ? 0.55 * height : 0)) * Math.min(0.05, state.dt);
    const frames = Math.min(3, state.dt * 60);
    this.sway.x += this.sway.vx * frames;
    this.sway.z += this.sway.vz * frames;
    const lagX = THREE.MathUtils.clamp(this.sway.x, -0.28, 0.28);
    const lagZ = THREE.MathUtils.clamp(this.sway.z, -0.22, 0.22);
    if (stack) {
      stack.rotation.z = lagX;
      stack.rotation.x = lagZ;
    }
    if (cashStack) {
      cashStack.rotation.z = lagX * 0.75;
      cashStack.rotation.x = lagZ * 0.75;
    }
  }

  private updateSparkle(state: RenderState): void {
    if (this.sparkleLife <= 0) {
      this.sparkle.visible = false;
      return;
    }
    this.sparkleLife -= state.dt;
    this.sparkle.rotation.y += state.dt * 1.8;
    const mat = this.sparkle.material as THREE.PointsMaterial;
    mat.opacity = Math.max(0, this.sparkleLife / 1.2);
  }
}

function easeOut(u: number): number {
  return 1 - (1 - u) * (1 - u);
}
