import type { CropDef, CropId, ItemDef, ItemId, UnlockPad, UpgradeId } from './types';

export const SAVE_KEY = 'viljatila-save-v1';

export const WORLD = { w: 2100, h: 1960 };

export const WORLD_SCALE = 0.058;

export const PLAYER_RADIUS = 16;

export const CASH_PILE_CAP = 80;
export const CASH_NEAR_FULL = 0.82;
export const STAFF_TOOL_LEVEL = 2;
export const MACHINE_SERVICE_SECONDS = 0.8;
export const WORKER_TIRED_CYCLES = 5;
export const RUSH_ORDER_AMOUNT = 12;
export const RUSH_ORDER_SECONDS = 28;
export const MARKET_STACK_CAP = 48;
export const STATION_STACK_CAP = 40;

export function wx(x: number): number {
  return x * WORLD_SCALE;
}

export function wz(y: number): number {
  return y * WORLD_SCALE;
}

export const CROPS: Record<CropId, CropDef> = {
  vehna: { id: 'vehna', name: 'Vehnä', value: 2, growSeconds: 7.5, stem: '#6aa33a', head: '#e8c547' },
  ohra: { id: 'ohra', name: 'Ohra', value: 4, growSeconds: 9, stem: '#7aaa42', head: '#d9c27a' },
  maissi: { id: 'maissi', name: 'Maissi', value: 7, growSeconds: 11, stem: '#4f8f32', head: '#f0d24a' },
  auringonkukka: {
    id: 'auringonkukka',
    name: 'Auringonkukka',
    value: 12,
    growSeconds: 13,
    stem: '#3f7d2c',
    head: '#f2b21b',
  },
};

export const ITEMS: Record<ItemId, ItemDef> = {
  vehna: { id: 'vehna', name: 'Vehnä', value: 2, color: '#e8c547' },
  ohra: { id: 'ohra', name: 'Ohra', value: 4, color: '#d9c27a' },
  maissi: { id: 'maissi', name: 'Maissi', value: 7, color: '#f0d24a' },
  auringonkukka: { id: 'auringonkukka', name: 'Auringonkukka', value: 12, color: '#f2b21b' },
  jauho: { id: 'jauho', name: 'Jauho', value: 8, color: '#f3efe2' },
  leipa: { id: 'leipa', name: 'Leipä', value: 18, color: '#c9843a' },
};

export const TOOL_NAMES = [
  'Sirppi',
  'Sirppi',
  'Pitkä viikate',
  'Kaksoisviikatteet',
  'Myrskyviikate',
  'Myrskyviikate',
  'Myrskyviikate',
] as const;

export const BACKPACK_NAMES = [
  'Kangaspussi',
  'Nahkareppu',
  'Nahkareppu',
  'Vahvistettu farmirinkka',
  'Vahvistettu farmirinkka',
  'Suurrinkka',
  'Suurrinkka',
  'Kultareunainen mestaririnkka',
  'Kultareunainen mestaririnkka',
] as const;

export const UPGRADE_INFO: Record<
  UpgradeId,
  { name: string; blurb: string; baseCost: number; max: number }
> = {
  capacity: { name: 'Reppu (Kantokyky)', blurb: ' isompi reppu ja enemmän säkkejä selkään', baseCost: 28, max: 8 },
  speed: { name: 'Juoksunopeus', blurb: ' johtaja liikkuu rivakammin', baseCost: 26, max: 8 },
  harvest: { name: 'Välineet', blurb: ' parempi korjuuväline ja laajempi kaari', baseCost: 32, max: 6 },
  workerSpeed: { name: 'Työntekijöiden nopeus', blurb: ' rengit ja kantajat kiiruhtavat', baseCost: 40, max: 8 },
};

export function upgradeCost(id: UpgradeId, level: number): number {
  return Math.round(UPGRADE_INFO[id].baseCost * Math.pow(1.62, level));
}

export function toolNameFor(level: number): string {
  const idx = Math.max(0, Math.min(TOOL_NAMES.length - 1, Math.floor(level)));
  return TOOL_NAMES[idx];
}

export function nextToolName(level: number): string {
  const current = toolNameFor(level);
  for (let i = Math.floor(level) + 1; i < TOOL_NAMES.length; i++) {
    if (TOOL_NAMES[i] !== current) return TOOL_NAMES[i];
  }
  return current;
}

export function backpackNameFor(level: number): string {
  const idx = Math.max(0, Math.min(BACKPACK_NAMES.length - 1, Math.floor(level)));
  return BACKPACK_NAMES[idx];
}

export function nextBackpackName(level: number): string {
  const current = backpackNameFor(level);
  for (let i = Math.floor(level) + 1; i < BACKPACK_NAMES.length; i++) {
    if (BACKPACK_NAMES[i] !== current) return BACKPACK_NAMES[i];
  }
  return current;
}

export function backpackTier(level: number): number {
  const n = Math.max(0, Math.floor(level));
  if (n <= 0) return 0;
  if (n <= 2) return 1;
  if (n <= 4) return 2;
  if (n <= 6) return 3;
  return 4;
}

export function toolTier(level: number): number {
  const n = Math.max(0, Math.floor(level));
  if (n <= 1) return 0;
  if (n === 2) return 1;
  if (n === 3) return 2;
  return 3;
}

export function capacityFor(level: number, silo: boolean): number {
  return 8 + level * 4 + (silo ? 6 : 0);
}

export function speedFor(level: number): number {
  return 112 + level * 12;
}

export function harvestRadiusFor(level: number): number {
  const tier = toolTier(level);
  if (tier <= 0) return 24 + level * 3;
  if (tier === 1) return 38;
  if (tier === 2) return 56;
  return 74 + Math.max(0, level - 4) * 4;
}

export function harvestIntervalFor(level: number): number {
  const tier = toolTier(level);
  if (tier <= 0) return Math.max(0.16, 0.28 - level * 0.04);
  if (tier === 1) return 0.16;
  if (tier === 2) return 0.11;
  return Math.max(0.06, 0.09 - Math.max(0, level - 4) * 0.01);
}

export function harvestCutsFor(level: number): number {
  const tier = toolTier(level);
  if (tier <= 0) return 1;
  if (tier === 1) return 2;
  if (tier === 2) return 5;
  return 8 + Math.max(0, level - 4);
}

export function workerSpeedFor(level: number): number {
  return 78 + level * 10;
}

export const BARN = { x: 900, y: 250, w: 200, h: 150 };
export const SELL_ZONE = { x: 860, y: 410, w: 180, h: 72 };
export const CASH_PAD = { x: 868, y: 528, w: 164, h: 92 };
export const CASH_PICKUP_RADIUS = 46;
export const MARKET_STALL = { x: 950, y: 448 };
export const ROAD = { x: 40, y: 392, w: 2020, h: 52 };
export const MARKET_STAND = { x: 1008, y: 448 };
export const LOADING_BAY = { x: 1124, y: 418 };
export const ROAD_LEFT = { x: 640, y: 418 };
export const ROAD_RIGHT = { x: 1380, y: 418 };
export const MILL = { x: 430, y: 300, w: 150, h: 150 };
export const MILL_IN = { x: 400, y: 460, w: 90, h: 54 };
export const MILL_OUT = { x: 510, y: 460, w: 90, h: 54 };
export const BAKERY = { x: 1420, y: 300, w: 170, h: 140 };
export const BAKERY_IN = { x: 1390, y: 450, w: 90, h: 54 };
export const BAKERY_OUT = { x: 1500, y: 450, w: 90, h: 54 };
export const SILO = { x: 1140, y: 250, w: 70, h: 120 };
export const OFFICE = { x: 1268, y: 258, w: 148, h: 118 };
export const OFFICE_DROP = { x: 1254, y: 384, w: 168, h: 72 };
export const WORKSHOP = { x: 708, y: 268, w: 132, h: 108 };
export const WORKSHOP_PAD = { x: 774, y: 430 };
export const UPGRADE_PAD = WORKSHOP_PAD;

export const FIELD_DEFS: { id: string; crop: CropId; x: number; y: number; w: number; h: number; startUnlocked: boolean }[] = [
  { id: 'pelto-vehna-1', crop: 'vehna', x: 700, y: 620, w: 300, h: 230, startUnlocked: true },
  { id: 'pelto-vehna-2', crop: 'vehna', x: 1100, y: 620, w: 300, h: 230, startUnlocked: false },
  { id: 'pelto-ohra', crop: 'ohra', x: 700, y: 920, w: 300, h: 230, startUnlocked: false },
  { id: 'pelto-maissi', crop: 'maissi', x: 1100, y: 920, w: 300, h: 230, startUnlocked: false },
  { id: 'pelto-kukka', crop: 'auringonkukka', x: 900, y: 1220, w: 320, h: 240, startUnlocked: false },
];

export function createPads(): UnlockPad[] {
  return [
    {
      id: 'unlock-vehna-2',
      kind: 'field',
      label: 'Uusi pelto',
      detail: 'Vehnäpelto',
      x: 1040,
      y: 560,
      cost: 72,
      remaining: 72,
      unlocked: false,
      repeatable: false,
      level: 0,
      maxLevel: 1,
      requires: [],
      fieldId: 'pelto-vehna-2',
    },
    {
      id: 'unlock-renki',
      kind: 'renki',
      label: 'Renki',
      detail: 'Sadonkorjaaja',
      x: 760,
      y: 500,
      cost: 140,
      remaining: 140,
      unlocked: false,
      repeatable: true,
      level: 0,
      maxLevel: 4,
      requires: [],
      minHarvest: STAFF_TOOL_LEVEL,
    },
    {
      id: 'unlock-ohra',
      kind: 'field',
      label: 'Ohrapelto',
      detail: 'Arvokkaampi sato',
      x: 640,
      y: 880,
      cost: 180,
      remaining: 180,
      unlocked: false,
      repeatable: false,
      level: 0,
      maxLevel: 1,
      requires: ['unlock-vehna-2'],
      fieldId: 'pelto-ohra',
    },
    {
      id: 'unlock-mylly',
      kind: 'mill',
      label: 'Mylly',
      detail: 'Vehnä → jauho',
      x: 500,
      y: 540,
      cost: 240,
      remaining: 240,
      unlocked: false,
      repeatable: false,
      level: 0,
      maxLevel: 1,
      requires: ['unlock-vehna-2'],
    },
    {
      id: 'unlock-kuljettaja',
      kind: 'kuljettaja',
      label: 'Kuljettaja',
      detail: 'Kantaja',
      x: 760,
      y: 430,
      cost: 200,
      remaining: 200,
      unlocked: false,
      repeatable: true,
      level: 0,
      maxLevel: 3,
      requires: ['unlock-renki'],
      minHarvest: STAFF_TOOL_LEVEL,
    },
    {
      id: 'unlock-traktori',
      kind: 'traktori',
      label: 'Traktori',
      detail: 'Partioi peltoja',
      x: 1240,
      y: 500,
      cost: 340,
      remaining: 340,
      unlocked: false,
      repeatable: false,
      level: 0,
      maxLevel: 1,
      requires: ['unlock-renki'],
    },
    {
      id: 'unlock-maissi',
      kind: 'field',
      label: 'Maissipelto',
      detail: 'Makea sato',
      x: 1460,
      y: 880,
      cost: 380,
      remaining: 380,
      unlocked: false,
      repeatable: false,
      level: 0,
      maxLevel: 1,
      requires: ['unlock-ohra'],
      fieldId: 'pelto-maissi',
    },
    {
      id: 'unlock-leipomo',
      kind: 'bakery',
      label: 'Leipomo',
      detail: 'Jauho → leipä',
      x: 1500,
      y: 540,
      cost: 460,
      remaining: 460,
      unlocked: false,
      repeatable: false,
      level: 0,
      maxLevel: 1,
      requires: ['unlock-mylly'],
    },
    {
      id: 'unlock-silo',
      kind: 'silo',
      label: 'Siilo',
      detail: '+arvo ja kantokyky',
      x: 1174,
      y: 400,
      cost: 420,
      remaining: 420,
      unlocked: false,
      repeatable: false,
      level: 0,
      maxLevel: 1,
      requires: ['unlock-mylly'],
    },
    {
      id: 'unlock-kukka',
      kind: 'field',
      label: 'Kukkapelto',
      detail: 'Auringonkukka',
      x: 1060,
      y: 1180,
      cost: 540,
      remaining: 540,
      unlocked: false,
      repeatable: false,
      level: 0,
      maxLevel: 1,
      requires: ['unlock-maissi'],
      fieldId: 'pelto-kukka',
    },
    {
      id: 'unlock-puimuri',
      kind: 'puimuri',
      label: 'Puimuri',
      detail: 'Leveä korjuu',
      x: 1240,
      y: 430,
      cost: 680,
      remaining: 680,
      unlocked: false,
      repeatable: false,
      level: 0,
      maxLevel: 1,
      requires: ['unlock-traktori'],
    },
  ];
}

export const OBSTACLES = [
  { x: BARN.x, y: BARN.y, w: BARN.w, h: BARN.h },
  { x: MILL.x, y: MILL.y, w: MILL.w, h: MILL.h },
  { x: BAKERY.x, y: BAKERY.y, w: BAKERY.w, h: BAKERY.h },
  { x: OFFICE.x, y: OFFICE.y, w: OFFICE.w, h: OFFICE.h },
  { x: WORKSHOP.x, y: WORKSHOP.y, w: WORKSHOP.w, h: WORKSHOP.h },
];
