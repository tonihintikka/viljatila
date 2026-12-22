import { CASH_PAD, CROPS } from '../config';
import type { GameState } from '../state';
import type { Actor, CropId, Field, Stalk } from '../types';
import { noteGoldenHarvest } from './achievements';
import { itemValue } from './economy';
import { burst, spawnFly } from './fx';
import { noteContractGolden } from './sessionContracts';
import { addCashToPile } from './treasury';

export const GOLDEN_CHANCE = 0.05;
export const GOLDEN_VALUE_MUL = 5;

export interface GoldenCropState {
  harvested: number;
}

export function emptyGoldenCrops(harvested = 0): GoldenCropState {
  return { harvested: Math.max(0, Math.floor(harvested)) };
}

export function seedGoldenCrops(state: GameState): void {
  const saved = state.save.goldenFields;
  for (const field of state.fields) {
    const flags = saved?.[field.id];
    if (flags && flags.length === field.stalks.length) {
      field.stalks.forEach((stalk, i) => {
        stalk.golden = Boolean(flags[i]) && stalk.growth >= 1;
      });
      continue;
    }
    for (const stalk of field.stalks) {
      if (stalk.growth >= 1) maybeMarkGolden(stalk);
    }
  }
}

export function noteStalkGrowth(stalk: Stalk, previous: number): void {
  if (previous < 1 && stalk.growth >= 1) maybeMarkGolden(stalk);
  if (stalk.growth < 1) stalk.golden = false;
}

export function maybeMarkGolden(stalk: Stalk): void {
  if (stalk.growth < 1) {
    stalk.golden = false;
    return;
  }
  if (stalk.golden) return;
  stalk.golden = Math.random() < GOLDEN_CHANCE;
}

export function forceGoldenNear(state: GameState, x: number, y: number): Stalk | null {
  let best: Stalk | null = null;
  let bestD = Infinity;
  for (const field of state.fields) {
    if (!field.unlocked) continue;
    for (const stalk of field.stalks) {
      const d = Math.hypot(stalk.x - x, stalk.y - y);
      if (d < bestD) {
        bestD = d;
        best = stalk;
      }
    }
  }
  if (!best) return null;
  best.growth = 1;
  best.golden = true;
  return best;
}

export function harvestGoldenIfNeeded(
  state: GameState,
  field: Field,
  stalk: Stalk,
  actor: Actor,
): boolean {
  if (!stalk.golden) return false;
  stalk.golden = false;
  const crop = field.crop;
  const bonus = goldenCashBonus(state, crop);
  const added = addCashToPile(state, bonus);
  spawnFly(
    state,
    'cash',
    stalk.x,
    stalk.y,
    CASH_PAD.x + CASH_PAD.w / 2,
    CASH_PAD.y + CASH_PAD.h / 2,
    0.42,
    30,
  );
  burst(state, stalk.x, stalk.y, '#ffd24a', 14);
  burst(state, CASH_PAD.x + CASH_PAD.w / 2, CASH_PAD.y + 16, '#f0c43a', 10, 'coin');
  state.floaters.push({
    x: stalk.x,
    y: stalk.y - 22,
    text: '+5×!',
    life: 1.15,
    color: '#ffd24a',
  });
  state.floaters.push({
    x: CASH_PAD.x + CASH_PAD.w / 2,
    y: CASH_PAD.y - 18,
    text: `Kultasato +${added} €`,
    life: 1.2,
    color: '#ffe08a',
  });
  if (actor === state.player) {
    state.golden.harvested += 1;
    noteGoldenHarvest(state);
    noteContractGolden(state);
    state.audio.goldenHarvest();
    state.ui.showToast(`Kultakasvi! Jättisato +${added} € Raha-alueelle`);
  } else {
    state.audio.coin();
  }
  return true;
}

export function goldenCashBonus(state: GameState, crop: CropId): number {
  return Math.max(CROPS[crop].value * GOLDEN_VALUE_MUL, itemValue(state, crop) * (GOLDEN_VALUE_MUL - 1));
}

export function serializeGoldenFields(state: GameState): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  for (const field of state.fields) {
    out[field.id] = field.stalks.map((stalk) => (stalk.golden && stalk.growth >= 1 ? 1 : 0));
  }
  return out;
}

export function goldenCropCount(state: GameState): number {
  let n = 0;
  for (const field of state.fields) {
    if (!field.unlocked) continue;
    for (const stalk of field.stalks) {
      if (stalk.golden && stalk.growth >= 1) n += 1;
    }
  }
  return n;
}
