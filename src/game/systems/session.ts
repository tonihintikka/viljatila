import { ITEMS, MACHINE_LOAD } from '../config';
import type { GameState } from '../state';
import type { ItemId } from '../types';
import { GOLDEN_YIELD } from './goldenCrops';
import { applyCrateCapacity } from './weatherAndCrates';

const COOLDOWNS = ['customerCd', 'vanCd', 'truckCd', 'shopCd', 'rushCd'] as const;

type Row = Record<string, unknown>;

export function serializeSession(state: GameState): unknown {
  return {
    workers: state.workers,
    machines: state.machines,
    foreman: state.foreman,
    rush: state.rush,
    vip: state.vipEvents.vip,
    vipCd: state.vipEvents.vipCd,
    weather: state.weatherFx.weather,
    crate: state.weatherFx.crate,
    boost: state.weatherFx.boost,
    combo: state.combo,
    goldenHeld: state.golden.held,
    cooldowns: Object.fromEntries(COOLDOWNS.map((key) => [key, state[key]])),
  };
}

export function restoreSession(state: GameState, session: unknown): void {
  const saved = asRow(session);
  if (!saved) return;
  restoreWorkers(state, saved.workers);
  for (const row of asRows(saved.machines)) {
    const machine = state.machines.find((m) => m.kind === row.kind);
    if (!machine) continue;
    merge(machine, row, ['x', 'y', 'angle', 't', 'needService', 'workTime']);
    if (Array.isArray(row.carry)) machine.carry = row.carry.filter(isItem).slice(0, MACHINE_LOAD[machine.kind] + GOLDEN_YIELD);
  }
  merge(state.foreman, saved.foreman, ['x', 'y', 'facing', 'patrol', 'cooldown', 'shift', 'wakes', 'services']);
  if (isItem(asRow(saved.rush)?.item)) {
    merge(state.rush, saved.rush, ['active', 'item', 'needed', 'delivered', 'remaining', 'duration', 'bonus']);
  }
  const vip = asRow(saved.vip);
  if (isItem(vip?.item) && ['arrive', 'parked', 'depart'].includes(String(vip?.phase))) {
    merge(state.vipEvents.vip, vip, ['active', 'phase', 'x', 'y', 'facing', 'fromLeft', 'item', 'remaining', 'waitCd']);
  }
  merge(state.vipEvents, saved, ['vipCd']);
  if (['none', 'sun', 'rain'].includes(String(asRow(saved.weather)?.kind))) {
    merge(state.weatherFx.weather, saved.weather, ['kind', 'remaining', 'nextIn']);
  }
  merge(state.weatherFx.crate, saved.crate, ['active', 'x', 'y', 'nextIn']);
  const boost = asRow(saved.boost);
  if ((boost?.kind === 'speed' || boost?.kind === 'capacity') && typeof boost.remaining === 'number') {
    state.weatherFx.boost = { kind: boost.kind, remaining: boost.remaining };
  }
  applyCrateCapacity(state);
  merge(state.combo, saved.combo, ['combo', 'sinceHarvest', 'feverLeft', 'feverMeter']);
  for (const [item, n] of Object.entries(asRow(saved.goldenHeld) ?? {})) {
    if (isItem(item) && typeof n === 'number' && n > 0) state.golden.held[item] = Math.floor(n);
  }
  merge(state, saved.cooldowns, [...COOLDOWNS]);
}

function restoreWorkers(state: GameState, value: unknown): void {
  const waiting = [...state.workers];
  for (const row of asRows(value)) {
    const index = waiting.findIndex((w) => w.kind === row.kind);
    if (index < 0) continue;
    const [worker] = waiting.splice(index, 1);
    merge(worker, row, ['x', 'y', 'facing', 'tx', 'ty', 'tired', 'workCycles', 'shift', 'boost', 'cashCarry']);
    if (Array.isArray(row.carry)) worker.carry = row.carry.filter(isItem).slice(0, worker.capacity + GOLDEN_YIELD);
    if (typeof row.dropAt === 'string') worker.dropAt = row.dropAt;
  }
}

function merge<T extends object>(target: T, value: unknown, keys: (keyof T & string)[]): void {
  const row = asRow(value);
  if (!row) return;
  for (const key of keys) {
    const next = row[key];
    if (typeof next !== typeof target[key]) continue;
    if (typeof next === 'number' && !Number.isFinite(next)) continue;
    target[key] = next as T[typeof key];
  }
}

function asRow(value: unknown): Row | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Row) : undefined;
}

function asRows(value: unknown): Row[] {
  return Array.isArray(value) ? value.map(asRow).filter((row): row is Row => Boolean(row)) : [];
}

function isItem(value: unknown): value is ItemId {
  return typeof value === 'string' && value in ITEMS;
}
