import type { GameAudio } from './audio';
import type { GameUI } from './ui';
import type {
  Actor,
  Buyer,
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
import type { DemandState } from './systems/demand';
import type { ComboFeverState } from './systems/comboFever';
import type { GoldenCropState } from './systems/goldenCrops';
import type { SessionContractsState } from './systems/sessionContracts';
import type { VipEventsState } from './systems/vipEvents';
import type { WeatherAndCratesState } from './systems/weatherAndCrates';
import type { AchievementState } from './systems/achievements';
import type { ForemanState } from './systems/foreman';
import type { PrestigeState } from './systems/prestige';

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
  golden: GoldenCropState;
  vipEvents: VipEventsState;
  weatherFx: WeatherAndCratesState;
  contracts: SessionContractsState;
  achievements: AchievementState;
  foreman: ForemanState;
  prestige: PrestigeState;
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
  celebrate: number;
  workshopArmed: boolean;
  licenseArmed: boolean;
  nextWorkerId: number;
  nextFlyId: number;
  nextBuyerId: number;
  persistEnabled: boolean;
  rush: RushOrder;
  demand: DemandState;
  duties: DutyMarker[];
  audio: GameAudio;
  ui: GameUI;
  persist: () => void;
  openWorkshop: () => void;
  openLicenses: () => void;
  openPrestige: () => void;
}
