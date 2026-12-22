import { GameAudio } from './audio';
import {
  BAKERY_IN,
  BAKERY_OUT,
  CASH_PAD,
  CASH_PICKUP_RADIUS,
  CROPS,
  LOADING_BAY,
  MARKET_STAND,
  ROAD_LEFT,
  ROAD_RIGHT,
  FIELD_DEFS,
  ITEMS,
  MILL_IN,
  MILL_OUT,
  OBSTACLES,
  PLAYER_RADIUS,
  SELL_ZONE,
  WORLD,
  capacityFor,
  createPads,
  harvestIntervalFor,
  harvestRadiusFor,
  speedFor,
  upgradeCost,
  workerSpeedFor,
} from './config';
import { InputController } from './input';
import { GameRenderer } from './render3d';
import { clearSave, loadSave, writeSave } from './save';
import type {
  Actor,
  Buyer,
  BuyerKind,
  Field,
  Floater,
  FlyFx,
  ItemId,
  Machine,
  MarketGood,
  Particle,
  PopFx,
  Processor,
  Rect,
  SaveData,
  Stalk,
  UnlockPad,
  UpgradeId,
  Worker,
} from './types';
import { GameUI } from './ui';

function clamp(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v));
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

function inRect(x: number, y: number, r: Rect, pad = 0): boolean {
  return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
}

function makeStalks(field: Field): Stalk[] {
  const stalks: Stalk[] = [];
  const { x, y, w, h } = field.rect;
  for (let gy = y + 22; gy < y + h - 16; gy += 22) {
    for (let gx = x + 18; gx < x + w - 14; gx += 20) {
      stalks.push({ x: gx, y: gy, growth: 0.75 + ((gx * 13 + gy) % 10) / 40 });
    }
  }
  return stalks;
}

export class Game {
  private renderer: GameRenderer;
  private input: InputController;
  private ui: GameUI;
  private audio = new GameAudio();
  private save: SaveData;
  private player: Actor;
  private workers: Worker[] = [];
  private machines: Machine[] = [];
  private buyers: Buyer[] = [];
  private marketStock: MarketGood[] = [];
  private customerCd = 0.6;
  private vanCd = 4;
  private truckCd = 7;
  private nextBuyerId = 1;
  private fields: Field[] = [];
  private pads: UnlockPad[] = [];
  private particles: Particle[] = [];
  private floaters: Floater[] = [];
  private flies: FlyFx[] = [];
  private pops: PopFx[] = [];
  private mill: Processor;
  private bakery: Processor;
  private time = 0;
  private last = 0;
  private sellCd = 0;
  private depositCd = 0;
  private padPayCd = 0;
  private cashCd = 0;
  private saveCd = 0;
  private nextWorkerId = 1;
  private nextFlyId = 1;
  private running = false;
  private persistEnabled = true;
  coins = 0;
  cashPile = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.ui = new GameUI();
    this.input = new InputController(canvas, document.getElementById('joystick')!);
    this.save = loadSave();
    this.coins = Number.isFinite(this.save.coins) ? Math.max(0, this.save.coins) : 0;
    this.cashPile = Number.isFinite(this.save.cashPile) ? Math.max(0, this.save.cashPile) : 0;
    this.audio.setMuted(this.save.muted);
    this.mill = { ...this.save.mill };
    this.bakery = { ...this.save.bakery };
    this.player = {
      x: this.save.player.x,
      y: this.save.player.y,
      facing: 0,
      carry: [...this.save.carry],
      capacity: 20,
      swing: 0,
      harvestCd: 0,
    };
    this.buildWorld();
    this.applySave();
    this.bindUi();
    this.renderer = new GameRenderer(canvas);
    window.addEventListener('resize', () => this.renderer.resize());
    window.addEventListener('pagehide', () => this.persist());
    window.addEventListener('pageshow', () => this.resumeFromBackground());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.persist();
      else this.resumeFromBackground();
    });
    this.applyOffline();
    this.exposeDebug();
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.update(dt);
      this.draw(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  private buildWorld(): void {
    this.fields = FIELD_DEFS.map((def) => {
      const field: Field = {
        id: def.id,
        crop: def.crop,
        rect: { x: def.x, y: def.y, w: def.w, h: def.h },
        unlocked: def.startUnlocked,
        stalks: [],
      };
      field.stalks = makeStalks(field);
      const saved = this.save.fields[def.id];
      if (saved && saved.length === field.stalks.length) {
        field.stalks.forEach((s, i) => {
          s.growth = saved[i];
        });
      }
      return field;
    });
    this.pads = createPads();
  }

  private applySave(): void {
    for (const pad of this.pads) {
      const s = this.save.pads[pad.id];
      if (!s) continue;
      pad.remaining = s.remaining;
      pad.unlocked = s.unlocked;
      pad.level = s.level;
      if (pad.kind === 'field' && pad.fieldId && (pad.unlocked || pad.level > 0)) {
        const field = this.fields.find((f) => f.id === pad.fieldId);
        if (field) field.unlocked = true;
      }
    }
    this.mill.unlocked = this.pads.find((p) => p.id === 'unlock-mylly')?.unlocked ?? this.mill.unlocked;
    this.bakery.unlocked = this.pads.find((p) => p.id === 'unlock-leipomo')?.unlocked ?? this.bakery.unlocked;
    this.syncUnlockSpawns();
    this.refreshCapacity();
  }

  private bindUi(): void {
    document.getElementById('btn-mute')!.addEventListener('click', () => {
      this.save.muted = !this.save.muted;
      this.audio.setMuted(this.save.muted);
      this.persist();
    });
    document.getElementById('btn-upgrades')!.addEventListener('click', () => {
      this.ui.renderUpgrades(this.save.upgrades, this.coins, (id) => this.buyUpgrade(id));
      this.ui.open('modal-upgrades');
    });
    document.getElementById('btn-settings')!.addEventListener('click', () => {
      document.getElementById('reset-confirm')!.hidden = true;
      this.ui.open('modal-settings');
    });
    document.getElementById('btn-reset')!.addEventListener('click', () => {
      document.getElementById('reset-confirm')!.hidden = false;
    });
    document.getElementById('btn-reset-no')!.addEventListener('click', () => {
      document.getElementById('reset-confirm')!.hidden = true;
    });
    document.getElementById('btn-reset-yes')!.addEventListener('click', () => {
      this.persistEnabled = false;
      clearSave();
      location.reload();
    });
    const unlockAudio = () => this.audio.resume();
    window.addEventListener('pointerdown', unlockAudio, { once: true });
  }

  private update(dt: number): void {
    this.time += dt;
    this.input.enabled = !this.ui.modalOpen;
    this.input.updateFromKeys();
    this.updatePlayer(dt);
    this.updateCrops(dt);
    this.updateHarvest(this.player, dt, harvestRadiusFor(this.save.upgrades.harvest), harvestIntervalFor(this.save.upgrades.harvest));
    this.updateSell(this.player, dt, true);
    this.updateCashPickup(dt);
    this.updateStations(dt);
    this.updatePads(dt);
    this.updateWorkers(dt);
    this.updateMachines(dt);
    this.updateProcessors(dt);
    this.updateMarket(dt);
    this.updateFx(dt);
    this.ui.updateHud({
      coins: this.coins,
      carry: this.player.carry.length,
      capacity: this.player.capacity,
      level: this.farmLevel(),
      muted: this.save.muted,
    });
    if (this.player.carry.length > 0 || this.coins > 0 || this.cashPile > 0) {
      this.save.tutorialDone = true;
      this.ui.hideHint();
    }
    this.saveCd -= dt;
    if (this.saveCd <= 0) {
      this.persist();
      this.saveCd = 2.2;
    }
  }

  private updatePlayer(dt: number): void {
    const speed = speedFor(this.save.upgrades.speed);
    const move = this.cameraRelativeMove(this.input.move.x, this.input.move.y);
    if (move.x !== 0 || move.y !== 0) this.player.facing = Math.atan2(move.y, move.x);
    this.moveActor(this.player, move.x * speed * dt, move.y * speed * dt);
    this.player.swing = Math.max(0, this.player.swing - dt * 4);
    this.player.harvestCd = Math.max(0, this.player.harvestCd - dt);
  }

  private cameraRelativeMove(mx: number, my: number): { x: number; y: number } {
    if (mx === 0 && my === 0) return { x: 0, y: 0 };
    const lookX = -0.4;
    const lookY = -0.62;
    const lookLen = Math.hypot(lookX, lookY);
    const fx = lookX / lookLen;
    const fy = lookY / lookLen;
    const rx = -fy;
    const ry = fx;
    const x = rx * mx + fx * -my;
    const y = ry * mx + fy * -my;
    const len = Math.hypot(x, y) || 1;
    const mag = Math.min(1, Math.hypot(mx, my));
    return { x: (x / len) * mag, y: (y / len) * mag };
  }

  private moveActor(actor: Actor, dx: number, dy: number): void {
    const nx = clamp(actor.x + dx, 30, WORLD.w - 30);
    const ny = clamp(actor.y + dy, 30, WORLD.h - 30);
    if (!this.blocked(nx, actor.y)) actor.x = nx;
    if (!this.blocked(actor.x, ny)) actor.y = ny;
  }

  private blocked(x: number, y: number): boolean {
    const obstacles = OBSTACLES.filter((o) => {
      if (o.x === 430 && !this.mill.unlocked) return false;
      if (o.x === 1420 && !this.bakery.unlocked) return false;
      return true;
    });
    return obstacles.some(
      (o) => x > o.x - PLAYER_RADIUS && x < o.x + o.w + PLAYER_RADIUS && y > o.y - PLAYER_RADIUS && y < o.y + o.h + PLAYER_RADIUS,
    );
  }

  private updateCrops(dt: number): void {
    for (const field of this.fields) {
      if (!field.unlocked) continue;
      const grow = dt / CROPS[field.crop].growSeconds;
      for (const stalk of field.stalks) {
        if (stalk.growth < 1) stalk.growth = Math.min(1, stalk.growth + grow);
      }
    }
  }

  private updateHarvest(actor: Actor, dt: number, radius: number, interval: number): void {
    void dt;
    if (actor.carry.length >= actor.capacity || actor.harvestCd > 0) return;
    let best: { field: Field; stalk: Stalk; d: number } | null = null;
    for (const field of this.fields) {
      if (!field.unlocked) continue;
      for (const stalk of field.stalks) {
        if (stalk.growth < 1) continue;
        const d = dist(actor.x, actor.y, stalk.x, stalk.y);
        if (d <= radius && (!best || d < best.d)) best = { field, stalk, d };
      }
    }
    if (!best) return;
    best.stalk.growth = 0;
    actor.carry.push(best.field.crop);
    actor.harvestCd = interval;
    actor.swing = 1;
    this.burst(best.stalk.x, best.stalk.y, CROPS[best.field.crop].head, 6);
    if (actor === this.player) {
      this.audio.harvest();
      this.audio.stack('grain');
    }
  }

  private updateSell(actor: Actor, dt: number, fromPlayer: boolean): void {
    if (!inRect(actor.x, actor.y, SELL_ZONE, 8) || actor.carry.length === 0) return;
    if (fromPlayer) {
      this.sellCd -= dt;
      if (this.sellCd > 0) return;
      this.sellCd = 0.07;
    }
    const item = actor.carry.pop();
    if (!item) return;
    const value = this.itemValue(item);
    this.marketStock.push({ item, age: 0 });
    this.cashPile += value;
    this.spawnFly('item', actor.x, actor.y, SELL_ZONE.x + SELL_ZONE.w / 2, SELL_ZONE.y + 20, 0.28, 18, item);
    this.spawnFly(
      'cash',
      SELL_ZONE.x + SELL_ZONE.w / 2,
      SELL_ZONE.y + 20,
      CASH_PAD.x + CASH_PAD.w / 2,
      CASH_PAD.y + CASH_PAD.h / 2,
      0.38,
      26,
    );
    this.burst(CASH_PAD.x + CASH_PAD.w / 2, CASH_PAD.y + 20, '#2fbf5a', 6, 'coin');
    this.floaters.push({
      x: actor.x,
      y: actor.y - 30,
      text: `+${value} €`,
      life: 1,
      color: '#9dffb0',
    });
    if (fromPlayer) {
      this.audio.coin();
      this.audio.stack('cash');
    }
  }

  private updateCashPickup(dt: number): void {
    this.cashCd -= dt;
    const cx = CASH_PAD.x + CASH_PAD.w / 2;
    const cy = CASH_PAD.y + CASH_PAD.h / 2;
    const nearPad =
      inRect(this.player.x, this.player.y, CASH_PAD, 36) ||
      dist(this.player.x, this.player.y, cx, cy) <= CASH_PICKUP_RADIUS;
    if (this.cashPile <= 0 || !nearPad || this.cashCd > 0) return;
    const take = Math.min(this.cashPile, Math.max(1, Math.ceil(this.cashPile * 0.22)));
    this.cashPile -= take;
    this.coins += take;
    this.cashCd = 0.06;
    this.spawnFly('cash', cx, cy, this.player.x, this.player.y, 0.32, 22);
    this.audio.stack('cash');
  }

  private itemValue(item: ItemId): number {
    const silo = this.pads.find((p) => p.id === 'unlock-silo')?.unlocked ? 1.3 : 1;
    return Math.round(ITEMS[item].value * silo);
  }

  private updateStations(dt: number): void {
    this.depositCd -= dt;
    if (this.depositCd > 0) return;
    const p = this.player;
    if (this.mill.unlocked && inRect(p.x, p.y, MILL_IN, 6)) {
      const idx = p.carry.findIndex((c) => c === 'vehna' || c === 'ohra');
      if (idx >= 0 && this.mill.input < 40) {
        p.carry.splice(idx, 1);
        this.mill.input += 1;
        this.depositCd = 0.08;
        this.audio.deposit();
      }
    } else if (this.mill.unlocked && inRect(p.x, p.y, MILL_OUT, 6) && this.mill.output > 0 && p.carry.length < p.capacity) {
      this.mill.output -= 1;
      p.carry.push('jauho');
      this.depositCd = 0.08;
      this.audio.stack('grain');
    } else if (this.bakery.unlocked && inRect(p.x, p.y, BAKERY_IN, 6)) {
      const idx = p.carry.indexOf('jauho');
      if (idx >= 0 && this.bakery.input < 40) {
        p.carry.splice(idx, 1);
        this.bakery.input += 1;
        this.depositCd = 0.08;
        this.audio.deposit();
      }
    } else if (this.bakery.unlocked && inRect(p.x, p.y, BAKERY_OUT, 6) && this.bakery.output > 0 && p.carry.length < p.capacity) {
      this.bakery.output -= 1;
      p.carry.push('leipa');
      this.depositCd = 0.08;
      this.audio.stack('grain');
    }
  }

  private updatePads(dt: number): void {
    this.padPayCd -= dt;
    const pad = this.pads.find((p) => this.padActive(p) && dist(this.player.x, this.player.y, p.x, p.y) < 36);
    if (!pad || this.coins <= 0 || this.padPayCd > 0) return;
    const pay = Math.min(this.coins, pad.remaining, Math.max(1, Math.ceil(this.currentPadCost(pad) * dt * 1.8)));
    this.coins -= pay;
    pad.remaining -= pay;
    this.padPayCd = 0.04;
    this.spawnFly('cash', this.player.x, this.player.y, pad.x, pad.y, 0.28, 20);
    this.burst(pad.x, pad.y, '#2fbf5a', 2, 'coin');
    this.audio.stack('cash');
    if (pad.remaining <= 0) this.completePad(pad);
  }

  private padActive(pad: UnlockPad): boolean {
    if (pad.repeatable) {
      if (pad.level >= pad.maxLevel) return false;
    } else if (pad.unlocked) {
      return false;
    }
    return pad.requires.every((id) => {
      const req = this.pads.find((p) => p.id === id);
      return Boolean(req && (req.unlocked || req.level > 0));
    });
  }

  private currentPadCost(pad: UnlockPad): number {
    return pad.repeatable ? Math.round(pad.cost * Math.pow(1.7, pad.level)) : pad.cost;
  }

  private completePad(pad: UnlockPad): void {
    pad.level += 1;
    pad.unlocked = !pad.repeatable || pad.level >= pad.maxLevel;
    if (pad.repeatable && pad.level < pad.maxLevel) {
      pad.remaining = this.currentPadCost(pad);
      pad.unlocked = false;
    } else {
      pad.remaining = 0;
      pad.unlocked = true;
    }
    if (pad.kind === 'field' && pad.fieldId) {
      const field = this.fields.find((f) => f.id === pad.fieldId);
      if (field) field.unlocked = true;
      this.pops.push({ id: pad.fieldId ?? pad.id, x: pad.x, y: pad.y, t: 0 });
    }
    if (pad.kind === 'mill') {
      this.mill.unlocked = true;
      this.pops.push({ id: 'mill', x: pad.x, y: pad.y, t: 0 });
    }
    if (pad.kind === 'bakery') {
      this.bakery.unlocked = true;
      this.pops.push({ id: 'bakery', x: pad.x, y: pad.y, t: 0 });
    }
    if (pad.kind === 'silo') {
      this.refreshCapacity();
      this.pops.push({ id: 'silo', x: pad.x, y: pad.y, t: 0 });
    }
    if (pad.kind === 'traktori' || pad.kind === 'puimuri') {
      this.pops.push({ id: pad.kind, x: pad.x, y: pad.y, t: 0 });
    }
    this.syncUnlockSpawns();
    this.audio.unlock();
    this.burst(pad.x, pad.y, '#fff6dc', 18);
    this.floaters.push({ x: pad.x, y: pad.y - 40, text: `${pad.label} avattu!`, life: 1.4, color: '#fff6dc' });
    this.persist();
  }

  private syncUnlockSpawns(): void {
    const renki = this.pads.find((p) => p.id === 'unlock-renki')?.level ?? 0;
    const carriers = this.pads.find((p) => p.id === 'unlock-kuljettaja')?.level ?? 0;
    const haveRenki = this.workers.filter((w) => w.kind === 'renki').length;
    const haveCarry = this.workers.filter((w) => w.kind === 'kuljettaja').length;
    for (let i = haveRenki; i < renki; i++) this.spawnWorker('renki');
    for (let i = haveCarry; i < carriers; i++) this.spawnWorker('kuljettaja');
    if (this.pads.find((p) => p.id === 'unlock-traktori')?.unlocked && !this.machines.some((m) => m.kind === 'traktori')) {
      this.machines.push({ kind: 'traktori', x: 850, y: 730, angle: 0, t: 0, harvestCd: 0 });
    }
    if (this.pads.find((p) => p.id === 'unlock-puimuri')?.unlocked && !this.machines.some((m) => m.kind === 'puimuri')) {
      this.machines.push({ kind: 'puimuri', x: 1250, y: 730, angle: 0, t: 1, harvestCd: 0 });
    }
  }

  private spawnWorker(kind: 'renki' | 'kuljettaja'): void {
    this.workers.push({
      id: this.nextWorkerId++,
      kind,
      x: 900 + this.workers.length * 12,
      y: 520,
      facing: 0,
      carry: [],
      capacity: kind === 'renki' ? 8 : 10,
      swing: 0,
      harvestCd: 0,
      tx: 900,
      ty: 560,
      wait: 0,
    });
  }

  private updateWorkers(dt: number): void {
    const spd = workerSpeedFor(this.save.upgrades.workerSpeed);
    for (const w of this.workers) {
      w.swing = Math.max(0, w.swing - dt * 4);
      w.harvestCd = Math.max(0, w.harvestCd - dt);
      w.wait = Math.max(0, w.wait - dt);
      if (w.kind === 'renki') this.thinkRenki(w);
      else this.thinkCarrier(w);
      const dx = w.tx - w.x;
      const dy = w.ty - w.y;
      const d = Math.hypot(dx, dy);
      if (d > 4) {
        w.facing = Math.atan2(dy, dx);
        this.moveActor(w, (dx / d) * spd * dt, (dy / d) * spd * dt);
      }
      if (w.kind === 'renki') {
        this.updateHarvest(w, dt, 30, 0.22);
      }
      if (inRect(w.x, w.y, SELL_ZONE, 10) && w.carry.length) {
        this.updateSell(w, dt, false);
      }
      if (this.mill.unlocked && inRect(w.x, w.y, MILL_IN, 8)) {
        const idx = w.carry.findIndex((c) => c === 'vehna' || c === 'ohra');
        if (idx >= 0) {
          w.carry.splice(idx, 1);
          this.mill.input += 1;
        }
      }
      if (this.bakery.unlocked && inRect(w.x, w.y, BAKERY_IN, 8)) {
        const idx = w.carry.indexOf('jauho');
        if (idx >= 0) {
          w.carry.splice(idx, 1);
          this.bakery.input += 1;
        }
      }
    }
  }

  private thinkRenki(w: Worker): void {
    if (w.carry.length >= w.capacity || (w.carry.length > 0 && !this.nearestRipe(w.x, w.y))) {
      if (this.mill.unlocked && w.carry.some((c) => c === 'vehna' || c === 'ohra')) {
        w.tx = MILL_IN.x + MILL_IN.w / 2;
        w.ty = MILL_IN.y + MILL_IN.h / 2;
      } else {
        w.tx = SELL_ZONE.x + SELL_ZONE.w / 2;
        w.ty = SELL_ZONE.y + SELL_ZONE.h / 2;
      }
      return;
    }
    const ripe = this.nearestRipe(w.x, w.y);
    if (ripe) {
      w.tx = ripe.x;
      w.ty = ripe.y;
    } else {
      w.tx = SELL_ZONE.x + 40;
      w.ty = SELL_ZONE.y + 40;
    }
  }

  private thinkCarrier(w: Worker): void {
    if (w.carry.length > 0) {
      if (this.bakery.unlocked && w.carry.includes('jauho')) {
        w.tx = BAKERY_IN.x + 40;
        w.ty = BAKERY_IN.y + 20;
      } else {
        w.tx = SELL_ZONE.x + SELL_ZONE.w / 2;
        w.ty = SELL_ZONE.y + SELL_ZONE.h / 2;
      }
      return;
    }
    if (this.bakery.unlocked && this.bakery.output > 0 && w.carry.length < w.capacity) {
      w.tx = BAKERY_OUT.x + 40;
      w.ty = BAKERY_OUT.y + 20;
      if (dist(w.x, w.y, w.tx, w.ty) < 24 && this.bakery.output > 0) {
        this.bakery.output -= 1;
        w.carry.push('leipa');
      }
      return;
    }
    if (this.mill.unlocked && this.mill.output > 0) {
      w.tx = MILL_OUT.x + 40;
      w.ty = MILL_OUT.y + 20;
      if (dist(w.x, w.y, w.tx, w.ty) < 24 && this.mill.output > 0 && w.carry.length < w.capacity) {
        this.mill.output -= 1;
        w.carry.push('jauho');
      }
      return;
    }
    const ripe = this.nearestRipe(w.x, w.y);
    if (ripe) {
      w.tx = ripe.x;
      w.ty = ripe.y;
      this.updateHarvest(w, 0, 28, 0.28);
    } else {
      w.tx = 900;
      w.ty = 560;
    }
  }

  private nearestRipe(x: number, y: number): Stalk | null {
    let best: Stalk | null = null;
    let bestD = Infinity;
    for (const field of this.fields) {
      if (!field.unlocked) continue;
      for (const stalk of field.stalks) {
        if (stalk.growth < 1) continue;
        const d = dist(x, y, stalk.x, stalk.y);
        if (d < bestD) {
          bestD = d;
          best = stalk;
        }
      }
    }
    return best;
  }

  private updateMachines(dt: number): void {
    const fields = this.fields.filter((f) => f.unlocked);
    if (!fields.length) return;
    for (const m of this.machines) {
      m.t += dt * (m.kind === 'puimuri' ? 0.35 : 0.25);
      const field = fields[Math.floor(m.t) % fields.length];
      const u = m.t % 1;
      const x = field.rect.x + 20 + u * (field.rect.w - 40);
      const y = field.rect.y + field.rect.h / 2 + Math.sin(m.t * Math.PI * 2) * (field.rect.h * 0.28);
      m.angle = Math.atan2(y - m.y, x - m.x);
      m.x = x;
      m.y = y;
      m.harvestCd -= dt;
      const radius = m.kind === 'puimuri' ? 58 : 40;
      if (m.harvestCd <= 0) {
        m.harvestCd = m.kind === 'puimuri' ? 0.05 : 0.09;
        for (const f of fields) {
          for (const stalk of f.stalks) {
            if (stalk.growth >= 1 && dist(m.x, m.y, stalk.x, stalk.y) < radius) {
              stalk.growth = 0;
              this.coins += Math.max(1, Math.round(this.itemValue(f.crop) * 0.6));
              this.burst(stalk.x, stalk.y, CROPS[f.crop].head, 3);
            }
          }
        }
      }
    }
  }

  private updateMarket(dt: number): void {
    for (const good of this.marketStock) good.age += dt;
    this.customerCd -= dt;
    this.vanCd -= dt;
    this.truckCd -= dt;
    const busyVehicle = this.buyers.some((b) => b.kind !== 'asiakas');
    if (this.customerCd <= 0 && this.buyers.filter((b) => b.kind === 'asiakas').length < 3) {
      this.spawnBuyer('asiakas');
      this.customerCd = this.marketStock.length > 0 ? 1.5 : 3.4;
    }
    if (!busyVehicle && this.vanUnlocked() && this.vanCd <= 0) {
      this.spawnBuyer('pakettiauto');
      this.vanCd = 9.5;
    }
    if (!busyVehicle && this.truckUnlocked() && this.truckCd <= 0) {
      this.spawnBuyer('kuormaauto');
      this.truckCd = 13;
    }

    for (const buyer of this.buyers) {
      const target = this.buyerTarget(buyer);
      const dx = target.x - buyer.x;
      const dy = target.y - buyer.y;
      const d = Math.hypot(dx, dy);
      const speed = buyer.kind === 'asiakas' ? 128 : buyer.kind === 'pakettiauto' ? 168 : 142;
      if (d > 6) {
        buyer.facing = Math.atan2(dy, dx);
        buyer.x += (dx / d) * speed * dt;
        buyer.y += (dy / d) * speed * dt;
      } else if (buyer.phase === 'arrive') {
        buyer.phase = 'buy';
        buyer.wait = buyer.kind === 'asiakas' ? 0.45 : 0.9;
      } else if (buyer.phase === 'buy') {
        buyer.wait -= dt;
        if (buyer.wait <= 0) {
          this.completeBuyerPurchase(buyer);
          buyer.phase = 'depart';
          buyer.carrying = true;
        }
      }
    }

    this.buyers = this.buyers.filter((buyer) => {
      if (buyer.phase !== 'depart') return true;
      const exit = buyer.fromLeft ? ROAD_LEFT : ROAD_RIGHT;
      return dist(buyer.x, buyer.y, exit.x, exit.y) > 18;
    });
    this.marketStock = this.marketStock.filter((good) => good.age < 2.4);
  }

  private buyerTarget(buyer: Buyer): { x: number; y: number } {
    if (buyer.phase === 'depart') return buyer.fromLeft ? ROAD_LEFT : ROAD_RIGHT;
    if (buyer.kind === 'asiakas') return MARKET_STAND;
    return LOADING_BAY;
  }

  private completeBuyerPurchase(buyer: Buyer): void {
    const take = buyer.kind === 'kuormaauto' ? 8 : buyer.kind === 'pakettiauto' ? 5 : 1;
    let loaded = 0;
    while (loaded < take && this.marketStock.length > 0) {
      this.marketStock.shift();
      loaded += 1;
    }
    const bonusRate = buyer.kind === 'kuormaauto' ? 0.45 : buyer.kind === 'pakettiauto' ? 0.25 : 0;
    if (bonusRate > 0) {
      const bonus = Math.max(2, Math.round((loaded || take) * 2 * bonusRate * 4));
      this.cashPile += bonus;
      this.spawnFly('cash', buyer.x, buyer.y, CASH_PAD.x + CASH_PAD.w / 2, CASH_PAD.y + CASH_PAD.h / 2, 0.4, 28);
      this.burst(CASH_PAD.x + CASH_PAD.w / 2, CASH_PAD.y + CASH_PAD.h / 2, '#2fbf5a', 10, 'coin');
      this.floaters.push({ x: buyer.x, y: buyer.y - 30, text: `+${bonus} €`, life: 1, color: '#9dffb0' });
    } else {
      this.spawnFly('cash', buyer.x, buyer.y, CASH_PAD.x + CASH_PAD.w / 2, CASH_PAD.y + 20, 0.32, 20);
      this.burst(buyer.x, buyer.y, '#2fbf5a', 4, 'coin');
    }
    this.audio.stack('cash');
  }

  private spawnBuyer(kind: BuyerKind): void {
    const fromLeft = this.nextBuyerId % 2 === 0;
    const start = fromLeft ? ROAD_LEFT : ROAD_RIGHT;
    this.buyers.push({
      id: this.nextBuyerId++,
      kind,
      x: start.x,
      y: start.y,
      facing: fromLeft ? 0 : Math.PI,
      phase: 'arrive',
      wait: 0,
      outfit: this.nextBuyerId % 6,
      carrying: false,
      fromLeft,
    });
  }

  private vanUnlocked(): boolean {
    return (
      this.farmLevel() >= 2 ||
      Boolean(this.pads.find((p) => p.id === 'unlock-mylly')?.unlocked) ||
      Boolean(this.fields.find((f) => f.id === 'pelto-vehna-2')?.unlocked)
    );
  }

  private truckUnlocked(): boolean {
    return (
      this.farmLevel() >= 4 ||
      this.bakery.unlocked ||
      this.machines.length > 0
    );
  }

  private updateProcessors(dt: number): void {
    if (this.mill.unlocked && this.mill.input > 0 && this.mill.output < 40) {
      this.mill.timer += dt;
      if (this.mill.timer >= 0.9) {
        this.mill.timer = 0;
        this.mill.input -= 1;
        this.mill.output += 1;
      }
    }
    if (this.bakery.unlocked && this.bakery.input > 0 && this.bakery.output < 40) {
      this.bakery.timer += dt;
      if (this.bakery.timer >= 1.1) {
        this.bakery.timer = 0;
        this.bakery.input -= 1;
        this.bakery.output += 1;
      }
    }
  }

  private updateFx(dt: number): void {
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 40 * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floaters) {
      f.life -= dt;
      f.y -= 28 * dt;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
    for (const fly of this.flies) fly.t += dt;
    this.flies = this.flies.filter((fly) => fly.t < fly.dur);
    for (const pop of this.pops) pop.t += dt;
    this.pops = this.pops.filter((pop) => pop.t < 0.8);
  }

  private spawnFly(
    kind: FlyFx['kind'],
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    dur: number,
    arc: number,
    item?: ItemId,
  ): void {
    if (this.flies.length > 28) this.flies.shift();
    this.flies.push({
      id: this.nextFlyId++,
      kind,
      item,
      fromX,
      fromY,
      toX,
      toY,
      t: 0,
      dur,
      arc,
    });
  }

  private burst(x: number, y: number, color: string, n: number, kind: Particle['kind'] = 'spark'): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 30 + Math.random() * 70;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 20,
        life: 0.45 + Math.random() * 0.3,
        maxLife: 0.7,
        color,
        size: kind === 'coin' ? 3.5 : 2.4,
        kind,
      });
    }
  }

  private buyUpgrade(id: UpgradeId): void {
    const level = this.save.upgrades[id];
    const cost = upgradeCost(id, level);
    if (this.coins < cost) return;
    this.coins -= cost;
    this.save.upgrades[id] += 1;
    this.refreshCapacity();
    this.ui.renderUpgrades(this.save.upgrades, this.coins, (next) => this.buyUpgrade(next));
    this.audio.unlock();
    this.persist();
  }

  private refreshCapacity(): void {
    const silo = Boolean(this.pads.find((p) => p.id === 'unlock-silo')?.unlocked);
    this.player.capacity = capacityFor(this.save.upgrades.capacity, silo);
  }

  private farmLevel(): number {
    return 1 + this.pads.reduce((sum, p) => sum + p.level, 0);
  }

  private nextPad(): UnlockPad | null {
    const open = this.pads.filter((p) => this.padActive(p));
    if (!open.length) return null;
    open.sort((a, b) => a.remaining - b.remaining);
    return open.find((p) => p.remaining <= this.coins + this.cashPile + 8) ?? open[0];
  }

  private persist(): void {
    if (!this.persistEnabled) return;
    const fields: SaveData['fields'] = {};
    for (const field of this.fields) fields[field.id] = field.stalks.map((s) => s.growth);
    const pads: SaveData['pads'] = {};
    for (const pad of this.pads) pads[pad.id] = { remaining: pad.remaining, unlocked: pad.unlocked, level: pad.level };
    this.save = {
      ...this.save,
      coins: this.coins,
      cashPile: this.cashPile,
      pads,
      fields,
      mill: { ...this.mill },
      bakery: { ...this.bakery },
      player: { x: this.player.x, y: this.player.y },
      carry: [...this.player.carry],
    };
    writeSave(this.save);
  }

  private resumeFromBackground(): void {
    this.last = performance.now();
    this.applyOffline();
  }

  private applyOffline(): void {
    const elapsed = (Date.now() - this.save.lastSave) / 1000;
    if (elapsed < 45) {
      this.save.lastSave = Date.now();
      return;
    }
    const workers =
      (this.pads.find((p) => p.id === 'unlock-renki')?.level ?? 0) +
      (this.pads.find((p) => p.id === 'unlock-kuljettaja')?.level ?? 0);
    const machines =
      (this.pads.find((p) => p.id === 'unlock-traktori')?.unlocked ? 1 : 0) +
      (this.pads.find((p) => p.id === 'unlock-puimuri')?.unlocked ? 2 : 0);
    const capped = Math.min(elapsed, 8 * 3600);
    this.save.lastSave = Date.now();
    if (workers + machines <= 0) {
      this.persist();
      return;
    }
    const rate = workers * 0.55 + machines * 1.1;
    const earned = Math.floor(capped * rate);
    if (earned <= 0) {
      this.persist();
      return;
    }
    this.coins += earned;
    this.ui.showOffline(capped, earned);
    this.persist();
  }

  private draw(dt: number): void {
    this.renderer.render({
      time: this.time,
      dt,
      player: this.player,
      workers: this.workers,
      machines: this.machines,
      fields: this.fields,
      pads: this.pads,
      particles: this.particles,
      floaters: this.floaters,
      flies: this.flies,
      pops: this.pops,
      buyers: this.buyers,
      marketStock: this.marketStock.length,
      millUnlocked: this.mill.unlocked,
      bakeryUnlocked: this.bakery.unlocked,
      siloUnlocked: Boolean(this.pads.find((p) => p.id === 'unlock-silo')?.unlocked),
      millInput: this.mill.input,
      millOutput: this.mill.output,
      bakeryInput: this.bakery.input,
      bakeryOutput: this.bakery.output,
      nextPad: this.nextPad(),
      cashPile: this.cashPile,
      coins: this.coins,
      canvasW: window.innerWidth,
      canvasH: window.innerHeight,
    });
  }

  private exposeDebug(): void {
    const api = {
      snapshot: () => ({
        coins: this.coins,
        cashPile: this.cashPile,
        carry: this.player.carry.length,
        items: [...this.player.carry],
        capacity: this.player.capacity,
        player: { x: this.player.x, y: this.player.y },
        pads: this.pads.map((p) => ({ id: p.id, remaining: p.remaining, unlocked: p.unlocked, level: p.level })),
        fields: this.fields.map((f) => ({ id: f.id, unlocked: f.unlocked })),
        buyers: this.buyers.map((b) => ({ id: b.id, kind: b.kind, phase: b.phase, x: b.x, y: b.y })),
        marketStock: this.marketStock.length,
        farmLevel: this.farmLevel(),
      }),
      giveCoins: (n: number) => {
        this.coins += n;
      },
      giveCashPile: (n: number) => {
        this.cashPile += n;
      },
      teleport: (x: number, y: number) => {
        this.player.x = x;
        this.player.y = y;
      },
      spawnBuyer: (kind: BuyerKind) => {
        this.spawnBuyer(kind);
      },
      unlockVan: () => {
        const field = this.fields.find((f) => f.id === 'pelto-vehna-2');
        if (field) field.unlocked = true;
        const pad = this.pads.find((p) => p.id === 'unlock-vehna-2');
        if (pad) {
          pad.unlocked = true;
          pad.level = 1;
          pad.remaining = 0;
        }
      },
      unlockTruck: () => {
        this.bakery.unlocked = true;
        const pad = this.pads.find((p) => p.id === 'unlock-leipomo');
        if (pad) {
          pad.unlocked = true;
          pad.level = 1;
          pad.remaining = 0;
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
