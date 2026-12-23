import type {
  BuildingId,
  CropDef,
  CropId,
  ItemDef,
  ItemId,
  LicenseId,
  Licenses,
  UnlockPad,
  UpgradeId,
  MachineKind,
} from './types';

export const SAVE_KEY = 'viljatila-save-v1';

export const WORLD = { w: 2760, h: 2520 };

export const WORLD_SCALE = 0.058;

export const PLAYER_RADIUS = 16;

export const CASH_CAP_BASE = 120;
export const CASH_CAP_PER_LEVEL = 30;
export const COURIER_LOAD_SHARE = 0.3;
export const FOREMAN_SHIFT_SECONDS = [100, 130, 160];
export const MACHINE_LOAD: Record<MachineKind, number> = { traktori: 16, puimuri: 26, kuljetusauto: 32, kylvokone: 0 };
export const CASH_NEAR_FULL = 0.82;
export const STAFF_TOOL_LEVEL = 2;
export const MACHINE_SERVICE_SECONDS = 0.8;
export const WORKER_TIRED_CYCLES = 8;
export const WORKER_SHIFT_SECONDS = 150;
export const RUSH_ORDER_AMOUNT = 12;
export const RUSH_ORDER_SECONDS = 40;
export const MARKET_STACK_CAP = 48;
export const STATION_STACK_CAP = 40;
export const BUILDING_MAX_LEVEL = 5;

export function wx(x: number): number {
  return x * WORLD_SCALE;
}

export function wz(y: number): number {
  return y * WORLD_SCALE;
}

export const CROPS: Record<CropId, CropDef> = {
  vehna: {
    id: 'vehna',
    name: 'Vehnä',
    value: 2,
    growSeconds: 7.5,
    stem: '#6aa33a',
    head: '#e8c547',
    soil: 0x8a6232,
    spacingX: 20,
    spacingY: 22,
  },
  ohra: {
    id: 'ohra',
    name: 'Ohra',
    value: 4,
    growSeconds: 9,
    stem: '#8aaa4a',
    head: '#d9c27a',
    soil: 0x9a7340,
    spacingX: 20,
    spacingY: 22,
  },
  maissi: {
    id: 'maissi',
    name: 'Maissi',
    value: 7,
    growSeconds: 11,
    stem: '#4f8f32',
    head: '#f0d24a',
    soil: 0x6e4a28,
    spacingX: 28,
    spacingY: 30,
  },
  auringonkukka: {
    id: 'auringonkukka',
    name: 'Auringonkukka',
    value: 12,
    growSeconds: 13,
    stem: '#3f7d2c',
    head: '#f2b21b',
    soil: 0x5c3d22,
    spacingX: 34,
    spacingY: 36,
  },
  rypsi: {
    id: 'rypsi',
    name: 'Rypsi',
    value: 9,
    growSeconds: 10.5,
    stem: '#2f6a28',
    head: '#ffe14a',
    soil: 0x3f5a28,
    spacingX: 24,
    spacingY: 24,
  },
  mansikka: {
    id: 'mansikka',
    name: 'Mansikka',
    value: 14,
    growSeconds: 12,
    stem: '#2f7a34',
    head: '#d62828',
    soil: 0x3a2416,
    spacingX: 30,
    spacingY: 28,
  },
};

export const ITEMS: Record<ItemId, ItemDef> = {
  vehna: { id: 'vehna', name: 'Vehnä', value: 2, color: '#e8c547' },
  ohra: { id: 'ohra', name: 'Ohra', value: 4, color: '#d9c27a' },
  maissi: { id: 'maissi', name: 'Maissi', value: 7, color: '#f0d24a' },
  auringonkukka: { id: 'auringonkukka', name: 'Auringonkukka', value: 12, color: '#f2b21b' },
  rypsi: { id: 'rypsi', name: 'Rypsi', value: 9, color: '#ffe14a' },
  mansikka: { id: 'mansikka', name: 'Mansikka', value: 14, color: '#d62828' },
  jauho: { id: 'jauho', name: 'Jauho', value: 8, color: '#f3efe2' },
  leipa: { id: 'leipa', name: 'Leipä', value: 18, color: '#c9843a', artisan: true },
  oljy: { id: 'oljy', name: 'Kylmäpuristettu öljy', value: 36, color: '#e0b43a', artisan: true },
  tilajuoma: { id: 'tilajuoma', name: 'Tilajuoma', value: 32, color: '#c47a28', artisan: true },
};

export const TOOL_NAMES = [
  'Sirppi',
  'Pitkä viikate',
  'Kaksoisviikatteet',
  'Myrskyviikate',
  'Myrskyviikate',
  'Kultaviikate',
  'Kultaviikate',
  'Tähtiviikate',
  'Tähtiviikate',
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
  'Tähtirinkka',
  'Tähtirinkka',
  'Imperiumirinkka',
  'Imperiumirinkka',
] as const;

export const BOOT_NAMES = [
  'Työkengät',
  'Työkengät',
  'Kumisaappaat',
  'Kumisaappaat',
  'Juoksukengät',
  'Juoksukengät',
  'Maastokengät',
  'Maastokengät',
  'Pikasaappaat',
  'Pikasaappaat',
  'Tähtisaappaat',
  'Tähtisaappaat',
  'Imperiumisaappaat',
] as const;

export const UPGRADE_INFO: Record<
  UpgradeId,
  { name: string; blurb: string; baseCost: number; max: number }
> = {
  capacity: { name: 'Reppu (Kantokyky)', blurb: ' isompi reppu ja enemmän säkkejä selkään', baseCost: 28, max: 12 },
  speed: { name: 'Saappaat (Nopeus)', blurb: ' johtaja liikkuu rivakammin', baseCost: 26, max: 12 },
  harvest: { name: 'Välineet', blurb: ' parempi korjuuväline ja laajempi kaari', baseCost: 32, max: 8 },
  workerSpeed: { name: 'Työntekijöiden nopeus', blurb: ' henkilökunta kiiruhtaa', baseCost: 40, max: 10 },
};

export const LICENSE_INFO: Record<
  LicenseId,
  { name: string; blurb: string; cost: number; repeatable: boolean }
> = {
  lahiruoka: { name: 'Lähiruokamerkki', blurb: 'Myyntihinnat +12 %', cost: 2500, repeatable: false },
  luomu: { name: 'Luomusertifikaatti', blurb: 'Myyntihinnat +18 % ja enemmän asiakkaita', cost: 8000, repeatable: false },
  vienti: { name: 'Vientilisenssi', blurb: 'Vientisopimukset aukeavat, palkkiot +15 %', cost: 25000, repeatable: false },
  jakelu: { name: 'Kansainvälinen jakelusopimus', blurb: 'Rekat ja vientipalkkiot +22 %', cost: 75000, repeatable: false },
  imperiumi: { name: 'Tila-imperiumi', blurb: 'Toistettava taso: hinnat +8 % ja +1 tähti', cost: 250000, repeatable: true },
};

export const LICENSE_ORDER: LicenseId[] = ['lahiruoka', 'luomu', 'vienti', 'jakelu', 'imperiumi'];

export function upgradeCost(id: UpgradeId, level: number): number {
  return Math.round(UPGRADE_INFO[id].baseCost * Math.pow(1.62, level));
}

export function licenseCost(id: LicenseId, licenses: Licenses): number {
  const info = LICENSE_INFO[id];
  if (!info.repeatable) return info.cost;
  return Math.round(info.cost * Math.pow(1.38, licenses.imperiumi));
}

export function toolNameFor(level: number): string {
  const idx = Math.max(0, Math.min(TOOL_NAMES.length - 1, Math.floor(level)));
  return TOOL_NAMES[idx];
}

export function displayUpgradeLevel(level: number): number {
  return Math.max(0, Math.floor(level)) + 1;
}

export function nextToolName(level: number): string {
  return toolNameFor(Math.floor(level) + 1);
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

export function bootNameFor(level: number): string {
  const idx = Math.max(0, Math.min(BOOT_NAMES.length - 1, Math.floor(level)));
  return BOOT_NAMES[idx];
}

export function nextBootName(level: number): string {
  const current = bootNameFor(level);
  for (let i = Math.floor(level) + 1; i < BOOT_NAMES.length; i++) {
    if (BOOT_NAMES[i] !== current) return BOOT_NAMES[i];
  }
  return current;
}

export function backpackTier(level: number): number {
  const n = Math.max(0, Math.floor(level));
  if (n <= 0) return 0;
  if (n <= 2) return 1;
  if (n <= 4) return 2;
  if (n <= 6) return 3;
  if (n <= 8) return 4;
  if (n <= 10) return 5;
  return 6;
}

export function toolTier(level: number): number {
  const n = Math.max(0, Math.floor(level));
  if (n <= 0) return 0;
  if (n === 1) return 1;
  if (n === 2) return 2;
  if (n <= 4) return 3;
  return 4;
}

export function capacityFor(level: number, silo: boolean): number {
  return 8 + level * 4 + (silo ? 6 : 0);
}

export function speedFor(level: number): number {
  return 104 + level * 6;
}

export function harvestRadiusFor(level: number): number {
  const tier = toolTier(level);
  if (tier <= 0) return 24 + level * 3;
  if (tier === 1) return 38;
  if (tier === 2) return 56;
  if (tier === 3) return 74 + Math.max(0, level - 4) * 4;
  return 92 + Math.max(0, level - 6) * 3;
}

export function harvestIntervalFor(level: number): number {
  const tier = toolTier(level);
  if (tier <= 0) return Math.max(0.16, 0.28 - level * 0.04);
  if (tier === 1) return 0.16;
  if (tier === 2) return 0.11;
  if (tier === 3) return Math.max(0.06, 0.09 - Math.max(0, level - 4) * 0.01);
  return Math.max(0.045, 0.07 - Math.max(0, level - 6) * 0.008);
}

export function harvestCutsFor(level: number): number {
  const tier = toolTier(level);
  if (tier <= 0) return 1;
  if (tier === 1) return 2;
  if (tier === 2) return 5;
  if (tier === 3) return 8 + Math.max(0, level - 4);
  return 12 + Math.max(0, level - 6);
}

export function workerSpeedFor(level: number): number {
  return 72 + level * 5;
}

export function processorSeconds(base: number, level: number): number {
  return Math.max(0.28, base * Math.pow(0.86, Math.max(0, level - 1)));
}

export function processorCap(level: number): number {
  return STATION_STACK_CAP + Math.max(0, level - 1) * 10;
}

export function buildingValueBonus(level: number): number {
  return 1 + Math.max(0, level - 1) * 0.08;
}

export function emptyLicenses(): Licenses {
  return { lahiruoka: 0, luomu: 0, vienti: 0, jakelu: 0, imperiumi: 0 };
}

export const BARN = { x: 900, y: 250, w: 200, h: 150 };
export const SELL_ZONE = { x: 860, y: 410, w: 180, h: 72 };
export const CASH_PAD = { x: 868, y: 528, w: 164, h: 92 };
export const CASH_PICKUP_RADIUS = 46;
export const MARKET_STALL = { x: 950, y: 448 };
export const ROAD = { x: 40, y: 392, w: 2680, h: 52 };
export const MARKET_STAND = { x: 1008, y: 448 };
export const LOADING_BAY = { x: 1124, y: 418 };
export const ROAD_LEFT = { x: 640, y: 418 };
export const ROAD_RIGHT = { x: 2480, y: 418 };
export const MARKET_EXIT_RIGHT = { x: 1340, y: 418 };
export const CASH_COURIER_MAX = 3;
export const CASH_COURIER_BASE_COST = 190;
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
export const LICENSE_PAD = { x: 1338, y: 500 };
export const UPGRADE_PAD = WORKSHOP_PAD;

export const OILPRESS = { x: 1760, y: 560, w: 168, h: 140 };
export const OIL_IN = { x: 1730, y: 712, w: 90, h: 54 };
export const OIL_OUT = { x: 1840, y: 712, w: 90, h: 54 };
export const BREWERY = { x: 1760, y: 860, w: 176, h: 148 };
export const BREW_IN = { x: 1730, y: 1020, w: 90, h: 54 };
export const BREW_OUT = { x: 1844, y: 1020, w: 90, h: 54 };
export const SHOP = { x: 1988, y: 268, w: 188, h: 150 };
export const SHOP_IN = { x: 1960, y: 430, w: 110, h: 58 };
export const SHOP_STAND = { x: 2088, y: 448 };
export const EXPORT = { x: 2140, y: 860, w: 220, h: 150 };
export const EXPORT_IN = { x: 2160, y: 1024, w: 180, h: 64 };
export const EXPORT_BAY = { x: 2260, y: 418 };

export const FIELD_DEFS: {
  id: string;
  crop: CropId;
  x: number;
  y: number;
  w: number;
  h: number;
  startUnlocked: boolean;
  landId?: string;
}[] = [
  { id: 'pelto-vehna-1', crop: 'vehna', x: 700, y: 620, w: 300, h: 230, startUnlocked: true },
  { id: 'pelto-vehna-2', crop: 'vehna', x: 1100, y: 620, w: 300, h: 230, startUnlocked: false },
  { id: 'pelto-ohra', crop: 'ohra', x: 700, y: 920, w: 300, h: 230, startUnlocked: false },
  { id: 'pelto-maissi', crop: 'maissi', x: 1100, y: 920, w: 300, h: 230, startUnlocked: false },
  { id: 'pelto-kukka', crop: 'auringonkukka', x: 900, y: 1220, w: 320, h: 240, startUnlocked: false },
  { id: 'pelto-rypsi', crop: 'rypsi', x: 140, y: 700, w: 300, h: 230, startUnlocked: false, landId: 'lansi' },
  { id: 'pelto-mansikka', crop: 'mansikka', x: 700, y: 1560, w: 320, h: 230, startUnlocked: false, landId: 'etela' },
  { id: 'pelto-kukka-2', crop: 'auringonkukka', x: 1100, y: 1560, w: 320, h: 230, startUnlocked: false, landId: 'etela' },
];

function pad(
  partial: Omit<UnlockPad, 'remaining' | 'unlocked' | 'level'> & { remaining?: number; unlocked?: boolean; level?: number },
): UnlockPad {
  return {
    remaining: partial.cost,
    unlocked: false,
    level: 0,
    ...partial,
  };
}

export function createPads(): UnlockPad[] {
  return [
    pad({
      id: 'unlock-vehna-2',
      kind: 'field',
      label: 'Uusi pelto',
      detail: 'Vehnäpelto',
      x: 1072,
      y: 584,
      cost: 40,
      repeatable: false,
      maxLevel: 1,
      requires: [],
      fieldId: 'pelto-vehna-2',
    }),
    pad({
      id: 'unlock-renki',
      kind: 'renki',
      label: 'Renki',
      detail: 'Peltotyöntekijä',
      x: 620,
      y: 760,
      cost: 140,
      repeatable: true,
      maxLevel: 6,
      requires: [],
      minHarvest: STAFF_TOOL_LEVEL,
    }),
    pad({
      id: 'unlock-ohra',
      kind: 'field',
      label: 'Ohrapelto',
      detail: 'Arvokkaampi sato',
      x: 620,
      y: 1260,
      cost: 180,
      repeatable: false,
      maxLevel: 1,
      requires: ['unlock-vehna-2'],
      fieldId: 'pelto-ohra',
    }),
    pad({
      id: 'unlock-mylly',
      kind: 'mill',
      label: 'Mylly',
      detail: 'Vehnä → jauho',
      x: 500,
      y: 760,
      cost: 240,
      repeatable: false,
      maxLevel: 1,
      requires: ['unlock-vehna-2'],
    }),
    pad({
      id: 'unlock-kuljettaja',
      kind: 'kuljettaja',
      label: 'Kuljettaja',
      detail: 'Logistikko',
      x: 620,
      y: 1000,
      cost: 200,
      repeatable: true,
      maxLevel: 5,
      requires: ['unlock-renki'],
      minHarvest: STAFF_TOOL_LEVEL,
    }),
    pad({
      id: 'unlock-traktori',
      kind: 'traktori',
      label: 'Traktori',
      detail: 'Korjaa ja ajaa sadon perille',
      x: 1630,
      y: 700,
      cost: 340,
      repeatable: false,
      maxLevel: 1,
      requires: ['unlock-renki'],
    }),
    pad({
      id: 'unlock-maissi',
      kind: 'field',
      label: 'Maissipelto',
      detail: 'Makea sato',
      x: 1500,
      y: 1100,
      cost: 380,
      repeatable: false,
      maxLevel: 1,
      requires: ['unlock-ohra'],
      fieldId: 'pelto-maissi',
    }),
    pad({
      id: 'unlock-leipomo',
      kind: 'bakery',
      label: 'Leipomo',
      detail: 'Jauho → leipä',
      x: 1630,
      y: 580,
      cost: 460,
      repeatable: false,
      maxLevel: 1,
      requires: ['unlock-mylly'],
    }),
    pad({
      id: 'unlock-silo',
      kind: 'silo',
      label: 'Siilo',
      detail: '+arvo ja kantokyky',
      x: 1630,
      y: 820,
      cost: 420,
      repeatable: false,
      maxLevel: 1,
      requires: ['unlock-mylly'],
    }),
    pad({
      id: 'unlock-kukka',
      kind: 'field',
      label: 'Kukkapelto',
      detail: 'Auringonkukka',
      x: 1300,
      y: 1340,
      cost: 540,
      repeatable: false,
      maxLevel: 1,
      requires: ['unlock-maissi'],
      fieldId: 'pelto-kukka',
    }),
    pad({
      id: 'unlock-puimuri',
      kind: 'puimuri',
      label: 'Puimuri',
      detail: 'Leveä korjuu, iso säiliö',
      x: 1500,
      y: 820,
      cost: 680,
      repeatable: false,
      maxLevel: 1,
      requires: ['unlock-traktori'],
    }),
    pad({
      id: 'unlock-lansi',
      kind: 'land',
      label: 'Länsipelto',
      detail: 'Uusi tontti rypsille',
      x: 360,
      y: 588,
      cost: 980,
      repeatable: false,
      maxLevel: 1,
      requires: ['unlock-puimuri'],
    }),
    pad({
      id: 'unlock-rypsi',
      kind: 'field',
      label: 'Rypsipelto',
      detail: 'Keltainen kukkasato',
      x: 220,
      y: 1000,
      cost: 1180,
      repeatable: false,
      maxLevel: 1,
      requires: ['unlock-lansi'],
      fieldId: 'pelto-rypsi',
    }),
    pad({
      id: 'unlock-oljy',
      kind: 'oilpress',
      label: 'Öljynpuristamo',
      detail: 'Rypsi / kukka → öljy',
      x: 2100,
      y: 640,
      cost: 1680,
      repeatable: false,
      maxLevel: 1,
      requires: ['unlock-rypsi'],
    }),
    pad({
      id: 'unlock-etela',
      kind: 'land',
      label: 'Eteläpelto',
      detail: 'Mansikka ja kukat',
      x: 620,
      y: 1480,
      cost: 1460,
      repeatable: false,
      maxLevel: 1,
      requires: ['unlock-kukka'],
    }),
    pad({
      id: 'unlock-mansikka',
      kind: 'field',
      label: 'Mansikkapelto',
      detail: 'Makea marjasato',
      x: 620,
      y: 1680,
      cost: 1720,
      repeatable: false,
      maxLevel: 1,
      requires: ['unlock-etela'],
      fieldId: 'pelto-mansikka',
    }),
    pad({
      id: 'unlock-kukka-2',
      kind: 'field',
      label: 'Kukkapelto II',
      detail: 'Lisää auringonkukkaa',
      x: 1500,
      y: 1680,
      cost: 1880,
      repeatable: false,
      maxLevel: 1,
      requires: ['unlock-etela'],
      fieldId: 'pelto-kukka-2',
    }),
    pad({
      id: 'unlock-panimo',
      kind: 'brewery',
      label: 'Käsityöpanimo',
      detail: 'Ohra / vehnä → tilajuoma',
      x: 2000,
      y: 960,
      cost: 2100,
      repeatable: false,
      maxLevel: 1,
      requires: ['unlock-ohra', 'unlock-mylly'],
    }),
    pad({
      id: 'unlock-kauppa',
      kind: 'shop',
      label: 'Tilakauppa',
      detail: 'Kahvila ja artesaanimyynti',
      x: 2240,
      y: 560,
      cost: 2600,
      repeatable: false,
      maxLevel: 1,
      requires: ['unlock-leipomo'],
    }),
    pad({
      id: 'unlock-mekaanikko',
      kind: 'mekaanikko',
      label: 'Mekaanikko',
      detail: 'Huoltaa koneita',
      x: 600,
      y: 1120,
      cost: 920,
      repeatable: true,
      maxLevel: 2,
      requires: ['unlock-traktori'],
    }),
    pad({
      id: 'unlock-myyja',
      kind: 'myyja',
      label: 'Myyjä',
      detail: 'Pitää kaupan käynnissä',
      x: 2360,
      y: 680,
      cost: 1240,
      repeatable: true,
      maxLevel: 2,
      requires: ['unlock-kauppa'],
    }),
    pad({
      id: 'unlock-kylvokone',
      kind: 'kylvokone',
      label: 'Kylvökone',
      detail: 'Nopeampi kasvu',
      x: 1500,
      y: 980,
      cost: 1980,
      repeatable: false,
      maxLevel: 1,
      requires: ['unlock-traktori'],
    }),
    pad({
      id: 'unlock-kuljetusauto',
      kind: 'kuljetusauto',
      label: 'Kuljetusauto',
      detail: 'Kerää ja kuljettaa satoa',
      x: 1800,
      y: 1240,
      cost: 2480,
      repeatable: false,
      maxLevel: 1,
      requires: ['unlock-kuljettaja'],
    }),
    pad({
      id: 'unlock-vientipiha',
      kind: 'land',
      label: 'Vientipiha',
      detail: 'Rahtialue auki',
      x: 2040,
      y: 1080,
      cost: 3400,
      repeatable: false,
      maxLevel: 1,
      requires: ['unlock-kauppa', 'unlock-oljy'],
    }),
    pad({
      id: 'unlock-vienti',
      kind: 'export',
      label: 'Vientiterminaali',
      detail: 'Vientisopimukset',
      x: 2420,
      y: 820,
      cost: 4800,
      repeatable: false,
      maxLevel: 1,
      requires: ['unlock-vientipiha'],
    }),
    pad({
      id: 'upgrade-mylly',
      kind: 'upgrade',
      label: 'Myllyn päivitys',
      detail: 'Nopeampi jauhatus',
      x: 470,
      y: 1000,
      cost: 360,
      repeatable: true,
      maxLevel: BUILDING_MAX_LEVEL,
      requires: ['unlock-mylly'],
      buildingId: 'mill',
    }),
    pad({
      id: 'upgrade-leipomo',
      kind: 'upgrade',
      label: 'Leipomon päivitys',
      detail: 'Nopeampi paisto',
      x: 1500,
      y: 560,
      cost: 520,
      repeatable: true,
      maxLevel: BUILDING_MAX_LEVEL,
      requires: ['unlock-leipomo'],
      buildingId: 'bakery',
    }),
    pad({
      id: 'upgrade-oljy',
      kind: 'upgrade',
      label: 'Puristamon päivitys',
      detail: 'Enemmän öljyä',
      x: 1980,
      y: 800,
      cost: 740,
      repeatable: true,
      maxLevel: BUILDING_MAX_LEVEL,
      requires: ['unlock-oljy'],
      buildingId: 'oilpress',
    }),
    pad({
      id: 'upgrade-panimo',
      kind: 'upgrade',
      label: 'Panimon päivitys',
      detail: 'Nopeampi käyminen',
      x: 1860,
      y: 1140,
      cost: 860,
      repeatable: true,
      maxLevel: BUILDING_MAX_LEVEL,
      requires: ['unlock-panimo'],
      buildingId: 'brewery',
    }),
    pad({
      id: 'upgrade-kauppa',
      kind: 'upgrade',
      label: 'Kaupan päivitys',
      detail: 'Kalliimpi artesaanimyynti',
      x: 2240,
      y: 680,
      cost: 980,
      repeatable: true,
      maxLevel: BUILDING_MAX_LEVEL,
      requires: ['unlock-kauppa'],
      buildingId: 'shop',
    }),
    pad({
      id: 'upgrade-vienti',
      kind: 'upgrade',
      label: 'Terminaalin päivitys',
      detail: 'Isommat vientierät',
      x: 2440,
      y: 1100,
      cost: 1400,
      repeatable: true,
      maxLevel: BUILDING_MAX_LEVEL,
      requires: ['unlock-vienti'],
      buildingId: 'export',
    }),
    pad({
      id: 'unlock-kassalahetti',
      kind: 'kassalahetti',
      label: 'Kassalähetti',
      detail: 'Noutaa kassan ja tallettaa Tilitoimistoon',
      x: 240,
      y: 580,
      cost: CASH_COURIER_BASE_COST,
      repeatable: true,
      maxLevel: CASH_COURIER_MAX,
      requires: [],
    }),
    pad({
      id: 'unlock-tyonjohtaja',
      kind: 'tyonjohtaja',
      label: 'Työnjohtaja',
      detail: 'Herättää ja tankkaa',
      x: 470,
      y: 1120,
      cost: 1860,
      repeatable: true,
      maxLevel: 3,
      requires: ['unlock-traktori'],
    }),
    pad({
      id: 'upgrade-traktori',
      kind: 'machineUpgrade',
      label: 'Traktorin päivitys',
      detail: 'Nopeampi partio',
      x: 1630,
      y: 980,
      cost: 640,
      repeatable: true,
      maxLevel: 4,
      requires: ['unlock-traktori'],
      machineKind: 'traktori',
    }),
    pad({
      id: 'upgrade-puimuri',
      kind: 'machineUpgrade',
      label: 'Puimurin päivitys',
      detail: 'Leveämpi kaari',
      x: 1630,
      y: 1100,
      cost: 980,
      repeatable: true,
      maxLevel: 4,
      requires: ['unlock-puimuri'],
      machineKind: 'puimuri',
    }),
  ];
}

export const BUILDING_UPGRADE_PAD: Record<BuildingId, string> = {
  mill: 'upgrade-mylly',
  bakery: 'upgrade-leipomo',
  oilpress: 'upgrade-oljy',
  brewery: 'upgrade-panimo',
  shop: 'upgrade-kauppa',
  export: 'upgrade-vienti',
};

export const OBSTACLES = [
  { x: BARN.x, y: BARN.y, w: BARN.w, h: BARN.h },
  { x: MILL.x, y: MILL.y, w: MILL.w, h: MILL.h },
  { x: BAKERY.x, y: BAKERY.y, w: BAKERY.w, h: BAKERY.h },
  { x: OFFICE.x, y: OFFICE.y, w: OFFICE.w, h: OFFICE.h },
  { x: WORKSHOP.x, y: WORKSHOP.y, w: WORKSHOP.w, h: WORKSHOP.h },
  { x: OILPRESS.x, y: OILPRESS.y, w: OILPRESS.w, h: OILPRESS.h },
  { x: BREWERY.x, y: BREWERY.y, w: BREWERY.w, h: BREWERY.h },
  { x: SHOP.x, y: SHOP.y, w: SHOP.w, h: SHOP.h },
  { x: EXPORT.x, y: EXPORT.y, w: EXPORT.w, h: EXPORT.h },
];

export const LAND_ZONES = [
  { id: 'lansi', x: 80, y: 620, w: 500, h: 520, padId: 'unlock-lansi' },
  { id: 'etela', x: 640, y: 1500, w: 860, h: 360, padId: 'unlock-etela' },
  { id: 'jalostus', x: 1680, y: 520, w: 420, h: 620, padId: 'unlock-oljy' },
  { id: 'vienti', x: 2060, y: 720, w: 420, h: 420, padId: 'unlock-vientipiha' },
];
