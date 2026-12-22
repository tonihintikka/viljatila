import {
  CASH_PAD,
  EXPORT_BAY,
  LOADING_BAY,
  MARKET_STAND,
  ROAD_LEFT,
  ROAD_RIGHT,
  SHOP_STAND,
} from '../config';
import { dist } from '../math';
import type { GameState } from '../state';
import type { Buyer, BuyerKind } from '../types';
import { itemValue, shopStockCount, takeShopGood } from './economy';
import { completeExport } from './exporting';
import { burst, spawnFly } from './fx';
import { farmLevel } from './progression';
import { addCashToPile } from './treasury';

export function updateMarket(state: GameState, dt: number): void {
  for (const good of state.marketStock) good.age += dt;
  state.customerCd -= dt;
  state.vanCd -= dt;
  state.truckCd -= dt;
  state.shopCd -= dt;
  const stock = state.marketStock.length;
  const customers = state.buyers.filter((b) => b.kind === 'asiakas' && !b.shop).length;
  const busyVehicle = state.buyers.some((b) => b.kind !== 'asiakas' && !b.exportJob);
  const extra = (state.licenses.luomu ? 1 : 0) + (state.licenses.jakelu ? 1 : 0) + Math.min(2, state.stars);
  const customerCap = (stock >= 10 ? 5 : stock > 0 ? 4 : 2) + extra;
  if (state.customerCd <= 0 && customers < customerCap) {
    spawnBuyer(state, 'asiakas');
    state.customerCd = stock > 0 ? 0.55 : 2.6;
  }
  if (state.shop.unlocked && state.shopCd <= 0 && shopStockCount(state) > 0) {
    spawnBuyer(state, 'asiakas', false, false, true);
    state.shopCd = state.workers.some((w) => w.kind === 'myyja') ? 0.7 : 1.15;
  }
  const vipBusy = state.vipEvents.vip.active;
  if (!busyVehicle && !vipBusy && vanUnlocked(state) && state.vanCd <= 0) {
    spawnBuyer(state, 'pakettiauto');
    state.vanCd = stock > 4 ? 6.2 : 9.5;
  }
  if (!busyVehicle && !vipBusy && truckUnlocked(state) && state.truckCd <= 0) {
    spawnBuyer(state, 'kuormaauto');
    state.truckCd = stock > 6 ? 8.5 : 13;
  }

  for (const buyer of state.buyers) {
    const target = buyerTarget(buyer);
    const dx = target.x - buyer.x;
    const dy = target.y - buyer.y;
    const d = Math.hypot(dx, dy);
    const speed =
      buyer.kind === 'asiakas' ? 148 : buyer.kind === 'pakettiauto' ? 176 : buyer.kind === 'vientirekka' ? 132 : 150;
    if (d > 6) {
      buyer.facing = Math.atan2(dy, dx);
      buyer.x += (dx / d) * speed * dt;
      buyer.y += (dy / d) * speed * dt;
    } else if (buyer.phase === 'arrive') {
      buyer.phase = 'buy';
      buyer.wait = buyer.kind === 'asiakas' ? 0.22 : 0.48;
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
      if (!buyer.shop && state.marketStock.length === 0) {
        buyer.wait = Math.min(buyer.wait, 0.18);
      }
      buyer.wait -= dt;
      if (buyer.wait <= 0) {
        completeBuyerPurchase(state, buyer);
        buyer.phase = 'depart';
        buyer.carrying = true;
      }
    }
  }

  state.buyers = state.buyers.filter((buyer) => {
    if (buyer.phase !== 'depart') return true;
    const exit = buyer.fromLeft ? ROAD_LEFT : ROAD_RIGHT;
    return dist(buyer.x, buyer.y, exit.x, exit.y) > 18;
  });
}

function buyerTarget(buyer: Buyer): { x: number; y: number } {
  if (buyer.phase === 'depart') return buyer.fromLeft ? ROAD_LEFT : ROAD_RIGHT;
  if (buyer.exportJob) return EXPORT_BAY;
  if (buyer.shop) return SHOP_STAND;
  if (buyer.kind === 'asiakas') return MARKET_STAND;
  return LOADING_BAY;
}

function completeBuyerPurchase(state: GameState, buyer: Buyer): void {
  if (buyer.shop) {
    const item = takeShopGood(state);
    if (!item) return;
    const payout = itemValue(state, item, true);
    addCashToPile(state, payout);
    spawnFly(state, 'cash', buyer.x, buyer.y, CASH_PAD.x + CASH_PAD.w / 2, CASH_PAD.y + CASH_PAD.h / 2, 0.36, 26);
    burst(state, CASH_PAD.x + CASH_PAD.w / 2, CASH_PAD.y + CASH_PAD.h / 2, '#2fbf5a', 8, 'coin');
    state.floaters.push({ x: buyer.x, y: buyer.y - 30, text: `+${payout} €`, life: 1, color: '#9dffb0' });
    state.audio.stack('cash');
    return;
  }
  const take = buyer.kind === 'kuormaauto' ? 8 : buyer.kind === 'pakettiauto' ? 5 : 1;
  let loaded = 0;
  let payout = 0;
  while (loaded < take && state.marketStock.length > 0) {
    const good = state.marketStock.shift();
    if (!good) break;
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
  } else if (loaded === 0) {
    spawnFly(state, 'cash', buyer.x, buyer.y, CASH_PAD.x + CASH_PAD.w / 2, CASH_PAD.y + 20, 0.28, 16);
  }
}

export function spawnBuyer(state: GameState, kind: BuyerKind, rush = false, exportJob = false, shop = false): void {
  const fromLeft = rush || exportJob ? false : state.nextBuyerId % 2 === 0;
  const start = fromLeft ? ROAD_LEFT : ROAD_RIGHT;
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
