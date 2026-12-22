import { CASH_PAD, EXPORT_BAY, ITEMS } from '../config';
import type { GameState } from '../state';
import type { ExportNeed, ItemId } from '../types';
import { noteExportComplete } from './achievements';
import { saleMultiplier } from './economy';
import { burst, spawnFly } from './fx';
import { spawnBuyer } from './market';
import { addCashToPile } from './treasury';

function contractNeeds(state: GameState): ExportNeed[] {
  const bump = Math.max(0, state.exportDock.level - 1);
  const pool: { item: ItemId; base: number }[] = [];
  if (state.bakery.unlocked) pool.push({ item: 'leipa', base: 8 });
  if (state.oilPress.unlocked) pool.push({ item: 'oljy', base: 6 });
  if (state.brewery.unlocked) pool.push({ item: 'tilajuoma', base: 5 });
  if (!pool.length) pool.push({ item: 'vehna', base: 12 });
  return pool.map((row) => ({ item: row.item, needed: row.base + bump * 2, delivered: 0 }));
}

export function updateExport(state: GameState, dt: number): void {
  if (!state.exportDock.unlocked) return;
  state.exportDock.cooldown = Math.max(0, state.exportDock.cooldown - dt);
  if (!state.exportDock.needs.length && state.exportDock.cooldown <= 0 && state.licenses.vienti > 0) {
    state.exportDock.needs = contractNeeds(state);
    state.exportDock.ready = false;
    state.floaters.push({
      x: EXPORT_BAY.x,
      y: EXPORT_BAY.y - 20,
      text: 'Uusi vientisopimus!',
      life: 1.4,
      color: '#ffe08a',
    });
  }
  if (!state.exportDock.ready) return;
  const truckBusy = state.buyers.some((b) => b.exportJob);
  if (!truckBusy) spawnBuyer(state, 'vientirekka', false, true);
}

export function completeExport(state: GameState): void {
  if (!state.exportDock.ready) return;
  let payout = 0;
  for (const need of state.exportDock.needs) {
    payout += need.needed * ITEMS[need.item].value;
  }
  const license = (state.licenses.vienti ? 1.15 : 1) * (state.licenses.jakelu ? 1.22 : 1);
  payout = Math.round(payout * 2.4 * saleMultiplier(state) * license * (1 + (state.exportDock.level - 1) * 0.1));
  addCashToPile(state, payout);
  noteExportComplete(state);
  state.stars += 1;
  spawnFly(state, 'cash', EXPORT_BAY.x, EXPORT_BAY.y, CASH_PAD.x + CASH_PAD.w / 2, CASH_PAD.y + CASH_PAD.h / 2, 0.5, 34);
  burst(state, CASH_PAD.x + CASH_PAD.w / 2, CASH_PAD.y + 16, '#2fbf5a', 18, 'coin');
  state.floaters.push({
    x: EXPORT_BAY.x,
    y: EXPORT_BAY.y - 28,
    text: `Vienti +${payout} € · ★`,
    life: 1.6,
    color: '#9dffb0',
  });
  state.exportDock.needs = [];
  state.exportDock.ready = false;
  state.exportDock.cooldown = 18;
  state.audio.coin();
}

export function exportLabel(state: GameState): string {
  if (!state.exportDock.unlocked) return '';
  if (state.licenses.vienti <= 0) return 'Osta vientilisenssi Tilitoimistosta';
  if (!state.exportDock.needs.length) return 'Odotetaan vientisopimusta';
  return state.exportDock.needs
    .map((n) => `${n.delivered}/${n.needed} ${ITEMS[n.item].name}`)
    .join(' · ');
}
