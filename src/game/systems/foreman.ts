import { FOREMAN_SHIFT_SECONDS } from '../config';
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
  shift: number;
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
    shift: 0,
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

function foremanTier(level: number): number {
  return Math.max(1, Math.min(3, Math.floor(level) || 1));
}

export function foremanSpeed(level: number): number {
  return [100, 112, 124][foremanTier(level) - 1];
}

export function foremanRadius(level: number): number {
  return [85, 110, 135][foremanTier(level) - 1];
}

export function foremanCooldown(level: number): number {
  return [0.9, 0.55, 0.25][foremanTier(level) - 1];
}

export function foremanOnBreak(foreman: ForemanState): boolean {
  return foreman.shift >= FOREMAN_SHIFT_SECONDS[foremanTier(foreman.level) - 1];
}

function foremanServiceSeconds(level: number): number {
  return [0.55, 0.45, 0.35][foremanTier(level) - 1];
}

export function updateForeman(state: GameState, dt: number): void {
  const foreman = state.foreman;
  if (!foreman.hired || foremanOnBreak(foreman)) return;
  foreman.shift += dt;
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
    let woke = 0;
    for (const worker of state.workers) {
      if (!worker.tired) continue;
      if (dist(foreman.x, foreman.y, worker.x, worker.y) > radius) continue;
      worker.tired = false;
      worker.boost = 3.2;
      worker.wait = 0.2;
      burst(state, worker.x, worker.y - 10, '#ffe08a', 10);
      state.floaters.push({ x: worker.x, y: worker.y - 34, text: 'Työnjohtaja herätti!', life: 1.1, color: '#fff6dc' });
      woke += 1;
    }
    if (woke === 0) return;
    state.audio.coin();
    foreman.wakes += woke;
    foreman.cooldown = foremanCooldown(foreman.level);
    return;
  }
  const machine = state.machines.find((m) => m.kind === target.machine);
  if (!machine?.needService) return;
  foreman.work = Math.min(1, foreman.work + dt / foremanServiceSeconds(foreman.level));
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
  const fx = state.foreman.x;
  const fy = state.foreman.y;
  let nearestTired: { id: number; x: number; y: number } | null = null;
  let tiredDist = Infinity;
  for (const worker of state.workers) {
    if (!worker.tired) continue;
    const d = dist(fx, fy, worker.x, worker.y);
    if (d < tiredDist) {
      tiredDist = d;
      nearestTired = worker;
    }
  }
  if (nearestTired) return { kind: 'wake', id: nearestTired.id, x: nearestTired.x, y: nearestTired.y };

  let nearestMachine: { kind: string; x: number; y: number } | null = null;
  let machineDist = Infinity;
  for (const machine of state.machines) {
    if (!machine.needService) continue;
    const d = dist(fx, fy, machine.x, machine.y);
    if (d < machineDist) {
      machineDist = d;
      nearestMachine = machine;
    }
  }
  if (nearestMachine) return { kind: 'service', machine: nearestMachine.kind, x: nearestMachine.x, y: nearestMachine.y };
  return null;
}
