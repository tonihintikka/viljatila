import {
  CASH_PAD,
  EXPORT_IN,
  ITEMS,
  LOADING_BAY,
  MACHINE_SERVICE_SECONDS,
  OFFICE_DROP,
  RUSH_ORDER_AMOUNT,
  RUSH_ORDER_SECONDS,
  WORKER_SHIFT_SECONDS,
  WORKER_TIRED_CYCLES,
} from '../config';
import { exportLabel } from './exporting';
import { foremanOnBreak } from './foreman';
import { dist } from '../math';
import type { GameState } from '../state';
import type { DutyMarker, ItemId, Worker } from '../types';
import { addCashToPile, cashPileFull, cashPileNearlyFull, cashPileRatio } from './treasury';
import { burst, spawnFly } from './fx';
import { spawnBuyer } from './market';
import { farmLevel } from './progression';
import { noteContractRush } from './sessionContracts';
import { noteRushCompleted, noteRushFailed, rushHudLabel } from './vipEvents';

const WAKE_RADIUS = 46;
const SERVICE_RADIUS = 54;

export function emptyRush(): GameState['rush'] {
  return {
    active: false,
    item: 'vehna',
    needed: RUSH_ORDER_AMOUNT,
    delivered: 0,
    remaining: 0,
    duration: RUSH_ORDER_SECONDS,
    bonus: 0,
    x: LOADING_BAY.x,
    y: LOADING_BAY.y,
  };
}

export function noteWorkerCycle(worker: Worker): void {
  if (worker.tired) return;
  worker.workCycles += 1;
  if (worker.workCycles >= WORKER_TIRED_CYCLES) tire(worker);
}

export function tickShift(worker: Worker, dt: number): void {
  if (worker.tired) return;
  worker.shift += dt;
  if (worker.shift >= WORKER_SHIFT_SECONDS) tire(worker);
}

function tire(worker: Worker): void {
  worker.tired = true;
  worker.workCycles = 0;
  worker.shift = 0;
}

export function noteSale(state: GameState, item: ItemId): void {
  if (!state.rush.active) return;
  if (item !== state.rush.item) return;
  state.rush.delivered += 1;
}

export function updateDuties(state: GameState, dt: number): void {
  updateTiredWorkers(state);
  updateForemanBreak(state);
  updateMachineService(state, dt);
  updateRushOrder(state, dt);
  refreshDutyMarkers(state);
}

function updateTiredWorkers(state: GameState): void {
  for (const worker of state.workers) {
    if (!worker.tired) continue;
    if (dist(state.player.x, state.player.y, worker.x, worker.y) > WAKE_RADIUS) continue;
    worker.tired = false;
    worker.boost = 3.2;
    worker.wait = 0.2;
    burst(state, worker.x, worker.y - 10, '#ffe08a', 10);
    state.floaters.push({ x: worker.x, y: worker.y - 34, text: '☕ Jaksaa taas!', life: 1.1, color: '#fff6dc' });
    state.audio.coin();
  }
}

function updateForemanBreak(state: GameState): void {
  const foreman = state.foreman;
  if (!foreman.hired || !foremanOnBreak(foreman)) return;
  if (dist(state.player.x, state.player.y, foreman.x, foreman.y) > WAKE_RADIUS) return;
  foreman.shift = 0;
  burst(state, foreman.x, foreman.y - 10, '#ffe08a', 12);
  state.floaters.push({ x: foreman.x, y: foreman.y - 34, text: '☕ Takaisin töihin!', life: 1.2, color: '#fff6dc' });
  state.audio.coin();
}

function updateMachineService(state: GameState, dt: number): void {
  for (const machine of state.machines) {
    if (!machine.needService) {
      machine.serviceProgress = 0;
      continue;
    }
    const near = dist(state.player.x, state.player.y, machine.x, machine.y) <= SERVICE_RADIUS;
    if (!near) {
      machine.serviceProgress = Math.max(0, machine.serviceProgress - dt * 0.7);
      continue;
    }
    machine.serviceProgress = Math.min(1, machine.serviceProgress + dt / MACHINE_SERVICE_SECONDS);
    if (machine.serviceProgress < 1) continue;
    machine.needService = false;
    machine.serviceProgress = 0;
    machine.workTime = 0;
    burst(state, machine.x, machine.y, '#f0c43a', 12);
    state.floaters.push({ x: machine.x, y: machine.y - 28, text: 'Huollettu!', life: 1, color: '#fff6dc' });
    state.audio.unlock();
  }
}

function rushReady(state: GameState): boolean {
  return state.save.tutorialDone || farmLevel(state) >= 2 || state.cashPile > 0 || state.carriedCash > 0 || state.coins > 0;
}

function updateRushOrder(state: GameState, dt: number): void {
  state.rushCd -= dt;
  if (state.rush.active) {
    state.rush.remaining -= dt;
    if (state.rush.delivered >= state.rush.needed) {
      completeRush(state);
      return;
    }
    if (state.rush.remaining <= 0) {
      failRush(state);
    }
    return;
  }
  if (!rushReady(state) || state.rushCd > 0) return;
  startRush(state);
}

function startRush(state: GameState): void {
  const item: ItemId = state.oilPress.unlocked
    ? 'oljy'
    : state.bakery.unlocked
      ? 'leipa'
      : state.mill.unlocked
        ? 'jauho'
        : 'vehna';
  const needed = state.oilPress.unlocked ? 4 : state.bakery.unlocked ? 6 : state.mill.unlocked ? 8 : RUSH_ORDER_AMOUNT;
  const unit = ITEMS[item].value;
  state.rush = {
    active: true,
    item,
    needed,
    delivered: 0,
    remaining: RUSH_ORDER_SECONDS,
    duration: RUSH_ORDER_SECONDS,
    bonus: Math.max(24, needed * unit * 2),
    x: LOADING_BAY.x,
    y: LOADING_BAY.y,
  };
  spawnBuyer(state, 'asiakas', true);
  state.floaters.push({
    x: LOADING_BAY.x,
    y: LOADING_BAY.y - 30,
    text: 'Kiiretilaus!',
    life: 1.4,
    color: '#ffe08a',
  });
  state.audio.unlock();
}

function completeRush(state: GameState): void {
  const bonus = noteRushCompleted(state, state.rush.bonus);
  const added = addCashToPile(state, bonus);
  noteContractRush(state);
  spawnFly(
    state,
    'cash',
    state.rush.x,
    state.rush.y,
    CASH_PAD.x + CASH_PAD.w / 2,
    CASH_PAD.y + CASH_PAD.h / 2,
    0.45,
    32,
  );
  burst(state, CASH_PAD.x + CASH_PAD.w / 2, CASH_PAD.y + 16, '#2fbf5a', 16, 'coin');
  state.floaters.push({
    x: CASH_PAD.x + CASH_PAD.w / 2,
    y: CASH_PAD.y - 20,
    text: `Kiiretilaus +${added} €`,
    life: 1.4,
    color: '#9dffb0',
  });
  state.rush.active = false;
  state.rushCd = 32;
  state.audio.coin();
}

function failRush(state: GameState): void {
  noteRushFailed(state);
  state.floaters.push({
    x: state.rush.x,
    y: state.rush.y - 24,
    text: 'Kiiretilaus ehti umpeutua',
    life: 1.3,
    color: '#ffb4a8',
  });
  state.rush.active = false;
  state.rushCd = 26;
}

function refreshDutyMarkers(state: GameState): void {
  const markers: DutyMarker[] = [];
  if (cashPileRatio(state) >= 0.15) {
    markers.push({
      id: 'kassa',
      kind: 'cash',
      x: CASH_PAD.x + CASH_PAD.w / 2,
      y: CASH_PAD.y + CASH_PAD.h / 2,
      icon: cashPileNearlyFull(state) ? '!' : '€',
      label: cashPileFull(state) ? 'Kassa täynnä!' : 'Hae kassa',
    });
  }
  if (state.carriedCash > 0) {
    markers.push({
      id: 'office',
      kind: 'office',
      x: OFFICE_DROP.x + OFFICE_DROP.w / 2,
      y: OFFICE_DROP.y + OFFICE_DROP.h / 2,
      icon: '🏦',
      label: 'Vie tilitoimistoon',
    });
  }
  for (const worker of state.workers) {
    if (!worker.tired) continue;
    markers.push({
      id: `tired-${worker.id}`,
      kind: 'tired',
      x: worker.x,
      y: worker.y,
      icon: worker.tired ? '💤' : '☕',
      label: 'Väsynyt työntekijä',
    });
  }
  if (state.foreman.hired && foremanOnBreak(state.foreman)) {
    markers.push({
      id: 'foreman-break',
      kind: 'tired',
      x: state.foreman.x,
      y: state.foreman.y,
      icon: '☕',
      label: 'Työnjohtaja tauolla',
    });
  }
  for (const machine of state.machines) {
    if (!machine.needService) continue;
    markers.push({
      id: `service-${machine.kind}`,
      kind: 'service',
      x: machine.x,
      y: machine.y,
      icon: machine.kind === 'puimuri' ? '🔧' : '⛽',
      label: 'Tankkaa / huolla',
      progress: machine.serviceProgress,
    });
  }
  if (state.rush.active) {
    markers.push({
      id: 'rush',
      kind: 'rush',
      x: state.rush.x,
      y: state.rush.y,
      icon: '⏱',
      label: rushLabel(state),
      progress: state.rush.duration > 0 ? state.rush.remaining / state.rush.duration : 0,
    });
  }
  if (state.exportDock.unlocked && state.exportDock.needs.length) {
    markers.push({
      id: 'export',
      kind: 'export',
      x: EXPORT_IN.x + EXPORT_IN.w / 2,
      y: EXPORT_IN.y + EXPORT_IN.h / 2,
      icon: '★',
      label: exportLabel(state),
    });
  }
  state.duties = markers;
}

export function rushLabel(state: GameState): string {
  if (!state.rush.active) return '';
  return rushHudLabel(
    state,
    `Kiiretilaus: ${state.rush.needed} ${ITEMS[state.rush.item].name.toLowerCase()} — 2× €`,
  );
}

export function tickWorkerBoost(worker: Worker, dt: number): void {
  worker.boost = Math.max(0, worker.boost - dt);
}
