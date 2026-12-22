import { CASH_PAD, ITEMS, LOADING_BAY, ROAD_LEFT, ROAD_RIGHT } from '../config';
import { dist } from '../math';
import type { GameState } from '../state';
import type { ItemId } from '../types';
import { noteRushStreak } from './achievements';
import { itemValue } from './economy';
import { burst, spawnFly } from './fx';
import { addCashToPile } from './treasury';

export const VIP_PARK_SECONDS = 45;
export const VIP_INTERVAL_MIN = 180;
export const VIP_INTERVAL_MAX = 240;
export const VIP_PRICE_MUL = 2;
export const RUSH_STREAK_MILESTONE = 3;
export const RUSH_STREAK_BONUS = 48;

export type VipPhase = 'idle' | 'arrive' | 'parked' | 'depart';

export interface VipTruckState {
  active: boolean;
  phase: VipPhase;
  x: number;
  y: number;
  facing: number;
  fromLeft: boolean;
  item: ItemId;
  remaining: number;
  waitCd: number;
}

export interface VipEventsState {
  rushStreak: number;
  vipCd: number;
  vip: VipTruckState;
}

export function emptyVipTruck(): VipTruckState {
  return {
    active: false,
    phase: 'idle',
    x: ROAD_RIGHT.x,
    y: ROAD_RIGHT.y,
    facing: Math.PI,
    fromLeft: false,
    item: 'jauho',
    remaining: 0,
    waitCd: 0,
  };
}

export function emptyVipEvents(rushStreak = 0): VipEventsState {
  return {
    rushStreak: Math.max(0, Math.floor(rushStreak)),
    vipCd: 48,
    vip: emptyVipTruck(),
  };
}

export function rushStreakMul(streak: number): number {
  if (streak >= 3) return 2;
  if (streak === 2) return 1.5;
  if (streak === 1) return 1.25;
  return 1;
}

export function formatStreakMul(mul: number): string {
  return mul.toFixed(2).replace('.', ',').replace(/0+$/, '').replace(/,$/, '');
}

export function noteRushCompleted(state: GameState, baseBonus: number): number {
  state.vipEvents.rushStreak += 1;
  noteRushStreak(state, state.vipEvents.rushStreak);
  const streak = state.vipEvents.rushStreak;
  const mul = rushStreakMul(streak);
  const paid = Math.max(1, Math.round(baseBonus * mul));
  if (streak >= RUSH_STREAK_MILESTONE) {
    const extra = addCashToPile(state, RUSH_STREAK_BONUS);
    spawnFly(
      state,
      'cash',
      state.rush.x,
      state.rush.y,
      CASH_PAD.x + CASH_PAD.w / 2,
      CASH_PAD.y + CASH_PAD.h / 2,
      0.4,
      28,
    );
    burst(state, CASH_PAD.x + CASH_PAD.w / 2, CASH_PAD.y + 12, '#ffd24a', 18, 'coin');
    state.floaters.push({
      x: CASH_PAD.x + CASH_PAD.w / 2,
      y: CASH_PAD.y - 36,
      text: `Kiireputki ×${formatStreakMul(mul)}! +${extra} €`,
      life: 1.5,
      color: '#ffd24a',
    });
    state.ui.showToast(`Kolmen kiireputki! Lisäbonus ${extra} € Raha-alueelle`);
    state.audio.celebrate();
  } else {
    state.floaters.push({
      x: state.rush.x,
      y: state.rush.y - 42,
      text: `Kiireputki ×${formatStreakMul(mul)}`,
      life: 1.2,
      color: '#ffe08a',
    });
    state.ui.showToast(`Kiiretilausputki ×${formatStreakMul(mul)}`);
  }
  return paid;
}

export function noteRushFailed(state: GameState): void {
  if (state.vipEvents.rushStreak <= 0) return;
  state.vipEvents.rushStreak = 0;
  state.ui.showToast('Kiireputki katkesi');
}

export function vipReady(state: GameState): boolean {
  return (
    state.mill.unlocked ||
    state.bakery.unlocked ||
    state.oilPress.unlocked ||
    state.brewery.unlocked ||
    state.shop.unlocked ||
    state.marketStock.length > 0 ||
    state.save.tutorialDone
  );
}

export function vipProductPool(state: GameState): ItemId[] {
  const pool: ItemId[] = [];
  if (state.mill.unlocked) pool.push('jauho');
  if (state.bakery.unlocked) pool.push('leipa');
  if (state.oilPress.unlocked) pool.push('oljy');
  if (state.brewery.unlocked) pool.push('tilajuoma');
  if (!pool.length) pool.push('vehna');
  return pool;
}

export function updateVipEvents(state: GameState, dt: number): void {
  updateVipTruck(state, dt);
}

export function forceVipArrival(state: GameState): void {
  if (state.vipEvents.vip.active) return;
  state.vipEvents.vipCd = 0;
  spawnVip(state);
}

function updateVipTruck(state: GameState, dt: number): void {
  const vip = state.vipEvents.vip;
  if (!vip.active) {
    state.vipEvents.vipCd -= dt;
    if (state.vipEvents.vipCd > 0 || !vipReady(state)) return;
    spawnVip(state);
    return;
  }
  if (vip.phase === 'arrive') {
    moveVip(vip, LOADING_BAY.x + 64, LOADING_BAY.y + 8, 168, dt);
    if (dist(vip.x, vip.y, LOADING_BAY.x + 64, LOADING_BAY.y + 8) <= 8) {
      vip.phase = 'parked';
      vip.remaining = VIP_PARK_SECONDS;
      state.ui.showToast(`VIP-kuljetusauto: ${ITEMS[vip.item].name} 2× hintaan`);
      state.audio.unlock();
    }
    return;
  }
  if (vip.phase === 'parked') {
    vip.remaining -= dt;
    vip.waitCd = Math.max(0, vip.waitCd - dt);
    tryVipDelivery(state);
    if (vip.remaining <= 0 && vip.phase === 'parked') departVip(state, false);
    return;
  }
  if (vip.phase === 'depart') {
    const exit = vip.fromLeft ? ROAD_LEFT : ROAD_RIGHT;
    moveVip(vip, exit.x, exit.y, 176, dt);
    if (dist(vip.x, vip.y, exit.x, exit.y) <= 18) {
      state.vipEvents.vip = emptyVipTruck();
      state.vipEvents.vipCd = VIP_INTERVAL_MIN + Math.random() * (VIP_INTERVAL_MAX - VIP_INTERVAL_MIN);
    }
  }
}

function spawnVip(state: GameState): void {
  const pool = vipProductPool(state);
  const item = pool[Math.floor(Math.random() * pool.length)] ?? 'vehna';
  const fromLeft = Math.random() < 0.5;
  const start = fromLeft ? ROAD_LEFT : ROAD_RIGHT;
  state.vipEvents.vip = {
    active: true,
    phase: 'arrive',
    x: start.x,
    y: start.y,
    facing: fromLeft ? 0 : Math.PI,
    fromLeft,
    item,
    remaining: VIP_PARK_SECONDS,
    waitCd: 0,
  };
  state.floaters.push({
    x: LOADING_BAY.x + 64,
    y: LOADING_BAY.y - 28,
    text: 'VIP-kuljetusauto!',
    life: 1.4,
    color: '#ffd24a',
  });
}

function tryVipDelivery(state: GameState): void {
  const vip = state.vipEvents.vip;
  if (vip.waitCd > 0) return;
  if (dist(state.player.x, state.player.y, vip.x, vip.y) > 54) return;
  const idx = state.player.carry.indexOf(vip.item);
  if (idx < 0) return;
  state.player.carry.splice(idx, 1);
  const payout = Math.max(2, itemValue(state, vip.item) * VIP_PRICE_MUL);
  const added = addCashToPile(state, payout);
  spawnFly(
    state,
    'cash',
    vip.x,
    vip.y,
    CASH_PAD.x + CASH_PAD.w / 2,
    CASH_PAD.y + CASH_PAD.h / 2,
    0.4,
    28,
  );
  burst(state, CASH_PAD.x + CASH_PAD.w / 2, CASH_PAD.y + 14, '#f0c43a', 14, 'coin');
  state.floaters.push({
    x: vip.x,
    y: vip.y - 32,
    text: `VIP 2× +${added} €`,
    life: 1.3,
    color: '#ffd24a',
  });
  state.ui.showToast(`VIP-tilaus täytetty! +${added} € Raha-alueelle`);
  state.audio.celebrate();
  vip.waitCd = 0.4;
  departVip(state, true);
}

function departVip(state: GameState, served: boolean): void {
  const vip = state.vipEvents.vip;
  vip.phase = 'depart';
  if (!served) {
    state.floaters.push({
      x: vip.x,
      y: vip.y - 28,
      text: 'VIP-auto lähti',
      life: 1.1,
      color: '#ffe08a',
    });
  }
}

function moveVip(vip: VipTruckState, tx: number, ty: number, speed: number, dt: number): void {
  const dx = tx - vip.x;
  const dy = ty - vip.y;
  const d = Math.hypot(dx, dy);
  if (d <= 0.001) return;
  vip.facing = Math.atan2(dy, dx);
  const step = Math.min(d, speed * dt);
  vip.x += (dx / d) * step;
  vip.y += (dy / d) * step;
}

export function vipHud(state: GameState): { active: boolean; label: string; progress: number } {
  const vip = state.vipEvents.vip;
  if (!vip.active || vip.phase === 'idle' || vip.phase === 'depart') {
    return { active: false, label: '', progress: 0 };
  }
  const left = vip.phase === 'parked' ? Math.max(0, Math.ceil(vip.remaining)) : VIP_PARK_SECONDS;
  return {
    active: true,
    label: `VIP-auto · ${ITEMS[vip.item].name} 2× · ${left} s`,
    progress: vip.phase === 'parked' ? vip.remaining / VIP_PARK_SECONDS : 1,
  };
}

export function rushHudLabel(state: GameState, base: string): string {
  if (!base) return '';
  const streak = state.vipEvents.rushStreak;
  if (streak <= 0) return base;
  return `${base} · putki ×${formatStreakMul(rushStreakMul(streak))}`;
}
