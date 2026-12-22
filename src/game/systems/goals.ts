import { LICENSE_INFO, LICENSE_ORDER, UPGRADE_INFO, licenseCost, upgradeCost } from '../config';
import type { GameState } from '../state';
import type { NextGoal, UpgradeId } from '../types';
import { nextPad } from './progression';
import { spendableCash } from './treasury';

export function nextGoal(state: GameState): NextGoal | null {
  if (state.cashPile >= 18) {
    return { label: 'Hae rahat Raha-alueelta', x: 950, y: 574 };
  }
  if (state.carriedCash > 0) {
    return { label: 'Vie rahat Tilitoimistoon', x: 1338, y: 420 };
  }
  const pad = nextPad(state);
  if (pad) {
    return { label: `${pad.label} · ${Math.ceil(pad.remaining)} €`, x: pad.x, y: pad.y };
  }
  const cash = spendableCash(state);
  const ids: UpgradeId[] = ['harvest', 'capacity', 'speed', 'workerSpeed'];
  for (const id of ids) {
    const level = state.save.upgrades[id];
    if (level >= UPGRADE_INFO[id].max) continue;
    const cost = upgradeCost(id, level);
    return { label: `${UPGRADE_INFO[id].name} · ${cost} €`, x: 774, y: 430 };
  }
  for (const id of LICENSE_ORDER) {
    const owned = state.licenses[id];
    if (!LICENSE_INFO[id].repeatable && owned > 0) continue;
    if (id === 'imperiumi' && state.licenses.jakelu <= 0) continue;
    const cost = licenseCost(id, state.licenses);
    if (id !== 'lahiruoka' && cash < cost * 0.15 && state.coins < cost) {
      return { label: `${LICENSE_INFO[id].name} · ${cost} €`, x: 1338, y: 500 };
    }
    return { label: `${LICENSE_INFO[id].name} · ${cost} €`, x: 1338, y: 500 };
  }
  if (state.exportDock.unlocked && state.exportDock.needs.length) {
    return { label: 'Täytä vientisopimus', x: 2250, y: 1056 };
  }
  return { label: 'Kasvata tilaa ja myy satoa', x: 950, y: 448 };
}
