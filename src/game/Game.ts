import { GameAudio } from './audio';
import {
  LICENSE_PAD,
  WORKSHOP_PAD,
  capacityFor,
  harvestCutsFor,
  harvestIntervalFor,
  harvestRadiusFor,
  speedFor,
} from './config';
import { InputController } from './input';
import { dist } from './math';
import { GameRenderer } from './render3d';
import { clearSave, loadSave, writeSave } from './save';
import type { GameState } from './state';
import {
  applySavedAchievements,
  bookBonusLabel,
  catchUpAchievements,
  serializeAchievements,
} from './systems/achievements';
import { emptyRush, rushLabel, updateDuties } from './systems/duties';
import { emptyForeman, updateForeman } from './systems/foreman';
import {
  PRESTIGE_STAR_NEED,
  buildPrestigeSave,
  chainMultiplier,
  estateName,
  estateTheme,
  prestigeFromSave,
  prestigeReady,
  scanPrestigeStars,
} from './systems/prestige';
import { saleMultiplier, shopStockCount, updateProcessors, updateSell, updateStations } from './systems/economy';
import { exportLabel, updateExport } from './systems/exporting';
import { updateFx } from './systems/fx';
import { comboHud, emptyComboFever, feverActive, feverSpeedMul, startFever, updateComboFever } from './systems/comboFever';
import {
  emptyGoldenCrops,
  forceGoldenNear,
  goldenCropCount,
  serializeGoldenFields,
} from './systems/goldenCrops';
import { ghostPad, nextGoal, trackGoal, unlockGoal } from './systems/goals';
import { buildFields, updateCrops, updateHarvest } from './systems/harvest';
import {
  contractsHud,
  emptySessionContracts,
  forceCompleteContract,
  seedSessionContracts,
  serializeContracts,
  updateSessionContracts,
} from './systems/sessionContracts';
import {
  emptyVipEvents,
  forceVipArrival,
  rushStreakMul,
  updateVipEvents,
  vipHud,
} from './systems/vipEvents';
import {
  boostHud,
  crateSpeedMul,
  emptyWeatherAndCrates,
  forceCrate,
  forceCrateBoost,
  forceWeather,
  updateWeatherAndCrates,
  weatherHud,
} from './systems/weatherAndCrates';
import { restoreSession, serializeSession } from './systems/session';
import { demandFromSave, pickWish, reputationLevel, seedDemand, serializeDemand, updateDemand } from './systems/demand';
import { goodsInHand, spawnBuyer, updateMarket } from './systems/market';
import { productFlows } from './systems/chains';
import { cameraRelativeMove, moveActor } from './systems/movement';
import {
  applyPadSave,
  buyCashCourier,
  buyLicense,
  cashCourierLevel,
  createWorldPads,
  farmLevel,
  nextPad,
  refreshUpgradePanel,
  syncUnlockSpawns,
  updatePads,
} from './systems/progression';
import { cashPileCap, spendableCash, updateCashPickup, updateOfficeDeposit } from './systems/treasury';
import { updateMachines, updateWorkers } from './systems/workers';
import type { BuyerKind, SaveData } from './types';
import { GameUI } from './ui';

const CELEBRATION_ZOOM = 1.25;

export class Game {
  private renderer: GameRenderer;
  private input: InputController;
  private ui: GameUI;
  private state: GameState;
  private time = 0;
  private last = 0;
  private saveCd = 0;
  private running = false;

  constructor(canvas: HTMLCanvasElement) {
    this.ui = new GameUI();
    this.input = new InputController(canvas, document.getElementById('joystick')!);
    const save = loadSave();
    const session = save.session;
    const audio = new GameAudio();
    audio.setMuted(save.muted);
    this.state = {
      save,
      player: {
        x: save.player.x,
        y: save.player.y,
        facing: 0,
        carry: [...save.carry],
        capacity: capacityFor(save.upgrades.capacity, false),
        swing: 0,
        harvestCd: 0,
      },
      workers: [],
      machines: [],
      buyers: [],
      marketStock: [],
      fields: [],
      pads: [],
      particles: [],
      floaters: [],
      flies: [],
      pops: [],
      harvestPops: [],
      combo: emptyComboFever(),
      golden: emptyGoldenCrops(save.goldenHarvested ?? 0),
      vipEvents: emptyVipEvents(save.rushStreak ?? 0),
      weatherFx: emptyWeatherAndCrates(),
      contracts: emptySessionContracts(),
      achievements: applySavedAchievements(save),
      foreman: emptyForeman(save.foremanLevel ?? save.pads['unlock-tyonjohtaja']?.level ?? 0),
      prestige: prestigeFromSave(save),
      mill: { ...save.mill },
      bakery: { ...save.bakery },
      oilPress: { ...save.oilPress },
      brewery: { ...save.brewery },
      shop: { unlocked: save.shop.unlocked, stock: { ...save.shop.stock }, level: save.shop.level },
      exportDock: {
        unlocked: save.exportDock.unlocked,
        level: save.exportDock.level,
        needs: save.exportDock.needs.map((n) => ({ ...n })),
        cooldown: save.exportDock.cooldown,
        ready: save.exportDock.ready,
      },
      licenses: { ...save.licenses },
      stars: Number.isFinite(save.stars) ? Math.max(0, save.stars) : 0,
      coins: Number.isFinite(save.coins) ? Math.max(0, save.coins) : 0,
      cashPile: Number.isFinite(save.cashPile) ? Math.max(0, save.cashPile) : 0,
      carriedCash: Number.isFinite(save.carriedCash) ? Math.max(0, save.carriedCash) : 0,
      sellCd: 0,
      depositCd: 0,
      padPayCd: 0,
      cashCd: 0,
      officeCd: 0,
      customerCd: 0.6,
      vanCd: 4,
      truckCd: 7,
      shopCd: 1.2,
      rushCd: 14,
      cashWarnCd: 0,
      celebrate: 0,
      workshopArmed: false,
      licenseArmed: false,
      nextWorkerId: 1,
      nextFlyId: 1,
      nextBuyerId: 1,
      persistEnabled: true,
      rush: emptyRush(),
      demand: demandFromSave(save.demand, save.lifetimeRevenue ?? 0),
      duties: [],
      audio,
      ui: this.ui,
      persist: () => this.persist(),
      openWorkshop: () => this.openWorkshop(),
      openLicenses: () => this.openLicenses(),
      openPrestige: () => this.openPrestige(),
    };
    this.state.marketStock = (save.marketStock ?? []).map((item) => ({ item, age: 0 }));
    buildFields(this.state);
    createWorldPads(this.state);
    applyPadSave(this.state);
    seedDemand(this.state);
    restoreSession(this.state, session);
    seedSessionContracts(this.state);
    scanPrestigeStars(this.state);
    catchUpAchievements(this.state);
    this.bindUi();
    this.renderer = new GameRenderer(canvas);
    window.addEventListener('resize', () => this.renderer.resize());
    window.addEventListener('pagehide', () => this.persist());
    window.addEventListener('beforeunload', () => this.persist());
    window.addEventListener('pageshow', () => this.resumeFromBackground());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.persist();
      else this.resumeFromBackground();
    });
    this.exposeDebug();
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    if (this.state.save.tutorialDone) {
      this.ui.showToast(`Jatkat siitä mihin jäit · ${(unlockGoal(this.state) ?? trackGoal(this.state)).label}`);
    }
    this.last = performance.now();
    const loop = (now: number) => {
      const dt = Math.max(0, Math.min(0.05, (now - this.last) / 1000));
      this.last = now;
      this.update(dt);
      this.draw(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  private bindUi(): void {
    const state = this.state;
    this.ui.onBlockingChange = (blocked) => this.input.setEnabled(!blocked);
    document.getElementById('btn-mute')!.addEventListener('click', () => {
      state.save.muted = !state.save.muted;
      state.audio.setMuted(state.save.muted);
      this.persist();
    });
    document.getElementById('btn-upgrades')!.addEventListener('click', () => this.openWorkshop());
    document.getElementById('btn-licenses')!.addEventListener('click', () => this.openLicenses());
    document.getElementById('chip-stars')!.addEventListener('click', () => this.openPrestige());
    this.ui.bindBook(() => this.openBook());
    this.ui.bindPrestige(() => this.confirmPrestige());
    document.getElementById('btn-chains')!.addEventListener('click', () => {
      this.ui.close('modal-farm');
      this.ui.renderChains(state);
      this.ui.open('modal-chains');
    });
    document.getElementById('btn-settings')!.addEventListener('click', () => {
      document.getElementById('reset-confirm')!.hidden = true;
      this.ui.close('modal-farm');
      this.ui.open('modal-settings');
    });
    document.getElementById('btn-reset')!.addEventListener('click', () => {
      document.getElementById('reset-confirm')!.hidden = false;
    });
    document.getElementById('btn-reset-no')!.addEventListener('click', () => {
      document.getElementById('reset-confirm')!.hidden = true;
    });
    document.getElementById('btn-reset-yes')!.addEventListener('click', () => {
      state.persistEnabled = false;
      clearSave();
      location.reload();
    });
    const unlockAudio = () => {
      state.audio.resume();
      state.audio.armHaptics();
    };
    window.addEventListener('pointerdown', unlockAudio, { once: true });
  }

  private openWorkshop(): void {
    const state = this.state;
    this.ui.close('modal-farm');
    refreshUpgradePanel(state);
    this.ui.open('modal-upgrades');
  }

  private openLicenses(): void {
    const state = this.state;
    this.ui.close('modal-farm');
    this.ui.renderLicenses(
      state.licenses,
      spendableCash(state),
      (id) => {
        buyLicense(state, id);
        this.ui.renderLicenses(state.licenses, spendableCash(state), (next) => buyLicense(state, next), () => this.openPrestige());
      },
      () => this.openPrestige(),
    );
    this.ui.open('modal-licenses');
  }

  private openBook(): void {
    this.ui.close('modal-farm');
    this.ui.renderBook(this.state);
    this.ui.open('modal-book');
    this.persist();
  }

  private openPrestige(): void {
    this.ui.close('modal-licenses');
    this.ui.close('modal-farm');
    this.ui.renderPrestige(this.state);
    this.ui.open('modal-prestige');
  }

  private confirmPrestige(): void {
    const state = this.state;
    if (!prestigeReady(state)) return;
    state.persistEnabled = false;
    writeSave(buildPrestigeSave(state));
    location.reload();
  }

  private update(dt: number): void {
    const state = this.state;
    this.time += dt;
    this.input.setEnabled(!this.ui.blocking);
    this.input.updateFromKeys();
    this.updatePlayer(dt);
    this.updateWorkshopPad();
    this.updateLicensePad();
    updateCrops(state, dt);
    updateHarvest(
      state,
      state.player,
      dt,
      harvestRadiusFor(state.save.upgrades.harvest),
      harvestIntervalFor(state.save.upgrades.harvest),
      harvestCutsFor(state.save.upgrades.harvest),
    );
    updateSell(state, state.player, dt, true);
    updateCashPickup(state, dt);
    updateOfficeDeposit(state, dt);
    updateStations(state, dt);
    updatePads(state, dt);
    updateWorkers(state, dt);
    updateMachines(state, dt);
    updateProcessors(state, dt);
    updateDemand(state, dt);
    updateMarket(state, dt);
    updateExport(state, dt);
    updateDuties(state, dt);
    updateForeman(state, dt);
    updateComboFever(state, dt);
    updateVipEvents(state, dt);
    updateWeatherAndCrates(state, dt);
    updateSessionContracts(state, dt);
    updateFx(state, dt);
    state.celebrate = Math.max(0, state.celebrate - dt);
    const task = trackGoal(state);
    const goal = unlockGoal(state) ?? task;
    const combo = comboHud(state);
    const vip = vipHud(state);
    const weather = weatherHud(state);
    const boost = boostHud(state);
    const contracts = contractsHud(state);
    this.ui.updateHud({
      coins: state.coins,
      carriedCash: state.carriedCash,
      carry: state.player.carry.length,
      capacity: state.player.capacity,
      level: farmLevel(state),
      stars: state.stars,
      muted: state.save.muted,
      rushLabel: rushLabel(state),
      rushProgress:
        state.rush.active && state.rush.needed > 0
          ? Math.min(1, state.rush.delivered / state.rush.needed)
          : 0,
      rushActive: state.rush.active,
      rushRemaining: state.rush.active ? state.rush.remaining : 0,
      goalLabel: goal.label,
      goalTask: goal.padId && goal.padId === task.padId ? '' : task.label,
      goalPercent: goal.percent,
      goalNearReady: goal.nearReady,
      goalReady: goal.ready,
      comboVisible: combo.visible,
      comboLabel: combo.label,
      comboMeter: combo.meter,
      feverActive: combo.fever,
      rushStreak: state.vipEvents.rushStreak,
      rushStreakMul: rushStreakMul(state.vipEvents.rushStreak),
      vipActive: vip.active,
      vipLabel: vip.label,
      vipProgress: vip.progress,
      vipRemaining: state.vipEvents.vip.active ? state.vipEvents.vip.remaining : 0,
      weatherActive: weather.active,
      weatherLabel: weather.label,
      boostActive: boost.active,
      boostLabel: boost.label,
      contractsReady: contracts.ready,
      contracts: contracts.slots,
      bookUnread: state.achievements.unread,
      bookBonusLabel: bookBonusLabel(state),
      estateName: estateName(state.prestige.chain),
      chainMul: chainMultiplier(state.prestige.chain),
      prestigeReady: prestigeReady(state),
    });
    if (state.player.carry.length > 0 || state.coins > 0 || state.cashPile > 0 || state.carriedCash > 0) {
      state.save.tutorialDone = true;
      this.ui.hideHint();
    }
    this.saveCd -= dt;
    if (this.saveCd <= 0) {
      this.persist();
      this.saveCd = 2.2;
    }
  }

  private updateWorkshopPad(): void {
    const state = this.state;
    const near = dist(state.player.x, state.player.y, WORKSHOP_PAD.x, WORKSHOP_PAD.y) < 42;
    if (!near) {
      state.workshopArmed = false;
      return;
    }
    if (state.workshopArmed || this.ui.blocking) return;
    state.workshopArmed = true;
    this.openWorkshop();
  }

  private updateLicensePad(): void {
    const state = this.state;
    const near = dist(state.player.x, state.player.y, LICENSE_PAD.x, LICENSE_PAD.y) < 42;
    if (!near) {
      state.licenseArmed = false;
      return;
    }
    if (state.licenseArmed || this.ui.blocking) return;
    state.licenseArmed = true;
    this.openLicenses();
  }

  private updatePlayer(dt: number): void {
    const state = this.state;
    const speed = speedFor(state.save.upgrades.speed) * feverSpeedMul(state) * crateSpeedMul(state);
    const move = cameraRelativeMove(this.input.move.x, this.input.move.y);
    if (move.x !== 0 || move.y !== 0) state.player.facing = Math.atan2(move.y, move.x);
    moveActor(state, state.player, move.x * speed * dt, move.y * speed * dt);
    state.player.swing = Math.max(0, state.player.swing - dt * 4);
    state.player.harvestCd = Math.max(0, state.player.harvestCd - dt);
  }

  private persist(): void {
    const state = this.state;
    if (!state.persistEnabled) return;
    const fields: SaveData['fields'] = {};
    for (const field of state.fields) fields[field.id] = field.stalks.map((s) => s.growth);
    const pads: SaveData['pads'] = {};
    for (const pad of state.pads) pads[pad.id] = { remaining: pad.remaining, unlocked: pad.unlocked, level: pad.level };
    state.save = {
      ...state.save,
      coins: state.coins,
      cashPile: state.cashPile,
      carriedCash: state.carriedCash,
      pads,
      fields,
      mill: { ...state.mill },
      bakery: { ...state.bakery },
      oilPress: { ...state.oilPress },
      brewery: { ...state.brewery },
      shop: { unlocked: state.shop.unlocked, stock: { ...state.shop.stock }, level: state.shop.level },
      exportDock: {
        unlocked: state.exportDock.unlocked,
        level: state.exportDock.level,
        needs: state.exportDock.needs.map((n) => ({ ...n })),
        cooldown: state.exportDock.cooldown,
        ready: state.exportDock.ready,
      },
      licenses: { ...state.licenses },
      stars: state.stars,
      player: { x: state.player.x, y: state.player.y },
      carry: [...state.player.carry],
      marketStock: [...state.marketStock.map((good) => good.item), ...goodsInHand(state)],
      goldenFields: serializeGoldenFields(state),
      rushStreak: state.vipEvents.rushStreak,
      contracts: serializeContracts(state),
      goldenHarvested: state.golden.harvested,
      achievements: serializeAchievements(state),
      prestigeChain: state.prestige.chain,
      lifetimeRevenue: state.prestige.lifetimeRevenue,
      starFlags: [...state.prestige.starFlags],
      starBase: state.prestige.starBase,
      foremanLevel: state.foreman.level,
      session: serializeSession(state),
      demand: serializeDemand(state),
    };
    writeSave(state.save);
  }

  private resumeFromBackground(): void {
    this.last = performance.now();
  }

  private draw(dt: number): void {
    const state = this.state;
    this.renderer.setZoom(this.input.zoom * (state.celebrate > 0 ? CELEBRATION_ZOOM : 1));
    this.renderer.render({
      time: this.time,
      dt,
      player: state.player,
      workers: state.workers,
      machines: state.machines,
      fields: state.fields,
      pads: state.pads,
      particles: state.particles,
      floaters: state.floaters,
      flies: state.flies,
      pops: state.pops,
      harvestPops: state.harvestPops,
      feverActive: feverActive(state),
      goalProgress: trackGoal(state),
      ghostPad: ghostPad(state),
      flows: productFlows(state),
      buyers: state.buyers,
      marketStock: state.marketStock.length,
      reputation: reputationLevel(state),
      marketGoods: state.marketStock.map((good) => good.item),
      capacityLevel: state.save.upgrades.capacity,
      millUnlocked: state.mill.unlocked,
      bakeryUnlocked: state.bakery.unlocked,
      oilUnlocked: state.oilPress.unlocked,
      brewUnlocked: state.brewery.unlocked,
      shopUnlocked: state.shop.unlocked,
      exportUnlocked: state.exportDock.unlocked,
      siloUnlocked: Boolean(state.pads.find((p) => p.id === 'unlock-silo')?.unlocked),
      millInput: state.mill.input,
      millOutput: state.mill.output,
      bakeryInput: state.bakery.input,
      bakeryOutput: state.bakery.output,
      oilInput: state.oilPress.input,
      oilOutput: state.oilPress.output,
      brewInput: state.brewery.input,
      brewOutput: state.brewery.output,
      shopStock: shopStockCount(state),
      millLevel: state.mill.level,
      bakeryLevel: state.bakery.level,
      oilLevel: state.oilPress.level,
      brewLevel: state.brewery.level,
      shopLevel: state.shop.level,
      exportLevel: state.exportDock.level,
      landWest: Boolean(state.pads.find((p) => p.id === 'unlock-lansi')?.unlocked),
      landSouth: Boolean(state.pads.find((p) => p.id === 'unlock-etela')?.unlocked),
      landExport: Boolean(state.pads.find((p) => p.id === 'unlock-vientipiha')?.unlocked),
      exportLabel: exportLabel(state),
      shopGoods: Object.entries(state.shop.stock).flatMap(([item, n]) => Array.from({ length: n ?? 0 }, () => item as typeof state.player.carry[number])),
      exportGoods: state.exportDock.needs.flatMap((need) => Array.from({ length: need.delivered }, () => need.item)),
      nextPad: nextPad(state),
      nextGoal: nextGoal(state),
      cashPile: state.cashPile,
      cashCap: cashPileCap(state),
      coins: state.coins,
      carriedCash: state.carriedCash,
      harvestLevel: state.save.upgrades.harvest,
      duties: state.duties,
      rush: state.rush,
      weatherKind: state.weatherFx.weather.kind,
      crateActive: state.weatherFx.crate.active,
      crateX: state.weatherFx.crate.x,
      crateY: state.weatherFx.crate.y,
      vipActive: state.vipEvents.vip.active,
      vipX: state.vipEvents.vip.x,
      vipY: state.vipEvents.vip.y,
      vipFacing: state.vipEvents.vip.facing,
      vipMoving: state.vipEvents.vip.phase === 'arrive' || state.vipEvents.vip.phase === 'depart',
      foremanHired: state.foreman.hired,
      foremanX: state.foreman.x,
      foremanY: state.foreman.y,
      foremanFacing: state.foreman.facing,
      estateTheme: estateTheme(state.prestige.chain),
      canvasW: window.innerWidth,
      canvasH: window.innerHeight,
    });
  }

  private exposeDebug(): void {
    const state = this.state;
    const api = {
      snapshot: () => ({
        coins: state.coins,
        cashPile: state.cashPile,
        cashCap: cashPileCap(state),
        carriedCash: state.carriedCash,
        carry: state.player.carry.length,
        items: [...state.player.carry],
        capacity: state.player.capacity,
        harvestLevel: state.save.upgrades.harvest,
        capacityLevel: state.save.upgrades.capacity,
        millInput: state.mill.input,
        millOutput: state.mill.output,
        bakeryInput: state.bakery.input,
        bakeryOutput: state.bakery.output,
        oilInput: state.oilPress.input,
        oilOutput: state.oilPress.output,
        brewInput: state.brewery.input,
        brewOutput: state.brewery.output,
        shopStock: shopStockCount(state),
        stars: state.stars,
        licenses: { ...state.licenses },
        exportNeeds: state.exportDock.needs.map((n) => ({ ...n })),
        player: { x: state.player.x, y: state.player.y },
        pads: state.pads.map((p) => ({
          id: p.id,
          remaining: p.remaining,
          unlocked: p.unlocked,
          level: p.level,
          minHarvest: p.minHarvest ?? 0,
        })),
        fields: state.fields.map((f) => ({ id: f.id, unlocked: f.unlocked })),
        buyers: state.buyers.map((b) => ({ id: b.id, kind: b.kind, phase: b.phase, x: b.x, y: b.y, rush: Boolean(b.rush), want: b.want ? { ...b.want } : null, dream: b.dream ?? null, order: b.orderId ?? null, patience: b.patience ?? 0 })),
        demand: { asked: { ...state.demand.asked }, served: state.demand.served, reputation: reputationLevel(state) },
        marketGoods: state.marketStock.map((good) => good.item),
        unlockGoal: unlockGoal(state)?.label ?? '',
        workers: state.workers.map((w) => ({
          id: w.id,
          kind: w.kind,
          tired: w.tired,
          x: w.x,
          y: w.y,
          cashCarry: w.cashCarry ?? 0,
          carry: w.carry.length,
          capacity: w.capacity,
        })),
        cashCouriers: cashCourierLevel(state),
        machines: state.machines.map((m) => ({ kind: m.kind, needService: m.needService, x: m.x, y: m.y, carry: m.carry.length, dropAt: m.dropAt })),
        rush: { ...state.rush },
        duties: state.duties.map((d) => ({ id: d.id, kind: d.kind, label: d.label })),
        marketStock: state.marketStock.length,
        farmLevel: farmLevel(state),
        combo: state.combo.combo,
        feverLeft: state.combo.feverLeft,
        feverActive: feverActive(state),
        goal: trackGoal(state),
        zoom: this.input.zoom,
        lastSave: state.save.lastSave,
        harvestPops: state.harvestPops.length,
        goldenCrops: goldenCropCount(state),
        goldenHarvested: state.golden.harvested,
        rushStreak: state.vipEvents.rushStreak,
        vip: { ...state.vipEvents.vip },
        weather: { ...state.weatherFx.weather },
        crate: { ...state.weatherFx.crate },
        boost: { ...state.weatherFx.boost },
        contracts: state.contracts.slots.map((slot) => ({ ...slot })),
        toast: document.getElementById('game-toast')?.textContent ?? '',
        bookUnlocked: [...state.achievements.unlocked],
        bookBonus: bookBonusLabel(state),
        bookUnread: state.achievements.unread,
        bookMul: 1 + state.achievements.unlocked.length * 0.05,
        saleMul: saleMultiplier(state),
        foreman: { ...state.foreman },
        estateName: estateName(state.prestige.chain),
        prestigeChain: state.prestige.chain,
        chainMul: chainMultiplier(state.prestige.chain),
        prestigeReady: prestigeReady(state),
        lifetimeRevenue: state.prestige.lifetimeRevenue,
      }),
      giveCoins: (n: number) => {
        state.coins += n;
      },
      giveCashPile: (n: number) => {
        state.cashPile += n;
      },
      giveCarriedCash: (n: number) => {
        state.carriedCash += n;
      },
      setHarvest: (level: number) => {
        state.save.upgrades.harvest = Math.max(0, Math.min(8, Math.floor(level)));
      },
      setCapacity: (level: number) => {
        state.save.upgrades.capacity = Math.max(0, Math.min(12, Math.floor(level)));
        state.player.capacity = capacityFor(state.save.upgrades.capacity, Boolean(state.pads.find((p) => p.id === 'unlock-silo')?.unlocked));
      },
      giveCarry: (item: string, n: number) => {
        const id = item as (typeof state.player.carry)[number];
        for (let i = 0; i < n && state.player.carry.length < state.player.capacity; i++) state.player.carry.push(id);
      },
      tireWorker: () => {
        const worker = state.workers[0];
        if (worker) worker.tired = true;
      },
      serviceMachine: () => {
        const machine = state.machines[0];
        if (machine) machine.needService = true;
      },
      startRush: () => {
        state.rushCd = 0;
        state.save.tutorialDone = true;
      },
      teleport: (x: number, y: number) => {
        state.player.x = x;
        state.player.y = y;
      },
      spawnBuyer: (kind: BuyerKind) => {
        spawnBuyer(state, kind);
        if (kind === 'asiakas') state.buyers[state.buyers.length - 1].want = pickWish(state, 10);
      },
      hireCashCourier: () => {
        state.save.tutorialDone = true;
        buyCashCourier(state);
      },
      unlockMill: () => {
        state.mill.unlocked = true;
        const pad = state.pads.find((p) => p.id === 'unlock-mylly');
        if (pad) {
          pad.unlocked = true;
          pad.level = 1;
          pad.remaining = 0;
        }
      },
      unlockVan: () => {
        const field = state.fields.find((f) => f.id === 'pelto-vehna-2');
        if (field) field.unlocked = true;
        const pad = state.pads.find((p) => p.id === 'unlock-vehna-2');
        if (pad) {
          pad.unlocked = true;
          pad.level = 1;
          pad.remaining = 0;
        }
      },
      unlockTruck: () => {
        state.bakery.unlocked = true;
        const pad = state.pads.find((p) => p.id === 'unlock-leipomo');
        if (pad) {
          pad.unlocked = true;
          pad.level = 1;
          pad.remaining = 0;
        }
      },
      unlockAllCrops: () => {
        for (const field of state.fields) field.unlocked = true;
        for (const pad of state.pads) {
          if (pad.kind === 'field' || pad.kind === 'land') {
            pad.unlocked = true;
            pad.level = 1;
            pad.remaining = 0;
          }
        }
      },
      startFever: () => startFever(state),
      addCombo: (n: number) => {
        state.combo.combo = Math.max(0, Math.floor(n));
        state.combo.sinceHarvest = 0;
        state.combo.feverMeter = Math.min(1, state.combo.combo / 25);
        if (state.combo.combo >= 25) startFever(state);
      },
      ageSave: (seconds: number) => {
        state.save.lastSave = Date.now() - Math.max(0, seconds) * 1000;
        this.resumeFromBackground();
      },
      disablePersist: () => {
        state.persistEnabled = false;
      },
      forceGolden: () => {
        const stalk = forceGoldenNear(state, state.player.x, state.player.y);
        if (stalk) {
          state.player.x = stalk.x;
          state.player.y = stalk.y;
        }
      },
      forceVip: () => forceVipArrival(state),
      forceWeather: (kind: 'sun' | 'rain') => forceWeather(state, kind),
      forceCrate: () => forceCrate(state),
      collectCrate: () => {
        if (!state.weatherFx.crate.active) forceCrate(state);
        state.player.x = state.weatherFx.crate.x;
        state.player.y = state.weatherFx.crate.y;
      },
      forceBoost: (kind: 'speed' | 'capacity') => forceCrateBoost(state, kind),
      completeRushNow: () => {
        if (!state.rush.active) {
          state.rushCd = 0;
          state.save.tutorialDone = true;
        }
        state.rush.active = true;
        state.rush.delivered = state.rush.needed;
      },
      failRushNow: () => {
        if (!state.rush.active) return;
        state.rush.remaining = 0;
      },
      deliverVip: () => {
        const vip = state.vipEvents.vip;
        if (!vip.active) forceVipArrival(state);
        const live = state.vipEvents.vip;
        live.phase = 'parked';
        live.remaining = 45;
        live.x = state.player.x;
        live.y = state.player.y;
        if (!state.player.carry.includes(live.item) && state.player.carry.length < state.player.capacity) {
          state.player.carry.push(live.item);
        }
      },
      finishContract: (index = 0) => forceCompleteContract(state, index),
      unlockStaffYard: () => {
        for (const id of ['unlock-renki', 'unlock-traktori']) {
          const pad = state.pads.find((p) => p.id === id);
          if (!pad) continue;
          pad.unlocked = id === 'unlock-traktori';
          pad.level = 1;
          pad.remaining = id === 'unlock-renki' ? pad.remaining : 0;
        }
        const renki = state.pads.find((p) => p.id === 'unlock-renki');
        if (renki) {
          renki.level = 1;
          renki.unlocked = false;
        }
        syncUnlockSpawns(state);
      },
      hireForeman: () => {
        const pad = state.pads.find((p) => p.id === 'unlock-tyonjohtaja');
        if (!pad) return;
        const traktori = state.pads.find((p) => p.id === 'unlock-traktori');
        if (traktori) {
          traktori.unlocked = true;
          traktori.level = 1;
          traktori.remaining = 0;
        }
        pad.level = Math.max(1, pad.level);
        pad.remaining = pad.level >= pad.maxLevel ? 0 : pad.remaining;
        pad.unlocked = pad.level >= pad.maxLevel;
        syncUnlockSpawns(state);
      },
      forceForeman: () => {
        const traktori = state.pads.find((p) => p.id === 'unlock-traktori');
        if (traktori) {
          traktori.unlocked = true;
          traktori.level = 1;
          traktori.remaining = 0;
        }
        const pad = state.pads.find((p) => p.id === 'unlock-tyonjohtaja');
        if (pad) {
          pad.level = Math.max(1, pad.level);
          pad.remaining = 0;
        }
        syncUnlockSpawns(state);
        state.foreman.x = 900;
        state.foreman.y = 500;
      },
      grantStars: (n: number) => {
        state.stars += Math.max(0, Math.floor(n));
      },
      prestigeNow: () => {
        if (!prestigeReady(state)) state.stars = state.prestige.starBase + PRESTIGE_STAR_NEED;
        state.persistEnabled = false;
        writeSave(buildPrestigeSave(state));
        location.reload();
      },
      setHudVisible: (visible: boolean) => {
        document.getElementById('app')?.classList.toggle('hud-hidden', !visible);
        document.body.classList.toggle('hud-hidden', !visible);
      },
      setCameraPreset: (preset: 'follow' | 'field' | 'stall') => {
        this.renderer.setCameraPreset(preset);
      },
      unlockLateGame: () => {
        state.oilPress.unlocked = true;
        state.brewery.unlocked = true;
        state.shop.unlocked = true;
        state.exportDock.unlocked = true;
        state.licenses.vienti = 1;
        for (const id of ['unlock-oljy', 'unlock-panimo', 'unlock-kauppa', 'unlock-vienti', 'unlock-vientipiha', 'unlock-lansi', 'unlock-etela']) {
          const pad = state.pads.find((p) => p.id === id);
          if (pad) {
            pad.unlocked = true;
            pad.level = 1;
            pad.remaining = 0;
          }
        }
      },
    };
    (window as unknown as { __viljatila: typeof api }).__viljatila = api;
  }
}

export function boot(): void {
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const game = new Game(canvas);
  game.start();
}
