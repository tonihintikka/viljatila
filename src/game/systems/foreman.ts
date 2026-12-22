import type { GameState } from '../state';
import type { Actor } from '../types';
import { dist } from '../math';
import { burst } from './fx';
import { noteForemanHired } from './achievements';
import { moveActor } from './movement';

export const FOREMAN_PAD_ID = 'unlock-tyonjohtaja';

const PATROL = [
  { x: 900, y: 500 },
  { x: 780, y: 430 },
  { x: 1080, y: 430 },
  { x: 1260, y: 390 },
  { x: 860, y: 540 },
];

export interface ForemanState {
  hired: boolean;
  level: number;
  x: number;
  y: number;
  facing: number;
  tx: number;
  ty: number;
  patrol: number;
  cooldown: number;
  work: number;
  wakes: number;
  services: number;
}

export function emptyForeman(level = 0): ForemanState {
  const hired = level > 0;
  return {
    hired,
    level: Math.max(0, Math.min(3, Math.floor(level))),
    x: 900,
    y: 500,
    facing: 0,
    tx: 900,
    ty: 500,
    patrol: 0,
    cooldown: 0,
    work: 0,
    wakes: 0,
    services: 0,
  };
}

export function syncForemanFromPads(state: GameState): void {
  const level = state.pads.find((p) => p.id === FOREMAN_PAD_ID)?.level ?? 0;
  const wasHired = state.foreman.hired;
  state.foreman.level = Math.max(0, Math.min(3, level));
  state.foreman.hired = state.foreman.level > 0;
  if (state.foreman.hired && !wasHired) {
    state.foreman.x = 900;
    state.foreman.y = 500;
    noteForemanHired(state);
    state.floaters.push({
      x: state.foreman.x,
      y: state.foreman.y - 36,
      text: 'Työnjohtaja saapui!',
      life: 1.4,
      color: '#ffe08a',
    });
  }
}

export function foremanSpeed(level: number): number {
  return 96 + Math.max(0, level - 1) * 18;
}

export function foremanRadius(level: number): number {
  return 50 + Math.max(0, level - 1) * 16;
}

export function foremanCooldown(level: number): number {
  return Math.max(1.6, 4.2 - Math.max(0, level - 1) * 0.9);
}

export function updateForeman(state: GameState, dt: number): void {
  const foreman = state.foreman;
  if (!foreman.hired) return;
  foreman.cooldown = Math.max(0, foreman.cooldown - dt);
  const radius = foremanRadius(foreman.level);
  const target = pickDuty(state);
  if (target) {
    foreman.tx = target.x;
    foreman.ty = target.y;
  } else {
    const spot = PATROL[foreman.patrol % PATROL.length];
    foreman.tx = spot.x;
    foreman.ty = spot.y;
    if (dist(foreman.x, foreman.y, spot.x, spot.y) < 18) foreman.patrol += 1;
  }

  const dx = foreman.tx - foreman.x;
  const dy = foreman.ty - foreman.y;
  const d = Math.hypot(dx, dy);
  const spd = foremanSpeed(foreman.level);
  if (d > 4) {
    foreman.facing = Math.atan2(dy, dx);
    moveActor(state, foremanActor(foreman), (dx / d) * spd * dt, (dy / d) * spd * dt);
  }

  if (!target || foreman.cooldown > 0) {
    foreman.work = 0;
    return;
  }
  if (dist(foreman.x, foreman.y, target.x, target.y) > radius) return;
  if (target.kind === 'wake') {
    const worker = state.workers.find((w) => w.id === target.id);
    if (!worker?.tired) return;
    worker.tired = false;
    worker.boost = 3.2;
    worker.wait = 0.2;
    burst(state, worker.x, worker.y - 10, '#ffe08a', 10);
    state.floaters.push({ x: worker.x, y: worker.y - 34, text: 'Työnjohtaja herätti!', life: 1.1, color: '#fff6dc' });
    state.audio.coin();
    foreman.wakes += 1;
    foreman.cooldown = foremanCooldown(foreman.level);
    return;
  }
  const machine = state.machines.find((m) => m.kind === target.machine);
  if (!machine?.needService) return;
  foreman.work = Math.min(1, foreman.work + dt / 0.7);
  machine.serviceProgress = Math.max(machine.serviceProgress, foreman.work);
  if (foreman.work < 1) return;
  machine.needService = false;
  machine.serviceProgress = 0;
  machine.workTime = 0;
  burst(state, machine.x, machine.y, '#f0c43a', 12);
  state.floaters.push({
    x: machine.x,
    y: machine.y - 28,
    text: machine.kind === 'puimuri' ? 'Työnjohtaja huolsi!' : 'Työnjohtaja tankkasi!',
    life: 1.1,
    color: '#fff6dc',
  });
  state.audio.unlock();
  foreman.work = 0;
  foreman.services += 1;
  foreman.cooldown = foremanCooldown(foreman.level);
}

function foremanActor(foreman: ForemanState): Actor {
  return foreman as unknown as Actor;
}

function pickDuty(
  state: GameState,
): { kind: 'wake'; id: number; x: number; y: number } | { kind: 'service'; machine: string; x: number; y: number } | null {
  const tired = state.workers.find((w) => w.tired);
  if (tired) return { kind: 'wake', id: tired.id, x: tired.x, y: tired.y };
  const machine = state.machines.find((m) => m.needService);
  if (machine) return { kind: 'service', machine: machine.kind, x: machine.x, y: machine.y };
  return null;
}
