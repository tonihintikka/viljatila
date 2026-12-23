import { CASH_PAD, ITEMS } from '../config';
import type { GameState } from '../state';
import type { CropId, ItemId, SavedContract } from '../types';
import { saleMultiplier } from './economy';
import { burst, spawnFly } from './fx';
import { farmLevel } from './progression';
import { addCashToPile } from './treasury';

export type ContractKind = 'harvest' | 'deliver' | 'golden' | 'cash' | 'rush' | 'deposit';

export interface SessionContract {
  id: string;
  kind: ContractKind;
  item?: ItemId;
  needed: number;
  progress: number;
  reward: number;
  label: string;
}

export interface SessionContractsState {
  slots: SessionContract[];
  readyFlash: number;
  nextId: number;
}

interface ContractTemplate {
  kind: ContractKind;
  item?: ItemId;
  needed: number;
  reward: number;
  label: string;
  available: (state: GameState) => boolean;
}

export function emptySessionContracts(): SessionContractsState {
  return { slots: [], readyFlash: 0, nextId: 1 };
}

export function seedSessionContracts(state: GameState): void {
  const saved = state.save.contracts;
  if (saved && saved.length) {
    state.contracts.slots = saved
      .map((row) => sanitizeContract(row))
      .filter((row): row is SessionContract => Boolean(row))
      .slice(0, 3);
    state.contracts.nextId = state.contracts.slots.length + 1;
  }
  while (state.contracts.slots.length < 3) fillContractSlot(state);
}

export function updateSessionContracts(state: GameState, dt: number): void {
  state.contracts.readyFlash = Math.max(0, state.contracts.readyFlash - dt);
  for (let i = 0; i < state.contracts.slots.length; i++) {
    const slot = state.contracts.slots[i];
    if (slot.progress < slot.needed) continue;
    completeContract(state, i);
    i -= 1;
  }
  while (state.contracts.slots.length < 3) fillContractSlot(state);
}

export function noteContractHarvest(state: GameState, crop: CropId): void {
  bump(state, 'harvest', crop, 1);
}

export function noteContractDeliver(state: GameState, item: ItemId): void {
  bump(state, 'deliver', item, 1);
}

export function noteContractGolden(state: GameState): void {
  bump(state, 'golden', undefined, 1);
}

export function noteContractCash(state: GameState, amount: number): void {
  bump(state, 'cash', undefined, amount);
}

export function noteContractRush(state: GameState): void {
  bump(state, 'rush', undefined, 1);
}

export function noteContractDeposit(state: GameState, amount: number): void {
  bump(state, 'deposit', undefined, amount);
}

export function serializeContracts(state: GameState): SavedContract[] {
  return state.contracts.slots.map((slot) => ({
    id: slot.id,
    kind: slot.kind,
    item: slot.item,
    needed: slot.needed,
    progress: slot.progress,
    reward: slot.reward,
    label: slot.label,
  }));
}

export function contractsHud(state: GameState): {
  ready: number;
  slots: { label: string; progress: number; needed: number; reward: number }[];
} {
  return {
    ready: state.contracts.readyFlash > 0 ? 1 : 0,
    slots: state.contracts.slots.map((slot) => ({
      label: slot.label,
      progress: Math.min(slot.needed, Math.floor(slot.progress)),
      needed: slot.needed,
      reward: slot.reward,
    })),
  };
}

export function forceCompleteContract(state: GameState, index = 0): void {
  const slot = state.contracts.slots[index];
  if (!slot) return;
  slot.progress = slot.needed;
}

function bump(state: GameState, kind: ContractKind, item: ItemId | undefined, amount: number): void {
  for (const slot of state.contracts.slots) {
    if (slot.kind !== kind) continue;
    if (slot.item && slot.item !== item) continue;
    slot.progress = Math.min(slot.needed, slot.progress + amount);
  }
}

function completeContract(state: GameState, index: number): void {
  const slot = state.contracts.slots[index];
  if (!slot) return;
  const added = addCashToPile(state, slot.reward);
  spawnFly(
    state,
    'cash',
    state.player.x,
    state.player.y,
    CASH_PAD.x + CASH_PAD.w / 2,
    CASH_PAD.y + CASH_PAD.h / 2,
    0.4,
    26,
  );
  burst(state, CASH_PAD.x + CASH_PAD.w / 2, CASH_PAD.y + 14, '#2fbf5a', 12, 'coin');
  state.floaters.push({
    x: CASH_PAD.x + CASH_PAD.w / 2,
    y: CASH_PAD.y - 22,
    text: `Sopimus +${added} €`,
    life: 1.3,
    color: '#9dffb0',
  });
  state.ui.showToast(`Sopimus valmis: ${slot.label} · +${added} € kassalle`);
  state.audio.celebrate();
  state.contracts.readyFlash = 2.2;
  state.contracts.slots.splice(index, 1);
  fillContractSlot(state);
}

function fillContractSlot(state: GameState): void {
  const used = new Set(state.contracts.slots.map((slot) => slot.label));
  const options = contractPool(state).filter((row) => !used.has(row.label));
  const pick = options[Math.floor(Math.random() * options.length)] ?? contractPool(state)[0];
  if (!pick) return;
  state.contracts.slots.push({
    id: `c${state.contracts.nextId++}`,
    kind: pick.kind,
    item: pick.item,
    needed: pick.needed,
    progress: 0,
    reward: Math.round(pick.reward * saleMultiplier(state) * (1 + (farmLevel(state) - 1) * 0.12)),
    label: pick.label,
  });
}

function contractPool(state: GameState): ContractTemplate[] {
  const pool: ContractTemplate[] = [
    {
      kind: 'harvest',
      item: 'vehna',
      needed: 35,
      reward: 28,
      label: 'Niitä 35 vehnää',
      available: () => true,
    },
    {
      kind: 'golden',
      needed: 2,
      reward: 46,
      label: 'Kerää 2 kultakasvia',
      available: () => true,
    },
    {
      kind: 'cash',
      needed: 150,
      reward: 36,
      label: 'Kerää 150 € Kassalta',
      available: () => true,
    },
    {
      kind: 'rush',
      needed: 1,
      reward: 40,
      label: 'Täytä 1 kiiretilaus',
      available: (s) => s.save.tutorialDone || s.coins > 0 || s.cashPile > 0,
    },
    {
      kind: 'deposit',
      needed: 80,
      reward: 32,
      label: 'Talleta 80 € Tilitoimistoon',
      available: () => true,
    },
    {
      kind: 'deliver',
      item: 'vehna',
      needed: 18,
      reward: 26,
      label: 'Toimita 18 vehnää torille',
      available: () => true,
    },
  ];
  if (state.fields.find((f) => f.id === 'pelto-ohra')?.unlocked) {
    pool.push({
      kind: 'harvest',
      item: 'ohra',
      needed: 22,
      reward: 34,
      label: 'Niitä 22 ohraa',
      available: () => true,
    });
  }
  if (state.mill.unlocked) {
    pool.push({
      kind: 'deliver',
      item: 'jauho',
      needed: 10,
      reward: 38,
      label: 'Toimita 10 jauhoa',
      available: () => true,
    });
  }
  if (state.bakery.unlocked) {
    pool.push({
      kind: 'deliver',
      item: 'leipa',
      needed: 10,
      reward: 52,
      label: 'Toimita 10 leipää',
      available: () => true,
    });
  }
  if (state.oilPress.unlocked) {
    pool.push({
      kind: 'deliver',
      item: 'oljy',
      needed: 6,
      reward: 64,
      label: 'Toimita 6 öljyä',
      available: () => true,
    });
  }
  if (state.brewery.unlocked) {
    pool.push({
      kind: 'deliver',
      item: 'tilajuoma',
      needed: 6,
      reward: 60,
      label: 'Toimita 6 tilajuomaa',
      available: () => true,
    });
  }
  return pool.filter((row) => row.available(state));
}

function sanitizeContract(row: SavedContract): SessionContract | null {
  if (!row || typeof row.label !== 'string' || typeof row.needed !== 'number') return null;
  const kind = row.kind as ContractKind;
  if (!['harvest', 'deliver', 'golden', 'cash', 'rush', 'deposit'].includes(kind)) return null;
  const item = row.item && row.item in ITEMS ? row.item : undefined;
  return {
    id: typeof row.id === 'string' ? row.id : `c${Math.random().toString(16).slice(2, 6)}`,
    kind,
    item,
    needed: Math.max(1, Math.floor(row.needed)),
    progress: Math.max(0, Math.floor(row.progress ?? 0)),
    reward: Math.max(8, Math.floor(row.reward ?? 24)),
    label: row.label,
  };
}
