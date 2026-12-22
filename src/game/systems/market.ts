import { CASH_PAD, LOADING_BAY, MARKET_STAND, ROAD_LEFT, ROAD_RIGHT } from '../config';
import { dist } from '../math';
import type { GameState } from '../state';
import type { Buyer, BuyerKind } from '../types';
import { burst, spawnFly } from './fx';
import { farmLevel } from './progression';
import { addCashToPile } from './treasury';

export function updateMarket(state: GameState, dt: number): void {
  for (const good of state.marketStock) good.age += dt;
  state.customerCd -= dt;
  state.vanCd -= dt;
  state.truckCd -= dt;
  const busyVehicle = state.buyers.some((b) => b.kind !== 'asiakas');
  if (state.customerCd <= 0 && state.buyers.filter((b) => b.kind === 'asiakas').length < 3) {
    spawnBuyer(state, 'asiakas');
    state.customerCd = state.marketStock.length > 0 ? 1.5 : 3.4;
  }
  if (!busyVehicle && vanUnlocked(state) && state.vanCd <= 0) {
    spawnBuyer(state, 'pakettiauto');
    state.vanCd = 9.5;
  }
  if (!busyVehicle && truckUnlocked(state) && state.truckCd <= 0) {
    spawnBuyer(state, 'kuormaauto');
    state.truckCd = 13;
  }

  for (const buyer of state.buyers) {
    const target = buyerTarget(buyer);
    const dx = target.x - buyer.x;
    const dy = target.y - buyer.y;
    const d = Math.hypot(dx, dy);
    const speed = buyer.kind === 'asiakas' ? 128 : buyer.kind === 'pakettiauto' ? 168 : 142;
    if (d > 6) {
      buyer.facing = Math.atan2(dy, dx);
      buyer.x += (dx / d) * speed * dt;
      buyer.y += (dy / d) * speed * dt;
    } else if (buyer.phase === 'arrive') {
      buyer.phase = 'buy';
      buyer.wait = buyer.kind === 'asiakas' ? 0.45 : 0.9;
    } else if (buyer.phase === 'buy') {
      if (buyer.rush && state.rush.active) {
        buyer.wait = 0.4;
        continue;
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
  state.marketStock = state.marketStock.filter((good) => good.age < 2.4);
}

function buyerTarget(buyer: Buyer): { x: number; y: number } {
  if (buyer.phase === 'depart') return buyer.fromLeft ? ROAD_LEFT : ROAD_RIGHT;
  if (buyer.kind === 'asiakas') return MARKET_STAND;
  return LOADING_BAY;
}

function completeBuyerPurchase(state: GameState, buyer: Buyer): void {
  const take = buyer.kind === 'kuormaauto' ? 8 : buyer.kind === 'pakettiauto' ? 5 : 1;
  let loaded = 0;
  while (loaded < take && state.marketStock.length > 0) {
    state.marketStock.shift();
    loaded += 1;
  }
  const bonusRate = buyer.kind === 'kuormaauto' ? 0.45 : buyer.kind === 'pakettiauto' ? 0.25 : 0;
  if (bonusRate > 0) {
    const bonus = Math.max(2, Math.round((loaded || take) * 2 * bonusRate * 4));
    addCashToPile(state, bonus);
    spawnFly(state, 'cash', buyer.x, buyer.y, CASH_PAD.x + CASH_PAD.w / 2, CASH_PAD.y + CASH_PAD.h / 2, 0.4, 28);
    burst(state, CASH_PAD.x + CASH_PAD.w / 2, CASH_PAD.y + CASH_PAD.h / 2, '#2fbf5a', 10, 'coin');
    state.floaters.push({ x: buyer.x, y: buyer.y - 30, text: `+${bonus} €`, life: 1, color: '#9dffb0' });
  } else {
    spawnFly(state, 'cash', buyer.x, buyer.y, CASH_PAD.x + CASH_PAD.w / 2, CASH_PAD.y + 20, 0.32, 20);
    burst(state, buyer.x, buyer.y, '#2fbf5a', 4, 'coin');
  }
  state.audio.stack('cash');
}

export function spawnBuyer(state: GameState, kind: BuyerKind, rush = false): void {
  const fromLeft = rush ? false : state.nextBuyerId % 2 === 0;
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
