import { CROPS, FIELD_DEFS } from '../config';
import { dist } from '../math';
import type { GameState } from '../state';
import type { Actor, Field, Stalk } from '../types';
import { noteWorkerCycle } from './duties';
import { noteCropHarvest } from './achievements';
import { notePlayerHarvest } from './comboFever';
import { burst } from './fx';
import { harvestGoldenIfNeeded, noteStalkGrowth, seedGoldenCrops } from './goldenCrops';
import { noteContractHarvest } from './sessionContracts';
import { weatherGrowMul } from './weatherAndCrates';

export function makeStalks(field: Field): Stalk[] {
  const stalks: Stalk[] = [];
  const { x, y, w, h } = field.rect;
  const crop = CROPS[field.crop];
  const stepX = crop.spacingX;
  const stepY = crop.spacingY;
  for (let gy = y + 22; gy < y + h - 16; gy += stepY) {
    for (let gx = x + 18; gx < x + w - 14; gx += stepX) {
      stalks.push({ x: gx, y: gy, growth: 0.75 + ((gx * 13 + gy) % 10) / 40 });
    }
  }
  return stalks;
}

export function buildFields(state: GameState): void {
  state.fields = FIELD_DEFS.map((def) => {
    const field: Field = {
      id: def.id,
      crop: def.crop,
      rect: { x: def.x, y: def.y, w: def.w, h: def.h },
      unlocked: def.startUnlocked,
      stalks: [],
    };
    field.stalks = makeStalks(field);
    const saved = state.save.fields[def.id];
    if (saved && saved.length === field.stalks.length) {
      field.stalks.forEach((s, i) => {
        s.growth = saved[i];
      });
    }
    return field;
  });
  seedGoldenCrops(state);
}

export function updateCrops(state: GameState, dt: number): void {
  for (const field of state.fields) {
    if (!field.unlocked) continue;
    const grow = (dt / CROPS[field.crop].growSeconds) * weatherGrowMul(state);
    for (const stalk of field.stalks) {
      if (stalk.growth < 1) {
        const previous = stalk.growth;
        stalk.growth = Math.min(1, stalk.growth + grow);
        noteStalkGrowth(stalk, previous);
      }
    }
  }
}

export function updateHarvest(
  state: GameState,
  actor: Actor,
  dt: number,
  radius: number,
  interval: number,
  cuts = 1,
): void {
  void dt;
  if (actor.carry.length >= actor.capacity || actor.harvestCd > 0) return;
  const ripe: { field: Field; stalk: Stalk; d: number }[] = [];
  for (const field of state.fields) {
    if (!field.unlocked) continue;
    for (const stalk of field.stalks) {
      if (stalk.growth < 1) continue;
      const d = dist(actor.x, actor.y, stalk.x, stalk.y);
      if (d <= radius) ripe.push({ field, stalk, d });
    }
  }
  if (!ripe.length) return;
  ripe.sort((a, b) => a.d - b.d);
  const room = Math.max(0, actor.capacity - actor.carry.length);
  const take = Math.min(Math.max(1, cuts), room, ripe.length);
  let harvested = 0;
  for (let i = 0; i < take; i++) {
    const hit = ripe[i];
    const golden = Boolean(hit.stalk.golden);
    hit.stalk.growth = 0;
    actor.carry.push(hit.field.crop);
    burst(state, hit.stalk.x, hit.stalk.y, CROPS[hit.field.crop].head, cuts > 2 ? 4 : 6);
    if (cuts >= 8) burst(state, hit.stalk.x, hit.stalk.y, '#f0c43a', 3);
    harvestGoldenIfNeeded(state, hit.field, hit.stalk, actor);
    noteCropHarvest(state, hit.field.crop);
    if (actor === state.player) {
      notePlayerHarvest(state, hit.field.crop, hit.stalk.x, hit.stalk.y, golden);
      noteContractHarvest(state, hit.field.crop);
      if (state.harvestPops.length > 24) state.harvestPops.shift();
      state.harvestPops.push({
        item: hit.field.crop,
        fromX: hit.stalk.x,
        fromY: hit.stalk.y,
        t: 0,
        dur: 0.36,
      });
    }
    harvested += 1;
  }
  if (!harvested) return;
  actor.harvestCd = interval;
  actor.swing = 1;
  if (actor === state.player) {
    state.audio.swish();
    state.audio.stack('grain');
  } else if ('kind' in actor) {
    noteWorkerCycle(actor as GameState['workers'][number]);
  }
}

export function nearestRipe(state: GameState, x: number, y: number): Stalk | null {
  let best: Stalk | null = null;
  let bestD = Infinity;
  for (const field of state.fields) {
    if (!field.unlocked) continue;
    for (const stalk of field.stalks) {
      if (stalk.growth < 1) continue;
      const d = dist(x, y, stalk.x, stalk.y);
      if (d < bestD) {
        bestD = d;
        best = stalk;
      }
    }
  }
  return best;
}
