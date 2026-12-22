import type { GameAudio } from './audio';
import type { GameUI } from './ui';
import type {
  Actor,
  Buyer,
  DutyMarker,
  Field,
  Floater,
  FlyFx,
  Machine,
  MarketGood,
  Particle,
  PopFx,
  Processor,
  RushOrder,
  SaveData,
  UnlockPad,
  Worker,
} from './types';

export interface GameState {
  save: SaveData;
  player: Actor;
  workers: Worker[];
  machines: Machine[];
  buyers: Buyer[];
  marketStock: MarketGood[];
  fields: Field[];
  pads: UnlockPad[];
  particles: Particle[];
  floaters: Floater[];
  flies: FlyFx[];
  pops: PopFx[];
  mill: Processor;
  bakery: Processor;
  coins: number;
  cashPile: number;
  carriedCash: number;
  sellCd: number;
  depositCd: number;
  padPayCd: number;
  cashCd: number;
  officeCd: number;
  customerCd: number;
  vanCd: number;
  truckCd: number;
  rushCd: number;
  cashWarnCd: number;
  workshopArmed: boolean;
  nextWorkerId: number;
  nextFlyId: number;
  nextBuyerId: number;
  persistEnabled: boolean;
  rush: RushOrder;
  duties: DutyMarker[];
  audio: GameAudio;
  ui: GameUI;
  persist: () => void;
  openWorkshop: () => void;
}
