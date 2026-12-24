import { CASH_PAD, LICENSE_INFO, LICENSE_ORDER, MARKET_STALL, SELL_ZONE, UPGRADE_INFO, licenseCost, upgradeCost } from '../config';
import type { GameState } from '../state';
import type { WishStep } from './demand';
import type { NextGoal, UnlockPad, UpgradeId } from '../types';
import { ASKS_TO_OPEN, DEMAND_SPOT, PARTITIVE, padDemand, pendingDemand, wishStep } from './demand';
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
  kind: 'cash' | 'office' | 'pad' | 'upgrade' | 'license' | 'other' | 'harvest' | 'sell';
}

export function trackGoal(state: GameState): GoalProgress {
  const wanted = nextPad(state);
  const opensDemand = wanted && (padDemand(wanted) || !wanted.requires.length);
  if (wanted && opensDemand && wanted.remaining <= spendableCash(state)) return padProgress(state, wanted);
  if (state.cashPile >= 18) {
    const missing = Math.floor(state.cashPile);
    return {
      name: 'Raha-alue',
      label: `Hae rahat · ${missing} €`,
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
      label: `Vie rahat tilitoimistoon · ${Math.floor(state.carriedCash)} €`,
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
  const wish = wishStep(state);
  if (wish?.deliver) return wishProgress(state, wish);
  if (state.player.carry.length > 0) {
    const fill = Math.round((state.player.carry.length / Math.max(1, state.player.capacity)) * 100);
    return {
      name: 'Myyntikoju',
      label: state.player.carry.length >= state.player.capacity ? 'Vie sato myyntikojulle · reppu täynnä' : 'Vie sato myyntikojulle',
      percent: fill,
      missing: 0,
      ready: state.player.carry.length >= state.player.capacity,
      nearReady: fill >= 80,
      x: SELL_ZONE.x + SELL_ZONE.w / 2,
      y: SELL_ZONE.y + SELL_ZONE.h / 2,
      padId: null,
      kind: 'sell',
    };
  }
  const affordable = nextPad(state);
  if (affordable && affordable.remaining <= spendableCash(state)) return padProgress(state, affordable);
  if (wish) return wishProgress(state, wish);
  const ripe = nearestRipeField(state);
  if (ripe) {
    return {
      name: 'Pelto',
      label: 'Niitä kypsä vilja',
      percent: Math.round((state.player.carry.length / Math.max(1, state.player.capacity)) * 100),
      missing: 0,
      ready: false,
      nearReady: false,
      x: ripe.x,
      y: ripe.y,
      padId: null,
      kind: 'harvest',
    };
  }
  if (state.marketStock.length > 0) {
    return {
      name: 'Myyntikoju',
      label: 'Odota ostajia kojulla',
      percent: Math.min(100, Math.round((state.marketStock.length / 12) * 100)),
      missing: 0,
      ready: false,
      nearReady: false,
      x: MARKET_STALL.x,
      y: MARKET_STALL.y,
      padId: null,
      kind: 'sell',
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
      label: missing <= 0 ? `Osta päivitys · ${UPGRADE_INFO[id].name}` : formatGoal(UPGRADE_INFO[id].name, percent, missing),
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

function wishProgress(state: GameState, wish: WishStep): GoalProgress {
  return {
    name: 'Asiakas',
    label: wish.label,
    percent: Math.round((state.player.carry.length / Math.max(1, state.player.capacity)) * 100),
    missing: 0,
    ready: false,
    nearReady: false,
    x: wish.x,
    y: wish.y,
    padId: null,
    kind: 'harvest',
  };
}

export function unlockGoal(state: GameState): GoalProgress | null {
  const pending = pendingDemand(state);
  if (pending) {
    return {
      name: 'Kysyntä',
      label: `Asiakkaat kyselevät ${PARTITIVE[pending.item]} · ${pending.asked}/${ASKS_TO_OPEN}`,
      percent: Math.round((pending.asked / ASKS_TO_OPEN) * 100),
      missing: 0,
      ready: false,
      nearReady: false,
      x: DEMAND_SPOT.x,
      y: DEMAND_SPOT.y,
      padId: null,
      kind: 'other',
    };
  }
  const pad = nextPad(state);
  if (!pad) return null;
  const goal = padProgress(state, pad);
  const cost = currentPadCost(pad);
  const item = padDemand(pad);
  const reason = item ? ` – kysytään ${PARTITIVE[item]}` : '';
  const label = goal.ready ? `Avaa ${pad.label}${reason}` : `${pad.label}${reason} · ${cost - goal.missing}/${cost} €`;
  return { ...goal, label };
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

function nearestRipeField(state: GameState): { x: number; y: number } | null {
  let best: { x: number; y: number } | null = null;
  let bestD = Infinity;
  for (const field of state.fields) {
    if (!field.unlocked) continue;
    for (const stalk of field.stalks) {
      if (stalk.growth < 1) continue;
      const d = Math.hypot(stalk.x - state.player.x, stalk.y - state.player.y);
      if (d < bestD) {
        bestD = d;
        best = { x: stalk.x, y: stalk.y };
      }
    }
  }
  return best;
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
