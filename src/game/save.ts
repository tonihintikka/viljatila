import { ITEMS, SAVE_KEY, UPGRADE_INFO, createPads, emptyLicenses } from './config';
import type {
  ExportState,
  ItemId,
  Licenses,
  Processor,
  SaveData,
  SavedContract,
  ShopState,
  UpgradeId,
  Upgrades,
} from './types';
import { sanitizeAchievements } from './systems/achievements';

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
  const upgrades = { capacity: 0, speed: 0, harvest: 0, workerSpeed: 0 };
  const ids: UpgradeId[] = ['capacity', 'speed', 'harvest', 'workerSpeed'];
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

function emptyProcessor(): Processor {
  return { unlocked: false, input: 0, output: 0, timer: 0, level: 1 };
}

function sanitizeProcessor(value: unknown, fallback: Processor): Processor {
  const src = value && typeof value === 'object' ? (value as Partial<Processor>) : {};
  return {
    unlocked: Boolean(src.unlocked ?? fallback.unlocked),
    input: sanitizeCashPile(src.input),
    output: sanitizeCashPile(src.output),
    timer: sanitizeMoney(src.timer),
    level: Math.max(1, sanitizeLevel(src.level ?? fallback.level, 5) || 1),
  };
}

function emptyShop(): ShopState {
  return { unlocked: false, stock: {}, level: 1 };
}

function sanitizeShop(value: unknown): ShopState {
  const src = value && typeof value === 'object' ? (value as Partial<ShopState>) : {};
  const stock: ShopState['stock'] = {};
  if (src.stock && typeof src.stock === 'object') {
    for (const [key, amount] of Object.entries(src.stock)) {
      if (key in ITEMS) stock[key as ItemId] = sanitizeCashPile(amount);
    }
  }
  return {
    unlocked: Boolean(src.unlocked),
    stock,
    level: Math.max(1, sanitizeLevel(src.level ?? 1, 5) || 1),
  };
}

function emptyExport(): ExportState {
  return { unlocked: false, level: 1, needs: [], cooldown: 0, ready: false };
}

function sanitizeExport(value: unknown): ExportState {
  const src = value && typeof value === 'object' ? (value as Partial<ExportState>) : {};
  const needs = Array.isArray(src.needs)
    ? src.needs
        .filter((need) => need && typeof need.item === 'string' && need.item in ITEMS)
        .map((need) => ({
          item: need.item,
          needed: Math.max(1, sanitizeCashPile(need.needed) || 1),
          delivered: sanitizeCashPile(need.delivered),
        }))
    : [];
  return {
    unlocked: Boolean(src.unlocked),
    level: Math.max(1, sanitizeLevel(src.level ?? 1, 5) || 1),
    needs,
    cooldown: sanitizeMoney(src.cooldown),
    ready: Boolean(src.ready),
  };
}

function sanitizeLicenses(value: unknown): Licenses {
  const src = value && typeof value === 'object' ? (value as Partial<Licenses>) : {};
  const licenses = emptyLicenses();
  licenses.lahiruoka = sanitizeLevel(src.lahiruoka, 1);
  licenses.luomu = sanitizeLevel(src.luomu, 1);
  licenses.vienti = sanitizeLevel(src.vienti, 1);
  licenses.jakelu = sanitizeLevel(src.jakelu, 1);
  licenses.imperiumi = sanitizeLevel(src.imperiumi, 99);
  return licenses;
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
    mill: emptyProcessor(),
    bakery: emptyProcessor(),
    oilPress: emptyProcessor(),
    brewery: emptyProcessor(),
    shop: emptyShop(),
    exportDock: emptyExport(),
    licenses: emptyLicenses(),
    stars: 0,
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
      oilPress: sanitizeProcessor(parsed.oilPress, base.oilPress),
      brewery: sanitizeProcessor(parsed.brewery, base.brewery),
      shop: sanitizeShop(parsed.shop),
      exportDock: sanitizeExport(parsed.exportDock),
      licenses: sanitizeLicenses(parsed.licenses),
      stars: sanitizeCashPile(parsed.stars),
      muted: Boolean(parsed.muted),
      lastSave: typeof parsed.lastSave === 'number' && Number.isFinite(parsed.lastSave) ? parsed.lastSave : Date.now(),
      player: { x: playerX, y: playerY },
      carry: sanitizeCarry(parsed.carry),
      marketStock: sanitizeCarry(parsed.marketStock),
      tutorialDone: Boolean(parsed.tutorialDone),
      goldenFields: sanitizeGoldenFields(parsed.goldenFields),
      rushStreak: sanitizeCashPile(parsed.rushStreak),
      contracts: sanitizeContracts(parsed.contracts),
      goldenHarvested: sanitizeCashPile(parsed.goldenHarvested),
      achievements: sanitizeAchievements(parsed.achievements),
      prestigeChain: sanitizeCashPile(parsed.prestigeChain),
      lifetimeRevenue: sanitizeMoney(parsed.lifetimeRevenue),
      starFlags: sanitizeStarFlags(parsed.starFlags),
      starBase: parsed.starBase === undefined ? undefined : sanitizeCashPile(parsed.starBase),
      foremanLevel: sanitizeLevel(parsed.foremanLevel, 3),
      session: parsed.session,
      demand: sanitizeDemand(parsed.demand),
    };
  } catch {
    return defaultSave();
  }
}

function sanitizeDemand(value: unknown): SaveData['demand'] {
  if (!value || typeof value !== 'object') return undefined;
  const src = value as Partial<NonNullable<SaveData['demand']>>;
  const asked: NonNullable<SaveData['demand']>['asked'] = {};
  if (src.asked && typeof src.asked === 'object') {
    for (const [key, n] of Object.entries(src.asked)) if (key in ITEMS) asked[key as ItemId] = sanitizeCashPile(n);
  }
  return { asked, served: sanitizeCashPile(src.served) };
}

function sanitizeGoldenFields(value: unknown): Record<string, number[]> | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const out: Record<string, number[]> = {};
  for (const [id, flags] of Object.entries(value as Record<string, unknown>)) {
    if (!Array.isArray(flags)) continue;
    out[id] = flags.map((flag) => (flag ? 1 : 0));
  }
  return out;
}

function sanitizeStarFlags(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.filter((flag): flag is string => typeof flag === 'string' && flag.length > 0 && flag.length < 40).slice(0, 32);
}

function sanitizeContracts(value: unknown): SavedContract[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const rows: SavedContract[] = [];
  for (const row of value) {
    if (!row || typeof row !== 'object') continue;
    const src = row as Partial<SavedContract>;
    if (typeof src.label !== 'string' || typeof src.kind !== 'string') continue;
    rows.push({
      id: typeof src.id === 'string' ? src.id : `c${rows.length + 1}`,
      kind: src.kind,
      item: typeof src.item === 'string' && src.item in ITEMS ? (src.item as SavedContract['item']) : undefined,
      needed: Math.max(1, sanitizeCashPile(src.needed) || 1),
      progress: sanitizeCashPile(src.progress),
      reward: Math.max(8, sanitizeCashPile(src.reward) || 24),
      label: src.label,
    });
  }
  return rows.slice(0, 3);
}

let savesLocked = false;

export function lockSaves(): void {
  savesLocked = true;
}

export function writeSave(data: SaveData): void {
  if (savesLocked) return;
  data.lastSave = Date.now();
  localStorage.setItem(SAVE_KEY, JSON.stringify(data));
}

export function clearSave(): void {
  lockSaves();
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key) continue;
    if (key === SAVE_KEY || key.startsWith('viljatila')) keys.push(key);
  }
  for (const key of keys) localStorage.removeItem(key);
}
