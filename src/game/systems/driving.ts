import { clamp } from '../math';

export interface Driven {
  x: number;
  y: number;
  facing: number;
  speed?: number;
}

const LANE_Y = 438;
const STALL_LANE_Y = 404;
const LOOKAHEAD = 60;

export const DRIVE_LEFT = { x: 60, y: LANE_Y };
export const DRIVE_RIGHT = { x: 2700, y: LANE_Y };

// The mill and bakery reach the road from the north and the market stall from the south, so the lane weaves between them.
function laneY(x: number): number {
  const blend = Math.min(smooth((x - 760) / 90), smooth((1130 - x) / 90));
  return LANE_Y + (STALL_LANE_Y - LANE_Y) * blend;
}

function smooth(value: number): number {
  const u = clamp(value, 0, 1);
  return u * u * (3 - 2 * u);
}

export function drive(v: Driven, target: { x: number; y: number }, cruise: number, stopping: boolean, dt: number): void {
  const left = Math.hypot(target.x - v.x, target.y - v.y);
  if (left < 0.01) return;
  const wanted = stopping ? Math.min(cruise, Math.max(36, left * 1.7)) : cruise;
  const speed = v.speed ?? 0;
  v.speed = wanted > speed ? Math.min(wanted, speed + 240 * dt) : wanted;
  let aim = target;
  if (Math.abs(target.x - v.x) > 90) {
    const x = v.x + Math.sign(target.x - v.x) * LOOKAHEAD;
    aim = { x, y: laneY(x) };
  }
  const dx = aim.x - v.x;
  const dy = aim.y - v.y;
  const d = Math.hypot(dx, dy) || 1;
  const step = Math.min(left, v.speed * dt);
  v.facing = Math.atan2(dy, dx);
  v.x += (dx / d) * step;
  v.y += (dy / d) * step;
}
