import * as THREE from 'three';
import { CASH_PAD, ITEMS, MACHINE_LOAD, wx, wz } from '../config';
import {
  MAT,
  bundleGeometry,
  cashGeometry,
  makeBackpack,
  makeCarryItem,
  makeCharacter,
  makeCombine,
  makeHarvestTool,
  makeHauler,
  makeOrbitTools,
  makeSeeder,
  makeTractor,
  updateLabelSprite,
} from '../models';
import type { Actor, Machine } from '../types';
import { disposeRig, dummy, tint } from './gfx';
import { damp, glide, growIn, rollWheels, walk } from './motion';
import type { RenderState } from './types';
import type { WorldView } from './world';

export class ActorView {
  private playerRig: THREE.Group;
  private workerRigs = new Map<number, THREE.Group>();
  private machineRigs = new Map<string, THREE.Group>();
  private cashShown = 0;
  private cashPileMesh: THREE.InstancedMesh;
  private flyCash: THREE.InstancedMesh;
  private flyItems: THREE.InstancedMesh;

  constructor(scene: THREE.Scene) {
    this.playerRig = makeCharacter('johtaja', 0);
    scene.add(this.playerRig);

    this.cashPileMesh = new THREE.InstancedMesh(cashGeometry(), MAT.cash, 64);
    this.cashPileMesh.castShadow = true;
    this.cashPileMesh.frustumCulled = false;
    this.cashPileMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.cashPileMesh);

    this.flyCash = new THREE.InstancedMesh(cashGeometry(), MAT.cash, 32);
    this.flyCash.frustumCulled = false;
    this.flyCash.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.flyCash);

    this.flyItems = new THREE.InstancedMesh(bundleGeometry(), new THREE.MeshLambertMaterial({ flatShading: true }), 32);
    this.flyItems.frustumCulled = false;
    this.flyItems.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.flyItems);
  }

  sync(state: RenderState, scene: THREE.Scene): void {
    for (const worker of state.workers) {
      if (!this.workerRigs.has(worker.id)) {
        const rig = makeCharacter(worker.kind);
        this.workerRigs.set(worker.id, rig);
        scene.add(rig);
      }
    }
    for (const machine of state.machines) {
      if (!this.machineRigs.has(machine.kind)) {
        const rig =
          machine.kind === 'traktori'
            ? makeTractor()
            : machine.kind === 'puimuri'
              ? makeCombine()
              : machine.kind === 'kuljetusauto'
                ? makeHauler()
                : makeSeeder();
        rig.traverse((o) => {
          o.frustumCulled = false;
        });
        this.machineRigs.set(machine.kind, rig);
        scene.add(rig);
      }
    }
  }

  updateCharacters(state: RenderState): void {
    this.syncPlayerTool(state.harvestLevel);
    this.syncPlayerBackpack(state.capacityLevel);
    this.placeActor(this.playerRig, state.player, state.time, state.dt, true, state.carriedCash, state.harvestLevel, Boolean(state.feverActive));
    for (const worker of state.workers) {
      const rig = this.workerRigs.get(worker.id);
      if (rig) this.placeActor(rig, worker, state.time, state.dt, false, worker.cashCarry ?? 0, 0, false);
    }
  }

  updateCash(state: RenderState, world: WorldView): void {
    const label = world.cashPadRig.getObjectByName('label') as THREE.Sprite | undefined;
    if (label) {
      const full = state.cashPile >= state.cashCap;
      updateLabelSprite(
        label,
        full ? 'Kassa täynnä!' : 'Raha-alue',
        `${Math.floor(state.cashPile)} / ${state.cashCap} €`,
      );
    }
    const fill = Math.min(1.35, state.cashPile / Math.max(1, state.cashCap));
    const bundles = Math.min(64, Math.max(state.cashPile > 0 ? 4 : 0, Math.ceil(Math.min(1, fill) * 64)));
    this.cashShown = damp(this.cashShown, bundles, 9, state.dt);
    const cols = 4;
    for (let i = 0; i < 64; i++) {
      const shown = Math.min(1, this.cashShown - i);
      if (shown <= 0.02) {
        dummy.scale.set(0, 0, 0);
        dummy.position.set(0, -10, 0);
      } else {
        const col = i % cols;
        const row = Math.floor(i / cols) % 3;
        const layer = Math.floor(i / (cols * 3));
        dummy.position.set(
          wx(CASH_PAD.x + CASH_PAD.w / 2) + (col - 1.5) * 0.62,
          0.22 + layer * 0.14,
          wz(CASH_PAD.y + CASH_PAD.h / 2) + (row - 1) * 0.38,
        );
        dummy.rotation.set(0, (i % 2) * 0.08, 0);
        dummy.scale.setScalar(shown);
      }
      dummy.updateMatrix();
      this.cashPileMesh.setMatrixAt(i, dummy.matrix);
    }
    this.cashPileMesh.instanceMatrix.needsUpdate = true;
    this.cashPileMesh.count = 64;
  }

  updateFlies(state: RenderState): void {
    let cashN = 0;
    let itemN = 0;
    for (const fly of state.flies) {
      const t = Math.min(1, fly.t / fly.dur);
      const u = t * t * (3 - 2 * t);
      const x = fly.fromX + (fly.toX - fly.fromX) * u;
      const y = fly.fromY + (fly.toY - fly.fromY) * u;
      const h = Math.sin(Math.PI * u) * fly.arc;
      dummy.position.set(wx(x), 0.8 + h, wz(y));
      dummy.rotation.set(u * 4, u * 6, 0);
      dummy.scale.set(1.35, 1.35, 1.35);
      dummy.updateMatrix();
      if (fly.kind === 'cash' && cashN < 32) {
        this.flyCash.setMatrixAt(cashN++, dummy.matrix);
      } else if (fly.kind === 'item' && itemN < 32) {
        this.flyItems.setMatrixAt(itemN, dummy.matrix);
        tint.set(fly.item ? ITEMS[fly.item].color : '#e8c547');
        this.flyItems.setColorAt(itemN, tint);
        itemN++;
      }
    }
    for (let i = cashN; i < 32; i++) {
      dummy.scale.set(0, 0, 0);
      dummy.updateMatrix();
      this.flyCash.setMatrixAt(i, dummy.matrix);
    }
    for (let i = itemN; i < 32; i++) {
      dummy.scale.set(0, 0, 0);
      dummy.updateMatrix();
      this.flyItems.setMatrixAt(i, dummy.matrix);
    }
    this.flyCash.count = 32;
    this.flyItems.count = 32;
    this.flyCash.instanceMatrix.needsUpdate = true;
    this.flyItems.instanceMatrix.needsUpdate = true;
    if (this.flyItems.instanceColor) this.flyItems.instanceColor.needsUpdate = true;
  }

  updateMachines(state: RenderState, world: WorldView): void {
    for (const machine of state.machines) {
      const rig = this.machineRigs.get(machine.kind);
      if (!rig) continue;
      const pop = world.advancePop(machine.kind, state.dt);
      rig.scale.setScalar(pop);
      const motion = glide(rig, machine.x, machine.y, Math.PI / 2 - machine.angle, state.dt);
      rollWheels(rig, motion, state.dt);
      this.placeLoad(rig, machine, state.dt);
      const reel = rig.getObjectByName('reel');
      if (reel) reel.rotation.x += state.dt * 8 * Math.min(1, motion.speed / 3);
    }
  }

  private placeLoad(rig: THREE.Group, machine: Machine, dt: number): void {
    let load = rig.getObjectByName('load') as THREE.Group | undefined;
    if (!load) {
      load = new THREE.Group();
      load.name = 'load';
      load.position.set(0, machine.kind === 'puimuri' ? 1.6 : 1.05, -1.15);
      load.scale.setScalar(2.1);
      rig.add(load);
    }
    const fill = machine.carry.length / Math.max(1, MACHINE_LOAD[machine.kind]);
    this.rebuildCarry(load, machine.carry.slice(0, Math.ceil(fill * 8)), 8, dt);
  }

  private syncPlayerTool(level: number): void {
    const current = this.playerRig.getObjectByName('tool');
    const n = Math.max(0, Math.floor(level));
    if (current && current.userData.level === n) {
      this.syncOrbitTools(n);
      return;
    }
    if (current) this.playerRig.remove(current);
    const tool = makeHarvestTool(n);
    this.playerRig.add(tool);
    this.syncOrbitTools(n);
  }

  private syncOrbitTools(level: number): void {
    const current = this.playerRig.getObjectByName('orbitTools');
    const n = Math.max(0, Math.floor(level));
    if (current && current.userData.level === n) return;
    if (current) this.playerRig.remove(current);
    this.playerRig.add(makeOrbitTools(n));
  }

  private syncPlayerBackpack(level: number): void {
    const current = this.playerRig.getObjectByName('backpack');
    const n = Math.max(0, Math.floor(level));
    const tier = n <= 0 ? 0 : n <= 2 ? 1 : n <= 4 ? 2 : n <= 6 ? 3 : n <= 8 ? 4 : n <= 10 ? 5 : 6;
    if (current && current.userData.tier === tier) return;
    if (current) this.playerRig.remove(current);
    this.playerRig.add(makeBackpack(n));
    const stack = this.playerRig.getObjectByName('stack');
    if (stack) stack.position.set(0, 1.14 + tier * 0.08, -0.58 - tier * 0.03);
    const cashStack = this.playerRig.getObjectByName('cashStack');
    if (cashStack) cashStack.position.set(0.56, 1.08 + tier * 0.04, -0.22 - tier * 0.03);
  }

  private placeActor(
    rig: THREE.Group,
    actor: Actor,
    time: number,
    dt: number,
    isPlayer: boolean,
    carriedCash: number,
    harvestLevel: number,
    feverActive: boolean,
  ): void {
    const motion = glide(rig, actor.x, actor.y, Math.PI / 2 - actor.facing, dt, isPlayer ? 0 : 20);
    const rightArm = rig.getObjectByName('rightArm');
    const armBefore = rightArm?.rotation.x ?? 0;
    walk(rig, motion, dt);
    if (rightArm) {
      const armGoal = actor.swing > 0 ? -1.4 + actor.swing * 1.6 : rightArm.rotation.x;
      rightArm.rotation.x = damp(armBefore, armGoal, 26, dt);
    }
    const tool = rig.getObjectByName('tool');
    if (tool) {
      const sweeping = harvestLevel >= 1 ? 1.35 : 1;
      const pitch = actor.swing > 0 ? -1.1 * sweeping + (1 - actor.swing) * 1.8 : 0.15;
      const roll = actor.swing > 0 && harvestLevel >= 1 ? Math.sin((1 - actor.swing) * Math.PI) * 0.8 : 0;
      tool.rotation.x = damp(tool.rotation.x, pitch, 26, dt);
      tool.rotation.z = damp(tool.rotation.z, roll, 26, dt);
      if (isPlayer) this.tintFeverTool(tool, feverActive, time);
    }
    const orbit = rig.getObjectByName('orbitTools');
    if (orbit && isPlayer) {
      const spinning = harvestLevel >= 2;
      orbit.visible = spinning;
      if (spinning) {
        const speed = harvestLevel >= 5 ? 12 : harvestLevel >= 3 ? 10 : 6.5;
        const full = actor.carry.length >= actor.capacity;
        orbit.rotation.y = (orbit.rotation.y + dt * (full ? 1.2 : speed)) % (Math.PI * 2);
        orbit.position.y = damp(orbit.position.y, full ? 0.8 : -0.12, 10, dt);
        const trail = orbit.getObjectByName('slashTrail');
        if (trail) trail.visible = !full && (actor.swing > 0 || actor.harvestCd > 0);
      }
    }

    const stack = rig.getObjectByName('stack') as THREE.Group | undefined;
    const cashStack = rig.getObjectByName('cashStack') as THREE.Group | undefined;
    if (stack) this.rebuildCarry(stack, actor.carry, isPlayer ? 18 : 8, dt);
    if (cashStack && (isPlayer || carriedCash > 0)) this.rebuildCashCarry(cashStack, carriedCash);

    if (!isPlayer && stack) {
      stack.rotation.z = Math.sin(time * 6 + actor.x) * 0.08;
    }
  }

  playerRigGroup(): THREE.Group {
    return this.playerRig;
  }

  private tintFeverTool(tool: THREE.Object3D, feverActive: boolean, time: number): void {
    tool.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const mat = obj.material as THREE.MeshLambertMaterial;
      if (!mat || !('emissive' in mat)) return;
      if (!obj.userData.baseEmissive) obj.userData.baseEmissive = mat.emissive.clone();
      if (feverActive) {
        mat.emissive.setHex(0xf0c43a);
        mat.emissiveIntensity = 0.55 + Math.sin(time * 9) * 0.2;
      } else {
        mat.emissive.copy(obj.userData.baseEmissive as THREE.Color);
        mat.emissiveIntensity = 0;
      }
    });
  }

  private rebuildCarry(group: THREE.Group, carry: Actor['carry'], cap: number, dt: number): void {
    const n = Math.min(cap, carry.length);
    while (group.children.length > n) {
      const child = group.children.pop();
      if (child) {
        group.remove(child);
        disposeRig(child);
      }
    }
    for (let i = 0; i < n; i++) {
      const item = carry[i];
      let mesh = group.children[i] as THREE.Object3D | undefined;
      if (!mesh || mesh.userData.item !== item) {
        if (mesh) {
          group.remove(mesh);
          disposeRig(mesh);
        }
        mesh = makeCarryItem(item);
        mesh.userData.item = item;
        group.add(mesh);
      }
      mesh.position.set((i % 2) * 0.1 - 0.05, 0.08 + Math.floor(i / 2) * 0.14, 0);
      mesh.scale.setScalar(growIn(mesh, dt, 0.22));
    }
  }

  private rebuildCashCarry(group: THREE.Group, carriedCash: number): void {
    const n = carriedCash <= 0 ? 0 : Math.min(10, Math.max(1, Math.ceil(carriedCash / 6)));
    while (group.children.length > n) {
      const child = group.children.pop();
      if (child) {
        group.remove(child);
        disposeRig(child);
      }
    }
    for (let i = group.children.length; i < n; i++) {
      const mesh = new THREE.Mesh(cashGeometry(), MAT.cash);
      mesh.castShadow = true;
      mesh.userData.owned = false;
      group.add(mesh);
    }
    group.children.forEach((child, i) => {
      child.position.set(0, i * 0.11, 0);
      child.scale.setScalar(1.15);
    });
  }
}
