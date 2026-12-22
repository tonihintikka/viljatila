import { STAFF_TOOL_LEVEL, UPGRADE_INFO, capacityFor, createPads, upgradeCost } from '../config';
import { dist } from '../math';
import type { GameState } from '../state';
import type { UnlockPad, UpgradeId } from '../types';
import { burst, spawnFly } from './fx';
import { spendCash, spendableCash } from './treasury';
import { spawnMachine, spawnWorker } from './workers';

export function createWorldPads(state: GameState): void {
  state.pads = createPads();
}

export function applyPadSave(state: GameState): void {
  for (const pad of state.pads) {
    const s = state.save.pads[pad.id];
    if (!s) continue;
    pad.remaining = Number.isFinite(s.remaining) ? Math.max(0, s.remaining) : pad.cost;
    pad.unlocked = Boolean(s.unlocked);
    pad.level = Number.isFinite(s.level) ? Math.max(0, s.level) : 0;
    if (pad.kind === 'field' && pad.fieldId && (pad.unlocked || pad.level > 0)) {
      const field = state.fields.find((f) => f.id === pad.fieldId);
      if (field) field.unlocked = true;
    }
  }
  state.mill.unlocked = state.pads.find((p) => p.id === 'unlock-mylly')?.unlocked ?? state.mill.unlocked;
  state.bakery.unlocked = state.pads.find((p) => p.id === 'unlock-leipomo')?.unlocked ?? state.bakery.unlocked;
  syncUnlockSpawns(state);
  refreshCapacity(state);
}

export function updatePads(state: GameState, dt: number): void {
  state.padPayCd -= dt;
  const pad = state.pads.find((p) => padActive(state, p) && dist(state.player.x, state.player.y, p.x, p.y) < 36);
  if (!pad || spendableCash(state) <= 0 || state.padPayCd > 0) return;
  const pay = Math.min(spendableCash(state), pad.remaining, Math.max(1, Math.ceil(currentPadCost(pad) * dt * 1.8)));
  spendCash(state, pay);
  pad.remaining -= pay;
  state.padPayCd = 0.04;
  spawnFly(state, 'cash', state.player.x, state.player.y, pad.x, pad.y, 0.28, 20);
  burst(state, pad.x, pad.y, '#2fbf5a', 2, 'coin');
  state.audio.stack('cash');
  if (pad.remaining <= 0) completePad(state, pad);
}

export function padRequiresMet(pads: UnlockPad[], pad: UnlockPad): boolean {
  return pad.requires.every((id) => {
    const req = pads.find((p) => p.id === id);
    return Boolean(req && (req.unlocked || req.level > 0));
  });
}

export function padGateMet(harvestLevel: number, pad: UnlockPad): boolean {
  if (!pad.minHarvest) return true;
  return harvestLevel >= pad.minHarvest;
}

export function padShown(pads: UnlockPad[], pad: UnlockPad): boolean {
  if (pad.repeatable) {
    if (pad.level >= pad.maxLevel) return false;
  } else if (pad.unlocked) {
    return false;
  }
  return padRequiresMet(pads, pad);
}

export function padActive(state: GameState, pad: UnlockPad): boolean {
  return padShown(state.pads, pad) && padGateMet(state.save.upgrades.harvest ?? 0, pad);
}

export function padLockLabel(pad: UnlockPad): string {
  const need = pad.minHarvest ?? STAFF_TOOL_LEVEL;
  return `Vaatii: Välineet taso ${need}`;
}

export function currentPadCost(pad: UnlockPad): number {
  return pad.repeatable ? Math.round(pad.cost * Math.pow(1.7, pad.level)) : pad.cost;
}

function completePad(state: GameState, pad: UnlockPad): void {
  pad.level += 1;
  pad.unlocked = !pad.repeatable || pad.level >= pad.maxLevel;
  if (pad.repeatable && pad.level < pad.maxLevel) {
    pad.remaining = currentPadCost(pad);
    pad.unlocked = false;
  } else {
    pad.remaining = 0;
    pad.unlocked = true;
  }
  if (pad.kind === 'field' && pad.fieldId) {
    const field = state.fields.find((f) => f.id === pad.fieldId);
    if (field) field.unlocked = true;
    state.pops.push({ id: pad.fieldId ?? pad.id, x: pad.x, y: pad.y, t: 0 });
  }
  if (pad.kind === 'mill') {
    state.mill.unlocked = true;
    state.pops.push({ id: 'mill', x: pad.x, y: pad.y, t: 0 });
  }
  if (pad.kind === 'bakery') {
    state.bakery.unlocked = true;
    state.pops.push({ id: 'bakery', x: pad.x, y: pad.y, t: 0 });
  }
  if (pad.kind === 'silo') {
    refreshCapacity(state);
    state.pops.push({ id: 'silo', x: pad.x, y: pad.y, t: 0 });
  }
  if (pad.kind === 'traktori' || pad.kind === 'puimuri') {
    state.pops.push({ id: pad.kind, x: pad.x, y: pad.y, t: 0 });
  }
  syncUnlockSpawns(state);
  state.audio.unlock();
  burst(state, pad.x, pad.y, '#fff6dc', 18);
  state.floaters.push({ x: pad.x, y: pad.y - 40, text: `${pad.label} avattu!`, life: 1.4, color: '#fff6dc' });
  state.persist();
}

export function syncUnlockSpawns(state: GameState): void {
  const renki = state.pads.find((p) => p.id === 'unlock-renki')?.level ?? 0;
  const carriers = state.pads.find((p) => p.id === 'unlock-kuljettaja')?.level ?? 0;
  const haveRenki = state.workers.filter((w) => w.kind === 'renki').length;
  const haveCarry = state.workers.filter((w) => w.kind === 'kuljettaja').length;
  for (let i = haveRenki; i < renki; i++) spawnWorker(state, 'renki');
  for (let i = haveCarry; i < carriers; i++) spawnWorker(state, 'kuljettaja');
  if (state.pads.find((p) => p.id === 'unlock-traktori')?.unlocked && !state.machines.some((m) => m.kind === 'traktori')) {
    spawnMachine(state, 'traktori');
  }
  if (state.pads.find((p) => p.id === 'unlock-puimuri')?.unlocked && !state.machines.some((m) => m.kind === 'puimuri')) {
    spawnMachine(state, 'puimuri');
  }
}

export function buyUpgrade(state: GameState, id: UpgradeId): void {
  const level = state.save.upgrades[id];
  const cost = upgradeCost(id, level);
  if (level >= UPGRADE_INFO[id].max || state.coins < cost) return;
  state.coins -= cost;
  state.save.upgrades[id] += 1;
  refreshCapacity(state);
  state.ui.renderUpgrades(state.save.upgrades, state.coins, (next) => buyUpgrade(state, next));
  state.audio.unlock();
  state.persist();
}

export function refreshCapacity(state: GameState): void {
  const silo = Boolean(state.pads.find((p) => p.id === 'unlock-silo')?.unlocked);
  state.player.capacity = capacityFor(state.save.upgrades.capacity, silo);
}

export function farmLevel(state: GameState): number {
  return 1 + state.pads.reduce((sum, p) => sum + p.level, 0);
}

export function nextPad(state: GameState): UnlockPad | null {
  const open = state.pads.filter((p) => padActive(state, p));
  if (!open.length) return null;
  open.sort((a, b) => a.remaining - b.remaining);
  return open.find((p) => p.remaining <= spendableCash(state) + state.cashPile + 8) ?? open[0];
}

export function applyOffline(state: GameState): void {
  const elapsed = (Date.now() - state.save.lastSave) / 1000;
  if (elapsed < 45) {
    state.save.lastSave = Date.now();
    return;
  }
  const workers =
    (state.pads.find((p) => p.id === 'unlock-renki')?.level ?? 0) +
    (state.pads.find((p) => p.id === 'unlock-kuljettaja')?.level ?? 0);
  const machines =
    (state.pads.find((p) => p.id === 'unlock-traktori')?.unlocked ? 1 : 0) +
    (state.pads.find((p) => p.id === 'unlock-puimuri')?.unlocked ? 2 : 0);
  const capped = Math.min(elapsed, 8 * 3600);
  state.save.lastSave = Date.now();
  if (workers + machines <= 0) {
    state.persist();
    return;
  }
  const rate = workers * 0.55 + machines * 1.1;
  const earned = Math.floor(capped * rate);
  if (earned <= 0) {
    state.persist();
    return;
  }
  state.cashPile += earned;
  state.ui.showOffline(capped, earned);
  state.persist();
}
