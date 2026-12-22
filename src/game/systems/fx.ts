import type { GameState } from '../state';
import type { FlyFx, ItemId, Particle } from '../types';

export function spawnFly(
  state: GameState,
  kind: FlyFx['kind'],
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  dur: number,
  arc: number,
  item?: ItemId,
): void {
  if (state.flies.length > 28) state.flies.shift();
  state.flies.push({
    id: state.nextFlyId++,
    kind,
    item,
    fromX,
    fromY,
    toX,
    toY,
    t: 0,
    dur,
    arc,
  });
}

export function burst(
  state: GameState,
  x: number,
  y: number,
  color: string,
  n: number,
  kind: Particle['kind'] = 'spark',
): void {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 30 + Math.random() * 70;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 20,
      life: 0.45 + Math.random() * 0.3,
      maxLife: 0.7,
      color,
      size: kind === 'coin' ? 3.5 : 2.4,
      kind,
    });
  }
}

export function updateFx(state: GameState, dt: number): void {
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 40 * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const f of state.floaters) {
    f.life -= dt;
    f.y -= 28 * dt;
  }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  for (const fly of state.flies) fly.t += dt;
  state.flies = state.flies.filter((fly) => fly.t < fly.dur);
  for (const pop of state.pops) pop.t += dt;
  state.pops = state.pops.filter((pop) => pop.t < 0.8);
  for (const pop of state.harvestPops) pop.t += dt;
  state.harvestPops = state.harvestPops.filter((pop) => pop.t < pop.dur);
}
