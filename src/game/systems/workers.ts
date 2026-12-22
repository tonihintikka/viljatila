import {
  BAKERY_IN,
  BAKERY_OUT,
  CROPS,
  MILL_IN,
  MILL_OUT,
  SELL_ZONE,
  workerSpeedFor,
} from '../config';
import { dist, inRect } from '../math';
import type { GameState } from '../state';
import type { Machine, Worker } from '../types';
import { noteWorkerCycle, tickWorkerBoost } from './duties';
import { itemValue, updateSell } from './economy';
import { burst } from './fx';
import { nearestRipe, updateHarvest } from './harvest';
import { moveActor } from './movement';
import { addCashToPile } from './treasury';

export function spawnWorker(state: GameState, kind: 'renki' | 'kuljettaja'): void {
  state.workers.push({
    id: state.nextWorkerId++,
    kind,
    x: 900 + state.workers.length * 12,
    y: 520,
    facing: 0,
    carry: [],
    capacity: kind === 'renki' ? 8 : 10,
    swing: 0,
    harvestCd: 0,
    tx: 900,
    ty: 560,
    wait: 0,
    tired: false,
    workCycles: 0,
    boost: 0,
  });
}

export function spawnMachine(state: GameState, kind: 'traktori' | 'puimuri'): void {
  state.machines.push({
    kind,
    x: kind === 'traktori' ? 850 : 1250,
    y: 730,
    angle: 0,
    t: kind === 'puimuri' ? 1 : 0,
    harvestCd: 0,
    needService: false,
    serviceProgress: 0,
    workTime: 0,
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
    if (w.kind === 'renki') thinkRenki(state, w);
    else thinkCarrier(state, w);
    const dx = w.tx - w.x;
    const dy = w.ty - w.y;
    const d = Math.hypot(dx, dy);
    const spd = base * (w.boost > 0 ? 1.35 : 1);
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
    if (w.wait <= 0 && state.mill.unlocked && inRect(w.x, w.y, MILL_IN, 8) && state.mill.input < 40) {
      const idx = w.carry.findIndex((c) => c === 'vehna' || c === 'ohra');
      if (idx >= 0) {
        w.carry.splice(idx, 1);
        state.mill.input += 1;
        w.wait = 0.08;
      }
    }
    if (w.wait <= 0 && state.bakery.unlocked && inRect(w.x, w.y, BAKERY_IN, 8) && state.bakery.input < 40) {
      const idx = w.carry.indexOf('jauho');
      if (idx >= 0) {
        w.carry.splice(idx, 1);
        state.bakery.input += 1;
        w.wait = 0.08;
      }
    }
  }
}

function thinkRenki(state: GameState, w: Worker): void {
  if (w.carry.length >= w.capacity || (w.carry.length > 0 && !nearestRipe(state, w.x, w.y))) {
    if (state.mill.unlocked && w.carry.some((c) => c === 'vehna' || c === 'ohra')) {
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
    if (state.bakery.unlocked && w.carry.includes('jauho')) {
      w.tx = BAKERY_IN.x + 40;
      w.ty = BAKERY_IN.y + 20;
    } else {
      w.tx = SELL_ZONE.x + SELL_ZONE.w / 2;
      w.ty = SELL_ZONE.y + SELL_ZONE.h / 2;
    }
    return;
  }
  if (state.bakery.unlocked && state.bakery.output > 0 && w.carry.length < w.capacity) {
    w.tx = BAKERY_OUT.x + 40;
    w.ty = BAKERY_OUT.y + 20;
    if (dist(w.x, w.y, w.tx, w.ty) < 24 && state.bakery.output > 0) {
      state.bakery.output -= 1;
      w.carry.push('leipa');
    }
    return;
  }
  if (state.mill.unlocked && state.mill.output > 0) {
    w.tx = MILL_OUT.x + 40;
    w.ty = MILL_OUT.y + 20;
    if (dist(w.x, w.y, w.tx, w.ty) < 24 && state.mill.output > 0 && w.carry.length < w.capacity) {
      state.mill.output -= 1;
      w.carry.push('jauho');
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

export function updateMachines(state: GameState, dt: number): void {
  const fields = state.fields.filter((f) => f.unlocked);
  if (!fields.length) return;
  for (const m of state.machines) {
    if (m.needService) continue;
    m.workTime += dt;
    if (m.workTime >= (m.kind === 'puimuri' ? 16 : 20)) {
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
    m.t = Math.max(0, m.t + dt * (m.kind === 'puimuri' ? 0.35 : 0.25));
    const fieldIndex = ((Math.floor(m.t) % fields.length) + fields.length) % fields.length;
    const field = fields[fieldIndex];
    if (!field) return;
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
        stalk.growth = 0;
        addCashToPile(state, Math.max(1, Math.round(itemValue(state, f.crop) * 0.6)));
        burst(state, stalk.x, stalk.y, CROPS[f.crop].head, 3);
      }
    }
  }
}
