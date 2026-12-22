import { ITEMS, SAVE_KEY, createPads } from './config';
import type { ItemId, SaveData } from './types';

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

export function defaultSave(): SaveData {
  const pads: SaveData['pads'] = {};
  for (const pad of createPads()) {
    pads[pad.id] = { remaining: pad.remaining, unlocked: false, level: 0 };
  }
  return {
    version: 1,
    coins: 0,
    cashPile: 0,
    upgrades: { capacity: 0, speed: 0, harvest: 0, workerSpeed: 0 },
    pads,
    fields: {},
    mill: { unlocked: false, input: 0, output: 0, timer: 0 },
    bakery: { unlocked: false, input: 0, output: 0, timer: 0 },
    muted: false,
    lastSave: Date.now(),
    player: { x: 900, y: 560 },
    carry: [],
    tutorialDone: false,
  };
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw) as SaveData;
    if (parsed.version !== 1) return defaultSave();
    const base = defaultSave();
    return {
      ...base,
      ...parsed,
      upgrades: { ...base.upgrades, ...parsed.upgrades },
      pads: { ...base.pads, ...parsed.pads },
      mill: { ...base.mill, ...parsed.mill },
      bakery: { ...base.bakery, ...parsed.bakery },
      player: { ...base.player, ...parsed.player },
      carry: sanitizeCarry(parsed.carry),
      coins: sanitizeMoney(parsed.coins),
      cashPile: sanitizeCashPile(parsed.cashPile),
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
