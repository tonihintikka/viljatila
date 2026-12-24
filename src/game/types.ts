export type ItemId =
  | 'vehna'
  | 'ohra'
  | 'maissi'
  | 'auringonkukka'
  | 'rypsi'
  | 'mansikka'
  | 'jauho'
  | 'leipa'
  | 'oljy'
  | 'tilajuoma';

export type CropId = 'vehna' | 'ohra' | 'maissi' | 'auringonkukka' | 'rypsi' | 'mansikka';

export type UpgradeId = 'capacity' | 'speed' | 'harvest' | 'workerSpeed';

export type LicenseId = 'lahiruoka' | 'luomu' | 'vienti' | 'jakelu' | 'imperiumi';

export type BuildingId = 'mill' | 'bakery' | 'oilpress' | 'brewery' | 'shop' | 'export';

export type PadKind =
  | 'field'
  | 'land'
  | 'mill'
  | 'bakery'
  | 'oilpress'
  | 'brewery'
  | 'shop'
  | 'export'
  | 'renki'
  | 'kuljettaja'
  | 'mekaanikko'
  | 'myyja'
  | 'kassalahetti'
  | 'traktori'
  | 'puimuri'
  | 'kuljetusauto'
  | 'kylvokone'
  | 'silo'
  | 'upgrade'
  | 'machineUpgrade'
  | 'tyonjohtaja';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CropDef {
  id: CropId;
  name: string;
  value: number;
  growSeconds: number;
  stem: string;
  head: string;
  soil: number;
  spacingX: number;
  spacingY: number;
}

export interface ItemDef {
  id: ItemId;
  name: string;
  value: number;
  color: string;
  artisan?: boolean;
}

export interface Stalk {
  x: number;
  y: number;
  growth: number;
  golden?: boolean;
}

export interface Field {
  id: string;
  crop: CropId;
  rect: Rect;
  unlocked: boolean;
  stalks: Stalk[];
}

export interface UnlockPad {
  id: string;
  kind: PadKind;
  label: string;
  detail: string;
  x: number;
  y: number;
  cost: number;
  remaining: number;
  unlocked: boolean;
  repeatable: boolean;
  level: number;
  maxLevel: number;
  requires: string[];
  fieldId?: string;
  minHarvest?: number;
  buildingId?: BuildingId;
  machineKind?: Machine['kind'];
  demandLocked?: boolean;
}

export interface Actor {
  x: number;
  y: number;
  facing: number;
  carry: ItemId[];
  capacity: number;
  swing: number;
  harvestCd: number;
}

export type WorkerKind = 'renki' | 'kuljettaja' | 'mekaanikko' | 'myyja' | 'kassalahetti';

export interface Worker extends Actor {
  id: number;
  kind: WorkerKind;
  tx: number;
  ty: number;
  wait: number;
  tired: boolean;
  workCycles: number;
  shift: number;
  boost: number;
  cashCarry: number;
  dropAt?: string;
}

export type MachineKind = 'traktori' | 'puimuri' | 'kuljetusauto' | 'kylvokone';

export interface Machine {
  kind: MachineKind;
  x: number;
  y: number;
  angle: number;
  t: number;
  harvestCd: number;
  needService: boolean;
  serviceProgress: number;
  workTime: number;
  level: number;
  carry: ItemId[];
  dropAt?: string;
  route?: { x: number; y: number }[];
  fieldId?: string;
  reverse?: boolean;
  transit?: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  kind: 'spark' | 'coin' | 'text';
  text?: string;
}

export interface Floater {
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
}

export interface Processor {
  unlocked: boolean;
  input: number;
  output: number;
  timer: number;
  level: number;
}

export interface ShopState {
  unlocked: boolean;
  stock: Partial<Record<ItemId, number>>;
  level: number;
}

export interface ExportNeed {
  item: ItemId;
  needed: number;
  delivered: number;
}

export interface ExportState {
  unlocked: boolean;
  level: number;
  needs: ExportNeed[];
  cooldown: number;
  ready: boolean;
}

export interface Upgrades {
  capacity: number;
  speed: number;
  harvest: number;
  workerSpeed: number;
}

export type FlyKind = 'cash' | 'item';

export interface FlyFx {
  id: number;
  kind: FlyKind;
  item?: ItemId;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  t: number;
  dur: number;
  arc: number;
}

export interface HarvestPopFx {
  item: ItemId;
  fromX: number;
  fromY: number;
  t: number;
  dur: number;
}

export interface PopFx {
  id: string;
  x: number;
  y: number;
  t: number;
}

export type BuyerKind = 'asiakas' | 'pakettiauto' | 'kuormaauto' | 'vientirekka';
export type BuyerPhase = 'arrive' | 'buy' | 'depart';

export interface BuyerWish {
  item: ItemId;
  count: number;
  got: number;
}

export interface Buyer {
  id: number;
  kind: BuyerKind;
  x: number;
  y: number;
  facing: number;
  phase: BuyerPhase;
  wait: number;
  outfit: number;
  carrying: boolean;
  fromLeft: boolean;
  rush?: boolean;
  shop?: boolean;
  exportJob?: boolean;
  orderId?: string;
  item?: ItemId;
  speed?: number;
  want?: BuyerWish;
  dream?: ItemId;
  patience?: number;
}

export interface MarketGood {
  item: ItemId;
  age: number;
}

export interface RushOrder {
  active: boolean;
  item: ItemId;
  needed: number;
  delivered: number;
  remaining: number;
  duration: number;
  bonus: number;
  x: number;
  y: number;
}

export type DutyKind = 'tired' | 'service' | 'rush' | 'cash' | 'office' | 'export';

export interface DutyMarker {
  id: string;
  kind: DutyKind;
  x: number;
  y: number;
  icon: string;
  label: string;
  progress?: number;
}

export interface Licenses {
  lahiruoka: number;
  luomu: number;
  vienti: number;
  jakelu: number;
  imperiumi: number;
}

export interface SaveData {
  version: 1;
  coins: number;
  cashPile: number;
  carriedCash: number;
  upgrades: Upgrades;
  pads: Record<string, { remaining: number; unlocked: boolean; level: number }>;
  fields: Record<string, number[]>;
  mill: Processor;
  bakery: Processor;
  oilPress: Processor;
  brewery: Processor;
  shop: ShopState;
  exportDock: ExportState;
  licenses: Licenses;
  stars: number;
  muted: boolean;
  lastSave: number;
  player: Vec2;
  carry: ItemId[];
  marketStock: ItemId[];
  tutorialDone: boolean;
  goldenFields?: Record<string, number[]>;
  rushStreak?: number;
  contracts?: SavedContract[];
  goldenHarvested?: number;
  achievements?: SavedAchievements;
  prestigeChain?: number;
  lifetimeRevenue?: number;
  starFlags?: string[];
  starBase?: number;
  foremanLevel?: number;
  session?: unknown;
  demand?: SavedDemand;
}

export interface SavedDemand {
  asked: Partial<Record<ItemId, number>>;
  served: number;
}

export interface SavedAchievements {
  unlocked: string[];
  unread: number;
  harvestedCrops: Partial<Record<CropId, number>>;
  produced: Partial<Record<ItemId, number>>;
  sold: Partial<Record<ItemId, number>>;
  totalHarvests: number;
  feverSeen: boolean;
  maxRushStreak: number;
  exportsCompleted: number;
}

export interface SavedContract {
  id: string;
  kind: string;
  item?: ItemId;
  needed: number;
  progress: number;
  reward: number;
  label: string;
}

export interface HudSnapshot {
  coins: number;
  carriedCash: number;
  carry: number;
  capacity: number;
  level: number;
  stars: number;
  muted: boolean;
  rushLabel: string;
  rushProgress: number;
  rushActive: boolean;
  rushRemaining: number;
  goalLabel: string;
  goalTask: string;
  goalPercent: number;
  goalNearReady: boolean;
  goalReady: boolean;
  comboVisible: boolean;
  comboLabel: string;
  comboMeter: number;
  feverActive: boolean;
  rushStreak: number;
  rushStreakMul: number;
  vipActive: boolean;
  vipLabel: string;
  vipProgress: number;
  vipRemaining: number;
  weatherActive: boolean;
  weatherLabel: string;
  boostActive: boolean;
  boostLabel: string;
  contractsReady: number;
  contracts: { label: string; progress: number; needed: number; reward: number; golden: boolean }[];
  bookUnread: number;
  bookBonusLabel: string;
  estateName: string;
  chainMul: number;
  prestigeReady: boolean;
}

export interface NextGoal {
  label: string;
  x: number;
  y: number;
}
