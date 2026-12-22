import * as THREE from 'three';
import {
  BAKERY,
  BAKERY_IN,
  BAKERY_OUT,
  BARN,
  CASH_PAD,
  CROPS,
  FIELD_DEFS,
  ITEMS,
  MILL,
  MILL_IN,
  MILL_OUT,
  ROAD,
  SELL_ZONE,
  SILO,
  WORLD,
  WORLD_SCALE,
  wx,
  wz,
} from './config';
import {
  MAT,
  bundleGeometry,
  cashGeometry,
  cropGeometry,
  makeBakery,
  makeBarn,
  makeBush,
  makeCashPad,
  makeCharacter,
  makeCombine,
  makeCustomer,
  makeFencePost,
  makeMill,
  makeTruck,
  makeVan,
  makeRock,
  makeScenicWindmill,
  makeSilo,
  makeStationPad,
  makeTractor,
  makeTree,
  makeLabelSprite,
  makeUnlockPad,
  updateLabelSprite,
} from './models';
import type { Actor, Buyer, Field, Floater, FlyFx, Machine, Particle, PopFx, UnlockPad, Worker } from './types';

export interface RenderState {
  time: number;
  dt: number;
  player: Actor;
  workers: Worker[];
  machines: Machine[];
  buyers: Buyer[];
  marketStock: number;
  fields: Field[];
  pads: UnlockPad[];
  particles: Particle[];
  floaters: Floater[];
  flies: FlyFx[];
  pops: PopFx[];
  millUnlocked: boolean;
  bakeryUnlocked: boolean;
  siloUnlocked: boolean;
  millInput: number;
  millOutput: number;
  bakeryInput: number;
  bakeryOutput: number;
  nextPad: UnlockPad | null;
  cashPile: number;
  coins: number;
  canvasW: number;
  canvasH: number;
}

interface Quality {
  dpr: number;
  shadows: boolean;
  cropStride: number;
  decor: boolean;
}

const dummy = new THREE.Object3D();
const color = new THREE.Color();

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

function itemKind(item: string): 'grain' | 'sack' | 'loaf' {
  if (item === 'jauho') return 'sack';
  if (item === 'leipa') return 'loaf';
  return 'grain';
}

export class GameRenderer {
  readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private sun: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private playerRig: THREE.Group;
  private workerRigs = new Map<number, THREE.Group>();
  private machineRigs = new Map<string, THREE.Group>();
  private buyerRigs = new Map<number, THREE.Group>();
  private cropMeshes = new Map<string, THREE.InstancedMesh>();
  private fieldPlots = new Map<string, THREE.Mesh>();
  private padRigs = new Map<string, THREE.Group>();
  private millRig: THREE.Group;
  private bakeryRig: THREE.Group;
  private siloRig: THREE.Group;
  private cashPadRig: THREE.Group;
  private cashPileMesh: THREE.InstancedMesh;
  private flyCash: THREE.InstancedMesh;
  private flyItems: THREE.InstancedMesh;
  private particleMesh: THREE.InstancedMesh;
  private millInPad: THREE.Mesh;
  private millOutPad: THREE.Mesh;
  private bakeryInPad: THREE.Mesh;
  private bakeryOutPad: THREE.Mesh;
  private millInLabel: THREE.Sprite;
  private millOutLabel: THREE.Sprite;
  private bakeryInLabel: THREE.Sprite;
  private bakeryOutLabel: THREE.Sprite;
  private scenicMill: THREE.Group;
  private follow = new THREE.Vector3();
  private look = new THREE.Vector3();
  private cameraReady = false;
  private sway = { x: 0, z: 0, vx: 0, vz: 0 };
  private lastFacing = 0;
  private quality: Quality = { dpr: 2, shadows: true, cropStride: 1, decor: true };
  private frameMs: number[] = [];
  private lastQualityCheck = 0;
  private knownUnlocks = new Set<string>();
  private popScale = new Map<string, number>();
  private arrowEl: HTMLDivElement;
  private floaterRoot: HTMLDivElement;
  private decorGroup = new THREE.Group();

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

    this.camera = new THREE.PerspectiveCamera(48, 1, 0.1, 280);
    this.scene.fog = new THREE.Fog(0xf0c98a, 42, 118);
    this.scene.background = new THREE.Color(0xf0c98a);

    this.hemi = new THREE.HemisphereLight(0xffe2b0, 0x4d7a32, 0.95);
    this.sun = new THREE.DirectionalLight(0xffd19a, 1.35);
    this.sun.position.set(18, 28, 12);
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

    this.buildTerrain();
    this.playerRig = makeCharacter('johtaja');
    this.playerRig.scale.setScalar(1.12);
    this.scene.add(this.playerRig);

    this.millRig = makeMill();
    this.bakeryRig = makeBakery();
    this.siloRig = makeSilo();
    this.cashPadRig = makeCashPad();
    this.scenicMill = makeScenicWindmill();
    this.scene.add(this.millRig, this.bakeryRig, this.siloRig, this.cashPadRig, this.scenicMill);

    this.millInPad = makeStationPad(0xf4ead0);
    this.millOutPad = makeStationPad(0xf3efe2);
    this.bakeryInPad = makeStationPad(0xf4ead0);
    this.bakeryOutPad = makeStationPad(0xc9843a);
    this.millInLabel = makeStationLabel('Jätä vehnä');
    this.millOutLabel = makeStationLabel('Ota jauhot');
    this.bakeryInLabel = makeStationLabel('Jätä jauhot');
    this.bakeryOutLabel = makeStationLabel('Ota leivät');
    this.scene.add(
      this.millInPad,
      this.millOutPad,
      this.bakeryInPad,
      this.bakeryOutPad,
      this.millInLabel,
      this.millOutLabel,
      this.bakeryInLabel,
      this.bakeryOutLabel,
    );

    this.cashPileMesh = new THREE.InstancedMesh(cashGeometry(), MAT.cash, 64);
    this.cashPileMesh.castShadow = true;
    this.cashPileMesh.frustumCulled = false;
    this.cashPileMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.cashPileMesh);

    this.flyCash = new THREE.InstancedMesh(cashGeometry(), MAT.cash, 32);
    this.flyCash.frustumCulled = false;
    this.flyCash.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.flyCash);

    this.flyItems = new THREE.InstancedMesh(bundleGeometry(), new THREE.MeshLambertMaterial({ flatShading: true }), 32);
    this.flyItems.frustumCulled = false;
    this.flyItems.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.flyItems);

    this.particleMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.08, 5, 4),
      new THREE.MeshLambertMaterial({ flatShading: true }),
      96,
    );
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);

    this.arrowEl = document.createElement('div');
    this.arrowEl.id = 'nav-arrow';
    this.arrowEl.hidden = true;
    document.getElementById('app')!.appendChild(this.arrowEl);

    this.floaterRoot = document.createElement('div');
    this.floaterRoot.id = 'floaters';
    document.getElementById('app')!.appendChild(this.floaterRoot);

    this.placeBuildings();
    this.resize();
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

  render(state: RenderState): void {
    const t0 = performance.now();
    this.syncWorld(state);
    this.updateCamera(state);
    this.updateCharacters(state);
    this.updateBuyers(state);
    this.updateCrops(state);
    this.updatePads(state);
    this.updateCash(state);
    this.updateFlies(state);
    this.updateParticles(state);
    this.updateMachines(state);
    this.updateBuildings(state);
    this.updateFloaters(state);
    this.updateArrow(state);
    this.renderer.render(this.scene, this.camera);
    this.trackQuality(performance.now() - t0, state.time);
  }

  private buildTerrain(): void {
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD.w * WORLD_SCALE + 40, WORLD.h * WORLD_SCALE + 40),
      MAT.grass,
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(wx(WORLD.w / 2), 0, wz(WORLD.h / 2));
    ground.receiveShadow = true;
    this.scene.add(ground);

    const pathMat = MAT.dirt;
    const paths: [number, number, number, number][] = [
      [ROAD.x, ROAD.y, ROAD.w, ROAD.h],
      [860, 400, 180, 860],
      [430, 500, 980, 70],
      [500, 860, 980, 54],
      [860, 1140, 180, 140],
    ];
    for (const [x, y, w, h] of paths) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w * WORLD_SCALE, 0.04, h * WORLD_SCALE), pathMat);
      mesh.position.set(wx(x + w / 2), 0.02, wz(y + h / 2));
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    }

    this.scene.add(this.decorGroup);
    const spots: [number, number, 'tree' | 'bush' | 'rock'][] = [];
    for (let i = 0; i < 46; i++) {
      const x = 80 + ((i * 173) % (WORLD.w - 160));
      const y = 80 + ((i * 119) % (WORLD.h - 160));
      if (x > 620 && x < 1560 && y > 220 && y < 1500) continue;
      spots.push([x, y, i % 5 === 0 ? 'rock' : i % 3 === 0 ? 'bush' : 'tree']);
    }
    spots.forEach(([x, y, kind], i) => {
      const obj = kind === 'tree' ? makeTree(i) : kind === 'bush' ? makeBush() : makeRock();
      obj.position.set(wx(x), 0, wz(y));
      obj.rotation.y = i * 0.7;
      this.decorGroup.add(obj);
    });
  }

  private placeBuildings(): void {
    const barn = makeBarn();
    barn.position.set(wx(BARN.x + BARN.w / 2), 0, wz(BARN.y + BARN.h / 2));
    this.scene.add(barn);

    this.scenicMill.position.set(wx(760), 0, wz(268));
    this.millRig.position.set(wx(MILL.x + MILL.w / 2), 0, wz(MILL.y + MILL.h / 2));
    this.bakeryRig.position.set(wx(BAKERY.x + BAKERY.w / 2), 0, wz(BAKERY.y + BAKERY.h / 2));
    this.siloRig.position.set(wx(SILO.x + SILO.w / 2), 0, wz(SILO.y + SILO.h / 2));
    this.cashPadRig.position.set(wx(CASH_PAD.x + CASH_PAD.w / 2), 0, wz(CASH_PAD.y + CASH_PAD.h / 2));

    this.placeStation(this.millInPad, this.millInLabel, MILL_IN);
    this.placeStation(this.millOutPad, this.millOutLabel, MILL_OUT);
    this.placeStation(this.bakeryInPad, this.bakeryInLabel, BAKERY_IN);
    this.placeStation(this.bakeryOutPad, this.bakeryOutLabel, BAKERY_OUT);

    const sell = makeStationPad(0xf0c43a);
    sell.scale.set(SELL_ZONE.w / 90, 1, SELL_ZONE.h / 54);
    sell.position.set(wx(SELL_ZONE.x + SELL_ZONE.w / 2), 0.05, wz(SELL_ZONE.y + SELL_ZONE.h / 2));
    this.scene.add(sell);

    for (const def of FIELD_DEFS) {
      const plot = new THREE.Mesh(
        new THREE.BoxGeometry(def.w * WORLD_SCALE, 0.06, def.h * WORLD_SCALE),
        def.startUnlocked ? MAT.dirtDark : MAT.grassDark,
      );
      plot.position.set(wx(def.x + def.w / 2), 0.03, wz(def.y + def.h / 2));
      plot.receiveShadow = true;
      this.scene.add(plot);
      this.fieldPlots.set(def.id, plot);
      this.addFieldFence(def.x, def.y, def.w, def.h);

      const geo = cropGeometry();
      const mat = new THREE.MeshLambertMaterial({ color: CROPS[def.crop].head, flatShading: true });
      const max = 180;
      const crops = new THREE.InstancedMesh(geo, mat, max);
      crops.castShadow = true;
      crops.receiveShadow = true;
      crops.frustumCulled = false;
      crops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      crops.count = 0;
      this.scene.add(crops);
      this.cropMeshes.set(def.id, crops);
    }
  }

  private addFieldFence(x: number, y: number, w: number, h: number): void {
    const posts: [number, number][] = [];
    for (let px = x - 12; px <= x + w + 12; px += 28) {
      posts.push([px, y - 12], [px, y + h + 12]);
    }
    for (let py = y; py <= y + h; py += 28) {
      posts.push([x - 12, py], [x + w + 12, py]);
    }
    for (const [px, py] of posts) {
      const post = makeFencePost();
      post.position.set(wx(px), 0, wz(py));
      this.scene.add(post);
    }
  }

  private placeStation(pad: THREE.Mesh, label: THREE.Sprite, r: { x: number; y: number; w: number; h: number }): void {
    pad.position.set(wx(r.x + r.w / 2), 0.05, wz(r.y + r.h / 2));
    label.position.set(wx(r.x + r.w / 2), 1.3, wz(r.y + r.h / 2));
  }

  private syncWorld(state: RenderState): void {
    for (const field of state.fields) {
      const plot = this.fieldPlots.get(field.id);
      if (plot) plot.material = field.unlocked ? MAT.dirtDark : MAT.grassDark;
    }
    this.millRig.visible = true;
    this.bakeryRig.visible = true;
    this.siloRig.visible = state.siloUnlocked;
    this.millRig.traverse((o) => {
      if (o instanceof THREE.Mesh) o.material = state.millUnlocked ? (o.material as THREE.Material) : MAT.mill;
    });
    this.setGhost(this.millRig, !state.millUnlocked);
    this.setGhost(this.bakeryRig, !state.bakeryUnlocked);
    this.millInPad.visible = state.millUnlocked;
    this.millOutPad.visible = state.millUnlocked;
    this.millInLabel.visible = state.millUnlocked;
    this.millOutLabel.visible = state.millUnlocked;
    this.bakeryInPad.visible = state.bakeryUnlocked;
    this.bakeryOutPad.visible = state.bakeryUnlocked;
    this.bakeryInLabel.visible = state.bakeryUnlocked;
    this.bakeryOutLabel.visible = state.bakeryUnlocked;
    if (state.millUnlocked) {
      updateLabelSprite(this.millInLabel, 'Jätä vehnä', `${state.millInput}`);
      updateLabelSprite(this.millOutLabel, 'Ota jauhot', `${state.millOutput}`);
    }
    if (state.bakeryUnlocked) {
      updateLabelSprite(this.bakeryInLabel, 'Jätä jauhot', `${state.bakeryInput}`);
      updateLabelSprite(this.bakeryOutLabel, 'Ota leivät', `${state.bakeryOutput}`);
    }

    for (const worker of state.workers) {
      if (!this.workerRigs.has(worker.id)) {
        const rig = makeCharacter(worker.kind);
        this.workerRigs.set(worker.id, rig);
        this.scene.add(rig);
      }
    }
    for (const machine of state.machines) {
      if (!this.machineRigs.has(machine.kind)) {
        const rig = machine.kind === 'traktori' ? makeTractor() : makeCombine();
        this.machineRigs.set(machine.kind, rig);
        this.scene.add(rig);
      }
    }
    for (const pad of state.pads) {
      if (!this.padRigs.has(pad.id)) {
        const rig = makeUnlockPad();
        this.padRigs.set(pad.id, rig);
        this.scene.add(rig);
      }
    }
    const liveBuyers = new Set(state.buyers.map((b) => b.id));
    for (const buyer of state.buyers) {
      if (!this.buyerRigs.has(buyer.id)) {
        const rig = buyer.kind === 'asiakas' ? makeCustomer(buyer.outfit) : buyer.kind === 'pakettiauto' ? makeVan() : makeTruck();
        this.buyerRigs.set(buyer.id, rig);
        this.scene.add(rig);
      }
    }
    for (const [id, rig] of this.buyerRigs) {
      if (!liveBuyers.has(id)) {
        this.scene.remove(rig);
        this.disposeRig(rig);
        this.buyerRigs.delete(id);
      }
    }

    const unlockIds = [
      ...state.fields.filter((f) => f.unlocked).map((f) => f.id),
      ...(state.millUnlocked ? ['mill'] : []),
      ...(state.bakeryUnlocked ? ['bakery'] : []),
      ...(state.siloUnlocked ? ['silo'] : []),
      ...state.machines.map((m) => m.kind),
      ...state.workers.map((w) => `w${w.id}`),
    ];
    for (const id of unlockIds) {
      if (!this.knownUnlocks.has(id) && this.knownUnlocks.size > 0) this.popScale.set(id, 0);
      this.knownUnlocks.add(id);
    }
    for (const pop of state.pops) this.popScale.set(pop.id, 0);
  }

  private setGhost(root: THREE.Object3D, ghost: boolean): void {
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      if (!o.userData.ghostReady) {
        const src = o.material;
        o.material = Array.isArray(src) ? src.map((m) => m.clone()) : src.clone();
        o.userData.ghostReady = true;
      }
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const mat of mats) {
        const lambert = mat as THREE.MeshLambertMaterial;
        lambert.transparent = ghost;
        lambert.opacity = ghost ? 0.42 : 1;
      }
    });
  }

  private disposeRig(root: THREE.Object3D): void {
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      if (!o.userData.owned) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const mat of mats) mat.dispose();
    });
  }

  private updateCamera(state: RenderState): void {
    const px = wx(state.player.x);
    const pz = wz(state.player.y);
    const dist = state.canvasW < 520 ? 17.2 : 18.8;
    const height = state.canvasW < 520 ? 13.8 : 15.2;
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
    this.sun.position.set(px + 16, 26, pz + 10);
    this.sun.target.position.set(px, 0, pz);
    this.sun.target.updateMatrixWorld();
  }

  private updateCharacters(state: RenderState): void {
    this.placeActor(this.playerRig, state.player, state.time, true, state.coins);
    for (const worker of state.workers) {
      const rig = this.workerRigs.get(worker.id);
      if (rig) this.placeActor(rig, worker, state.time, false, 0);
    }
  }

  private placeActor(rig: THREE.Group, actor: Actor, time: number, isPlayer: boolean, coins: number): void {
    const moving = Math.hypot(actor.x - (rig.userData.lx ?? actor.x), actor.y - (rig.userData.ly ?? actor.y)) > 0.4;
    rig.userData.lx = actor.x;
    rig.userData.ly = actor.y;
    const bob = moving ? Math.abs(Math.sin(time * 10)) * 0.06 : 0;
    rig.position.set(wx(actor.x), bob, wz(actor.y));
    rig.rotation.y = Math.PI / 2 - actor.facing;

    const leftLeg = rig.getObjectByName('leftLeg');
    const rightLeg = rig.getObjectByName('rightLeg');
    const leftArm = rig.getObjectByName('leftArm');
    const rightArm = rig.getObjectByName('rightArm');
    const tool = rig.getObjectByName('tool');
    const swing = moving ? Math.sin(time * 10) * 0.55 : 0;
    if (leftLeg) leftLeg.rotation.x = swing;
    if (rightLeg) rightLeg.rotation.x = -swing;
    if (leftArm) leftArm.rotation.x = -swing * 0.8;
    if (rightArm) rightArm.rotation.x = actor.swing > 0 ? -1.4 + actor.swing * 1.6 : swing * 0.8;
    if (tool) tool.rotation.x = actor.swing > 0 ? -1.1 + (1 - actor.swing) * 1.8 : 0.15;

    const stack = rig.getObjectByName('stack') as THREE.Group | undefined;
    const cashStack = rig.getObjectByName('cashStack') as THREE.Group | undefined;
    if (stack) this.rebuildCarry(stack, actor.carry, isPlayer ? 16 : 8);
    if (cashStack && isPlayer) this.rebuildCashCarry(cashStack, coins);

    if (isPlayer) {
      const turn = actor.facing - this.lastFacing;
      this.lastFacing = actor.facing;
      this.sway.vx += (-this.sway.x * 18 - this.sway.vx * 6 + turn * 8) * 0.016;
      this.sway.vz += (-this.sway.z * 18 - this.sway.vz * 6 + (moving ? 0.4 : 0)) * 0.016;
      this.sway.x += this.sway.vx;
      this.sway.z += this.sway.vz;
      if (stack) {
        stack.rotation.z = this.sway.x;
        stack.rotation.x = this.sway.z;
      }
      if (cashStack) {
        cashStack.rotation.z = this.sway.x * 0.8;
        cashStack.rotation.x = this.sway.z * 0.8;
      }
    } else if (stack) {
      stack.rotation.z = Math.sin(time * 6 + actor.x) * 0.08;
    }
  }

  private rebuildCarry(group: THREE.Group, carry: Actor['carry'], cap: number): void {
    const n = Math.min(cap, carry.length);
    while (group.children.length > n) {
      const child = group.children.pop();
      if (child) {
        group.remove(child);
        this.disposeRig(child);
      }
    }
    for (let i = 0; i < n; i++) {
      const item = carry[i];
      let mesh = group.children[i] as THREE.Mesh | undefined;
      if (!mesh) {
        const kind = itemKind(item);
        const geo =
          kind === 'sack'
            ? new THREE.BoxGeometry(0.26, 0.16, 0.18)
            : kind === 'loaf'
              ? new THREE.CapsuleGeometry(0.08, 0.16, 3, 6)
              : new THREE.CylinderGeometry(0.07, 0.09, 0.28, 6);
        mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: ITEMS[item].color, flatShading: true }));
        mesh.castShadow = true;
        mesh.userData.owned = true;
        if (kind === 'grain') mesh.rotation.z = Math.PI / 2;
        group.add(mesh);
      }
      mesh.position.set((i % 2) * 0.08 - 0.04, 0.08 + Math.floor(i / 2) * 0.13, 0);
    }
  }

  private rebuildCashCarry(group: THREE.Group, coins: number): void {
    const n = coins <= 0 ? 0 : Math.min(8, Math.max(1, Math.floor(coins / 8)));
    while (group.children.length > n) {
      const child = group.children.pop();
      if (child) {
        group.remove(child);
        this.disposeRig(child);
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

  private updateCrops(state: RenderState): void {
    for (const field of state.fields) {
      const mesh = this.cropMeshes.get(field.id);
      if (!mesh) continue;
      const pop = this.advancePop(field.id, state.dt);
      mesh.visible = field.unlocked;
      if (!field.unlocked) {
        mesh.count = 0;
        continue;
      }
      const stride = this.quality.cropStride;
      let count = 0;
      for (let i = 0; i < field.stalks.length; i += stride) {
        const stalk = field.stalks[i];
        const g = Math.max(0.08, stalk.growth);
        const sway = Math.sin(state.time * 2.1 + stalk.x * 0.07 + stalk.y * 0.03) * 0.12 * g;
        dummy.position.set(wx(stalk.x), 0.04, wz(stalk.y));
        dummy.rotation.set(sway * 0.4, 0, sway);
        dummy.scale.set(1.15 * pop, (0.28 + g * 1.35) * pop, 1.15 * pop);
        dummy.updateMatrix();
        mesh.setMatrixAt(count, dummy.matrix);
        color.set(stalk.growth >= 1 ? CROPS[field.crop].head : stalk.growth > 0.35 ? '#b7c45a' : CROPS[field.crop].stem);
        mesh.setColorAt(count, color);
        count++;
        if (count >= mesh.instanceMatrix.count) break;
      }
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  private updatePads(state: RenderState): void {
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

  private updateCash(state: RenderState): void {
    const label = this.cashPadRig.getObjectByName('label') as THREE.Sprite | undefined;
    if (label) {
      updateLabelSprite(label, 'Kassa', state.cashPile > 0 ? `${Math.floor(state.cashPile)} €` : 'Rahapino');
    }
    const bundles = Math.min(64, Math.max(state.cashPile > 0 ? 4 : 0, Math.ceil(state.cashPile / 2)));
    const cols = 4;
    for (let i = 0; i < 64; i++) {
      if (i >= bundles) {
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
        dummy.scale.set(1, 1, 1);
      }
      dummy.updateMatrix();
      this.cashPileMesh.setMatrixAt(i, dummy.matrix);
    }
    this.cashPileMesh.instanceMatrix.needsUpdate = true;
    this.cashPileMesh.count = 64;
  }

  private updateFlies(state: RenderState): void {
    let cashN = 0;
    let itemN = 0;
    for (const fly of state.flies) {
      const u = Math.min(1, fly.t / fly.dur);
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
        color.set(fly.item ? ITEMS[fly.item].color : '#e8c547');
        this.flyItems.setColorAt(itemN, color);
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

  private updateParticles(state: RenderState): void {
    const n = Math.min(96, state.particles.length);
    for (let i = 0; i < 96; i++) {
      if (i >= n) {
        dummy.scale.set(0, 0, 0);
      } else {
        const p = state.particles[i];
        dummy.position.set(wx(p.x), 0.4 + (1 - p.life / p.maxLife) * 0.8, wz(p.y));
        dummy.scale.setScalar(Math.max(0.2, p.life / p.maxLife) * (p.kind === 'coin' ? 1.3 : 1));
        color.set(p.color);
        this.particleMesh.setColorAt(i, color);
      }
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, dummy.matrix);
    }
    this.particleMesh.count = 96;
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  private updateBuyers(state: RenderState): void {
    for (const buyer of state.buyers) {
      const rig = this.buyerRigs.get(buyer.id);
      if (!rig) continue;
      const moving = buyer.phase !== 'buy';
      rig.position.set(wx(buyer.x), 0, wz(buyer.y));
      rig.rotation.y = Math.PI / 2 - buyer.facing;
      if (buyer.kind === 'asiakas') {
        const swing = moving ? Math.sin(state.time * 10 + buyer.id) * 0.55 : 0;
        const leftLeg = rig.getObjectByName('leftLeg');
        const rightLeg = rig.getObjectByName('rightLeg');
        const leftArm = rig.getObjectByName('leftArm');
        const rightArm = rig.getObjectByName('rightArm');
        if (leftLeg) leftLeg.rotation.x = swing;
        if (rightLeg) rightLeg.rotation.x = -swing;
        if (leftArm) leftArm.rotation.x = -swing * 0.7;
        if (rightArm) rightArm.rotation.x = swing * 0.7;
        const bag = rig.getObjectByName('bag');
        if (bag) bag.visible = buyer.carrying;
      } else {
        rig.traverse((o) => {
          if (o.name === 'wheel' && o instanceof THREE.Mesh && moving) o.rotation.x += 0.28;
        });
        const cargo = rig.getObjectByName('cargo') as THREE.Group | undefined;
        if (cargo) {
          const want = buyer.carrying || buyer.phase === 'buy' ? (buyer.kind === 'kuormaauto' ? 6 : 4) : 0;
          while (cargo.children.length < want) {
            const box = new THREE.Mesh(
              bundleGeometry(),
              new THREE.MeshLambertMaterial({ color: 0xe8c547, flatShading: true }),
            );
            box.userData.owned = true;
            cargo.add(box);
          }
          cargo.children.forEach((child, i) => {
            child.position.set((i % 2) * 0.28 - 0.14, Math.floor(i / 2) * 0.16, 0);
          });
        }
      }
    }
  }

  private updateMachines(state: RenderState): void {
    for (const machine of state.machines) {
      const rig = this.machineRigs.get(machine.kind);
      if (!rig) continue;
      const pop = this.advancePop(machine.kind, state.dt);
      rig.scale.setScalar(pop);
      rig.position.set(wx(machine.x), 0, wz(machine.y));
      rig.rotation.y = -machine.angle;
      rig.traverse((o) => {
        if (o.name === 'wheel' && o instanceof THREE.Mesh) o.rotation.x += 0.25;
      });
      const reel = rig.getObjectByName('reel');
      if (reel) reel.rotation.x = state.time * 8;
    }
  }

  private updateBuildings(state: RenderState): void {
    const millSails = this.millRig.getObjectByName('sails');
    if (millSails) millSails.rotation.z = state.time * (state.millUnlocked ? 1.4 : 0.2);
    const scenic = this.scenicMill.getObjectByName('sails');
    if (scenic) scenic.rotation.z = state.time * 1.1;
    const smoke = this.bakeryRig.getObjectByName('smoke');
    if (smoke) {
      smoke.visible = state.bakeryUnlocked;
      smoke.children.forEach((puff, i) => {
        puff.position.y = ((puff.userData.baseY as number) + state.time * 0.35 + i * 0.1) % 1.6;
        puff.scale.setScalar(0.8 + ((state.time * 0.4 + i) % 1) * 0.5);
      });
    }
    this.millRig.scale.setScalar(this.advancePop('mill', state.dt) * (state.millUnlocked ? 1 : 0.92));
    this.bakeryRig.scale.setScalar(this.advancePop('bakery', state.dt) * (state.bakeryUnlocked ? 1 : 0.92));
    this.siloRig.scale.setScalar(state.siloUnlocked ? this.advancePop('silo', state.dt) : 0.001);
    for (const field of state.fields) {
      const plot = this.fieldPlots.get(field.id);
      if (plot && field.unlocked) plot.scale.setScalar(this.advancePop(field.id, state.dt));
    }
    this.decorGroup.visible = this.quality.decor;
  }

  private advancePop(id: string, dt: number): number {
    const cur = this.popScale.get(id);
    if (cur === undefined) return 1;
    const next = Math.min(1.12, cur + dt * 3.4);
    const squash = next < 1 ? next : 1 + Math.sin((next - 1) * Math.PI) * 0.12 * (1.12 - next) * 8;
    if (next >= 1.12) this.popScale.delete(id);
    else this.popScale.set(id, next);
    return Math.max(0.05, squash);
  }

  private updateFloaters(state: RenderState): void {
    const nodes = this.floaterRoot.children;
    while (nodes.length > state.floaters.length) this.floaterRoot.removeChild(nodes[nodes.length - 1]);
    state.floaters.forEach((f, i) => {
      let el = nodes[i] as HTMLDivElement | undefined;
      if (!el) {
        el = document.createElement('div');
        el.className = 'floater';
        this.floaterRoot.appendChild(el);
      }
      const p = this.worldToScreen(f.x, f.y);
      el.textContent = f.text;
      el.style.color = f.color;
      el.style.opacity = String(Math.max(0, f.life));
      el.style.transform = `translate(${p.x}px, ${p.y}px)`;
    });
  }

  private updateArrow(state: RenderState): void {
    const pad = state.nextPad;
    if (!pad) {
      this.arrowEl.hidden = true;
      return;
    }
    const p = this.worldToScreen(pad.x, pad.y);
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

  worldToScreen(x: number, y: number): { x: number; y: number } {
    const v = new THREE.Vector3(wx(x), 0.6, wz(y));
    v.project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight,
    };
  }

  private trackQuality(ms: number, time: number): void {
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
}

function makeStationLabel(text: string): THREE.Sprite {
  const sprite = makeLabelSprite(text);
  sprite.scale.set(2.4, 0.9, 1);
  return sprite;
}
