import * as THREE from 'three';
import {
  BAKERY,
  BAKERY_IN,
  BAKERY_OUT,
  BARN,
  CASH_PAD,
  CROPS,
  FIELD_DEFS,
  MARKET_STALL,
  MILL,
  MILL_IN,
  MILL_OUT,
  OFFICE,
  OFFICE_DROP,
  ROAD,
  SELL_ZONE,
  SILO,
  STATION_STACK_CAP,
  WORKSHOP,
  WORKSHOP_PAD,
  WORLD,
  WORLD_SCALE,
  wx,
  wz,
} from '../config';
import {
  MAT,
  cropGeometry,
  makeBakery,
  makeBarn,
  makeBush,
  makeCashPad,
  makeFencePost,
  makeDropItem,
  makeMarketStall,
  makeMill,
  makeOffice,
  makeRock,
  makeScenicWindmill,
  makeSilo,
  makeStationCrate,
  makeStationPad,
  makeTree,
  makeWorkshop,
  updateLabelSprite,
} from '../models';
import { disposeRig, makeStationLabel, setGhost } from './gfx';
import type { ItemId } from '../types';
import type { RenderState } from './types';

export class WorldView {
  readonly millRig: THREE.Group;
  readonly bakeryRig: THREE.Group;
  readonly siloRig: THREE.Group;
  readonly cashPadRig: THREE.Group;
  readonly officeRig: THREE.Group;
  readonly workshopRig: THREE.Group;
  readonly marketStallRig: THREE.Group;
  readonly scenicMill: THREE.Group;
  readonly cropMeshes = new Map<string, THREE.InstancedMesh>();
  readonly fieldPlots = new Map<string, THREE.Mesh>();
  readonly decorGroup = new THREE.Group();
  private millInPad: THREE.Mesh;
  private millOutPad: THREE.Mesh;
  private bakeryInPad: THREE.Mesh;
  private bakeryOutPad: THREE.Mesh;
  private millInLabel: THREE.Sprite;
  private millOutLabel: THREE.Sprite;
  private bakeryInLabel: THREE.Sprite;
  private bakeryOutLabel: THREE.Sprite;
  private millInCrate: THREE.Group;
  private millOutCrate: THREE.Group;
  private bakeryInCrate: THREE.Group;
  private bakeryOutCrate: THREE.Group;
  private knownUnlocks = new Set<string>();
  private popScale = new Map<string, number>();

  constructor(scene: THREE.Scene) {
    this.buildTerrain(scene);
    this.millRig = makeMill();
    this.bakeryRig = makeBakery();
    this.siloRig = makeSilo();
    this.cashPadRig = makeCashPad();
    this.officeRig = makeOffice();
    this.workshopRig = makeWorkshop();
    this.marketStallRig = makeMarketStall();
    this.scenicMill = makeScenicWindmill();
    scene.add(
      this.millRig,
      this.bakeryRig,
      this.siloRig,
      this.cashPadRig,
      this.officeRig,
      this.workshopRig,
      this.marketStallRig,
      this.scenicMill,
    );

    this.millInPad = makeStationPad(0xf4ead0);
    this.millOutPad = makeStationPad(0xf3efe2);
    this.bakeryInPad = makeStationPad(0xf4ead0);
    this.bakeryOutPad = makeStationPad(0xc9843a);
    this.millInLabel = makeStationLabel('Jätä vehnä');
    this.millOutLabel = makeStationLabel('Ota jauhot');
    this.bakeryInLabel = makeStationLabel('Jätä jauhot');
    this.bakeryOutLabel = makeStationLabel('Ota leivät');
    this.millInCrate = makeStationCrate();
    this.millOutCrate = makeStationCrate();
    this.bakeryInCrate = makeStationCrate();
    this.bakeryOutCrate = makeStationCrate();
    scene.add(this.millInCrate, this.millOutCrate, this.bakeryInCrate, this.bakeryOutCrate);
    scene.add(
      this.millInPad,
      this.millOutPad,
      this.bakeryInPad,
      this.bakeryOutPad,
      this.millInLabel,
      this.millOutLabel,
      this.bakeryInLabel,
      this.bakeryOutLabel,
    );
    this.placeBuildings(scene);
  }

  sync(state: RenderState): void {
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
    setGhost(this.millRig, !state.millUnlocked);
    setGhost(this.bakeryRig, !state.bakeryUnlocked);
    this.millInPad.visible = state.millUnlocked;
    this.millOutPad.visible = state.millUnlocked;
    this.millInLabel.visible = state.millUnlocked;
    this.millOutLabel.visible = state.millUnlocked;
    this.bakeryInPad.visible = state.bakeryUnlocked;
    this.bakeryOutPad.visible = state.bakeryUnlocked;
    this.bakeryInLabel.visible = state.bakeryUnlocked;
    this.bakeryOutLabel.visible = state.bakeryUnlocked;
    this.millInCrate.visible = state.millUnlocked;
    this.millOutCrate.visible = state.millUnlocked;
    this.bakeryInCrate.visible = state.bakeryUnlocked;
    this.bakeryOutCrate.visible = state.bakeryUnlocked;
    this.updateDropStacks(state);
    if (state.millUnlocked) {
      updateLabelSprite(this.millInLabel, 'Jätä vehnä', `${state.millInput}`);
      updateLabelSprite(this.millOutLabel, 'Ota jauhot', `${state.millOutput}`);
    }
    if (state.bakeryUnlocked) {
      updateLabelSprite(this.bakeryInLabel, 'Jätä jauhot', `${state.bakeryInput}`);
      updateLabelSprite(this.bakeryOutLabel, 'Ota leivät', `${state.bakeryOutput}`);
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

  updateBuildings(state: RenderState, decorVisible: boolean): void {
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
    this.decorGroup.visible = decorVisible;
  }

  advancePop(id: string, dt: number): number {
    const cur = this.popScale.get(id);
    if (cur === undefined) return 1;
    const next = Math.min(1.12, cur + dt * 3.4);
    const squash = next < 1 ? next : 1 + Math.sin((next - 1) * Math.PI) * 0.12 * (1.12 - next) * 8;
    if (next >= 1.12) this.popScale.delete(id);
    else this.popScale.set(id, next);
    return Math.max(0.05, squash);
  }

  private buildTerrain(scene: THREE.Scene): void {
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD.w * WORLD_SCALE + 40, WORLD.h * WORLD_SCALE + 40),
      MAT.grass,
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(wx(WORLD.w / 2), 0, wz(WORLD.h / 2));
    ground.receiveShadow = true;
    scene.add(ground);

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
      scene.add(mesh);
    }

    scene.add(this.decorGroup);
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

  private placeBuildings(scene: THREE.Scene): void {
    const barn = makeBarn();
    barn.position.set(wx(BARN.x + BARN.w / 2), 0, wz(BARN.y + BARN.h / 2));
    scene.add(barn);

    this.scenicMill.position.set(wx(760), 0, wz(268));
    this.millRig.position.set(wx(MILL.x + MILL.w / 2), 0, wz(MILL.y + MILL.h / 2));
    this.bakeryRig.position.set(wx(BAKERY.x + BAKERY.w / 2), 0, wz(BAKERY.y + BAKERY.h / 2));
    this.siloRig.position.set(wx(SILO.x + SILO.w / 2), 0, wz(SILO.y + SILO.h / 2));
    this.cashPadRig.position.set(wx(CASH_PAD.x + CASH_PAD.w / 2), 0, wz(CASH_PAD.y + CASH_PAD.h / 2));
    this.marketStallRig.position.set(wx(MARKET_STALL.x), 0, wz(MARKET_STALL.y));
    this.officeRig.position.set(wx(OFFICE.x + OFFICE.w / 2), 0, wz(OFFICE.y + OFFICE.h / 2));
    this.workshopRig.position.set(wx(WORKSHOP.x + WORKSHOP.w / 2), 0, wz(WORKSHOP.y + WORKSHOP.h / 2));

    const officeDrop = makeStationPad(0x2fbf5a);
    officeDrop.scale.set(OFFICE_DROP.w / 90, 1, OFFICE_DROP.h / 54);
    officeDrop.position.set(wx(OFFICE_DROP.x + OFFICE_DROP.w / 2), 0.05, wz(OFFICE_DROP.y + OFFICE_DROP.h / 2));
    const officeLabel = makeStationLabel('Talleta rahat');
    officeLabel.position.set(wx(OFFICE_DROP.x + OFFICE_DROP.w / 2), 1.3, wz(OFFICE_DROP.y + OFFICE_DROP.h / 2));
    scene.add(officeDrop, officeLabel);

    const workshopPad = makeStationPad(0xd9a441);
    workshopPad.scale.set(1.35, 1, 1.2);
    workshopPad.position.set(wx(WORKSHOP_PAD.x), 0.05, wz(WORKSHOP_PAD.y));
    const workshopLabel = makeStationLabel('Työkalupaja');
    workshopLabel.position.set(wx(WORKSHOP_PAD.x), 1.35, wz(WORKSHOP_PAD.y));
    scene.add(workshopPad, workshopLabel);

    this.placeStation(this.millInPad, this.millInLabel, MILL_IN);
    this.placeStation(this.millOutPad, this.millOutLabel, MILL_OUT);
    this.placeStation(this.bakeryInPad, this.bakeryInLabel, BAKERY_IN);
    this.placeStation(this.bakeryOutPad, this.bakeryOutLabel, BAKERY_OUT);
    this.placeCrate(this.millInCrate, MILL_IN);
    this.placeCrate(this.millOutCrate, MILL_OUT);
    this.placeCrate(this.bakeryInCrate, BAKERY_IN);
    this.placeCrate(this.bakeryOutCrate, BAKERY_OUT);

    const sell = makeStationPad(0xf0c43a);
    sell.scale.set(SELL_ZONE.w / 90, 1, SELL_ZONE.h / 54);
    sell.position.set(wx(SELL_ZONE.x + SELL_ZONE.w / 2), 0.05, wz(SELL_ZONE.y + SELL_ZONE.h / 2));
    scene.add(sell);

    for (const def of FIELD_DEFS) {
      const plot = new THREE.Mesh(
        new THREE.BoxGeometry(def.w * WORLD_SCALE, 0.06, def.h * WORLD_SCALE),
        def.startUnlocked ? MAT.dirtDark : MAT.grassDark,
      );
      plot.position.set(wx(def.x + def.w / 2), 0.03, wz(def.y + def.h / 2));
      plot.receiveShadow = true;
      scene.add(plot);
      this.fieldPlots.set(def.id, plot);
      this.addFieldFence(scene, def.x, def.y, def.w, def.h);

      const geo = cropGeometry();
      const mat = new THREE.MeshLambertMaterial({ color: CROPS[def.crop].head, flatShading: true });
      const crops = new THREE.InstancedMesh(geo, mat, 180);
      crops.castShadow = true;
      crops.receiveShadow = true;
      crops.frustumCulled = false;
      crops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      crops.count = 0;
      scene.add(crops);
      this.cropMeshes.set(def.id, crops);
    }
  }

  private addFieldFence(scene: THREE.Scene, x: number, y: number, w: number, h: number): void {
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
      scene.add(post);
    }
  }

  private placeStation(pad: THREE.Mesh, label: THREE.Sprite, r: { x: number; y: number; w: number; h: number }): void {
    pad.position.set(wx(r.x + r.w / 2), 0.05, wz(r.y + r.h / 2));
    label.position.set(wx(r.x + r.w / 2), 1.3, wz(r.y + r.h / 2));
  }

  private placeCrate(crate: THREE.Group, r: { x: number; y: number; w: number; h: number }): void {
    crate.position.set(wx(r.x + r.w / 2), 0.02, wz(r.y + r.h / 2));
  }

  private updateDropStacks(state: RenderState): void {
    const marketDrop = this.marketStallRig.getObjectByName('marketDrop') as THREE.Group | undefined;
    if (marketDrop) this.rebuildItemStack(marketDrop, state.marketGoods, 24);
    this.rebuildCountStack(this.millInCrate.getObjectByName('dropStack') as THREE.Group, 'vehna', state.millInput);
    this.rebuildCountStack(this.millOutCrate.getObjectByName('dropStack') as THREE.Group, 'jauho', state.millOutput);
    this.rebuildCountStack(this.bakeryInCrate.getObjectByName('dropStack') as THREE.Group, 'jauho', state.bakeryInput);
    this.rebuildCountStack(this.bakeryOutCrate.getObjectByName('dropStack') as THREE.Group, 'leipa', state.bakeryOutput);
  }

  private rebuildCountStack(group: THREE.Group | undefined, item: ItemId, count: number): void {
    if (!group) return;
    const n = Math.min(STATION_STACK_CAP, Math.max(0, Math.floor(count)));
    const items = Array.from({ length: n }, () => item);
    this.rebuildItemStack(group, items, 16);
  }

  private rebuildItemStack(group: THREE.Group, items: ItemId[], cap: number): void {
    const n = Math.min(cap, items.length);
    const key = items.slice(0, n).join(',');
    if (group.userData.key === key) return;
    group.userData.key = key;
    while (group.children.length) {
      const child = group.children.pop();
      if (child) {
        group.remove(child);
        disposeRig(child);
      }
    }
    for (let i = 0; i < n; i++) {
      const mesh = makeDropItem(items[i]);
      const col = i % 4;
      const row = Math.floor(i / 4) % 3;
      const layer = Math.floor(i / 12);
      mesh.position.set((col - 1.5) * 0.28, 0.12 + layer * 0.2, (row - 1) * 0.24);
      group.add(mesh);
    }
  }
}
