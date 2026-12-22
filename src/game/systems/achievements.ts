import { CROPS, ITEMS } from '../config';
import type { GameState } from '../state';
import type { CropId, ItemId, SaveData, SavedAchievements } from '../types';

export const BOOK_BONUS_PER_ENTRY = 0.05;

export type AchievementCategory = 'lajikkeet' | 'jalosteet' | 'virstanpylvaat';

export interface AchievementDef {
  id: string;
  category: AchievementCategory;
  title: string;
  hint: string;
}

export interface AchievementState {
  unlocked: string[];
  unread: number;
  harvestedCrops: Partial<Record<CropId, number>>;
  produced: Partial<Record<ItemId, number>>;
  sold: Partial<Record<ItemId, number>>;
  totalHarvests: number;
  feverSeen: boolean;
  maxRushStreak: number;
  exportsCompleted: number;
}

const CROP_IDS: CropId[] = ['vehna', 'ohra', 'maissi', 'auringonkukka', 'rypsi', 'mansikka'];
const PRODUCT_IDS: ItemId[] = ['jauho', 'leipa', 'oljy', 'tilajuoma'];

export const ACHIEVEMENTS: AchievementDef[] = [
  ...CROP_IDS.map((id) => ({
    id: `crop-${id}`,
    category: 'lajikkeet' as const,
    title: CROPS[id].name,
    hint: `Korjaa ensimmäinen ${CROPS[id].name.toLowerCase()}sato`,
  })),
  ...PRODUCT_IDS.map((id) => ({
    id: `prod-${id}`,
    category: 'jalosteet' as const,
    title: ITEMS[id].name,
    hint: `Valmista tai myy ${ITEMS[id].name.toLowerCase()}`,
  })),
  { id: 'mile-golden-1', category: 'virstanpylvaat', title: 'Ensimmäinen kultakasvi', hint: 'Korjaa hohtava kultasato' },
  { id: 'mile-golden-5', category: 'virstanpylvaat', title: '5 kultakasvia', hint: 'Kerää viisi kultasatoa' },
  { id: 'mile-fever', category: 'virstanpylvaat', title: 'Sadonkorjuukuume', hint: 'Käynnistä kuume niittokombolla' },
  { id: 'mile-rush-3', category: 'virstanpylvaat', title: '3× kiireputki', hint: 'Suorita kolme kiiretilausta putkeen' },
  { id: 'mile-export', category: 'virstanpylvaat', title: 'Ensimmäinen vientisopimus', hint: 'Toimita vientierä terminaaliin' },
  { id: 'mile-machine', category: 'virstanpylvaat', title: 'Ensimmäinen kone', hint: 'Ota traktori tai muu kone käyttöön' },
  { id: 'mile-foreman', category: 'virstanpylvaat', title: 'Ensimmäinen työnjohtaja', hint: 'Palkkaa työnjohtaja pihalle' },
  { id: 'mile-harvest-100', category: 'virstanpylvaat', title: '100 korjuuta', hint: 'Korjaa sata satoa tilalla' },
  { id: 'mile-harvest-1000', category: 'virstanpylvaat', title: '1 000 korjuuta', hint: 'Korjaa tuhat satoa tilalla' },
];

const ACHIEVEMENT_IDS = new Set(ACHIEVEMENTS.map((row) => row.id));

export function emptyAchievements(saved?: SavedAchievements): AchievementState {
  return {
    unlocked: saved?.unlocked ? [...saved.unlocked] : [],
    unread: Math.max(0, Math.floor(saved?.unread ?? 0)),
    harvestedCrops: { ...(saved?.harvestedCrops ?? {}) },
    produced: { ...(saved?.produced ?? {}) },
    sold: { ...(saved?.sold ?? {}) },
    totalHarvests: Math.max(0, Math.floor(saved?.totalHarvests ?? 0)),
    feverSeen: Boolean(saved?.feverSeen),
    maxRushStreak: Math.max(0, Math.floor(saved?.maxRushStreak ?? 0)),
    exportsCompleted: Math.max(0, Math.floor(saved?.exportsCompleted ?? 0)),
  };
}

export function serializeAchievements(state: GameState): SavedAchievements {
  const book = state.achievements;
  return {
    unlocked: [...book.unlocked],
    unread: book.unread,
    harvestedCrops: { ...book.harvestedCrops },
    produced: { ...book.produced },
    sold: { ...book.sold },
    totalHarvests: book.totalHarvests,
    feverSeen: book.feverSeen,
    maxRushStreak: book.maxRushStreak,
    exportsCompleted: book.exportsCompleted,
  };
}

export function bookBonusPercent(state: GameState): number {
  return Math.round(state.achievements.unlocked.length * BOOK_BONUS_PER_ENTRY * 100);
}

export function bookRevenueMul(state: GameState): number {
  return 1 + state.achievements.unlocked.length * BOOK_BONUS_PER_ENTRY;
}

export function bookBonusLabel(state: GameState): string {
  return `Kirjabonus: +${bookBonusPercent(state)} %`;
}

export function isUnlocked(state: GameState, id: string): boolean {
  return state.achievements.unlocked.includes(id);
}

export function noteCropHarvest(state: GameState, crop: CropId, count = 1): void {
  const n = Math.max(1, Math.floor(count));
  state.achievements.harvestedCrops[crop] = (state.achievements.harvestedCrops[crop] ?? 0) + n;
  state.achievements.totalHarvests += n;
  tryUnlock(state, `crop-${crop}`);
  if (state.achievements.totalHarvests >= 100) tryUnlock(state, 'mile-harvest-100');
  if (state.achievements.totalHarvests >= 1000) tryUnlock(state, 'mile-harvest-1000');
}

export function noteProduct(state: GameState, item: ItemId): void {
  if (!PRODUCT_IDS.includes(item)) return;
  state.achievements.produced[item] = (state.achievements.produced[item] ?? 0) + 1;
  tryUnlock(state, `prod-${item}`);
}

export function noteSoldGood(state: GameState, item: ItemId): void {
  state.achievements.sold[item] = (state.achievements.sold[item] ?? 0) + 1;
  if (PRODUCT_IDS.includes(item)) tryUnlock(state, `prod-${item}`);
  if (CROP_IDS.includes(item as CropId)) tryUnlock(state, `crop-${item}`);
}

export function noteGoldenHarvest(state: GameState): void {
  if (state.golden.harvested >= 1) tryUnlock(state, 'mile-golden-1');
  if (state.golden.harvested >= 5) tryUnlock(state, 'mile-golden-5');
}

export function noteFever(state: GameState): void {
  state.achievements.feverSeen = true;
  tryUnlock(state, 'mile-fever');
}

export function noteRushStreak(state: GameState, streak: number): void {
  state.achievements.maxRushStreak = Math.max(state.achievements.maxRushStreak, streak);
  if (state.achievements.maxRushStreak >= 3) tryUnlock(state, 'mile-rush-3');
}

export function noteExportComplete(state: GameState): void {
  state.achievements.exportsCompleted += 1;
  tryUnlock(state, 'mile-export');
}

export function noteMachine(state: GameState): void {
  if (state.machines.length > 0) tryUnlock(state, 'mile-machine');
}

export function noteForemanHired(state: GameState): void {
  if (state.foreman.hired) tryUnlock(state, 'mile-foreman');
}

export function catchUpAchievements(state: GameState): void {
  for (const crop of CROP_IDS) {
    if ((state.achievements.harvestedCrops[crop] ?? 0) > 0) tryUnlock(state, `crop-${crop}`, true);
  }
  for (const item of PRODUCT_IDS) {
    if ((state.achievements.produced[item] ?? 0) > 0 || (state.achievements.sold[item] ?? 0) > 0) {
      tryUnlock(state, `prod-${item}`, true);
    }
  }
  if (state.golden.harvested >= 1) tryUnlock(state, 'mile-golden-1', true);
  if (state.golden.harvested >= 5) tryUnlock(state, 'mile-golden-5', true);
  if (state.achievements.feverSeen) tryUnlock(state, 'mile-fever', true);
  if (state.achievements.maxRushStreak >= 3 || (state.save.rushStreak ?? 0) >= 3) tryUnlock(state, 'mile-rush-3', true);
  if (state.achievements.exportsCompleted > 0) tryUnlock(state, 'mile-export', true);
  if (state.machines.length > 0) tryUnlock(state, 'mile-machine', true);
  if (state.foreman.hired) tryUnlock(state, 'mile-foreman', true);
  if (state.achievements.totalHarvests >= 100) tryUnlock(state, 'mile-harvest-100', true);
  if (state.achievements.totalHarvests >= 1000) tryUnlock(state, 'mile-harvest-1000', true);
}

export function markBookRead(state: GameState): void {
  state.achievements.unread = 0;
}

export function sanitizeAchievements(value: unknown): SavedAchievements | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const src = value as Partial<SavedAchievements>;
  const unlocked = Array.isArray(src.unlocked)
    ? src.unlocked.filter((id): id is string => typeof id === 'string' && ACHIEVEMENT_IDS.has(id))
    : [];
  return {
    unlocked: [...new Set(unlocked)],
    unread: sanitizeCount(src.unread),
    harvestedCrops: sanitizeCounts(src.harvestedCrops, CROP_IDS),
    produced: sanitizeCounts(src.produced, PRODUCT_IDS),
    sold: sanitizeCounts(src.sold, [...CROP_IDS, ...PRODUCT_IDS]),
    totalHarvests: sanitizeCount(src.totalHarvests),
    feverSeen: Boolean(src.feverSeen),
    maxRushStreak: sanitizeCount(src.maxRushStreak),
    exportsCompleted: sanitizeCount(src.exportsCompleted),
  };
}

export function applySavedAchievements(save: SaveData): AchievementState {
  return emptyAchievements(sanitizeAchievements(save.achievements) ?? save.achievements);
}

function tryUnlock(state: GameState, id: string, silent = false): void {
  if (!ACHIEVEMENT_IDS.has(id) || state.achievements.unlocked.includes(id)) return;
  state.achievements.unlocked.push(id);
  if (silent) return;
  state.achievements.unread += 1;
  const def = ACHIEVEMENTS.find((row) => row.id === id);
  const title = def?.title ?? 'Saavutus';
  state.ui.showToast(`Kirjaan merkitty: ${title} · +5 %`);
  state.audio.celebrate();
  state.persist();
}

function sanitizeCount(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return 0;
  return Math.floor(value);
}

function sanitizeCounts<T extends string>(value: unknown, allowed: readonly T[]): Partial<Record<T, number>> {
  const out: Partial<Record<T, number>> = {};
  if (!value || typeof value !== 'object') return out;
  for (const [key, amount] of Object.entries(value as Record<string, unknown>)) {
    if (!allowed.includes(key as T)) continue;
    out[key as T] = sanitizeCount(amount);
  }
  return out;
}
