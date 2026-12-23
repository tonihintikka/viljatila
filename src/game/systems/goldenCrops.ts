import { CROPS } from '../config';
import type { GameState } from '../state';
import type { CropId, ItemId, Stalk } from '../types';
import { noteGoldenHarvest } from './achievements';
import { burst } from './fx';
import { noteContractGolden } from './sessionContracts';

export const GOLDEN_CHANCE = 0.05;
export const GOLDEN_YIELD = 5;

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

export function harvestGoldenIfNeeded(state: GameState, crop: CropId, stalk: Stalk, carry: ItemId[], byPlayer: boolean): void {
  if (!stalk.golden) return;
  stalk.golden = false;
  for (let i = 1; i < GOLDEN_YIELD; i++) carry.push(crop);
  burst(state, stalk.x, stalk.y, '#ffd24a', 14);
  const name = CROPS[crop].name.toLowerCase();
  state.floaters.push({
    x: stalk.x,
    y: stalk.y - 22,
    text: `Jättisato: ${GOLDEN_YIELD} × ${name}!`,
    life: 1.15,
    color: '#ffd24a',
  });
  if (!byPlayer) return;
  state.golden.harvested += 1;
  noteGoldenHarvest(state);
  noteContractGolden(state);
  state.audio.goldenHarvest();
  state.ui.showToast(`Kultakasvi! ${GOLDEN_YIELD} × ${name} reppuun`);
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
