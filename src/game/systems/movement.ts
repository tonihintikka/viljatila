import { OBSTACLES, PLAYER_RADIUS, WORLD } from '../config';
import { clamp } from '../math';
import type { GameState } from '../state';
import type { Actor } from '../types';

export function cameraRelativeMove(mx: number, my: number): { x: number; y: number } {
  if (mx === 0 && my === 0) return { x: 0, y: 0 };
  const lookX = -0.4;
  const lookY = -0.62;
  const lookLen = Math.hypot(lookX, lookY);
  const fx = lookX / lookLen;
  const fy = lookY / lookLen;
  const rx = -fy;
  const ry = fx;
  const x = rx * mx + fx * -my;
  const y = ry * mx + fy * -my;
  const len = Math.hypot(x, y) || 1;
  const mag = Math.min(1, Math.hypot(mx, my));
  return { x: (x / len) * mag, y: (y / len) * mag };
}

export function moveActor(state: GameState, actor: Actor, dx: number, dy: number): void {
  const nx = clamp(actor.x + dx, 30, WORLD.w - 30);
  const ny = clamp(actor.y + dy, 30, WORLD.h - 30);
  if (!blocked(state, nx, actor.y)) actor.x = nx;
  if (!blocked(state, actor.x, ny)) actor.y = ny;
}

export function blocked(state: GameState, x: number, y: number): boolean {
  const obstacles = OBSTACLES.filter((o) => {
    if (o.x === 430 && !state.mill.unlocked) return false;
    if (o.x === 1420 && !state.bakery.unlocked) return false;
    if (o.x === 1760 && o.y === 560 && !state.oilPress.unlocked) return false;
    if (o.x === 1760 && o.y === 860 && !state.brewery.unlocked) return false;
    if (o.x === 1988 && !state.shop.unlocked) return false;
    if (o.x === 2140 && !state.exportDock.unlocked) return false;
    return true;
  });
  return obstacles.some(
    (o) => x > o.x - PLAYER_RADIUS && x < o.x + o.w + PLAYER_RADIUS && y > o.y - PLAYER_RADIUS && y < o.y + o.h + PLAYER_RADIUS,
  );
}
