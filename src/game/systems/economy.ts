import {
  BAKERY_IN,
  BAKERY_OUT,
  BREW_IN,
  BREW_OUT,
  EXPORT_IN,
  ITEMS,
  MARKET_STACK_CAP,
  MILL_IN,
  MILL_OUT,
  OIL_IN,
  OIL_OUT,
  SELL_ZONE,
  SHOP_IN,
  buildingValueBonus,
  processorCap,
  processorSeconds,
} from '../config';
import { inRect } from '../math';
import type { GameState } from '../state';
import type { Actor, ItemId, Processor } from '../types';
import { bookRevenueMul, noteProduct, noteSoldGood } from './achievements';
import { feverValueMul } from './comboFever';
import { notePlayerService, queueNeeds } from './demand';
import { noteSale } from './duties';
import { spawnFly } from './fx';
import { chainMul } from './prestige';
import { hasGoldenGood, takeGoldenGood } from './goldenCrops';
import { deliverToOrder } from './sessionContracts';

const SHOP_GOODS: ItemId[] = ['leipa', 'oljy', 'tilajuoma', 'mansikka', 'auringonkukka'];

export function saleMultiplier(state: GameState): number {
  const silo = state.pads.find((p) => p.id === 'unlock-silo')?.unlocked ? 1.3 : 1;
  const local = state.licenses.lahiruoka ? 1.12 : 1;
  const organic = state.licenses.luomu ? 1.18 : 1;
  const empire = 1 + state.licenses.imperiumi * 0.08;
  return silo * local * organic * empire * bookRevenueMul(state) * chainMul(state);
}

export function itemValue(state: GameState, item: ItemId, shop = false): number {
  const shopMul = shop ? 1.55 + Math.max(0, state.shop.level - 1) * 0.08 : 1;
  return Math.round(ITEMS[item].value * saleMultiplier(state) * shopMul * feverValueMul(state));
}

function sellToOrder(state: GameState, actor: Pick<Actor, 'x' | 'y' | 'carry'>): boolean {
  const item = actor.carry[actor.carry.length - 1];
  // A new player's first load sells straight away so the first cash is not held up by an order.
  if (state.prestige.lifetimeRevenue <= 0) return false;
  if (state.rush.active && state.rush.item === item) return false;
  const golden = hasGoldenGood(state, item);
  if (!golden && queueNeeds(state, item)) {
    state.demand.orderTurn = !state.demand.orderTurn;
    if (!state.demand.orderTurn) return false;
  }
  const order = deliverToOrder(state, item, golden);
  if (!order) return false;
  actor.carry.pop();
  if (order.kind === 'golden') takeGoldenGood(state, item);
  noteSoldGood(state, item);
  spawnFly(state, 'item', actor.x, actor.y, SELL_ZONE.x + SELL_ZONE.w / 2, SELL_ZONE.y + 18, 0.28, 18, item);
  state.floaters.push({
    x: actor.x,
    y: actor.y - 30,
    text: `Tilaus ${order.progress}/${order.needed}`,
    life: 0.7,
    color: order.kind === 'golden' ? '#ffd24a' : '#9dffb0',
  });
  state.audio.dropOff();
  state.audio.stack('grain');
  return true;
}

export function updateSell(state: GameState, actor: Pick<Actor, 'x' | 'y' | 'carry'>, dt: number, fromPlayer: boolean): void {
  if (!inRect(actor.x, actor.y, SELL_ZONE, 8) || actor.carry.length === 0) return;
  if (fromPlayer) {
    state.sellCd -= dt;
    if (state.sellCd > 0) return;
    state.sellCd = 0.07;
    notePlayerService(state);
    if (sellToOrder(state, actor)) return;
  }
  const full = state.marketStock.length >= MARKET_STACK_CAP;
  // A full counter still takes the goods a waiting customer asked for.
  const index = full ? actor.carry.findIndex((held) => queueNeeds(state, held)) : actor.carry.length - 1;
  if (index < 0) return;
  const [item] = actor.carry.splice(index, 1);
  state.marketStock.push({ item, age: 0 });
  noteSoldGood(state, item);
  if (fromPlayer) {
    noteSale(state, item);
  }
  spawnFly(state, 'item', actor.x, actor.y, SELL_ZONE.x + SELL_ZONE.w / 2, SELL_ZONE.y + 18, 0.28, 18, item);
  const fever = fromPlayer && feverValueMul(state) > 1;
  state.floaters.push({
    x: actor.x,
    y: actor.y - 30,
    text: fever ? `${ITEMS[item].name} +50 %` : ITEMS[item].name,
    life: 0.7,
    color: fever ? '#ffd24a' : '#fff6dc',
  });
  if (fromPlayer) {
    state.audio.dropOff();
    state.audio.stack('grain');
  }
}

function depositItem(state: GameState, item: ItemId, proc: Processor): boolean {
  const cap = processorCap(proc.level);
  if (proc.input >= cap) return false;
  proc.input += 1;
  void item;
  void state;
  return true;
}

export function updateStations(state: GameState, dt: number): void {
  state.depositCd -= dt;
  if (state.depositCd > 0) return;
  const p = state.player;
  if (tryMill(state, p) || tryBakery(state, p) || tryOil(state, p) || tryBrew(state, p) || tryShop(state, p) || tryExport(state, p)) {
    state.depositCd = 0.08;
  }
}

function tryMill(state: GameState, p: Actor): boolean {
  if (state.mill.unlocked && inRect(p.x, p.y, MILL_IN, 6)) {
    const idx = p.carry.findIndex((c) => c === 'vehna' || c === 'ohra');
    if (idx >= 0 && depositItem(state, p.carry[idx], state.mill)) {
      p.carry.splice(idx, 1);
      state.audio.deposit();
      return true;
    }
  } else if (state.mill.unlocked && inRect(p.x, p.y, MILL_OUT, 6) && state.mill.output > 0 && p.carry.length < p.capacity) {
    state.mill.output -= 1;
    p.carry.push('jauho');
    noteProduct(state, 'jauho');
    state.audio.stack('grain');
    return true;
  }
  return false;
}

function tryBakery(state: GameState, p: Actor): boolean {
  if (state.bakery.unlocked && inRect(p.x, p.y, BAKERY_IN, 6)) {
    const idx = p.carry.indexOf('jauho');
    if (idx >= 0 && depositItem(state, 'jauho', state.bakery)) {
      p.carry.splice(idx, 1);
      state.audio.deposit();
      return true;
    }
  } else if (
    state.bakery.unlocked &&
    inRect(p.x, p.y, BAKERY_OUT, 6) &&
    state.bakery.output > 0 &&
    p.carry.length < p.capacity
  ) {
    state.bakery.output -= 1;
    p.carry.push('leipa');
    noteProduct(state, 'leipa');
    state.audio.stack('grain');
    return true;
  }
  return false;
}

function tryOil(state: GameState, p: Actor): boolean {
  if (state.oilPress.unlocked && inRect(p.x, p.y, OIL_IN, 6)) {
    const idx = p.carry.findIndex((c) => c === 'rypsi' || c === 'auringonkukka');
    if (idx >= 0 && depositItem(state, p.carry[idx], state.oilPress)) {
      p.carry.splice(idx, 1);
      state.audio.deposit();
      return true;
    }
  } else if (
    state.oilPress.unlocked &&
    inRect(p.x, p.y, OIL_OUT, 6) &&
    state.oilPress.output > 0 &&
    p.carry.length < p.capacity
  ) {
    state.oilPress.output -= 1;
    p.carry.push('oljy');
    noteProduct(state, 'oljy');
    state.audio.stack('grain');
    return true;
  }
  return false;
}

function tryBrew(state: GameState, p: Actor): boolean {
  if (state.brewery.unlocked && inRect(p.x, p.y, BREW_IN, 6)) {
    const idx = p.carry.findIndex((c) => c === 'ohra' || c === 'vehna');
    if (idx >= 0 && depositItem(state, p.carry[idx], state.brewery)) {
      p.carry.splice(idx, 1);
      state.audio.deposit();
      return true;
    }
  } else if (
    state.brewery.unlocked &&
    inRect(p.x, p.y, BREW_OUT, 6) &&
    state.brewery.output > 0 &&
    p.carry.length < p.capacity
  ) {
    state.brewery.output -= 1;
    p.carry.push('tilajuoma');
    noteProduct(state, 'tilajuoma');
    state.audio.stack('grain');
    return true;
  }
  return false;
}

function shopCount(state: GameState): number {
  return Object.values(state.shop.stock).reduce((sum, n) => sum + (n ?? 0), 0);
}

function tryShop(state: GameState, p: Actor): boolean {
  if (!state.shop.unlocked || !inRect(p.x, p.y, SHOP_IN, 6)) return false;
  const idx = p.carry.findIndex((c) => SHOP_GOODS.includes(c));
  if (idx < 0) return false;
  const cap = processorCap(state.shop.level) + 8;
  if (shopCount(state) >= cap) return false;
  const item = p.carry.splice(idx, 1)[0];
  state.shop.stock[item] = (state.shop.stock[item] ?? 0) + 1;
  state.audio.deposit();
  return true;
}

function tryExport(state: GameState, p: Actor): boolean {
  if (!state.exportDock.unlocked || !inRect(p.x, p.y, EXPORT_IN, 8)) return false;
  if (state.licenses.vienti <= 0) {
    state.floaters.push({ x: p.x, y: p.y - 28, text: 'Tarvitset vientilisenssin', life: 1.1, color: '#ffe08a' });
    return true;
  }
  const need = state.exportDock.needs.find((n) => n.delivered < n.needed && p.carry.includes(n.item));
  if (!need) return false;
  const idx = p.carry.indexOf(need.item);
  if (idx < 0) return false;
  p.carry.splice(idx, 1);
  need.delivered += 1;
  state.audio.deposit();
  if (state.exportDock.needs.every((n) => n.delivered >= n.needed)) state.exportDock.ready = true;
  return true;
}

function tickProcessor(proc: Processor, dt: number, base: number): void {
  if (!proc.unlocked || proc.input <= 0 || proc.output >= processorCap(proc.level)) return;
  proc.timer += dt;
  if (proc.timer >= processorSeconds(base, proc.level)) {
    proc.timer = 0;
    proc.input -= 1;
    proc.output += 1;
  }
}

export function updateProcessors(state: GameState, dt: number): void {
  tickProcessor(state.mill, dt, 0.9);
  tickProcessor(state.bakery, dt, 1.1);
  tickProcessor(state.oilPress, dt, 1.25);
  tickProcessor(state.brewery, dt, 1.35);
}

export function takeShopGood(state: GameState, wanted?: ItemId): ItemId | null {
  for (const item of wanted ? [wanted, ...SHOP_GOODS] : SHOP_GOODS) {
    const n = state.shop.stock[item] ?? 0;
    if (n > 0) {
      state.shop.stock[item] = n - 1;
      return item;
    }
  }
  return null;
}

export function pickShopWish(state: GameState): ItemId | undefined {
  const stocked = SHOP_GOODS.filter((item) => (state.shop.stock[item] ?? 0) > 0);
  return stocked[Math.floor(Math.random() * stocked.length)];
}

export function shopStockCount(state: GameState): number {
  return shopCount(state);
}

export function processedValueBonus(level: number): number {
  return buildingValueBonus(level);
}

export function millInputs(): ItemId[] {
  return ['vehna', 'ohra'];
}
