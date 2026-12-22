import type { GameAudio } from './audio';
import type { GameUI } from './ui';
import type {
  Actor,
  Buyer,
  CameraFocus,
  DutyMarker,
  ExportState,
  Field,
  Floater,
  FlyFx,
  HarvestPopFx,
  Licenses,
  Machine,
  MarketGood,
  Particle,
  PopFx,
  Processor,
  RushOrder,
  SaveData,
  ShopState,
  UnlockPad,
  Worker,
} from './types';
import type { ComboFeverState } from './systems/comboFever';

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
  harvestPops: HarvestPopFx[];
  combo: ComboFeverState;
  cameraFocus: CameraFocus | null;
  sparkleCash: number;
  mill: Processor;
  bakery: Processor;
  oilPress: Processor;
  brewery: Processor;
  shop: ShopState;
  exportDock: ExportState;
  licenses: Licenses;
  stars: number;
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
  shopCd: number;
  rushCd: number;
  cashWarnCd: number;
  workshopArmed: boolean;
  licenseArmed: boolean;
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
  openLicenses: () => void;
}
