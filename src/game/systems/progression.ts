import {
  CASH_COURIER_BASE_COST,
  CASH_COURIER_MAX,
  LICENSE_INFO,
  LICENSE_ORDER,
  STAFF_TOOL_LEVEL,
  UPGRADE_INFO,
  createPads,
  displayUpgradeLevel,
  licenseCost,
  processorCap,
  upgradeCost,
  workerSpeedFor,
} from '../config';
import { dist } from '../math';
import type { GameState } from '../state';
import type { BuildingId, LicenseId, UnlockPad, UpgradeId } from '../types';
import { shouldShowReturnCard } from '../ui/returnCard';
import { noteMachine } from './achievements';
import { syncForemanFromPads } from './foreman';
import { burst, spawnFly } from './fx';
import { scanPrestigeStars } from './prestige';
import { spendCash, spendableCash } from './treasury';
import { applyCrateCapacity } from './weatherAndCrates';
import { spawnMachine, spawnWorker } from './workers';

export function createWorldPads(state: GameState): void {
  state.pads = createPads();
}

function buildingLevelFromPads(state: GameState, building: BuildingId, unlockId: string): number {
  const unlocked = state.pads.find((p) => p.id === unlockId)?.unlocked ? 1 : 0;
  const extra = state.pads.find((p) => p.buildingId === building)?.level ?? 0;
  return Math.max(unlocked, unlocked + extra);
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
  syncBuildings(state);
  syncUnlockSpawns(state);
  scanPrestigeStars(state);
  refreshCapacity(state);
}

function syncBuildings(state: GameState): void {
  state.mill.unlocked = state.pads.find((p) => p.id === 'unlock-mylly')?.unlocked ?? state.mill.unlocked;
  state.bakery.unlocked = state.pads.find((p) => p.id === 'unlock-leipomo')?.unlocked ?? state.bakery.unlocked;
  state.oilPress.unlocked = state.pads.find((p) => p.id === 'unlock-oljy')?.unlocked ?? state.oilPress.unlocked;
  state.brewery.unlocked = state.pads.find((p) => p.id === 'unlock-panimo')?.unlocked ?? state.brewery.unlocked;
  state.shop.unlocked = state.pads.find((p) => p.id === 'unlock-kauppa')?.unlocked ?? state.shop.unlocked;
  state.exportDock.unlocked = state.pads.find((p) => p.id === 'unlock-vienti')?.unlocked ?? state.exportDock.unlocked;
  state.mill.level = buildingLevelFromPads(state, 'mill', 'unlock-mylly');
  state.bakery.level = buildingLevelFromPads(state, 'bakery', 'unlock-leipomo');
  state.oilPress.level = buildingLevelFromPads(state, 'oilpress', 'unlock-oljy');
  state.brewery.level = buildingLevelFromPads(state, 'brewery', 'unlock-panimo');
  state.shop.level = buildingLevelFromPads(state, 'shop', 'unlock-kauppa');
  state.exportDock.level = buildingLevelFromPads(state, 'export', 'unlock-vienti');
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
  return displayUpgradeLevel(harvestLevel) >= pad.minHarvest;
}

export function padShown(pads: UnlockPad[], pad: UnlockPad): boolean {
  if (pad.kind === 'kassalahetti') return false;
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
  if (!pad.repeatable) return pad.cost;
  const growth = pad.kind === 'upgrade' || pad.kind === 'machineUpgrade' ? 1.58 : 1.7;
  return Math.round(pad.cost * Math.pow(growth, pad.level));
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
  if (pad.kind === 'land') {
    state.pops.push({ id: pad.id, x: pad.x, y: pad.y, t: 0 });
  }
  if (pad.kind === 'mill') {
    state.mill.unlocked = true;
    state.pops.push({ id: 'mill', x: pad.x, y: pad.y, t: 0 });
  }
  if (pad.kind === 'bakery') {
    state.bakery.unlocked = true;
    state.pops.push({ id: 'bakery', x: pad.x, y: pad.y, t: 0 });
  }
  if (pad.kind === 'oilpress') {
    state.oilPress.unlocked = true;
    state.pops.push({ id: 'oilpress', x: pad.x, y: pad.y, t: 0 });
  }
  if (pad.kind === 'brewery') {
    state.brewery.unlocked = true;
    state.pops.push({ id: 'brewery', x: pad.x, y: pad.y, t: 0 });
  }
  if (pad.kind === 'shop') {
    state.shop.unlocked = true;
    state.pops.push({ id: 'shop', x: pad.x, y: pad.y, t: 0 });
  }
  if (pad.kind === 'export') {
    state.exportDock.unlocked = true;
    state.pops.push({ id: 'export', x: pad.x, y: pad.y, t: 0 });
  }
  if (pad.kind === 'silo') {
    refreshCapacity(state);
    state.pops.push({ id: 'silo', x: pad.x, y: pad.y, t: 0 });
  }
  if (pad.kind === 'traktori' || pad.kind === 'puimuri' || pad.kind === 'kuljetusauto' || pad.kind === 'kylvokone') {
    state.pops.push({ id: pad.kind, x: pad.x, y: pad.y, t: 0 });
  }
  if (pad.kind === 'upgrade' || pad.kind === 'machineUpgrade') {
    state.pops.push({ id: pad.id, x: pad.x, y: pad.y, t: 0 });
  }
  if (pad.kind === 'tyonjohtaja') {
    state.pops.push({ id: pad.id, x: pad.x, y: pad.y, t: 0 });
  }
  syncBuildings(state);
  syncUnlockSpawns(state);
  scanPrestigeStars(state);
  state.audio.unlock();
  burst(state, pad.x, pad.y, '#fff6dc', 18);
  const done = pad.repeatable ? `${pad.label} ${pad.level}` : `${pad.label} avattu!`;
  state.floaters.push({ x: pad.x, y: pad.y - 40, text: done, life: 1.4, color: '#fff6dc' });
  state.persist();
}

export function syncUnlockSpawns(state: GameState): void {
  const counts: { kind: 'renki' | 'kuljettaja' | 'mekaanikko' | 'myyja' | 'kassalahetti'; id: string }[] = [
    { kind: 'renki', id: 'unlock-renki' },
    { kind: 'kuljettaja', id: 'unlock-kuljettaja' },
    { kind: 'mekaanikko', id: 'unlock-mekaanikko' },
    { kind: 'myyja', id: 'unlock-myyja' },
    { kind: 'kassalahetti', id: 'unlock-kassalahetti' },
  ];
  for (const row of counts) {
    const want = state.pads.find((p) => p.id === row.id)?.level ?? 0;
    const have = state.workers.filter((w) => w.kind === row.kind).length;
    for (let i = have; i < want; i++) spawnWorker(state, row.kind);
  }
  const machines: { kind: 'traktori' | 'puimuri' | 'kuljetusauto' | 'kylvokone'; id: string; up?: string }[] = [
    { kind: 'traktori', id: 'unlock-traktori', up: 'upgrade-traktori' },
    { kind: 'puimuri', id: 'unlock-puimuri', up: 'upgrade-puimuri' },
    { kind: 'kuljetusauto', id: 'unlock-kuljetusauto' },
    { kind: 'kylvokone', id: 'unlock-kylvokone' },
  ];
  for (const row of machines) {
    if (!state.pads.find((p) => p.id === row.id)?.unlocked) continue;
    if (!state.machines.some((m) => m.kind === row.kind)) spawnMachine(state, row.kind);
    const machine = state.machines.find((m) => m.kind === row.kind);
    if (machine) machine.level = 1 + (row.up ? (state.pads.find((p) => p.id === row.up)?.level ?? 0) : 0);
  }
  noteMachine(state);
  syncForemanFromPads(state);
}

export function buyUpgrade(state: GameState, id: UpgradeId): void {
  const level = state.save.upgrades[id];
  const cost = upgradeCost(id, level);
  if (level >= UPGRADE_INFO[id].max || spendableCash(state) < cost) return;
  spendCash(state, cost);
  state.save.upgrades[id] += 1;
  refreshCapacity(state);
  refreshUpgradePanel(state);
  state.audio.unlock();
  state.persist();
}

export function cashCourierLevel(state: GameState): number {
  return state.pads.find((p) => p.id === 'unlock-kassalahetti')?.level ?? 0;
}

export function cashCourierReady(state: GameState): boolean {
  return state.save.tutorialDone || state.coins > 0 || state.carriedCash > 0 || state.cashPile > 0;
}

export function cashCourierCost(level: number): number {
  return Math.round(CASH_COURIER_BASE_COST * Math.pow(1.7, Math.max(0, level)));
}

export function cashCourierCapacity(state: GameState): number {
  return 16 + state.save.upgrades.workerSpeed * 2 + Math.max(0, cashCourierLevel(state) - 1) * 4;
}

export function cashCourierSpeed(state: GameState): number {
  return workerSpeedFor(state.save.upgrades.workerSpeed) + 8;
}

export function buyCashCourier(state: GameState): void {
  const pad = state.pads.find((p) => p.id === 'unlock-kassalahetti');
  if (!pad || pad.level >= CASH_COURIER_MAX || !cashCourierReady(state)) return;
  const cost = cashCourierCost(pad.level);
  if (spendableCash(state) < cost) return;
  spendCash(state, cost);
  pad.level += 1;
  pad.unlocked = pad.level >= CASH_COURIER_MAX;
  pad.remaining = pad.unlocked ? 0 : cashCourierCost(pad.level);
  syncUnlockSpawns(state);
  refreshUpgradePanel(state);
  state.audio.unlock();
  state.floaters.push({
    x: state.player.x,
    y: state.player.y - 30,
    text: pad.level === 1 ? 'Kassalähetti palkattu!' : `Kassalähetti ${pad.level}`,
    life: 1.2,
    color: '#fff6dc',
  });
  state.persist();
}

export function refreshUpgradePanel(state: GameState): void {
  state.ui.renderUpgrades(
    state.save.upgrades,
    spendableCash(state),
    (next) => buyUpgrade(state, next),
    {
      level: cashCourierLevel(state),
      max: CASH_COURIER_MAX,
      cost: cashCourierCost(cashCourierLevel(state)),
      ready: cashCourierReady(state),
      capacity: cashCourierCapacity(state),
      speed: Math.round(cashCourierSpeed(state)),
    },
    () => buyCashCourier(state),
  );
}

export function buyLicense(state: GameState, id: LicenseId): void {
  const info = LICENSE_INFO[id];
  if (!info.repeatable && state.licenses[id] > 0) return;
  if (id !== 'lahiruoka') {
    const idx = LICENSE_ORDER.indexOf(id);
    const prev = LICENSE_ORDER[idx - 1];
    if (prev && state.licenses[prev] <= 0) return;
  }
  const cost = licenseCost(id, state.licenses);
  if (spendableCash(state) < cost) return;
  spendCash(state, cost);
  state.licenses[id] += 1;
  if (id === 'imperiumi') state.stars += 1;
  state.ui.renderLicenses(state.licenses, spendableCash(state), (next) => buyLicense(state, next));
  state.audio.unlock();
  state.floaters.push({ x: state.player.x, y: state.player.y - 30, text: `${info.name} ostettu!`, life: 1.3, color: '#fff6dc' });
  state.persist();
}

export function refreshCapacity(state: GameState): void {
  applyCrateCapacity(state);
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
  const workers = state.workers.length;
  const machines = state.machines.length;
  const capped = Math.min(elapsed, 8 * 3600);
  state.save.lastSave = Date.now();
  if (workers + machines <= 0) {
    state.persist();
    return;
  }
  const rate = workers * 0.55 + machines * 1.1 + state.stars * 0.15;
  const earned = Math.floor(capped * rate);
  if (earned <= 0) {
    state.persist();
    return;
  }
  state.cashPile += earned;
  if (shouldShowReturnCard(capped, earned, state.save.tutorialDone)) {
    state.ui.showReturn(capped, earned, state.cashPile);
  } else {
    state.ui.showOffline(capped, earned);
  }
  state.persist();
}

export function landUnlocked(state: GameState, landId?: string): boolean {
  if (!landId) return true;
  if (landId === 'lansi') return Boolean(state.pads.find((p) => p.id === 'unlock-lansi')?.unlocked);
  if (landId === 'etela') return Boolean(state.pads.find((p) => p.id === 'unlock-etela')?.unlocked);
  return true;
}

export function stationCap(level: number): number {
  return processorCap(level);
}
