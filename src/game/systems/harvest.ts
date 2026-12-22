import { CROPS, FIELD_DEFS } from '../config';
import { dist } from '../math';
import type { GameState } from '../state';
import type { Actor, Field, Stalk } from '../types';
import { noteWorkerCycle } from './duties';
import { burst } from './fx';

export function makeStalks(field: Field): Stalk[] {
  const stalks: Stalk[] = [];
  const { x, y, w, h } = field.rect;
  for (let gy = y + 22; gy < y + h - 16; gy += 22) {
    for (let gx = x + 18; gx < x + w - 14; gx += 20) {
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
}

export function updateCrops(state: GameState, dt: number): void {
  for (const field of state.fields) {
    if (!field.unlocked) continue;
    const grow = dt / CROPS[field.crop].growSeconds;
    for (const stalk of field.stalks) {
      if (stalk.growth < 1) stalk.growth = Math.min(1, stalk.growth + grow);
    }
  }
}

export function updateHarvest(state: GameState, actor: Actor, dt: number, radius: number, interval: number): void {
  void dt;
  if (actor.carry.length >= actor.capacity || actor.harvestCd > 0) return;
  let best: { field: Field; stalk: Stalk; d: number } | null = null;
  for (const field of state.fields) {
    if (!field.unlocked) continue;
    for (const stalk of field.stalks) {
      if (stalk.growth < 1) continue;
      const d = dist(actor.x, actor.y, stalk.x, stalk.y);
      if (d <= radius && (!best || d < best.d)) best = { field, stalk, d };
    }
  }
  if (!best) return;
  best.stalk.growth = 0;
  actor.carry.push(best.field.crop);
  actor.harvestCd = interval;
  actor.swing = 1;
  burst(state, best.stalk.x, best.stalk.y, CROPS[best.field.crop].head, 6);
  if (actor === state.player) {
    state.audio.harvest();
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
