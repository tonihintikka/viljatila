import {
  BAKERY_IN,
  BAKERY_OUT,
  BREW_IN,
  BREW_OUT,
  CASH_PAD,
  CASH_PICKUP_RADIUS,
  CROPS,
  MACHINE_LOAD,
  MILL_IN,
  MILL_OUT,
  OFFICE_DROP,
  OIL_IN,
  OIL_OUT,
  SELL_ZONE,
  SHOP_IN,
  processorCap,
  workerSpeedFor,
} from '../config';
import { dist, inRect } from '../math';
import type { GameState } from '../state';
import type { Field, ItemId, Machine, MachineKind, Processor, Stalk, Worker, WorkerKind } from '../types';
import { noteWorkerCycle, tickShift, tickWorkerBoost } from './duties';
import { shopStockCount, updateSell } from './economy';
import { burst, spawnFly } from './fx';
import { noteCropHarvest } from './achievements';
import { harvestGoldenIfNeeded, noteStalkGrowth } from './goldenCrops';
import { nearestRipe, updateHarvest } from './harvest';
import { moveActor } from './movement';
import { cashCourierCapacity } from './progression';
import { cashPileCap } from './treasury';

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
    shift: 0,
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
    carry: [],
  });
}

export function updateWorkers(state: GameState, dt: number): void {
  const base = workerSpeedFor(state.save.upgrades.workerSpeed);
  for (const w of state.workers) {
    w.swing = Math.max(0, w.swing - dt * 4);
    w.harvestCd = Math.max(0, w.harvestCd - dt);
    w.wait = Math.max(0, w.wait - dt);
    tickWorkerBoost(w, dt);
    if (w.kind !== 'myyja') tickShift(w, dt);
    if (w.tired) continue;
    if (w.kind === 'kassalahetti') {
      w.capacity = cashCourierCapacity(state);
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
    if (w.wait <= 0 && unloadOne(state, w, dt)) {
      w.wait = 0.08;
      if (!w.carry.length) noteWorkerCycle(w);
    }
  }
}

interface DropSite {
  id: string;
  rect: typeof MILL_IN;
  open: boolean;
  stored: number;
  cap: number;
  accepts: ItemId[];
  add: (item: ItemId) => void;
}

function dropSites(state: GameState): DropSite[] {
  const station = (id: string, proc: Processor, rect: typeof MILL_IN, accepts: ItemId[]): DropSite => ({
    id,
    rect,
    open: proc.unlocked,
    stored: proc.input,
    cap: processorCap(proc.level),
    accepts,
    add: () => {
      proc.input += 1;
    },
  });
  return [
    {
      id: 'shop',
      rect: SHOP_IN,
      open: state.shop.unlocked,
      stored: shopStockCount(state),
      cap: processorCap(state.shop.level) + 8,
      accepts: ['leipa', 'oljy', 'tilajuoma', 'mansikka'],
      add: (item) => {
        state.shop.stock[item] = (state.shop.stock[item] ?? 0) + 1;
      },
    },
    station('oil', state.oilPress, OIL_IN, ['rypsi', 'auringonkukka']),
    station('bakery', state.bakery, BAKERY_IN, ['jauho']),
    station('brewery', state.brewery, BREW_IN, ['ohra']),
    station('mill', state.mill, MILL_IN, ['vehna', 'ohra']),
  ];
}

type Hauler = Pick<Worker, 'x' | 'y' | 'carry' | 'dropAt'>;

function dropRect(state: GameState, load: Hauler): typeof MILL_IN {
  const usable = dropSites(state).filter((site) => site.open && load.carry.some((item) => site.accepts.includes(item)));
  let site = usable.find((row) => row.id === load.dropAt);
  if (!site && load.dropAt !== 'market') {
    site = usable.find((row) => row.stored + load.carry.length <= row.cap);
    load.dropAt = site?.id ?? 'market';
  }
  return site?.rect ?? SELL_ZONE;
}

function deliverLoad(state: GameState, w: Worker): void {
  const rect = dropRect(state, w);
  w.tx = rect.x + rect.w / 2;
  w.ty = rect.y + rect.h / 2;
}

function unloadOne(state: GameState, load: Hauler, dt: number): boolean {
  if (!load.dropAt || !load.carry.length) return false;
  const before = load.carry.length;
  if (load.dropAt === 'market') {
    updateSell(state, load, dt, false);
  } else {
    const site = dropSites(state).find((row) => row.id === load.dropAt);
    const idx = site ? load.carry.findIndex((item) => site.accepts.includes(item)) : -1;
    if (!site || idx < 0) {
      load.dropAt = undefined;
      return false;
    }
    if (!inRect(load.x, load.y, site.rect, 8)) return false;
    if (site.stored >= site.cap) {
      load.dropAt = 'market';
      return false;
    }
    const [item] = load.carry.splice(idx, 1);
    site.add(item);
    spawnFly(state, 'item', load.x, load.y, site.rect.x + site.rect.w / 2, site.rect.y, 0.28, 16, item);
  }
  if (load.carry.length === before) return false;
  if (!load.carry.length) load.dropAt = undefined;
  return true;
}

function pickStalk(state: GameState, w: Worker): Stalk | null {
  const others = state.workers.filter((o) => o !== w && !o.tired && !o.dropAt && (o.kind === 'renki' || o.kind === 'kuljettaja'));
  const free = (stalk: Stalk) => others.every((o) => dist(o.tx, o.ty, stalk.x, stalk.y) > 40);
  return nearestRipe(state, w.x, w.y, free) ?? nearestRipe(state, w.x, w.y);
}

function thinkRenki(state: GameState, w: Worker): void {
  const ripe = w.dropAt || w.carry.length >= w.capacity ? null : pickStalk(state, w);
  if (ripe) {
    w.tx = ripe.x;
    w.ty = ripe.y;
  } else if (w.carry.length > 0) {
    deliverLoad(state, w);
  } else {
    w.tx = SELL_ZONE.x + 40;
    w.ty = SELL_ZONE.y + 40;
  }
}

function thinkCarrier(state: GameState, w: Worker): void {
  if (w.dropAt || w.carry.length >= w.capacity) {
    deliverLoad(state, w);
    return;
  }
  const pickups: { proc: Processor; rect: typeof MILL_OUT; item: ItemId }[] = [
    { proc: state.oilPress, rect: OIL_OUT, item: 'oljy' },
    { proc: state.brewery, rect: BREW_OUT, item: 'tilajuoma' },
    { proc: state.bakery, rect: BAKERY_OUT, item: 'leipa' },
    { proc: state.mill, rect: MILL_OUT, item: 'jauho' },
  ];
  const holding = w.carry[0];
  const ready = pickups.filter((row) => row.proc.unlocked && row.proc.output > 0 && (!holding || row.item === holding));
  const pick = ready.sort((a, b) => b.proc.output - a.proc.output)[0];
  if (pick) {
    w.tx = pick.rect.x + 40;
    w.ty = pick.rect.y + 20;
    if (dist(w.x, w.y, w.tx, w.ty) < 24 && w.wait <= 0) {
      pick.proc.output -= 1;
      w.carry.push(pick.item);
      w.wait = 0.08;
      spawnFly(state, 'item', w.tx, w.ty, w.x, w.y, 0.24, 14, pick.item);
    }
    return;
  }
  if (holding && pickups.some((row) => row.item === holding)) {
    deliverLoad(state, w);
    return;
  }
  const ripe = pickStalk(state, w);
  if (ripe) {
    w.tx = ripe.x;
    w.ty = ripe.y;
    updateHarvest(state, w, 0, 28, 0.28);
  } else if (holding) {
    deliverLoad(state, w);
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
  if (state.cashPile > 0 && (w.cashCarry > 0 || state.cashPile >= Math.min(w.capacity, cashPileCap(state) * 0.15))) {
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

const MACHINE_TRANSIT_SPEED = 150;
const HAUL_ROAD_Y = 500;

function haulRoute(fromField: { x: number; y: number }, to: { x: number; y: number }): { x: number; y: number }[] {
  const lane = fromField.x < 560 ? 570 : 1066;
  const last = to.x > 1600 && to.y > 540 ? 1690 : to.x;
  return [{ x: lane, y: fromField.y }, { x: lane, y: HAUL_ROAD_Y }, { x: last, y: HAUL_ROAD_Y }, { x: last, y: to.y }, to];
}

function fieldCenter(field: Field): { x: number; y: number } {
  return { x: field.rect.x + field.rect.w / 2, y: field.rect.y + field.rect.h / 2 };
}

function machineDrop(state: GameState, m: Machine): { x: number; y: number } {
  const rect = dropRect(state, m);
  return { x: rect.x + rect.w / 2, y: rect.y + rect.h + 4 };
}

function haul(state: GameState, m: Machine, field: Field, dt: number): boolean {
  if (!m.route && !m.dropAt) {
    if (m.carry.length < MACHINE_LOAD[m.kind]) return false;
    m.route = haulRoute(m, machineDrop(state, m));
  }
  const next = m.route?.[0];
  if (next) {
    const gap = dist(m.x, m.y, next.x, next.y);
    const step = Math.min(gap, MACHINE_TRANSIT_SPEED * dt);
    if (gap > 0.5) {
      m.angle = Math.atan2(next.y - m.y, next.x - m.x);
      m.x += ((next.x - m.x) / gap) * step;
      m.y += ((next.y - m.y) / gap) * step;
    }
    if (gap - step < 0.5) m.route?.shift();
    return true;
  }
  m.route = undefined;
  if (!m.dropAt) {
    m.transit = true;
    return false;
  }
  m.harvestCd -= dt;
  if (m.harvestCd > 0) return true;
  m.harvestCd = 0.1;
  const from = m.dropAt;
  unloadOne(state, m, dt);
  if (!m.carry.length) {
    m.route = haulRoute(fieldCenter(field), m).reverse().slice(1);
  } else if (m.dropAt !== from) {
    const to = machineDrop(state, m);
    m.route = [{ x: m.x, y: HAUL_ROAD_Y }, { x: to.x, y: HAUL_ROAD_Y }, to];
  }
  return true;
}

export function updateMachines(state: GameState, dt: number): void {
  const fields = state.fields.filter((f) => f.unlocked);
  if (!fields.length) return;
  for (const m of state.machines) {
    if (m.needService) continue;
    m.workTime += dt;
    const serviceEvery = m.kind === 'puimuri' ? 45 : 60;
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
    if (haul(state, m, fields[Math.floor(m.t) % fields.length], dt)) continue;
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
      if (m.carry.length >= MACHINE_LOAD[m.kind]) return;
      if (stalk.growth >= 1 && dist(m.x, m.y, stalk.x, stalk.y) < radius) {
        stalk.growth = 0;
        m.carry.push(f.crop);
        harvestGoldenIfNeeded(state, f.crop, stalk, m.carry, false);
        noteCropHarvest(state, f.crop);
        burst(state, stalk.x, stalk.y, CROPS[f.crop].head, 3);
      }
    }
  }
}
