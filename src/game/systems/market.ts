import {
  CASH_PAD,
  EXPORT_BAY,
  LOADING_BAY,
  MARKET_EXIT_RIGHT,
  MARKET_STAND,
  ROAD_LEFT,
  ROAD_RIGHT,
  SHOP_STAND,
} from '../config';
import { dist } from '../math';
import type { GameState } from '../state';
import type { Buyer, BuyerKind } from '../types';
import { DRIVE_LEFT, DRIVE_RIGHT, drive } from './driving';
import { feverActive } from './comboFever';
import { itemValue, shopStockCount, takeShopGood } from './economy';
import { completeExport } from './exporting';
import { burst, spawnFly } from './fx';
import { farmLevel } from './progression';
import { payOrder } from './sessionContracts';
import { addCashToPile, cashPileFull } from './treasury';

const STALL_CUSTOMER_HARD_CAP = 14;
const SHOP_CUSTOMER_CAP = 7;
const QUEUE_GAP_X = 26;
const QUEUE_GAP_Y = 20;

export function updateMarket(state: GameState, dt: number): void {
  for (const good of state.marketStock) good.age += dt;
  state.customerCd -= dt;
  state.vanCd -= dt;
  state.truckCd -= dt;
  state.shopCd -= dt;
  const stock = state.marketStock.length;
  const customers = stallCustomers(state).length;
  const shopCustomers = state.buyers.filter((b) => b.shop).length;
  const busyVehicle = state.buyers.some((b) => b.kind !== 'asiakas' && !b.exportJob);
  const customerCap = stallCustomerCap(state, stock);
  if (state.customerCd <= 0 && customers < customerCap) {
    spawnBuyer(state, 'asiakas');
    state.customerCd = stallSpawnInterval(state, stock);
  }
  if (state.shop.unlocked && state.shopCd <= 0 && shopStockCount(state) > 0 && shopCustomers < SHOP_CUSTOMER_CAP) {
    spawnBuyer(state, 'asiakas', false, false, true);
    state.shopCd = state.workers.some((w) => w.kind === 'myyja') ? 0.7 : 1.15;
  }
  const vipBusy = state.vipEvents.vip.active;
  if (!busyVehicle && !vipBusy && stock > 0 && vanUnlocked(state) && state.vanCd <= 0) {
    spawnBuyer(state, 'pakettiauto');
    state.vanCd = stock > 4 ? 6.2 : 9.5;
  }
  if (!busyVehicle && !vipBusy && stock > 0 && truckUnlocked(state) && state.truckCd <= 0) {
    spawnBuyer(state, 'kuormaauto');
    state.truckCd = stock > 6 ? 8.5 : 13;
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
    const speed = buyerSpeed(state, buyer, stock);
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
      buyer.wait = buyer.kind === 'asiakas' ? (buyer.shop ? 0.22 : stallBuyWait(stock)) : 0.48;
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
      if (!buyer.shop && !buyer.orderId && state.marketStock.length === 0) {
        buyer.wait = Math.min(buyer.wait, 0.18);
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

function stallCustomers(state: GameState): Buyer[] {
  return state.buyers.filter((b) => b.kind === 'asiakas' && !b.shop && !b.rush);
}

function marketingExtra(state: GameState): number {
  return (state.licenses.luomu ? 1 : 0) + (state.licenses.jakelu ? 1 : 0) + Math.min(2, state.stars);
}

function stallCustomerCap(state: GameState, stock: number): number {
  let base = 3;
  if (stock > 0) base = 7;
  if (stock >= 12) base = 9;
  if (stock >= 28) base = 10;
  if (feverActive(state) || state.rush.active) base += 1;
  return Math.min(STALL_CUSTOMER_HARD_CAP, base + marketingExtra(state));
}

function stallSpawnInterval(state: GameState, stock: number): number {
  if (stock <= 0) return 2.4;
  let interval = 0.46;
  if (stock >= 8) interval = 0.36;
  if (stock >= 20) interval = 0.3;
  if (stock >= 36) interval = 0.24;
  if (state.licenses.luomu) interval *= 0.92;
  if (state.licenses.jakelu) interval *= 0.92;
  if (state.stars > 0) interval *= Math.max(0.86, 1 - Math.min(2, state.stars) * 0.05);
  if (feverActive(state) || state.rush.active) interval *= 0.86;
  return Math.max(0.2, interval);
}

function stallCustomerTake(state: GameState, stock: number): number {
  let take = 1;
  if (stock >= 10) take = 2;
  if (stock >= 24) take = 3;
  if (stock >= 40) take = 4;
  if ((feverActive(state) || state.rush.active) && stock >= 6) take += 1;
  if ((state.licenses.luomu || state.licenses.jakelu) && stock >= 16) take += 1;
  return Math.min(4, take);
}

function stallBuyWait(stock: number): number {
  if (stock >= 24) return 0.16;
  if (stock >= 10) return 0.18;
  return 0.22;
}

function buyerSpeed(state: GameState, buyer: Buyer, stock: number): number {
  if (buyer.kind === 'pakettiauto') return 200;
  if (buyer.kind === 'vientirekka') return 160;
  if (buyer.kind !== 'asiakas') return 175;
  let speed = 84;
  if (stock >= 16) speed += 8;
  if (feverActive(state) || state.rush.active) speed += 6;
  return speed;
}

function queueSlot(index: number, stand: { x: number; y: number }): { x: number; y: number } {
  const slot = Math.max(0, index);
  return {
    x: stand.x - (slot % 4) * QUEUE_GAP_X,
    y: stand.y + Math.floor(slot / 4) * QUEUE_GAP_Y,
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
  if (buyer.kind === 'asiakas') {
    const queue = stallCustomers(state)
      .filter((b) => b.phase !== 'depart')
      .sort((a, b) => {
        const aBuy = a.phase === 'buy' ? 0 : 1;
        const bBuy = b.phase === 'buy' ? 0 : 1;
        if (aBuy !== bBuy) return aBuy - bBuy;
        return dist(a.x, a.y, MARKET_STAND.x, MARKET_STAND.y) - dist(b.x, b.y, MARKET_STAND.x, MARKET_STAND.y);
      });
    return queueSlot(
      queue.findIndex((b) => b.id === buyer.id),
      MARKET_STAND,
    );
  }
  return LOADING_BAY;
}

function completeBuyerPurchase(state: GameState, buyer: Buyer): void {
  if (buyer.orderId) {
    payOrder(state, buyer);
    return;
  }
  if (buyer.shop) {
    const item = takeShopGood(state);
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
  const take =
    buyer.kind === 'kuormaauto' ? 8 : buyer.kind === 'pakettiauto' ? 5 : stallCustomerTake(state, state.marketStock.length);
  let loaded = 0;
  let payout = 0;
  while (loaded < take && state.marketStock.length > 0) {
    const good = state.marketStock.shift();
    if (!good) break;
    buyer.item = good.item;
    payout += itemValue(state, good.item);
    loaded += 1;
  }
  const bonusRate = buyer.kind === 'kuormaauto' ? 0.45 : buyer.kind === 'pakettiauto' ? 0.25 : 0;
  if (bonusRate > 0 && loaded > 0) {
    payout += Math.max(2, Math.round(loaded * 2 * bonusRate * 4));
  }
  if (payout > 0) {
    addCashToPile(state, payout);
    spawnFly(state, 'cash', buyer.x, buyer.y, CASH_PAD.x + CASH_PAD.w / 2, CASH_PAD.y + CASH_PAD.h / 2, 0.36, 26);
    burst(state, CASH_PAD.x + CASH_PAD.w / 2, CASH_PAD.y + CASH_PAD.h / 2, '#2fbf5a', loaded > 1 ? 10 : 6, 'coin');
    state.floaters.push({ x: buyer.x, y: buyer.y - 30, text: `+${payout} €`, life: 1, color: '#9dffb0' });
    state.audio.stack('cash');
  }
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
