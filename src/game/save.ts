import { ITEMS, SAVE_KEY, UPGRADE_INFO, createPads } from './config';
import type { ItemId, SaveData, UpgradeId, Upgrades } from './types';

function sanitizeCarry(value: unknown): ItemId[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is ItemId => typeof item === 'string' && item in ITEMS);
}

function sanitizeMoney(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return 0;
  return value;
}

function sanitizeCashPile(value: unknown): number {
  return Math.floor(sanitizeMoney(value));
}

function sanitizeLevel(value: unknown, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return 0;
  return Math.min(max, Math.floor(value));
}

function sanitizeUpgrades(value: unknown): Upgrades {
  const src = value && typeof value === 'object' ? (value as Partial<Upgrades>) : {};
  const ids: UpgradeId[] = ['capacity', 'speed', 'harvest', 'workerSpeed'];
  const upgrades = { capacity: 0, speed: 0, harvest: 0, workerSpeed: 0 };
  for (const id of ids) upgrades[id] = sanitizeLevel(src[id], UPGRADE_INFO[id].max);
  return upgrades;
}

function sanitizePads(value: unknown): SaveData['pads'] {
  const pads: SaveData['pads'] = {};
  const src = value && typeof value === 'object' ? (value as SaveData['pads']) : {};
  for (const pad of createPads()) {
    const saved = src[pad.id];
    const remainingRaw = saved && typeof saved.remaining === 'number' ? saved.remaining : pad.remaining;
    const remaining = Number.isFinite(remainingRaw) ? Math.max(0, remainingRaw) : pad.remaining;
    const level = sanitizeLevel(saved?.level, pad.maxLevel);
    const unlocked = Boolean(saved?.unlocked) || (!pad.repeatable && level > 0);
    pads[pad.id] = {
      remaining: unlocked && !pad.repeatable ? 0 : remaining,
      unlocked,
      level,
    };
  }
  return pads;
}

function sanitizeProcessor(value: unknown, fallback: SaveData['mill']): SaveData['mill'] {
  const src = value && typeof value === 'object' ? (value as Partial<SaveData['mill']>) : {};
  return {
    unlocked: Boolean(src.unlocked ?? fallback.unlocked),
    input: sanitizeCashPile(src.input),
    output: sanitizeCashPile(src.output),
    timer: sanitizeMoney(src.timer),
  };
}

export function defaultSave(): SaveData {
  const pads: SaveData['pads'] = {};
  for (const pad of createPads()) {
    pads[pad.id] = { remaining: pad.remaining, unlocked: false, level: 0 };
  }
  return {
    version: 1,
    coins: 0,
    cashPile: 0,
    carriedCash: 0,
    upgrades: { capacity: 0, speed: 0, harvest: 0, workerSpeed: 0 },
    pads,
    fields: {},
    mill: { unlocked: false, input: 0, output: 0, timer: 0 },
    bakery: { unlocked: false, input: 0, output: 0, timer: 0 },
    muted: false,
    lastSave: Date.now(),
    player: { x: 900, y: 560 },
    carry: [],
    marketStock: [],
    tutorialDone: false,
  };
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (parsed.version !== 1) return defaultSave();
    const base = defaultSave();
    const playerX = typeof parsed.player?.x === 'number' && Number.isFinite(parsed.player.x) ? parsed.player.x : base.player.x;
    const playerY = typeof parsed.player?.y === 'number' && Number.isFinite(parsed.player.y) ? parsed.player.y : base.player.y;
    return {
      ...base,
      coins: sanitizeMoney(parsed.coins),
      cashPile: sanitizeCashPile(parsed.cashPile),
      carriedCash: sanitizeCashPile(parsed.carriedCash),
      upgrades: sanitizeUpgrades(parsed.upgrades),
      pads: sanitizePads(parsed.pads),
      fields: parsed.fields && typeof parsed.fields === 'object' ? parsed.fields : {},
      mill: sanitizeProcessor(parsed.mill, base.mill),
      bakery: sanitizeProcessor(parsed.bakery, base.bakery),
      muted: Boolean(parsed.muted),
      lastSave: typeof parsed.lastSave === 'number' && Number.isFinite(parsed.lastSave) ? parsed.lastSave : Date.now(),
      player: { x: playerX, y: playerY },
      carry: sanitizeCarry(parsed.carry),
      marketStock: sanitizeCarry(parsed.marketStock),
      tutorialDone: Boolean(parsed.tutorialDone),
    };
  } catch {
    return defaultSave();
  }
}

export function writeSave(data: SaveData): void {
  data.lastSave = Date.now();
  localStorage.setItem(SAVE_KEY, JSON.stringify(data));
}

export function clearSave(): void {
  localStorage.removeItem(SAVE_KEY);
}
