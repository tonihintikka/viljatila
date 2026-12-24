import { BAKERY_IN, BAKERY_OUT, BREW_IN, BREW_OUT, CROPS, ITEMS, MARKET_STALL, MILL_IN, MILL_OUT, OIL_IN, OIL_OUT } from '../config';
import type { GameState } from '../state';
import type { Buyer, BuyerWish, ItemId, Processor, SavedDemand, UnlockPad } from '../types';
import { currentPadCost, padRequiresMet } from './progression';

export const ASKS_TO_OPEN = 3;
export const CUSTOMER_PATIENCE = 40;
export const TIP_PATIENCE = 24;
const PLAYER_SERVICE_SECONDS = 9;
const REPUTATION_STEPS = [12, 40, 100, 220, 450];
const DREAM_GAP_PENDING = 3.5;
const DREAM_GAP_OPEN = 24;

export const PARTITIVE: Record<ItemId, string> = {
  vehna: 'vehnää',
  ohra: 'ohraa',
  maissi: 'maissia',
  auringonkukka: 'auringonkukkaa',
  rypsi: 'rypsiä',
  mansikka: 'mansikkaa',
  jauho: 'jauhoa',
  leipa: 'leipää',
  oljy: 'öljyä',
  tilajuoma: 'tilajuomaa',
};

interface DemandRow {
  item: ItemId;
  pads: string[];
}

const DEMANDS: DemandRow[] = [
  { item: 'leipa', pads: ['unlock-mylly', 'unlock-leipomo'] },
  { item: 'ohra', pads: ['unlock-ohra'] },
  { item: 'maissi', pads: ['unlock-maissi'] },
  { item: 'tilajuoma', pads: ['unlock-panimo'] },
  { item: 'auringonkukka', pads: ['unlock-kukka'] },
  { item: 'oljy', pads: ['unlock-lansi', 'unlock-rypsi', 'unlock-oljy'] },
  { item: 'mansikka', pads: ['unlock-etela', 'unlock-mansikka'] },
];

const SHOP_ROUTED: ItemId[] = ['leipa', 'oljy', 'tilajuoma', 'mansikka'];

export interface DemandState {
  asked: Partial<Record<ItemId, number>>;
  served: number;
  helpLeft: number;
  dreamCd: number;
  serveCd: number;
  orderTurn: boolean;
}

export function demandFromSave(saved: SavedDemand | undefined, revenue: number): DemandState {
  return {
    asked: { ...saved?.asked },
    served: saved?.served ?? Math.floor(revenue / 8),
    helpLeft: 0,
    dreamCd: 1,
    serveCd: 0,
    orderTurn: false,
  };
}

/** Saves from before customer demand keep every purchase they could already see. */
export function seedDemand(state: GameState): void {
  if (!state.save.demand && state.save.tutorialDone) {
    for (const row of DEMANDS) {
      const first = lockedPad(state, row);
      if (first && padRequiresMet(state.pads, first)) state.demand.asked[row.item] = ASKS_TO_OPEN;
    }
  }
  syncDemandLocks(state);
}

export function serializeDemand(state: GameState): SavedDemand {
  return { asked: { ...state.demand.asked }, served: state.demand.served };
}

function lockedPad(state: GameState, row: DemandRow): UnlockPad | undefined {
  return row.pads.map((id) => state.pads.find((p) => p.id === id)!).find((pad) => !pad.unlocked);
}

function demandOpen(state: GameState, row: DemandRow): boolean {
  if ((state.demand.asked[row.item] ?? 0) >= ASKS_TO_OPEN) return true;
  return row.pads.some((id) => {
    const pad = state.pads.find((p) => p.id === id)!;
    return pad.unlocked || pad.remaining < currentPadCost(pad);
  });
}

function syncDemandLocks(state: GameState): void {
  for (const row of DEMANDS) {
    const locked = !demandOpen(state, row);
    for (const id of row.pads) state.pads.find((p) => p.id === id)!.demandLocked = locked;
  }
}

/** The one product customers are asking for before its first building or field can be bought. */
export function pendingDemand(state: GameState): { item: ItemId; asked: number } | null {
  for (const row of DEMANDS) {
    const pad = lockedPad(state, row);
    if (!pad || !padRequiresMet(state.pads, pad)) continue;
    if (!demandOpen(state, row)) return { item: row.item, asked: state.demand.asked[row.item] ?? 0 };
    if (pad.id === row.pads[0]) return null;
  }
  return null;
}

export function padDemand(pad: UnlockPad): ItemId | null {
  return DEMANDS.find((row) => row.pads.includes(pad.id))?.item ?? null;
}

export function updateDemand(state: GameState, dt: number): void {
  const demand = state.demand;
  demand.helpLeft = Math.max(0, demand.helpLeft - dt);
  demand.dreamCd -= dt;
  demand.serveCd -= dt;
  syncDemandLocks(state);
}

function dreamDue(state: GameState): boolean {
  return state.demand.dreamCd <= 0 && !state.buyers.some((b) => b.dream);
}

/** A full queue must not hold back the requests that open the next expansion. */
export function dreamJumpsQueue(state: GameState, customers: number, cap: number): boolean {
  return customers <= cap + 1 && dreamDue(state) && Boolean(pendingDemand(state));
}

export function takeDream(state: GameState): ItemId | undefined {
  if (!dreamDue(state)) return undefined;
  const pending = pendingDemand(state);
  if (pending) {
    state.demand.dreamCd = DREAM_GAP_PENDING;
    return pending.item;
  }
  const row = DEMANDS.find((r) => {
    const pad = lockedPad(state, r);
    return pad && padRequiresMet(state.pads, pad) && demandOpen(state, r);
  });
  if (!row) return undefined;
  state.demand.dreamCd = DREAM_GAP_OPEN;
  return row.item;
}

export function noteDream(state: GameState, buyer: Buyer): void {
  const item = buyer.dream;
  if (!item) return;
  const row = DEMANDS.find((r) => r.item === item)!;
  const wasOpen = demandOpen(state, row);
  const asked = (state.demand.asked[item] ?? 0) + 1;
  state.demand.asked[item] = asked;
  if (wasOpen) return;
  if (asked < ASKS_TO_OPEN) {
    state.floaters.push({ x: buyer.x, y: buyer.y - 52, text: `Olisipa ${PARTITIVE[item]}!`, life: 1.6, color: '#ffe08a' });
    return;
  }
  syncDemandLocks(state);
  const pad = lockedPad(state, row);
  if (!pad) return;
  state.ui.showToast(`Asiakkaat haluavat ${PARTITIVE[item]} – ${pad.label} avattavissa ${Math.ceil(pad.remaining)} €`);
  state.audio.unlock();
  state.persist();
}

/** Rush orders and VIP trucks wait until the first chain has started, so a new player has one goal at a time. */
export function extrasReady(state: GameState): boolean {
  return state.mill.unlocked || state.bakery.unlocked || state.pads.some((p) => p.id === 'unlock-ohra' && p.unlocked);
}

export function notePlayerService(state: GameState): void {
  state.demand.helpLeft = PLAYER_SERVICE_SECONDS;
}

export function reputationLevel(state: GameState): number {
  return 1 + REPUTATION_STEPS.filter((step) => state.demand.served >= step).length;
}

export function noteServed(state: GameState): void {
  const before = reputationLevel(state);
  state.demand.served += 1;
  const level = reputationLevel(state);
  if (level > before) state.ui.showToast(`Maine nousi tasolle ${level} – kojulle tulee enemmän asiakkaita`);
}

export function stallQueue(state: GameState): Buyer[] {
  return state.buyers.filter((b) => b.kind === 'asiakas' && !b.shop && !b.rush && !b.orderId && b.phase !== 'depart');
}

/** Stall goods that nobody in the queue is waiting for. */
export function freeStock(state: GameState): Partial<Record<ItemId, number>> {
  const free: Partial<Record<ItemId, number>> = {};
  for (const good of state.marketStock) free[good.item] = (free[good.item] ?? 0) + 1;
  for (const { want } of stallQueue(state)) {
    if (want) free[want.item] = (free[want.item] ?? 0) - (want.count - want.got);
  }
  return free;
}

export function freeStockCount(state: GameState): number {
  return Object.values(freeStock(state)).reduce((sum, n) => sum + Math.max(0, n ?? 0), 0);
}

export function queueNeeds(state: GameState, item: ItemId): boolean {
  return (freeStock(state)[item] ?? 0) < 0;
}

function sellable(state: GameState): ItemId[] {
  const items = new Set<ItemId>(['vehna']);
  for (const field of state.fields) if (field.unlocked) items.add(field.crop);
  if (state.mill.unlocked) items.add('jauho');
  if (state.bakery.unlocked) items.add('leipa');
  if (state.oilPress.unlocked) items.add('oljy');
  if (state.brewery.unlocked) items.add('tilajuoma');
  if (state.shop.unlocked) for (const item of SHOP_ROUTED) items.delete(item);
  return [...items];
}

function wishCount(state: GameState, item: ItemId): number {
  const value = ITEMS[item].value;
  const share = value < 8 ? 1 : value < 20 ? 0.7 : 0.45;
  const most = (3 + reputationLevel(state)) * share;
  return Math.max(1, Math.round(most * (0.5 + Math.random() * 0.5)));
}

export function pickWish(state: GameState, cap: number): BuyerWish {
  const free = freeStock(state);
  const inStock = (Object.keys(free) as ItemId[]).filter((item) => (free[item] ?? 0) > 0);
  const waiting = stallQueue(state).filter((b) => b.want && (free[b.want.item] ?? 0) < 0).length;
  // At most half of the queue may wait for goods that are missing; the rest want what is on the counter or in the fields.
  const crowded = waiting >= Math.ceil(cap / 2);
  const fromStock = inStock.length > 0 && (crowded || Math.random() < 0.5);
  const pool = fromStock ? inStock : sellable(state).filter((item) => !crowded || item in CROPS);
  const item = pool[Math.floor(Math.random() * pool.length)];
  const count = wishCount(state, item);
  return { item, count: fromStock ? Math.min(count, free[item]!) : count, got: 0 };
}

export interface WishStep {
  label: string;
  x: number;
  y: number;
  deliver: boolean;
}

const ELATIVE_ILLATIVE: Record<string, [string, string]> = {
  jauho: ['myllystä', 'myllyyn'],
  leipa: ['leipomosta', 'leipomoon'],
  oljy: ['puristamosta', 'puristamoon'],
  tilajuoma: ['panimosta', 'panimoon'],
};

/** What the player should do next for the first customer whose wish is not on the counter. */
export function wishStep(state: GameState): WishStep | null {
  const free = freeStock(state);
  for (const { want } of stallQueue(state)) {
    if (!want || (free[want.item] ?? 0) >= 0 || state.player.carry.includes(want.item)) continue;
    const step = sourceStep(state, want.item);
    if (step) return step;
  }
  return null;
}

function sourceStep(state: GameState, item: ItemId): WishStep | null {
  const sources: Partial<Record<ItemId, { proc: Processor; input: typeof MILL_IN; output: typeof MILL_IN; from: ItemId[] }>> = {
    jauho: { proc: state.mill, input: MILL_IN, output: MILL_OUT, from: ['vehna', 'ohra'] },
    leipa: { proc: state.bakery, input: BAKERY_IN, output: BAKERY_OUT, from: ['jauho'] },
    oljy: { proc: state.oilPress, input: OIL_IN, output: OIL_OUT, from: ['rypsi', 'auringonkukka'] },
    tilajuoma: { proc: state.brewery, input: BREW_IN, output: BREW_OUT, from: ['ohra', 'vehna'] },
  };
  const source = sources[item];
  if (!source) return cropStep(state, item);
  if (!source.proc.unlocked) return null;
  const [out, into] = ELATIVE_ILLATIVE[item];
  if (source.proc.output > 0) {
    return { label: `Hae ${PARTITIVE[item]} ${out}`, ...middle(source.output), deliver: false };
  }
  const held = source.from.find((raw) => state.player.carry.includes(raw));
  if (held) return { label: `Vie ${PARTITIVE[held]} ${into}`, ...middle(source.input), deliver: true };
  if (source.proc.input > 0) return null;
  for (const raw of source.from) {
    const step = sourceStep(state, raw);
    if (step) return step;
  }
  return null;
}

function cropStep(state: GameState, item: ItemId): WishStep | null {
  let best: WishStep | null = null;
  let bestD = Infinity;
  for (const field of state.fields) {
    if (!field.unlocked || field.crop !== item) continue;
    for (const stalk of field.stalks) {
      if (stalk.growth < 1) continue;
      const d = Math.hypot(stalk.x - state.player.x, stalk.y - state.player.y);
      if (d >= bestD) continue;
      bestD = d;
      best = { label: `Korjaa ${PARTITIVE[item]} – asiakas odottaa`, x: stalk.x, y: stalk.y, deliver: false };
    }
  }
  return best;
}

function middle(rect: { x: number; y: number; w: number; h: number }): { x: number; y: number } {
  return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
}

export const DEMAND_SPOT = { x: MARKET_STALL.x + 90, y: MARKET_STALL.y + 24 };
