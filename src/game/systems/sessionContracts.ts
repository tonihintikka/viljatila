import { CASH_PAD, ITEMS } from '../config';
import type { GameState } from '../state';
import type { Buyer, ItemId, SavedContract } from '../types';
import { PARTITIVE, noteServed, reputationLevel } from './demand';
import { saleMultiplier } from './economy';
import { burst, spawnFly } from './fx';
import { GOLDEN_YIELD, clampGoldenGoods } from './goldenCrops';
import { spawnBuyer } from './market';
import { addCashToPile } from './treasury';

export type ContractKind = 'deliver' | 'golden';

const GOLDEN_OUTFIT = 6;
const MAX_ORDERS = 3;
const ORDER_PRICE_MUL: Record<ContractKind, number> = { deliver: 1.6, golden: 6 };

export interface SessionContract {
  id: string;
  kind: ContractKind;
  item: ItemId;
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
  item: ItemId;
  needed: number;
}

export function emptySessionContracts(): SessionContractsState {
  return { slots: [], readyFlash: 0, nextId: 1 };
}

export function seedSessionContracts(state: GameState): void {
  const saved = state.save.contracts;
  if (saved && saved.length) {
    state.contracts.slots = saved
      .map((row) => sanitizeContract(state, row))
      .filter((row): row is SessionContract => Boolean(row))
      .slice(0, 3);
    state.contracts.nextId = state.contracts.slots.length + 1;
  }
  while (state.contracts.slots.length < orderSlots(state)) fillContractSlot(state);
}

export function updateSessionContracts(state: GameState, dt: number): void {
  state.contracts.readyFlash = Math.max(0, state.contracts.readyFlash - dt);
  clampGoldenGoods(state);
  for (const buyer of state.buyers) {
    if (!buyer.orderId || buyer.phase === 'depart') continue;
    const slot = state.contracts.slots.find((row) => row.id === buyer.orderId);
    if (slot) buyer.want = { item: slot.item, count: slot.needed, got: slot.progress };
  }
  while (state.contracts.slots.length < orderSlots(state)) fillContractSlot(state);
  if (state.buyers.some((b) => b.orderId && b.phase === 'arrive')) return;
  const slot = state.contracts.slots.find((row) => !state.buyers.some((b) => b.orderId === row.id));
  if (!slot) return;
  spawnBuyer(state, 'asiakas');
  const customer = state.buyers[state.buyers.length - 1];
  customer.orderId = slot.id;
  customer.dream = undefined;
  customer.want = { item: slot.item, count: slot.needed, got: slot.progress };
  if (slot.kind === 'golden') customer.outfit = GOLDEN_OUTFIT;
}

function orderSlots(state: GameState): number {
  if (state.prestige.lifetimeRevenue <= 0) return 0;
  return Math.min(MAX_ORDERS, reputationLevel(state));
}

export function deliverToOrder(state: GameState, item: ItemId, golden: boolean): SessionContract | null {
  const open = state.contracts.slots
    .filter((slot) => slot.item === item && slot.progress < slot.needed && (golden || slot.kind === 'deliver'))
    .sort((a, b) => Number(b.kind === 'golden') - Number(a.kind === 'golden') || a.needed - a.progress - (b.needed - b.progress));
  const slot = open[0];
  if (!slot) return null;
  slot.progress += 1;
  return slot;
}

export function orderReady(state: GameState, customer: Buyer): boolean {
  const slot = state.contracts.slots.find((row) => row.id === customer.orderId);
  return !slot || slot.progress >= slot.needed;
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
  slots: { label: string; progress: number; needed: number; reward: number; golden: boolean }[];
} {
  return {
    ready: state.contracts.readyFlash > 0 ? 1 : 0,
    slots: state.contracts.slots.map((slot) => ({
      label: slot.label,
      progress: Math.min(slot.needed, Math.floor(slot.progress)),
      needed: slot.needed,
      reward: slot.reward,
      golden: slot.kind === 'golden',
    })),
  };
}

export function forceCompleteContract(state: GameState, index = 0): void {
  const slot = state.contracts.slots[index];
  if (!slot) return;
  slot.progress = slot.needed;
}

export function payOrder(state: GameState, customer: Buyer): void {
  const index = state.contracts.slots.findIndex((slot) => slot.id === customer.orderId);
  const slot = state.contracts.slots[index];
  if (!slot) return;
  customer.item = slot.item;
  noteServed(state);
  const added = addCashToPile(state, slot.reward);
  const cashX = CASH_PAD.x + CASH_PAD.w / 2;
  const cashY = CASH_PAD.y + CASH_PAD.h / 2;
  const color = slot.kind === 'golden' ? '#ffd24a' : '#9dffb0';
  spawnFly(state, 'cash', customer.x, customer.y, cashX, cashY, 0.4, 26);
  burst(state, cashX, CASH_PAD.y + 14, slot.kind === 'golden' ? '#ffd24a' : '#2fbf5a', 14, 'coin');
  state.floaters.push({ x: customer.x, y: customer.y - 34, text: `Tilaus +${added} €`, life: 1.4, color });
  state.ui.showToast(`${slot.label} · tilaaja maksoi ${added} €`);
  state.audio.celebrate();
  state.contracts.readyFlash = 2.2;
  state.contracts.slots.splice(index, 1);
  fillContractSlot(state);
}

function fillContractSlot(state: GameState): void {
  const slots = state.contracts.slots;
  const pool = contractPool(state);
  const options = pool.filter(
    (row) => !slots.some((slot) => (row.kind === 'golden' ? slot.kind === 'golden' : slot.label === orderLabel(row))),
  );
  const golden = slots.length > 0 && options.filter((row) => row.kind === 'golden');
  const starter = reputationLevel(state) === 1 && options.find((row) => row.kind === 'deliver');
  const choices = golden && golden.length ? golden : starter ? [starter] : options;
  const pick = choices[Math.floor(Math.random() * choices.length)] ?? pool[0];
  let id = '';
  do id = `c${state.contracts.nextId++}`;
  while (slots.some((slot) => slot.id === id));
  slots.push(makeOrder(state, id, pick, 0));
}

function makeOrder(state: GameState, id: string, row: ContractTemplate, progress: number): SessionContract {
  const unit = ITEMS[row.item].value * saleMultiplier(state) * ORDER_PRICE_MUL[row.kind];
  return { ...row, id, progress: Math.min(progress, row.needed), reward: Math.round(unit * row.needed), label: orderLabel(row) };
}

function orderLabel(row: ContractTemplate): string {
  const goods = `${row.needed} ${PARTITIVE[row.item]}`;
  return row.kind === 'golden' ? `Kultainen tilaus: ${goods} kultakasvista` : `Tilaus: ${goods}`;
}

function contractPool(state: GameState): ContractTemplate[] {
  const order = (item: ItemId, needed: number, kind: ContractKind = 'deliver'): ContractTemplate => ({ kind, item, needed });
  const crops = [...new Set(state.fields.filter((f) => f.unlocked).map((f) => f.crop))];
  const pool = [order('vehna', 8), order('vehna', 12), order('vehna', 16)];
  for (const crop of crops) {
    pool.push(order(crop, GOLDEN_YIELD, 'golden'));
    if (crop !== 'vehna') pool.push(order(crop, 12));
  }
  if (state.mill.unlocked) pool.push(order('jauho', 10));
  if (state.bakery.unlocked) pool.push(order('leipa', 10));
  if (state.oilPress.unlocked) pool.push(order('oljy', 6));
  if (state.brewery.unlocked) pool.push(order('tilajuoma', 6));
  return pool;
}

function sanitizeContract(state: GameState, row: SavedContract): SessionContract | null {
  if ((row.kind !== 'deliver' && row.kind !== 'golden') || !row.item) return null;
  return makeOrder(state, row.id, { kind: row.kind, item: row.item, needed: row.needed }, row.progress);
}
