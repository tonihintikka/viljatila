import {
  BAKERY_IN,
  BAKERY_OUT,
  BREW_IN,
  BREW_OUT,
  CASH_PAD,
  CASH_PICKUP_RADIUS,
  CROPS,
  MILL_IN,
  MILL_OUT,
  OFFICE_DROP,
  OIL_IN,
  OIL_OUT,
  SELL_ZONE,
  SHOP_IN,
  workerSpeedFor,
} from '../config';
import { dist, inRect } from '../math';
import type { GameState } from '../state';
import type { ItemId, Machine, MachineKind, Worker, WorkerKind } from '../types';
import { noteWorkerCycle, tickWorkerBoost } from './duties';
import { itemValue, updateSell } from './economy';
import { burst, spawnFly } from './fx';
import { noteContractDeposit } from './sessionContracts';
import { noteCropHarvest } from './achievements';
import { goldenCashBonus, noteStalkGrowth } from './goldenCrops';
import { nearestRipe, updateHarvest } from './harvest';
import { moveActor } from './movement';
import { addCashToPile } from './treasury';

export function spawnWorker(state: GameState, kind: WorkerKind): void {
  state.workers.push({
    id: state.nextWorkerId++,
    kind,
    x: kind === 'kassalahetti' ? 930 + state.workers.filter((w) => w.kind === 'kassalahetti').length * 16 : 900 + state.workers.length * 12,
    y: kind === 'kassalahetti' ? 560 : 520,
    facing: 0,
    carry: [],
    capacity: kind === 'renki' ? 8 : kind === 'kuljettaja' ? 10 : kind === 'kassalahetti' ? 16 : 6,
    swing: 0,
    harvestCd: 0,
    tx: 900,
    ty: 560,
    wait: 0,
    tired: false,
    workCycles: 0,
    boost: 0,
    cashCarry: 0,
  });
}

export function spawnMachine(state: GameState, kind: MachineKind): void {
  const spots: Record<MachineKind, { x: number; y: number; t: number }> = {
    traktori: { x: 850, y: 730, t: 0 },
    puimuri: { x: 1250, y: 730, t: 1 },
    kuljetusauto: { x: 980, y: 500, t: 0.4 },
    kylvokone: { x: 1100, y: 980, t: 0.2 },
  };
  const spot = spots[kind];
  state.machines.push({
    kind,
    x: spot.x,
    y: spot.y,
    angle: 0,
    t: spot.t,
    harvestCd: 0,
    needService: false,
    serviceProgress: 0,
    workTime: 0,
    level: 1,
  });
}

export function updateWorkers(state: GameState, dt: number): void {
  const base = workerSpeedFor(state.save.upgrades.workerSpeed);
  for (const w of state.workers) {
    w.swing = Math.max(0, w.swing - dt * 4);
    w.harvestCd = Math.max(0, w.harvestCd - dt);
    w.wait = Math.max(0, w.wait - dt);
    tickWorkerBoost(w, dt);
    if (w.tired) continue;
    if (w.kind === 'kassalahetti') {
      const level = state.pads.find((p) => p.id === 'unlock-kassalahetti')?.level ?? 1;
      w.capacity = 16 + state.save.upgrades.workerSpeed * 2 + Math.max(0, level - 1) * 4;
    }
    if (w.kind === 'renki') thinkRenki(state, w);
    else if (w.kind === 'kuljettaja') thinkCarrier(state, w);
    else if (w.kind === 'mekaanikko') thinkMechanic(state, w, dt);
    else if (w.kind === 'kassalahetti') thinkCashCourier(state, w, dt);
    else thinkSeller(state, w);
    const dx = w.tx - w.x;
    const dy = w.ty - w.y;
    const d = Math.hypot(dx, dy);
    const spd = (w.kind === 'kassalahetti' ? base + 8 : base) * (w.boost > 0 ? 1.35 : 1);
    if (d > 4) {
      w.facing = Math.atan2(dy, dx);
      moveActor(state, w, (dx / d) * spd * dt, (dy / d) * spd * dt);
    }
    if (w.kind === 'renki') {
      updateHarvest(state, w, dt, 30, 0.22);
    }
    if (inRect(w.x, w.y, SELL_ZONE, 10) && w.carry.length) {
      const before = w.carry.length;
      updateSell(state, w, dt, false);
      if (w.carry.length < before) noteWorkerCycle(w);
    }
    depositWorker(state, w);
  }
}

function depositWorker(state: GameState, w: Worker): void {
  if (w.wait > 0) return;
  const drops: { open: boolean; rect: typeof MILL_IN; match: (item: ItemId) => boolean; add: () => void }[] = [
    {
      open: state.mill.unlocked,
      rect: MILL_IN,
      match: (c) => c === 'vehna' || c === 'ohra',
      add: () => {
        state.mill.input += 1;
      },
    },
    {
      open: state.bakery.unlocked,
      rect: BAKERY_IN,
      match: (c) => c === 'jauho',
      add: () => {
        state.bakery.input += 1;
      },
    },
    {
      open: state.oilPress.unlocked,
      rect: OIL_IN,
      match: (c) => c === 'rypsi' || c === 'auringonkukka',
      add: () => {
        state.oilPress.input += 1;
      },
    },
    {
      open: state.brewery.unlocked,
      rect: BREW_IN,
      match: (c) => c === 'ohra' || c === 'vehna',
      add: () => {
        state.brewery.input += 1;
      },
    },
  ];
  for (const drop of drops) {
    if (!drop.open || !inRect(w.x, w.y, drop.rect, 8)) continue;
    const idx = w.carry.findIndex(drop.match);
    if (idx < 0) continue;
    w.carry.splice(idx, 1);
    drop.add();
    w.wait = 0.08;
    return;
  }
  if (state.shop.unlocked && inRect(w.x, w.y, SHOP_IN, 8)) {
    const idx = w.carry.findIndex((c) => c === 'leipa' || c === 'oljy' || c === 'tilajuoma' || c === 'mansikka');
    if (idx >= 0) {
      const item = w.carry.splice(idx, 1)[0];
      state.shop.stock[item] = (state.shop.stock[item] ?? 0) + 1;
      w.wait = 0.08;
    }
  }
}

function thinkRenki(state: GameState, w: Worker): void {
  if (w.carry.length >= w.capacity || (w.carry.length > 0 && !nearestRipe(state, w.x, w.y))) {
    if (state.oilPress.unlocked && w.carry.some((c) => c === 'rypsi' || c === 'auringonkukka')) {
      w.tx = OIL_IN.x + OIL_IN.w / 2;
      w.ty = OIL_IN.y + OIL_IN.h / 2;
    } else if (state.mill.unlocked && w.carry.some((c) => c === 'vehna' || c === 'ohra')) {
      w.tx = MILL_IN.x + MILL_IN.w / 2;
      w.ty = MILL_IN.y + MILL_IN.h / 2;
    } else {
      w.tx = SELL_ZONE.x + SELL_ZONE.w / 2;
      w.ty = SELL_ZONE.y + SELL_ZONE.h / 2;
    }
    return;
  }
  const ripe = nearestRipe(state, w.x, w.y);
  if (ripe) {
    w.tx = ripe.x;
    w.ty = ripe.y;
  } else {
    w.tx = SELL_ZONE.x + 40;
    w.ty = SELL_ZONE.y + 40;
  }
}

function thinkCarrier(state: GameState, w: Worker): void {
  if (w.carry.length > 0) {
    if (state.shop.unlocked && w.carry.some((c) => c === 'leipa' || c === 'oljy' || c === 'tilajuoma' || c === 'mansikka')) {
      w.tx = SHOP_IN.x + 40;
      w.ty = SHOP_IN.y + 20;
    } else if (state.bakery.unlocked && w.carry.includes('jauho')) {
      w.tx = BAKERY_IN.x + 40;
      w.ty = BAKERY_IN.y + 20;
    } else if (state.brewery.unlocked && w.carry.some((c) => c === 'ohra' || c === 'vehna')) {
      w.tx = BREW_IN.x + 40;
      w.ty = BREW_IN.y + 20;
    } else {
      w.tx = SELL_ZONE.x + SELL_ZONE.w / 2;
      w.ty = SELL_ZONE.y + SELL_ZONE.h / 2;
    }
    return;
  }
  const pickups: { open: boolean; output: number; x: number; y: number; item: ItemId; take: () => void }[] = [
    {
      open: state.oilPress.unlocked,
      output: state.oilPress.output,
      x: OIL_OUT.x + 40,
      y: OIL_OUT.y + 20,
      item: 'oljy',
      take: () => {
        state.oilPress.output -= 1;
      },
    },
    {
      open: state.brewery.unlocked,
      output: state.brewery.output,
      x: BREW_OUT.x + 40,
      y: BREW_OUT.y + 20,
      item: 'tilajuoma',
      take: () => {
        state.brewery.output -= 1;
      },
    },
    {
      open: state.bakery.unlocked,
      output: state.bakery.output,
      x: BAKERY_OUT.x + 40,
      y: BAKERY_OUT.y + 20,
      item: 'leipa',
      take: () => {
        state.bakery.output -= 1;
      },
    },
    {
      open: state.mill.unlocked,
      output: state.mill.output,
      x: MILL_OUT.x + 40,
      y: MILL_OUT.y + 20,
      item: 'jauho',
      take: () => {
        state.mill.output -= 1;
      },
    },
  ];
  for (const pick of pickups) {
    if (!pick.open || pick.output <= 0) continue;
    w.tx = pick.x;
    w.ty = pick.y;
    if (dist(w.x, w.y, w.tx, w.ty) < 24 && w.carry.length < w.capacity) {
      pick.take();
      w.carry.push(pick.item);
    }
    return;
  }
  const ripe = nearestRipe(state, w.x, w.y);
  if (ripe) {
    w.tx = ripe.x;
    w.ty = ripe.y;
    updateHarvest(state, w, 0, 28, 0.28);
  } else {
    w.tx = 900;
    w.ty = 560;
  }
}

function thinkMechanic(state: GameState, w: Worker, dt: number): void {
  const needy = state.machines.find((m) => m.needService);
  if (needy) {
    w.tx = needy.x;
    w.ty = needy.y;
    if (dist(w.x, w.y, needy.x, needy.y) < 50) {
      needy.serviceProgress = Math.min(1, needy.serviceProgress + dt / 1.4);
      if (needy.serviceProgress >= 1) {
        needy.needService = false;
        needy.serviceProgress = 0;
        needy.workTime = 0;
        noteWorkerCycle(w);
      }
    }
    return;
  }
  w.tx = 860;
  w.ty = 430;
}

function thinkSeller(state: GameState, w: Worker): void {
  w.tx = SHOP_IN.x + 50;
  w.ty = SHOP_IN.y + 10;
  void state;
}

function thinkCashCourier(state: GameState, w: Worker, dt: number): void {
  const cashX = CASH_PAD.x + CASH_PAD.w / 2;
  const cashY = CASH_PAD.y + CASH_PAD.h / 2;
  const officeX = OFFICE_DROP.x + OFFICE_DROP.w / 2;
  const officeY = OFFICE_DROP.y + OFFICE_DROP.h / 2;
  if (w.cashCarry > 0 && (w.cashCarry >= w.capacity || state.cashPile <= 0)) {
    w.tx = officeX;
    w.ty = officeY;
    if (!inRect(w.x, w.y, OFFICE_DROP, 10) || w.wait > 0) return;
    const drop = Math.min(w.cashCarry, Math.max(1, Math.ceil(w.cashCarry * 0.28)));
    w.cashCarry -= drop;
    state.coins += drop;
    noteContractDeposit(state, drop);
    w.wait = 0.1;
    spawnFly(state, 'cash', w.x, w.y, officeX, officeY - 10, 0.32, 22);
    if (w.cashCarry <= 0) {
      noteWorkerCycle(w);
      state.floaters.push({
        x: officeX,
        y: officeY - 26,
        text: 'Talletus valmis',
        life: 0.9,
        color: '#9dffb0',
      });
    }
    return;
  }
  if (state.cashPile > 0 && w.cashCarry < w.capacity) {
    w.tx = cashX;
    w.ty = cashY;
    const near =
      inRect(w.x, w.y, CASH_PAD, 6) || dist(w.x, w.y, cashX, cashY) <= CASH_PICKUP_RADIUS;
    if (!near || w.wait > 0) return;
    const room = w.capacity - w.cashCarry;
    const take = Math.min(state.cashPile, room, Math.max(1, Math.ceil(state.cashPile * 0.16)));
    if (take <= 0) return;
    state.cashPile -= take;
    w.cashCarry += take;
    w.wait = 0.14;
    spawnFly(state, 'cash', cashX, cashY, w.x, w.y, 0.3, 20);
    return;
  }
  w.tx = 948;
  w.ty = 548;
  void dt;
}

const MACHINE_TRANSIT_SPEED = 230;

export function updateMachines(state: GameState, dt: number): void {
  const fields = state.fields.filter((f) => f.unlocked);
  if (!fields.length) return;
  for (const m of state.machines) {
    if (m.needService) continue;
    m.workTime += dt;
    const serviceEvery = m.kind === 'puimuri' ? 16 : m.kind === 'kylvokone' ? 22 : 20;
    if (m.workTime >= serviceEvery) {
      m.needService = true;
      m.serviceProgress = 0;
      state.floaters.push({
        x: m.x,
        y: m.y - 26,
        text: m.kind === 'puimuri' ? 'Huolto!' : 'Tankkaus!',
        life: 1.2,
        color: '#ffe08a',
      });
      continue;
    }
    const speed = (m.kind === 'puimuri' ? 0.35 : m.kind === 'kuljetusauto' ? 0.42 : 0.25) * (1 + (m.level - 1) * 0.12);
    if (!m.transit) m.t = Math.max(0, m.t + dt * speed);
    const fieldIndex = Math.floor(m.t) % fields.length;
    const lap = `${Math.floor(m.t)}:${fields[fieldIndex].id}`;
    const { rect } = fields[fieldIndex];
    if (m.fieldId !== lap) {
      m.fieldId = lap;
      m.reverse = m.x > rect.x + rect.w / 2;
      m.transit = true;
    }
    const field = fields[fieldIndex];
    const u = m.reverse ? 1 - (m.t % 1) : m.t % 1;
    const goalX = rect.x + 20 + u * (rect.w - 40);
    const goalY = rect.y + rect.h / 2 + Math.sin(m.t * Math.PI * 2) * (rect.h * 0.28);
    const dx = goalX - m.x;
    const dy = goalY - m.y;
    const gap = Math.hypot(dx, dy);
    const step = m.transit ? Math.min(gap, MACHINE_TRANSIT_SPEED * dt) : gap;
    if (step > 0.01) {
      m.angle = Math.atan2(dy, dx);
      m.x += (dx / gap) * step;
      m.y += (dy / gap) * step;
    }
    if (gap - step < 0.5) m.transit = false;
    m.harvestCd -= dt;
    if (m.kind === 'kylvokone') {
      if (m.harvestCd <= 0) {
        m.harvestCd = 0.12;
        for (const stalk of field.stalks) {
          if (stalk.growth < 1 && dist(m.x, m.y, stalk.x, stalk.y) < 46) {
            const previous = stalk.growth;
            stalk.growth = Math.min(1, stalk.growth + 0.08);
            noteStalkGrowth(stalk, previous);
          }
        }
      }
      continue;
    }
    const radius =
      (m.kind === 'puimuri' ? 58 : m.kind === 'kuljetusauto' ? 34 : 40) + Math.max(0, m.level - 1) * 4;
    if (m.harvestCd <= 0) {
      m.harvestCd = m.kind === 'puimuri' ? 0.05 : 0.09;
      harvestWithMachine(state, m, fields, radius);
    }
  }
}

function harvestWithMachine(
  state: GameState,
  m: Machine,
  fields: GameState['fields'],
  radius: number,
): void {
  for (const f of fields) {
    for (const stalk of f.stalks) {
      if (stalk.growth >= 1 && dist(m.x, m.y, stalk.x, stalk.y) < radius) {
        const golden = Boolean(stalk.golden);
        stalk.growth = 0;
        stalk.golden = false;
        const base = Math.max(1, Math.round(itemValue(state, f.crop) * 0.6));
        addCashToPile(state, golden ? Math.max(base * 5, goldenCashBonus(state, f.crop)) : base);
        noteCropHarvest(state, f.crop);
        burst(state, stalk.x, stalk.y, golden ? '#ffd24a' : CROPS[f.crop].head, golden ? 8 : 3);
        if (golden) {
          state.floaters.push({ x: stalk.x, y: stalk.y - 18, text: '+5×!', life: 0.9, color: '#ffd24a' });
        }
      }
    }
  }
}
