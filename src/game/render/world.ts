import * as THREE from 'three';
import {
  BAKERY,
  BAKERY_IN,
  BAKERY_OUT,
  BARN,
  BREW_IN,
  BREW_OUT,
  BREWERY,
  CASH_PAD,
  CROPS,
  EXPORT,
  EXPORT_IN,
  FIELD_DEFS,
  LAND_ZONES,
  LICENSE_PAD,
  MARKET_STALL,
  MILL,
  MILL_IN,
  MILL_OUT,
  OFFICE,
  OFFICE_DROP,
  OIL_IN,
  OIL_OUT,
  OILPRESS,
  ROAD,
  SELL_ZONE,
  SHOP,
  SHOP_IN,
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
  makeBakery,
  makeBarn,
  makeBrewery,
  makeBush,
  makeCashPad,
  makeDropItem,
  makeExportTerminal,
  makeFarmShop,
  makeFencePost,
  makeMarketStall,
  makeMill,
  makeOffice,
  makeOilPress,
  makeRock,
  makeScenicWindmill,
  makeSilo,
  makeStationCrate,
  makeStationPad,
  makeTree,
  makeWorkshop,
  setBuildingLevelVisual,
  updateLodLabel,
} from '../models';
import { cropGeometryFor, growingGeometryFor, stubbleGeometry } from './cropMeshes';
import { disposeRig, makeStationLabel, setGhost } from './gfx';
import type { SceneRig } from './scene';
import type { ItemId } from '../types';
import type { RenderState } from './types';

export class WorldView {
  readonly millRig: THREE.Group;
  readonly bakeryRig: THREE.Group;
  readonly oilRig: THREE.Group;
  readonly brewRig: THREE.Group;
  readonly shopRig: THREE.Group;
  readonly exportRig: THREE.Group;
  readonly siloRig: THREE.Group;
  readonly cashPadRig: THREE.Group;
  readonly officeRig: THREE.Group;
  readonly workshopRig: THREE.Group;
  readonly marketStallRig: THREE.Group;
  readonly scenicMill: THREE.Group;
  readonly cropMeshes = new Map<string, THREE.InstancedMesh>();
  readonly growingMeshes = new Map<string, THREE.InstancedMesh>();
  readonly stubbleMeshes = new Map<string, THREE.InstancedMesh>();
  readonly sproutMeshes = new Map<string, THREE.InstancedMesh>();
  readonly fieldPlots = new Map<string, THREE.Mesh>();
  readonly landPlots = new Map<string, THREE.Mesh>();
  readonly decorGroup = new THREE.Group();
  private millInPad: THREE.Mesh;
  private millOutPad: THREE.Mesh;
  private bakeryInPad: THREE.Mesh;
  private bakeryOutPad: THREE.Mesh;
  private oilInPad: THREE.Mesh;
  private oilOutPad: THREE.Mesh;
  private brewInPad: THREE.Mesh;
  private brewOutPad: THREE.Mesh;
  private shopInPad: THREE.Mesh;
  private exportInPad: THREE.Mesh;
  private millInLabel: THREE.Sprite;
  private millOutLabel: THREE.Sprite;
  private bakeryInLabel: THREE.Sprite;
  private bakeryOutLabel: THREE.Sprite;
  private oilInLabel: THREE.Sprite;
  private oilOutLabel: THREE.Sprite;
  private brewInLabel: THREE.Sprite;
  private brewOutLabel: THREE.Sprite;
  private shopInLabel: THREE.Sprite;
  private exportInLabel: THREE.Sprite;
  private officeLabel!: THREE.Sprite;
  private workshopLabel!: THREE.Sprite;
  private licenseLabel!: THREE.Sprite;
  private cashLabel!: THREE.Sprite;
  private marketLabel!: THREE.Sprite;
  private millInCrate: THREE.Group;
  private millOutCrate: THREE.Group;
  private bakeryInCrate: THREE.Group;
  private bakeryOutCrate: THREE.Group;
  private oilInCrate: THREE.Group;
  private oilOutCrate: THREE.Group;
  private brewInCrate: THREE.Group;
  private brewOutCrate: THREE.Group;
  private shopCrate: THREE.Group;
  private exportCrate: THREE.Group;
  private knownUnlocks = new Set<string>();
  private popScale = new Map<string, number>();
  private soilMats = new Map<string, THREE.MeshLambertMaterial>();
  private ripeMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  private growingMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  private stubbleMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  private lodLabels: {
    sprite: THREE.Sprite;
    icon: string;
    title: string;
    sub: string;
    x: number;
    y: number;
  }[] = [];

  constructor(scene: THREE.Scene) {
    this.buildTerrain(scene);
    this.millRig = makeMill();
    this.bakeryRig = makeBakery();
    this.oilRig = makeOilPress();
    this.brewRig = makeBrewery();
    this.shopRig = makeFarmShop();
    this.exportRig = makeExportTerminal();
    this.siloRig = makeSilo();
    this.cashPadRig = makeCashPad();
    this.officeRig = makeOffice();
    this.workshopRig = makeWorkshop();
    this.marketStallRig = makeMarketStall();
    this.scenicMill = makeScenicWindmill();
    scene.add(
      this.millRig,
      this.bakeryRig,
      this.oilRig,
      this.brewRig,
      this.shopRig,
      this.exportRig,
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
    this.oilInPad = makeStationPad(0xffe14a);
    this.oilOutPad = makeStationPad(0xe0b43a);
    this.brewInPad = makeStationPad(0xd9c27a);
    this.brewOutPad = makeStationPad(0xc47a28);
    this.shopInPad = makeStationPad(0xd9a441);
    this.exportInPad = makeStationPad(0x4d6a88);
    this.millInLabel = makeStationLabel('Jätä vehnä');
    this.millOutLabel = makeStationLabel('Ota jauhot');
    this.bakeryInLabel = makeStationLabel('Jätä jauhot');
    this.bakeryOutLabel = makeStationLabel('Ota leivät');
    this.oilInLabel = makeStationLabel('Jätä rypsi');
    this.oilOutLabel = makeStationLabel('Ota öljyt');
    this.brewInLabel = makeStationLabel('Jätä ohra');
    this.brewOutLabel = makeStationLabel('Ota juomat');
    this.shopInLabel = makeStationLabel('Tuo kauppaan');
    this.exportInLabel = makeStationLabel('Vientilaituri');
    this.millInCrate = makeStationCrate();
    this.millOutCrate = makeStationCrate();
    this.bakeryInCrate = makeStationCrate();
    this.bakeryOutCrate = makeStationCrate();
    this.oilInCrate = makeStationCrate();
    this.oilOutCrate = makeStationCrate();
    this.brewInCrate = makeStationCrate();
    this.brewOutCrate = makeStationCrate();
    this.shopCrate = makeStationCrate();
    this.exportCrate = makeStationCrate();
    scene.add(
      this.millInCrate,
      this.millOutCrate,
      this.bakeryInCrate,
      this.bakeryOutCrate,
      this.oilInCrate,
      this.oilOutCrate,
      this.brewInCrate,
      this.brewOutCrate,
      this.shopCrate,
      this.exportCrate,
    );
    scene.add(
      this.millInPad,
      this.millOutPad,
      this.bakeryInPad,
      this.bakeryOutPad,
      this.oilInPad,
      this.oilOutPad,
      this.brewInPad,
      this.brewOutPad,
      this.shopInPad,
      this.exportInPad,
      this.millInLabel,
      this.millOutLabel,
      this.bakeryInLabel,
      this.bakeryOutLabel,
      this.oilInLabel,
      this.oilOutLabel,
      this.brewInLabel,
      this.brewOutLabel,
      this.shopInLabel,
      this.exportInLabel,
    );
    this.placeBuildings(scene);
  }

  sync(state: RenderState): void {
    for (const field of state.fields) {
      const plot = this.fieldPlots.get(field.id);
      if (!plot) continue;
      if (field.unlocked) {
        const mat = this.soilMats.get(field.id);
        if (mat) plot.material = mat;
      } else {
        plot.material = MAT.grassDark;
      }
    }
    for (const zone of LAND_ZONES) {
      const plot = this.landPlots.get(zone.id);
      if (!plot) continue;
      const open =
        zone.id === 'lansi'
          ? state.landWest
          : zone.id === 'etela'
            ? state.landSouth
            : zone.id === 'vienti'
              ? state.landExport
              : state.oilUnlocked || state.brewUnlocked;
      plot.visible = true;
      plot.material = open ? MAT.dirt : MAT.grassDark;
    }
    this.millRig.visible = true;
    this.bakeryRig.visible = true;
    this.siloRig.visible = state.siloUnlocked;
    setGhost(this.millRig, !state.millUnlocked);
    setGhost(this.bakeryRig, !state.bakeryUnlocked);
    setGhost(this.oilRig, !state.oilUnlocked);
    setGhost(this.brewRig, !state.brewUnlocked);
    setGhost(this.shopRig, !state.shopUnlocked);
    setGhost(this.exportRig, !state.exportUnlocked);
    setBuildingLevelVisual(this.millRig, state.millLevel);
    setBuildingLevelVisual(this.bakeryRig, state.bakeryLevel);
    setBuildingLevelVisual(this.oilRig, state.oilLevel);
    setBuildingLevelVisual(this.brewRig, state.brewLevel);
    setBuildingLevelVisual(this.shopRig, state.shopLevel);
    setBuildingLevelVisual(this.exportRig, state.exportLevel);
    this.setStationVisible(state.millUnlocked, this.millInPad, this.millOutPad, this.millInLabel, this.millOutLabel, this.millInCrate, this.millOutCrate);
    this.setStationVisible(
      state.bakeryUnlocked,
      this.bakeryInPad,
      this.bakeryOutPad,
      this.bakeryInLabel,
      this.bakeryOutLabel,
      this.bakeryInCrate,
      this.bakeryOutCrate,
    );
    this.setStationVisible(state.oilUnlocked, this.oilInPad, this.oilOutPad, this.oilInLabel, this.oilOutLabel, this.oilInCrate, this.oilOutCrate);
    this.setStationVisible(
      state.brewUnlocked,
      this.brewInPad,
      this.brewOutPad,
      this.brewInLabel,
      this.brewOutLabel,
      this.brewInCrate,
      this.brewOutCrate,
    );
    this.shopInPad.visible = state.shopUnlocked;
    this.shopInLabel.visible = state.shopUnlocked;
    this.shopCrate.visible = state.shopUnlocked;
    this.exportInPad.visible = state.exportUnlocked;
    this.exportInLabel.visible = state.exportUnlocked;
    this.exportCrate.visible = state.exportUnlocked;
    this.updateDropStacks(state);
    this.lodLabels = [];
    if (state.millUnlocked) {
      this.queueLabel(this.millInLabel, 'M', 'Jätä vilja', `${state.millInput}`, MILL_IN);
      this.queueLabel(this.millOutLabel, 'J', 'Ota jauhot', `${state.millOutput}`, MILL_OUT);
    }
    if (state.bakeryUnlocked) {
      this.queueLabel(this.bakeryInLabel, 'J', 'Jätä jauhot', `${state.bakeryInput}`, BAKERY_IN);
      this.queueLabel(this.bakeryOutLabel, 'L', 'Ota leivät', `${state.bakeryOutput}`, BAKERY_OUT);
    }
    if (state.oilUnlocked) {
      this.queueLabel(this.oilInLabel, 'R', 'Jätä siemenet', `${state.oilInput}`, OIL_IN);
      this.queueLabel(this.oilOutLabel, 'Ö', 'Ota öljyt', `${state.oilOutput}`, OIL_OUT);
    }
    if (state.brewUnlocked) {
      this.queueLabel(this.brewInLabel, 'O', 'Jätä vilja', `${state.brewInput}`, BREW_IN);
      this.queueLabel(this.brewOutLabel, 'T', 'Ota juomat', `${state.brewOutput}`, BREW_OUT);
    }
    if (state.shopUnlocked) this.queueLabel(this.shopInLabel, 'K', 'Tuo kauppaan', `${state.shopStock}`, SHOP_IN);
    if (state.exportUnlocked) this.queueLabel(this.exportInLabel, 'V', 'Vientilaituri', state.exportLabel || 'Sopimus', EXPORT_IN);
    this.queueLabel(this.officeLabel, '€', 'Talleta rahat', 'Tilitoimisto', OFFICE_DROP);
    this.queueLabel(this.workshopLabel, 'P', 'Työkalupaja', 'Päivitykset', {
      x: WORKSHOP_PAD.x - 40,
      y: WORKSHOP_PAD.y - 24,
      w: 80,
      h: 48,
    });
    this.queueLabel(this.licenseLabel, 'L', 'Liiketoiminta', 'Lisenssit', {
      x: LICENSE_PAD.x - 40,
      y: LICENSE_PAD.y - 24,
      w: 80,
      h: 48,
    });
    if (this.cashLabel) {
      this.queueLabel(this.cashLabel, '€', 'Hae rahat', `${Math.floor(state.cashPile)} / ${state.cashCap} €`, CASH_PAD);
    }
    if (this.marketLabel) {
      this.queueLabel(this.marketLabel, 'M', 'Myynti', `${state.marketStock} tavaraa`, {
        x: MARKET_STALL.x - 40,
        y: MARKET_STALL.y - 24,
        w: 80,
        h: 48,
      });
    }
    this.queueBuildingLabel(this.millRig, 'Y', 'Mylly', state.millUnlocked ? 'Vilja' : 'Lukittu', MILL.x + MILL.w / 2, MILL.y + MILL.h / 2);
    this.queueBuildingLabel(this.bakeryRig, 'L', 'Leipomo', state.bakeryUnlocked ? 'Leipä' : 'Lukittu', BAKERY.x + BAKERY.w / 2, BAKERY.y + BAKERY.h / 2);
    this.queueBuildingLabel(this.workshopRig, 'P', 'Työkalupaja', 'Varusteet', WORKSHOP.x + WORKSHOP.w / 2, WORKSHOP.y + WORKSHOP.h / 2);
    this.queueBuildingLabel(this.officeRig, 'T', 'Tilitoimisto', 'Kassakaappi', OFFICE.x + OFFICE.w / 2, OFFICE.y + OFFICE.h / 2);
    if (state.oilUnlocked) this.queueBuildingLabel(this.oilRig, 'Ö', 'Öljynpuristamo', 'Kylmäpuristus', OILPRESS.x + OILPRESS.w / 2, OILPRESS.y + OILPRESS.h / 2);
    if (state.brewUnlocked) this.queueBuildingLabel(this.brewRig, 'P', 'Panimo', 'Tilajuoma', BREWERY.x + BREWERY.w / 2, BREWERY.y + BREWERY.h / 2);
    if (state.shopUnlocked) this.queueBuildingLabel(this.shopRig, 'K', 'Tilakauppa', 'Kahvila', SHOP.x + SHOP.w / 2, SHOP.y + SHOP.h / 2);
    if (state.exportUnlocked) this.queueBuildingLabel(this.exportRig, 'V', 'Vienti', 'Rahti', EXPORT.x + EXPORT.w / 2, EXPORT.y + EXPORT.h / 2);

    const unlockIds = [
      ...state.fields.filter((f) => f.unlocked).map((f) => f.id),
      ...(state.millUnlocked ? ['mill'] : []),
      ...(state.bakeryUnlocked ? ['bakery'] : []),
      ...(state.oilUnlocked ? ['oilpress'] : []),
      ...(state.brewUnlocked ? ['brewery'] : []),
      ...(state.shopUnlocked ? ['shop'] : []),
      ...(state.exportUnlocked ? ['export'] : []),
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
    this.oilRig.scale.setScalar(this.advancePop('oilpress', state.dt) * (state.oilUnlocked ? 1 : 0.92));
    this.brewRig.scale.setScalar(this.advancePop('brewery', state.dt) * (state.brewUnlocked ? 1 : 0.92));
    this.shopRig.scale.setScalar(this.advancePop('shop', state.dt) * (state.shopUnlocked ? 1 : 0.92));
    this.exportRig.scale.setScalar(this.advancePop('export', state.dt) * (state.exportUnlocked ? 1 : 0.92));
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

  private setStationVisible(
    on: boolean,
    inPad: THREE.Mesh,
    outPad: THREE.Mesh,
    inLabel: THREE.Sprite,
    outLabel: THREE.Sprite,
    inCrate: THREE.Group,
    outCrate: THREE.Group,
  ): void {
    inPad.visible = on;
    outPad.visible = on;
    inLabel.visible = on;
    outLabel.visible = on;
    inCrate.visible = on;
    outCrate.visible = on;
  }

  private buildTerrain(scene: THREE.Scene): void {
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD.w * WORLD_SCALE + 400, WORLD.h * WORLD_SCALE + 400),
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
      [80, 640, 520, 54],
      [300, 640, 54, 520],
      [1680, 500, 54, 620],
      [1680, 700, 420, 54],
      [1980, 418, 54, 200],
      [860, 1460, 180, 180],
      [700, 1500, 760, 54],
      [2100, 760, 54, 320],
    ];
    const edgeMat = MAT.pathEdge;
    for (const [x, y, w, h] of paths) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry((w + 10) * WORLD_SCALE, 0.03, (h + 10) * WORLD_SCALE), edgeMat);
      edge.position.set(wx(x + w / 2), 0.012, wz(y + h / 2));
      edge.receiveShadow = true;
      scene.add(edge);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w * WORLD_SCALE, 0.04, h * WORLD_SCALE), pathMat);
      mesh.position.set(wx(x + w / 2), 0.02, wz(y + h / 2));
      mesh.receiveShadow = true;
      scene.add(mesh);
    }

    for (const zone of LAND_ZONES) {
      const plot = new THREE.Mesh(
        new THREE.BoxGeometry(zone.w * WORLD_SCALE, 0.03, zone.h * WORLD_SCALE),
        MAT.grassDark,
      );
      plot.position.set(wx(zone.x + zone.w / 2), 0.015, wz(zone.y + zone.h / 2));
      plot.receiveShadow = true;
      scene.add(plot);
      this.landPlots.set(zone.id, plot);
    }

    scene.add(this.decorGroup);
    const spots: [number, number, 'tree' | 'bush' | 'rock'][] = [];
    for (let i = 0; i < 62; i++) {
      const x = 80 + ((i * 173) % (WORLD.w - 160));
      const y = 80 + ((i * 119) % (WORLD.h - 160));
      if (x > 620 && x < 1560 && y > 220 && y < 1500) continue;
      if (x > 160 && x < 500 && y > 660 && y < 980) continue;
      if (x > 1680 && x < 2400 && y > 250 && y < 1200) continue;
      if (x > 680 && x < 1460 && y > 1520 && y < 1840) continue;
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
    this.oilRig.position.set(wx(OILPRESS.x + OILPRESS.w / 2), 0, wz(OILPRESS.y + OILPRESS.h / 2));
    this.brewRig.position.set(wx(BREWERY.x + BREWERY.w / 2), 0, wz(BREWERY.y + BREWERY.h / 2));
    this.shopRig.position.set(wx(SHOP.x + SHOP.w / 2), 0, wz(SHOP.y + SHOP.h / 2));
    this.exportRig.position.set(wx(EXPORT.x + EXPORT.w / 2), 0, wz(EXPORT.y + EXPORT.h / 2));
    this.siloRig.position.set(wx(SILO.x + SILO.w / 2), 0, wz(SILO.y + SILO.h / 2));
    this.cashPadRig.position.set(wx(CASH_PAD.x + CASH_PAD.w / 2), 0, wz(CASH_PAD.y + CASH_PAD.h / 2));
    this.marketStallRig.position.set(wx(MARKET_STALL.x), 0, wz(MARKET_STALL.y));
    this.officeRig.position.set(wx(OFFICE.x + OFFICE.w / 2), 0, wz(OFFICE.y + OFFICE.h / 2));
    this.workshopRig.position.set(wx(WORKSHOP.x + WORKSHOP.w / 2), 0, wz(WORKSHOP.y + WORKSHOP.h / 2));
    this.addContactShadow(scene, BARN.x + BARN.w / 2, BARN.y + BARN.h / 2, 7.2, 5.4);
    this.addContactShadow(scene, MILL.x + MILL.w / 2, MILL.y + MILL.h / 2, 5.6, 5.2);
    this.addContactShadow(scene, BAKERY.x + BAKERY.w / 2, BAKERY.y + BAKERY.h / 2, 6.2, 5.2);
    this.addContactShadow(scene, OFFICE.x + OFFICE.w / 2, OFFICE.y + OFFICE.h / 2, 6.0, 4.8);
    this.addContactShadow(scene, WORKSHOP.x + WORKSHOP.w / 2, WORKSHOP.y + WORKSHOP.h / 2, 5.4, 4.4);
    this.addContactShadow(scene, MARKET_STALL.x, MARKET_STALL.y, 5.2, 4.2);
    this.addContactShadow(scene, OILPRESS.x + OILPRESS.w / 2, OILPRESS.y + OILPRESS.h / 2, 6.0, 5.0);
    this.addContactShadow(scene, BREWERY.x + BREWERY.w / 2, BREWERY.y + BREWERY.h / 2, 6.2, 5.2);
    this.addContactShadow(scene, SHOP.x + SHOP.w / 2, SHOP.y + SHOP.h / 2, 6.6, 5.4);
    this.addContactShadow(scene, EXPORT.x + EXPORT.w / 2, EXPORT.y + EXPORT.h / 2, 7.4, 5.4);

    const officeDrop = makeStationPad(0x2fbf5a);
    officeDrop.scale.set(OFFICE_DROP.w / 90, 1, OFFICE_DROP.h / 54);
    officeDrop.position.set(wx(OFFICE_DROP.x + OFFICE_DROP.w / 2), 0.05, wz(OFFICE_DROP.y + OFFICE_DROP.h / 2));
    this.officeLabel = makeStationLabel('Talleta rahat');
    this.officeLabel.position.set(wx(OFFICE_DROP.x + OFFICE_DROP.w / 2), 1.3, wz(OFFICE_DROP.y + OFFICE_DROP.h / 2));
    scene.add(officeDrop, this.officeLabel);

    const workshopPad = makeStationPad(0xd9a441);
    workshopPad.scale.set(1.35, 1, 1.2);
    workshopPad.position.set(wx(WORKSHOP_PAD.x), 0.05, wz(WORKSHOP_PAD.y));
    this.workshopLabel = makeStationLabel('Työkalupaja');
    this.workshopLabel.position.set(wx(WORKSHOP_PAD.x), 1.35, wz(WORKSHOP_PAD.y));
    scene.add(workshopPad, this.workshopLabel);

    const licensePad = makeStationPad(0x6b4a32);
    licensePad.scale.set(1.4, 1, 1.2);
    licensePad.position.set(wx(LICENSE_PAD.x), 0.05, wz(LICENSE_PAD.y));
    this.licenseLabel = makeStationLabel('Liiketoiminta');
    this.licenseLabel.position.set(wx(LICENSE_PAD.x), 1.35, wz(LICENSE_PAD.y));
    scene.add(licensePad, this.licenseLabel);
    this.cashLabel = this.cashPadRig.getObjectByName('label') as THREE.Sprite;
    this.marketLabel = this.marketStallRig.children.find((child) => child instanceof THREE.Sprite) as THREE.Sprite;

    this.placeStation(this.millInPad, this.millInLabel, MILL_IN);
    this.placeStation(this.millOutPad, this.millOutLabel, MILL_OUT);
    this.placeStation(this.bakeryInPad, this.bakeryInLabel, BAKERY_IN);
    this.placeStation(this.bakeryOutPad, this.bakeryOutLabel, BAKERY_OUT);
    this.placeStation(this.oilInPad, this.oilInLabel, OIL_IN);
    this.placeStation(this.oilOutPad, this.oilOutLabel, OIL_OUT);
    this.placeStation(this.brewInPad, this.brewInLabel, BREW_IN);
    this.placeStation(this.brewOutPad, this.brewOutLabel, BREW_OUT);
    this.placeStation(this.shopInPad, this.shopInLabel, SHOP_IN);
    this.placeStation(this.exportInPad, this.exportInLabel, EXPORT_IN);
    this.placeCrate(this.millInCrate, MILL_IN);
    this.placeCrate(this.millOutCrate, MILL_OUT);
    this.placeCrate(this.bakeryInCrate, BAKERY_IN);
    this.placeCrate(this.bakeryOutCrate, BAKERY_OUT);
    this.placeCrate(this.oilInCrate, OIL_IN);
    this.placeCrate(this.oilOutCrate, OIL_OUT);
    this.placeCrate(this.brewInCrate, BREW_IN);
    this.placeCrate(this.brewOutCrate, BREW_OUT);
    this.placeCrate(this.shopCrate, SHOP_IN);
    this.placeCrate(this.exportCrate, EXPORT_IN);

    const sell = makeStationPad(0xf0c43a);
    sell.scale.set(SELL_ZONE.w / 90, 1, SELL_ZONE.h / 54);
    sell.position.set(wx(SELL_ZONE.x + SELL_ZONE.w / 2), 0.05, wz(SELL_ZONE.y + SELL_ZONE.h / 2));
    scene.add(sell);

    const stubbleGeo = stubbleGeometry();
    for (const def of FIELD_DEFS) {
      const soil = new THREE.MeshLambertMaterial({ color: CROPS[def.crop].soil, flatShading: true });
      this.soilMats.set(def.id, soil);
      const plot = new THREE.Mesh(
        new THREE.BoxGeometry(def.w * WORLD_SCALE, 0.06, def.h * WORLD_SCALE),
        def.startUnlocked ? soil : MAT.grassDark,
      );
      plot.position.set(wx(def.x + def.w / 2), 0.03, wz(def.y + def.h / 2));
      plot.receiveShadow = true;
      scene.add(plot);
      this.fieldPlots.set(def.id, plot);
      this.addFieldFence(scene, def.x, def.y, def.w, def.h);
      if (def.crop === 'mansikka') this.addBerryRows(scene, def.x, def.y, def.w, def.h);

      const crops = new THREE.InstancedMesh(cropGeometryFor(def.crop), this.ripeMat, 180);
      crops.castShadow = true;
      crops.receiveShadow = true;
      crops.frustumCulled = false;
      crops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      crops.count = 0;
      scene.add(crops);
      this.cropMeshes.set(def.id, crops);

      const growing = new THREE.InstancedMesh(growingGeometryFor(def.crop), this.growingMat, 180);
      growing.castShadow = true;
      growing.frustumCulled = false;
      growing.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      growing.count = 0;
      scene.add(growing);
      this.growingMeshes.set(def.id, growing);

      const stubble = new THREE.InstancedMesh(stubbleGeo, this.stubbleMat, 180);
      stubble.frustumCulled = false;
      stubble.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      stubble.count = 0;
      scene.add(stubble);
      this.stubbleMeshes.set(def.id, stubble);
      this.sproutMeshes.set(def.id, growing);
    }
  }

  updateLodLabels(state: RenderState, sceneRig: SceneRig): void {
    const goal = state.goalProgress;
    type Placed = { sprite: THREE.Sprite; sx: number; sy: number; active: boolean; near: boolean };
    const placed: Placed[] = [];
    const ranked = this.lodLabels
      .map((label) => {
        const dist = Math.hypot(label.x - state.player.x, label.y - state.player.y);
        const near = dist < 118;
        const active = Boolean(goal && Math.hypot(goal.x - label.x, goal.y - label.y) < 70);
        return { ...label, dist, near, active };
      })
      .sort((a, b) => Number(b.active) - Number(a.active) || a.dist - b.dist);

    for (const label of ranked) {
      const screen = sceneRig.worldToScreen(label.x, label.y);
      const overlap = placed.find((other) => Math.hypot(other.sx - screen.x, other.sy - screen.y) < (label.near ? 78 : 42));
      if (overlap && !label.active) {
        label.sprite.visible = false;
        continue;
      }
      label.sprite.visible = true;
      updateLodLabel(label.sprite, label.icon, label.title, label.sub, label.near || label.active, label.active);
      placed.push({ sprite: label.sprite, sx: screen.x, sy: screen.y, active: label.active, near: label.near });
    }
  }

  private queueBuildingLabel(rig: THREE.Group, icon: string, title: string, sub: string, x: number, y: number): void {
    const sprite = rig.children.find((child) => child instanceof THREE.Sprite) as THREE.Sprite | undefined;
    if (!sprite) return;
    this.lodLabels.push({ sprite, icon, title, sub, x, y });
  }

  private queueLabel(
    sprite: THREE.Sprite,
    icon: string,
    title: string,
    sub: string,
    r: { x: number; y: number; w: number; h: number },
  ): void {
    this.lodLabels.push({
      sprite,
      icon,
      title,
      sub,
      x: r.x + r.w / 2,
      y: r.y + r.h / 2,
    });
  }

  private addContactShadow(scene: THREE.Scene, x: number, y: number, w: number, d: number): void {
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 16), MAT.contact);
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.set(w * 0.5, d * 0.5, 1);
    shadow.position.set(wx(x), 0.025, wz(y));
    scene.add(shadow);
  }

  private addBerryRows(scene: THREE.Scene, x: number, y: number, w: number, h: number): void {
    for (let gy = y + 28; gy < y + h - 16; gy += 28) {
      const ridge = new THREE.Mesh(
        new THREE.BoxGeometry((w - 24) * WORLD_SCALE, 0.08, 0.42),
        new THREE.MeshLambertMaterial({ color: 0x2a180e, flatShading: true }),
      );
      ridge.position.set(wx(x + w / 2), 0.08, wz(gy));
      ridge.receiveShadow = true;
      scene.add(ridge);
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
    this.rebuildCountStack(this.oilInCrate.getObjectByName('dropStack') as THREE.Group, 'rypsi', state.oilInput);
    this.rebuildCountStack(this.oilOutCrate.getObjectByName('dropStack') as THREE.Group, 'oljy', state.oilOutput);
    this.rebuildCountStack(this.brewInCrate.getObjectByName('dropStack') as THREE.Group, 'ohra', state.brewInput);
    this.rebuildCountStack(this.brewOutCrate.getObjectByName('dropStack') as THREE.Group, 'tilajuoma', state.brewOutput);
    this.rebuildItemStack(this.shopCrate.getObjectByName('dropStack') as THREE.Group, state.shopGoods, 16);
    this.rebuildItemStack(this.exportCrate.getObjectByName('dropStack') as THREE.Group, state.exportGoods, 16);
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
