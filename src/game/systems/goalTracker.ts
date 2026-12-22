import { CASH_PAD, LICENSE_INFO, LICENSE_ORDER, UPGRADE_INFO, licenseCost, upgradeCost } from '../config';
import type { GameState } from '../state';
import type { NextGoal, UnlockPad, UpgradeId } from '../types';
import { currentPadCost, nextPad, padActive } from './progression';
import { spendableCash } from './treasury';

export interface GoalProgress {
  name: string;
  label: string;
  percent: number;
  missing: number;
  ready: boolean;
  nearReady: boolean;
  x: number;
  y: number;
  padId: string | null;
  kind: 'cash' | 'office' | 'pad' | 'upgrade' | 'license' | 'other';
}

export function trackGoal(state: GameState): GoalProgress {
  if (state.cashPile >= 18) {
    const missing = Math.floor(state.cashPile);
    return {
      name: 'Raha-alue',
      label: `Raha-alue · ${missing} € odottaa`,
      percent: 100,
      missing: 0,
      ready: true,
      nearReady: true,
      x: CASH_PAD.x + CASH_PAD.w / 2,
      y: CASH_PAD.y + CASH_PAD.h / 2,
      padId: null,
      kind: 'cash',
    };
  }
  if (state.carriedCash > 0) {
    return {
      name: 'Tilitoimisto',
      label: `Tilitoimisto · vie ${Math.floor(state.carriedCash)} €`,
      percent: 100,
      missing: 0,
      ready: true,
      nearReady: true,
      x: 1338,
      y: 420,
      padId: null,
      kind: 'office',
    };
  }
  const pad = closestUnlockPad(state) ?? nextPad(state);
  if (pad) return padProgress(state, pad);
  const cash = spendableCash(state);
  const ids: UpgradeId[] = ['harvest', 'capacity', 'speed', 'workerSpeed'];
  for (const id of ids) {
    const level = state.save.upgrades[id];
    if (level >= UPGRADE_INFO[id].max) continue;
    const cost = upgradeCost(id, level);
    const missing = Math.max(0, cost - cash);
    const percent = Math.max(0, Math.min(100, Math.round((cash / Math.max(1, cost)) * 100)));
    return {
      name: UPGRADE_INFO[id].name,
      label: formatGoal(UPGRADE_INFO[id].name, percent, missing),
      percent,
      missing,
      ready: missing <= 0,
      nearReady: percent >= 80,
      x: 774,
      y: 430,
      padId: null,
      kind: 'upgrade',
    };
  }
  for (const id of LICENSE_ORDER) {
    const owned = state.licenses[id];
    if (!LICENSE_INFO[id].repeatable && owned > 0) continue;
    if (id === 'imperiumi' && state.licenses.jakelu <= 0) continue;
    const cost = licenseCost(id, state.licenses);
    const missing = Math.max(0, cost - cash);
    const percent = Math.max(0, Math.min(100, Math.round((cash / Math.max(1, cost)) * 100)));
    return {
      name: LICENSE_INFO[id].name,
      label: formatGoal(LICENSE_INFO[id].name, percent, missing),
      percent,
      missing,
      ready: missing <= 0,
      nearReady: percent >= 80,
      x: 1338,
      y: 500,
      padId: null,
      kind: 'license',
    };
  }
  if (state.exportDock.unlocked && state.exportDock.needs.length) {
    return {
      name: 'Vientisopimus',
      label: 'Vientisopimus · täytä kuorma',
      percent: 40,
      missing: 0,
      ready: false,
      nearReady: false,
      x: 2250,
      y: 1056,
      padId: null,
      kind: 'other',
    };
  }
  return {
    name: 'Tila',
    label: 'Kasvata tilaa ja myy satoa',
    percent: 0,
    missing: 0,
    ready: false,
    nearReady: false,
    x: 950,
    y: 448,
    padId: null,
    kind: 'other',
  };
}

export function nextGoal(state: GameState): NextGoal {
  const goal = trackGoal(state);
  return { label: goal.label, x: goal.x, y: goal.y };
}

export function ghostPad(state: GameState): UnlockPad | null {
  const goal = trackGoal(state);
  if (!goal.padId) return nextPad(state);
  return state.pads.find((pad) => pad.id === goal.padId) ?? nextPad(state);
}

function closestUnlockPad(state: GameState): UnlockPad | null {
  const open = state.pads.filter((pad) => padActive(state, pad));
  if (!open.length) return null;
  const cash = spendableCash(state) + state.cashPile;
  const affordable = open.filter((pad) => pad.remaining <= cash + 8);
  const pool = affordable.length ? affordable : open;
  pool.sort((a, b) => {
    const da = Math.hypot(a.x - state.player.x, a.y - state.player.y);
    const db = Math.hypot(b.x - state.player.x, b.y - state.player.y);
    if (Math.abs(a.remaining - b.remaining) > 12) return a.remaining - b.remaining;
    return da - db;
  });
  return pool[0] ?? null;
}

function padProgress(state: GameState, pad: UnlockPad): GoalProgress {
  const cost = Math.max(1, currentPadCost(pad));
  const paid = Math.max(0, cost - pad.remaining);
  const wallet = spendableCash(state);
  const toward = Math.min(cost, paid + wallet);
  const percent = Math.max(0, Math.min(100, Math.round((toward / cost) * 100)));
  const missing = Math.max(0, Math.ceil(pad.remaining - wallet));
  return {
    name: pad.label,
    label: formatGoal(pad.label, percent, missing),
    percent,
    missing,
    ready: missing <= 0,
    nearReady: percent >= 80,
    x: pad.x,
    y: pad.y,
    padId: pad.id,
    kind: 'pad',
  };
}

function formatGoal(name: string, percent: number, missing: number): string {
  if (missing <= 0) return `${name} · ${percent} % · valmis avattavaksi`;
  return `${name} · ${percent} % (puuttuu ${missing} €)`;
}
