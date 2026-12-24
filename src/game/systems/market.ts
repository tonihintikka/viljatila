import {
  CASH_PAD,
  EXPORT_BAY,
  LOADING_BAY,
  MARKET_EXIT_RIGHT,
  MARKET_STALL,
  ROAD_LEFT,
  ROAD_RIGHT,
  SHOP_STAND,
} from '../config';
import { dist } from '../math';
import type { GameState } from '../state';
import type { Buyer, BuyerKind, BuyerWish, ItemId } from '../types';
import { DRIVE_LEFT, DRIVE_RIGHT, drive } from './driving';
import { feverActive } from './comboFever';
import {
  CUSTOMER_PATIENCE,
  TIP_PATIENCE,
  dreamJumpsQueue,
  freeStock,
  freeStockCount,
  noteDream,
  noteServed,
  pickWish,
  reputationLevel,
  stallQueue,
  takeDream,
} from './demand';
import { itemValue, pickShopWish, shopStockCount, takeShopGood } from './economy';
import { completeExport } from './exporting';
import { burst, spawnFly } from './fx';
import { farmLevel } from './progression';
import { orderReady, payOrder } from './sessionContracts';
import { addCashToPile, cashPileFull } from './treasury';

const STALL_CUSTOMER_HARD_CAP = 10;
const SHOP_CUSTOMER_CAP = 7;
const QUEUE_ROW = 5;
const QUEUE_GAP_X = 44;
const QUEUE_GAP_Y = 42;
const MARKET_QUEUE = { x: 1024, y: 466 };
const ORDER_SPOTS = [
  { x: 842, y: 462 },
  { x: 796, y: 490 },
  { x: 836, y: 520 },
];
const VAN_LOAD = 5;
const TRUCK_LOAD = 8;
const PAY_WAIT = 0.3;
const DREAM_SECONDS = 3.2;
const HAND_OVER_SECONDS = 0.09;
const TIP_SHARE = 0.25;

export function updateMarket(state: GameState, dt: number): void {
  for (const good of state.marketStock) good.age += dt;
  state.customerCd -= dt;
  state.vanCd -= dt;
  state.truckCd -= dt;
  state.shopCd -= dt;
  const surplus = freeStockCount(state);
  const customers = stallQueue(state).length;
  const shopCustomers = state.buyers.filter((b) => b.shop).length;
  const busyVehicle = state.buyers.some((b) => b.kind !== 'asiakas' && !b.exportJob);
  const customerCap = stallCustomerCap(state);
  if (state.customerCd <= 0 && (customers < customerCap || dreamJumpsQueue(state, customers, customerCap))) {
    spawnBuyer(state, 'asiakas');
    const customer = state.buyers[state.buyers.length - 1];
    customer.dream = takeDream(state);
    if (!customer.dream) customer.want = pickWish(state, customerCap);
    state.customerCd = stallSpawnInterval(state);
  }
  if (state.shop.unlocked && state.shopCd <= 0 && shopStockCount(state) > 0 && shopCustomers < SHOP_CUSTOMER_CAP) {
    spawnBuyer(state, 'asiakas', false, false, true);
    const item = pickShopWish(state);
    if (item) state.buyers[state.buyers.length - 1].want = { item, count: 1, got: 0 };
    state.shopCd = state.workers.some((w) => w.kind === 'myyja') ? 0.7 : 1.15;
  }
  const vipBusy = state.vipEvents.vip.active;
  if (!busyVehicle && !vipBusy && surplus >= VAN_LOAD && vanUnlocked(state) && state.vanCd <= 0) {
    spawnBuyer(state, 'pakettiauto');
    state.vanCd = surplus > VAN_LOAD * 2 ? 6.2 : 9.5;
  }
  if (!busyVehicle && !vipBusy && surplus >= TRUCK_LOAD && truckUnlocked(state) && state.truckCd <= 0) {
    spawnBuyer(state, 'kuormaauto');
    state.truckCd = surplus > TRUCK_LOAD * 2 ? 8.5 : 13;
  }

  for (const buyer of state.buyers) {
    if (buyer.rush && !state.rush.active && buyer.phase !== 'depart') {
      buyer.phase = 'depart';
      buyer.carrying = true;
    }
    const target = buyerTarget(state, buyer);
    const dx = target.x - buyer.x;
    const dy = target.y - buyer.y;
    const d = Math.hypot(dx, dy);
    const speed = buyerSpeed(state, buyer);
    const shuffling = buyer.phase === 'buy' && buyer.kind === 'asiakas' && !buyer.rush && !buyer.exportJob;
    if (buyer.kind !== 'asiakas') {
      if (buyer.phase !== 'buy') drive(buyer, target, speed, buyer.phase === 'arrive', dt);
    } else if ((buyer.phase === 'arrive' || buyer.phase === 'depart' || shuffling) && d > 6) {
      buyer.facing = Math.atan2(dy, dx);
      buyer.x += (dx / d) * speed * dt;
      buyer.y += (dy / d) * speed * dt;
    }
    if (buyer.phase === 'arrive' && d <= 6) {
      buyer.phase = 'buy';
      buyer.wait = buyer.kind === 'asiakas' ? (buyer.shop ? 0.22 : PAY_WAIT) : 0.48;
      if (buyer.dream) {
        buyer.wait = DREAM_SECONDS;
        noteDream(state, buyer);
      }
      buyer.patience = CUSTOMER_PATIENCE;
    } else if (buyer.phase === 'buy') {
      if (buyer.rush && state.rush.active) {
        buyer.wait = 0.28;
        continue;
      }
      if (buyer.exportJob) {
        buyer.wait -= dt;
        if (buyer.wait <= 0) {
          completeExport(state);
          buyer.phase = 'depart';
          buyer.carrying = true;
        }
        continue;
      }
      if (cashPileFull(state)) {
        buyer.wait = Math.max(buyer.wait, 0.3);
        continue;
      }
      if (buyer.orderId) {
        if (!orderReady(state, buyer)) continue;
      } else if (buyer.dream) {
        buyer.wait -= dt;
        if (buyer.wait > 0) continue;
        buyer.dream = undefined;
        buyer.want = pickWish(state, customerCap);
        buyer.wait = PAY_WAIT;
        continue;
      } else if (buyer.want && !buyer.shop && buyer.want.got < buyer.want.count) {
        handOver(state, buyer, buyer.want);
        // The very first customers wait for as long as it takes to learn the loop.
        if (state.prestige.lifetimeRevenue > 0) buyer.patience = (buyer.patience ?? 0) - dt;
        if ((buyer.patience ?? 0) > 0) continue;
        buyer.wait = 0;
      }
      buyer.wait -= dt;
      if (buyer.wait <= 0) {
        completeBuyerPurchase(state, buyer);
        buyer.phase = 'depart';
        buyer.speed = 0;
        buyer.carrying = Boolean(buyer.item);
      }
    }
  }

  state.buyers = state.buyers.filter((buyer) => {
    if (buyer.phase !== 'depart') return true;
    const exit = buyerExit(buyer);
    return dist(buyer.x, buyer.y, exit.x, exit.y) > 18;
  });
}

function marketingExtra(state: GameState): number {
  return (state.licenses.luomu ? 1 : 0) + (state.licenses.jakelu ? 1 : 0) + Math.min(2, state.stars);
}

function stallCustomerCap(state: GameState): number {
  const busy = feverActive(state) || state.rush.active ? 1 : 0;
  return Math.min(STALL_CUSTOMER_HARD_CAP, 3 + reputationLevel(state) + busy + marketingExtra(state));
}

function stallSpawnInterval(state: GameState): number {
  let interval = 1.5 / (1 + 0.25 * (reputationLevel(state) - 1));
  if (state.licenses.luomu) interval *= 0.92;
  if (state.licenses.jakelu) interval *= 0.92;
  if (state.stars > 0) interval *= Math.max(0.9, 1 - Math.min(2, state.stars) * 0.05);
  if (feverActive(state) || state.rush.active) interval *= 0.86;
  return interval;
}

function handOver(state: GameState, buyer: Buyer, want: BuyerWish): void {
  if (state.demand.serveCd > 0) return;
  const index = state.marketStock.findIndex((good) => good.item === want.item);
  if (index < 0) return;
  state.marketStock.splice(index, 1);
  want.got += 1;
  state.demand.serveCd = HAND_OVER_SECONDS;
  spawnFly(state, 'item', MARKET_STALL.x, MARKET_STALL.y, buyer.x, buyer.y, 0.26, 22, want.item);
}

/** Goods customers hold but have not paid for yet; they return to the counter when the game is resumed. */
export function goodsInHand(state: GameState): ItemId[] {
  return stallQueue(state).flatMap(({ want }) => (want ? Array.from({ length: want.got }, () => want.item) : []));
}

function buyerSpeed(state: GameState, buyer: Buyer): number {
  if (buyer.kind === 'pakettiauto') return 200;
  if (buyer.kind === 'vientirekka') return 160;
  if (buyer.kind !== 'asiakas') return 175;
  let speed = 84;
  if (feverActive(state) || state.rush.active) speed += 6;
  return speed;
}

function queueSlot(index: number, stand: { x: number; y: number }): { x: number; y: number } {
  const slot = Math.max(0, index);
  const row = Math.floor(slot / QUEUE_ROW);
  return {
    x: stand.x + (slot % QUEUE_ROW) * QUEUE_GAP_X + (row % 2) * (QUEUE_GAP_X / 2),
    y: stand.y + row * QUEUE_GAP_Y,
  };
}

function buyerExit(buyer: Buyer): { x: number; y: number } {
  if (buyer.kind !== 'asiakas') return buyer.fromLeft ? DRIVE_RIGHT : DRIVE_LEFT;
  if (buyer.kind === 'asiakas' && !buyer.shop && !buyer.rush && !buyer.exportJob) {
    return buyer.fromLeft ? ROAD_LEFT : MARKET_EXIT_RIGHT;
  }
  return buyer.fromLeft ? ROAD_LEFT : ROAD_RIGHT;
}

function buyerTarget(state: GameState, buyer: Buyer): { x: number; y: number } {
  if (buyer.phase === 'depart') return buyerExit(buyer);
  if (buyer.exportJob) return EXPORT_BAY;
  if (buyer.rush) return LOADING_BAY;
  if (buyer.shop) {
    const queue = state.buyers.filter((b) => b.shop && b.phase !== 'depart');
    return queueSlot(
      queue.findIndex((b) => b.id === buyer.id),
      SHOP_STAND,
    );
  }
  if (buyer.orderId) {
    const orders = state.buyers.filter((b) => b.orderId && b.phase !== 'depart');
    return ORDER_SPOTS[Math.min(ORDER_SPOTS.length - 1, orders.indexOf(buyer))];
  }
  if (buyer.kind === 'asiakas') return queueSlot(stallQueue(state).indexOf(buyer), MARKET_QUEUE);
  return LOADING_BAY;
}

function completeBuyerPurchase(state: GameState, buyer: Buyer): void {
  if (buyer.orderId) {
    payOrder(state, buyer);
    return;
  }
  if (buyer.shop) {
    const item = takeShopGood(state, buyer.want?.item);
    if (!item) return;
    buyer.item = item;
    const payout = itemValue(state, item, true);
    addCashToPile(state, payout);
    spawnFly(state, 'cash', buyer.x, buyer.y, CASH_PAD.x + CASH_PAD.w / 2, CASH_PAD.y + CASH_PAD.h / 2, 0.36, 26);
    burst(state, CASH_PAD.x + CASH_PAD.w / 2, CASH_PAD.y + CASH_PAD.h / 2, '#2fbf5a', 8, 'coin');
    state.floaters.push({ x: buyer.x, y: buyer.y - 30, text: `+${payout} €`, life: 1, color: '#9dffb0' });
    state.audio.stack('cash');
    return;
  }
  if (buyer.want) {
    payWish(state, buyer, buyer.want);
    return;
  }
  const take = buyer.kind === 'kuormaauto' ? TRUCK_LOAD : VAN_LOAD;
  const free = freeStock(state);
  let loaded = 0;
  let payout = 0;
  for (let i = 0; i < state.marketStock.length && loaded < take; ) {
    const { item } = state.marketStock[i];
    if ((free[item] ?? 0) <= 0) {
      i += 1;
      continue;
    }
    free[item] = (free[item] ?? 0) - 1;
    state.marketStock.splice(i, 1);
    buyer.item = item;
    payout += itemValue(state, item);
    loaded += 1;
  }
  if (loaded <= 0) return;
  payout += Math.max(2, Math.round(loaded * 8 * (buyer.kind === 'kuormaauto' ? 0.45 : 0.25)));
  receivePayment(state, buyer, payout, `+${payout} €`, 10);
}

function payWish(state: GameState, buyer: Buyer, want: BuyerWish): void {
  if (want.got <= 0) {
    state.floaters.push({ x: buyer.x, y: buyer.y - 30, text: 'Ehkä ensi kerralla', life: 1, color: '#fff6dc' });
    return;
  }
  const price = itemValue(state, want.item) * want.got;
  const quick = want.got >= want.count && (buyer.patience ?? 0) >= CUSTOMER_PATIENCE - TIP_PATIENCE;
  const tip = quick && state.demand.helpLeft > 0 ? Math.max(1, Math.round(price * TIP_SHARE)) : 0;
  buyer.item = want.item;
  receivePayment(state, buyer, price + tip, tip ? `+${price} € · tippi ${tip} €` : `+${price} €`, want.got > 1 ? 10 : 6);
  if (want.got >= want.count) noteServed(state);
}

function receivePayment(state: GameState, buyer: Buyer, amount: number, text: string, coins: number): void {
  addCashToPile(state, amount);
  spawnFly(state, 'cash', buyer.x, buyer.y, CASH_PAD.x + CASH_PAD.w / 2, CASH_PAD.y + CASH_PAD.h / 2, 0.36, 26);
  burst(state, CASH_PAD.x + CASH_PAD.w / 2, CASH_PAD.y + CASH_PAD.h / 2, '#2fbf5a', coins, 'coin');
  state.floaters.push({ x: buyer.x, y: buyer.y - 30, text, life: 1, color: '#9dffb0' });
  state.audio.stack('cash');
}

export function spawnBuyer(state: GameState, kind: BuyerKind, rush = false, exportJob = false, shop = false): void {
  const fromLeft = rush || exportJob ? false : state.nextBuyerId % 2 === 0;
  const stallWalker = kind === 'asiakas' && !shop && !rush && !exportJob;
  const walkerStart = fromLeft ? ROAD_LEFT : stallWalker ? MARKET_EXIT_RIGHT : ROAD_RIGHT;
  const start = kind === 'asiakas' ? walkerStart : fromLeft ? DRIVE_LEFT : DRIVE_RIGHT;
  state.buyers.push({
    id: state.nextBuyerId++,
    kind,
    x: start.x,
    y: start.y,
    facing: fromLeft ? 0 : Math.PI,
    phase: 'arrive',
    wait: 0,
    outfit: rush ? 2 : state.nextBuyerId % 6,
    carrying: false,
    fromLeft,
    rush,
    shop,
    exportJob,
  });
}

function vanUnlocked(state: GameState): boolean {
  return (
    farmLevel(state) >= 2 ||
    Boolean(state.pads.find((p) => p.id === 'unlock-mylly')?.unlocked) ||
    Boolean(state.fields.find((f) => f.id === 'pelto-vehna-2')?.unlocked)
  );
}

function truckUnlocked(state: GameState): boolean {
  return farmLevel(state) >= 4 || state.bakery.unlocked || state.machines.length > 0;
}
