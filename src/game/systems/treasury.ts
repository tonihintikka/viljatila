import {
  CASH_NEAR_FULL,
  CASH_PAD,
  CASH_CAP_BASE,
  CASH_CAP_PER_LEVEL,
  CASH_PICKUP_RADIUS,
  OFFICE_DROP,
} from '../config';
import { dist, inRect } from '../math';
import type { GameState } from '../state';
import { saleMultiplier } from './economy';
import { burst, spawnFly } from './fx';
import { noteRevenue } from './prestige';
import { farmLevel } from './progression';
import { noteContractCash, noteContractDeposit } from './sessionContracts';

export function cashPileCap(state: GameState): number {
  return Math.round((CASH_CAP_BASE + CASH_CAP_PER_LEVEL * farmLevel(state)) * saleMultiplier(state));
}

export function cashPileRatio(state: GameState): number {
  return state.cashPile / cashPileCap(state);
}

export function cashPileFull(state: GameState): boolean {
  return state.cashPile >= cashPileCap(state);
}

export function cashPileNearlyFull(state: GameState): boolean {
  return cashPileRatio(state) >= CASH_NEAR_FULL;
}

export function addCashToPile(state: GameState, amount: number): number {
  const clean = Math.max(0, Math.floor(amount));
  if (clean <= 0) return 0;
  state.cashPile += clean;
  noteRevenue(state, clean);
  return clean;
}

export function spendableCash(state: GameState): number {
  return Math.max(0, state.carriedCash) + Math.max(0, state.coins);
}

export function spendCash(state: GameState, amount: number): { carried: number; banked: number } {
  const need = Math.max(0, amount);
  const carried = Math.min(state.carriedCash, need);
  state.carriedCash -= carried;
  const banked = Math.min(state.coins, need - carried);
  state.coins -= banked;
  return { carried, banked };
}

export function updateCashPickup(state: GameState, dt: number): void {
  state.cashCd -= dt;
  state.cashWarnCd -= dt;
  const cx = CASH_PAD.x + CASH_PAD.w / 2;
  const cy = CASH_PAD.y + CASH_PAD.h / 2;
  if (cashPileFull(state) && state.cashWarnCd <= 0) {
    state.cashWarnCd = 2.4;
    state.floaters.push({
      x: cx,
      y: cy - 36,
      text: 'Kassa täynnä – asiakkaat odottavat!',
      life: 1.3,
      color: '#ffe08a',
    });
  }
  const onSellDrop = state.player.y < CASH_PAD.y - 8;
  const nearPad =
    !onSellDrop &&
    (inRect(state.player.x, state.player.y, CASH_PAD, 6) ||
      dist(state.player.x, state.player.y, cx, cy) <= CASH_PICKUP_RADIUS);
  if (state.cashPile <= 0 || !nearPad || state.cashCd > 0) return;
  const take = Math.min(state.cashPile, Math.max(1, Math.ceil(state.cashPile * 0.22)));
  state.cashPile -= take;
  state.carriedCash += take;
  noteContractCash(state, take);
  state.cashCd = 0.06;
  spawnFly(state, 'cash', cx, cy, state.player.x, state.player.y, 0.38, 34);
  state.floaters.push({
    x: state.player.x,
    y: state.player.y - 26,
    text: `+${take} €`,
    life: 0.7,
    color: '#9dffb0',
  });
  state.audio.cashCollect(take);
}

export function updateOfficeDeposit(state: GameState, dt: number): void {
  state.officeCd -= dt;
  if (state.carriedCash <= 0 || state.officeCd > 0) return;
  if (!inRect(state.player.x, state.player.y, OFFICE_DROP, 10)) return;
  const drop = Math.min(state.carriedCash, Math.max(1, Math.ceil(state.carriedCash * 0.24)));
  state.carriedCash -= drop;
  state.coins += drop;
  noteContractDeposit(state, drop);
  state.officeCd = 0.06;
  const ox = OFFICE_DROP.x + OFFICE_DROP.w / 2;
  const oy = OFFICE_DROP.y + OFFICE_DROP.h / 2;
  spawnFly(state, 'cash', state.player.x, state.player.y, ox, oy - 10, 0.34, 28);
  burst(state, ox, oy, '#2fbf5a', 3, 'coin');
  state.audio.stack('cash');
  if (state.carriedCash <= 0) {
    state.floaters.push({
      x: ox,
      y: oy - 28,
      text: `Talletettu ${Math.floor(state.coins)} €`,
      life: 1.1,
      color: '#9dffb0',
    });
    state.audio.coin();
  }
}
