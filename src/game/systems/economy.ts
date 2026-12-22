import {
  BAKERY_IN,
  BAKERY_OUT,
  ITEMS,
  MARKET_STACK_CAP,
  MILL_IN,
  MILL_OUT,
  SELL_ZONE,
} from '../config';
import { inRect } from '../math';
import type { GameState } from '../state';
import type { Actor, ItemId } from '../types';
import { noteSale } from './duties';
import { spawnFly } from './fx';

export function itemValue(state: GameState, item: ItemId): number {
  const silo = state.pads.find((p) => p.id === 'unlock-silo')?.unlocked ? 1.3 : 1;
  return Math.round(ITEMS[item].value * silo);
}

export function updateSell(state: GameState, actor: Actor, dt: number, fromPlayer: boolean): void {
  if (!inRect(actor.x, actor.y, SELL_ZONE, 8) || actor.carry.length === 0) return;
  if (state.marketStock.length >= MARKET_STACK_CAP) return;
  if (fromPlayer) {
    state.sellCd -= dt;
    if (state.sellCd > 0) return;
    state.sellCd = 0.07;
  }
  const item = actor.carry.pop();
  if (!item) return;
  state.marketStock.push({ item, age: 0 });
  noteSale(state, item);
  spawnFly(state, 'item', actor.x, actor.y, SELL_ZONE.x + SELL_ZONE.w / 2, SELL_ZONE.y + 18, 0.28, 18, item);
  state.floaters.push({
    x: actor.x,
    y: actor.y - 30,
    text: ITEMS[item].name,
    life: 0.7,
    color: '#fff6dc',
  });
  if (fromPlayer) state.audio.stack('grain');
}

export function updateStations(state: GameState, dt: number): void {
  state.depositCd -= dt;
  if (state.depositCd > 0) return;
  const p = state.player;
  if (state.mill.unlocked && inRect(p.x, p.y, MILL_IN, 6)) {
    const idx = p.carry.findIndex((c) => c === 'vehna' || c === 'ohra');
    if (idx >= 0 && state.mill.input < 40) {
      p.carry.splice(idx, 1);
      state.mill.input += 1;
      state.depositCd = 0.08;
      state.audio.deposit();
    }
  } else if (state.mill.unlocked && inRect(p.x, p.y, MILL_OUT, 6) && state.mill.output > 0 && p.carry.length < p.capacity) {
    state.mill.output -= 1;
    p.carry.push('jauho');
    state.depositCd = 0.08;
    state.audio.stack('grain');
  } else if (state.bakery.unlocked && inRect(p.x, p.y, BAKERY_IN, 6)) {
    const idx = p.carry.indexOf('jauho');
    if (idx >= 0 && state.bakery.input < 40) {
      p.carry.splice(idx, 1);
      state.bakery.input += 1;
      state.depositCd = 0.08;
      state.audio.deposit();
    }
  } else if (state.bakery.unlocked && inRect(p.x, p.y, BAKERY_OUT, 6) && state.bakery.output > 0 && p.carry.length < p.capacity) {
    state.bakery.output -= 1;
    p.carry.push('leipa');
    state.depositCd = 0.08;
    state.audio.stack('grain');
  }
}

export function updateProcessors(state: GameState, dt: number): void {
  if (state.mill.unlocked && state.mill.input > 0 && state.mill.output < 40) {
    state.mill.timer += dt;
    if (state.mill.timer >= 0.9) {
      state.mill.timer = 0;
      state.mill.input -= 1;
      state.mill.output += 1;
    }
  }
  if (state.bakery.unlocked && state.bakery.input > 0 && state.bakery.output < 40) {
    state.bakery.timer += dt;
    if (state.bakery.timer >= 1.1) {
      state.bakery.timer = 0;
      state.bakery.input -= 1;
      state.bakery.output += 1;
    }
  }
}
