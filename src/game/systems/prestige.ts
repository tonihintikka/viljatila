import type { GameState } from '../state';
import { defaultSave } from '../save';
import type { SaveData } from '../types';
import { serializeAchievements } from './achievements';

export const PRESTIGE_STAR_NEED = 6;

export const ESTATE_NAMES = ['Kultapelto', 'Aurinkorinne', 'Vientisatama', 'Mestaritila'] as const;

export type EstateTheme = 'kultapelto' | 'aurinkorinne' | 'vientisatama' | 'mestaritila' | 'tilaketju';

export interface PrestigeState {
  chain: number;
  lifetimeRevenue: number;
  starFlags: string[];
  starBase: number;
}

const BUILDING_STARS: { id: string; flag: string }[] = [
  { id: 'unlock-mylly', flag: 'mill' },
  { id: 'unlock-leipomo', flag: 'bakery' },
  { id: 'unlock-oljy', flag: 'oil' },
  { id: 'unlock-panimo', flag: 'brew' },
  { id: 'unlock-kauppa', flag: 'shop' },
  { id: 'unlock-vienti', flag: 'export' },
];

const REVENUE_STARS = [
  { amount: 1000, flag: 'rev-1k' },
  { amount: 10000, flag: 'rev-10k' },
  { amount: 50000, flag: 'rev-50k' },
];

export function emptyPrestige(chain = 0, lifetimeRevenue = 0, starFlags: string[] = [], starBase = 0): PrestigeState {
  return {
    chain: Math.max(0, Math.floor(chain)),
    lifetimeRevenue: Math.max(0, lifetimeRevenue),
    starFlags: [...starFlags],
    starBase: Math.max(0, Math.floor(starBase)),
  };
}

export function chainMultiplier(chain: number): number {
  return Math.pow(2, Math.max(0, Math.floor(chain)));
}

export function chainMul(state: GameState): number {
  return chainMultiplier(state.prestige.chain);
}

export function estateName(chain: number): string {
  const n = Math.max(0, Math.floor(chain));
  if (n < ESTATE_NAMES.length) return ESTATE_NAMES[n];
  return `Tilaketju #${n - ESTATE_NAMES.length + 1}`;
}

export function estateTheme(chain: number): EstateTheme {
  const n = Math.max(0, Math.floor(chain));
  if (n <= 0) return 'kultapelto';
  if (n === 1) return 'aurinkorinne';
  if (n === 2) return 'vientisatama';
  if (n === 3) return 'mestaritila';
  return 'tilaketju';
}

export function nextEstateName(chain: number): string {
  return estateName(chain + 1);
}

export function estateStars(state: GameState): number {
  return Math.max(0, Math.floor(state.stars) - state.prestige.starBase);
}

export function withoutBuildingStars(flags: string[]): string[] {
  return flags.filter((flag) => !BUILDING_STARS.some((row) => row.flag === flag));
}

export function prestigeFromSave(save: SaveData): PrestigeState {
  const chain = save.prestigeChain ?? 0;
  const flags = save.starFlags ?? [];
  // Saves from before starBase existed kept old building flags, which would block earning stars on the current estate.
  if (chain > 0 && save.starBase === undefined) {
    return emptyPrestige(chain, save.lifetimeRevenue ?? 0, withoutBuildingStars(flags), save.stars);
  }
  return emptyPrestige(chain, save.lifetimeRevenue ?? 0, flags, save.starBase ?? 0);
}

export function prestigeReady(state: GameState): boolean {
  if (estateStars(state) >= PRESTIGE_STAR_NEED) return true;
  const keys = ['unlock-mylly', 'unlock-leipomo', 'unlock-kauppa', 'unlock-vienti'];
  return keys.every((id) => Boolean(state.pads.find((p) => p.id === id)?.unlocked)) && estateStars(state) >= 4;
}

export function noteRevenue(state: GameState, amount: number): void {
  const clean = Math.max(0, amount);
  if (clean <= 0) return;
  state.prestige.lifetimeRevenue += clean;
  scanPrestigeStars(state);
}

export function scanPrestigeStars(state: GameState): void {
  for (const row of BUILDING_STARS) {
    if (state.pads.find((p) => p.id === row.id)?.unlocked) awardStar(state, row.flag);
  }
  for (const row of REVENUE_STARS) {
    if (state.prestige.lifetimeRevenue >= row.amount) awardStar(state, row.flag);
  }
}

export function serializePrestige(state: GameState): Pick<GameState['save'], never> & {
  prestigeChain: number;
  lifetimeRevenue: number;
  starFlags: string[];
} {
  return {
    prestigeChain: state.prestige.chain,
    lifetimeRevenue: state.prestige.lifetimeRevenue,
    starFlags: [...state.prestige.starFlags],
  };
}

export function buildPrestigeSave(state: GameState) {
  const next = defaultSave();
  next.muted = state.save.muted;
  next.tutorialDone = true;
  next.stars = state.stars;
  next.achievements = serializeAchievements(state);
  next.prestigeChain = state.prestige.chain + 1;
  next.lifetimeRevenue = state.prestige.lifetimeRevenue;
  next.starFlags = withoutBuildingStars(state.prestige.starFlags);
  next.starBase = Math.floor(state.stars);
  next.goldenHarvested = state.golden.harvested;
  next.demand = { asked: {}, served: state.demand.served };
  return next;
}

function awardStar(state: GameState, flag: string): void {
  if (state.prestige.starFlags.includes(flag)) return;
  state.prestige.starFlags.push(flag);
  state.stars += 1;
  state.floaters.push({
    x: state.player.x,
    y: state.player.y - 38,
    text: 'Tila-tähti!',
    life: 1.2,
    color: '#ffd24a',
  });
}
