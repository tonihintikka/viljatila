export type ItemId = 'vehna' | 'ohra' | 'maissi' | 'auringonkukka' | 'jauho' | 'leipa';

export type CropId = 'vehna' | 'ohra' | 'maissi' | 'auringonkukka';

export type UpgradeId = 'capacity' | 'speed' | 'harvest' | 'workerSpeed';

export type PadKind =
  | 'field'
  | 'mill'
  | 'bakery'
  | 'renki'
  | 'kuljettaja'
  | 'traktori'
  | 'puimuri'
  | 'silo'
  | 'upgrade';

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
}

export interface ItemDef {
  id: ItemId;
  name: string;
  value: number;
  color: string;
}

export interface Stalk {
  x: number;
  y: number;
  growth: number;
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

export interface Worker extends Actor {
  id: number;
  kind: 'renki' | 'kuljettaja';
  tx: number;
  ty: number;
  wait: number;
  tired: boolean;
  workCycles: number;
  boost: number;
}

export interface Machine {
  kind: 'traktori' | 'puimuri';
  x: number;
  y: number;
  angle: number;
  t: number;
  harvestCd: number;
  needService: boolean;
  serviceProgress: number;
  workTime: number;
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

export interface PopFx {
  id: string;
  x: number;
  y: number;
  t: number;
}

export type BuyerKind = 'asiakas' | 'pakettiauto' | 'kuormaauto';
export type BuyerPhase = 'arrive' | 'buy' | 'depart';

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

export type DutyKind = 'tired' | 'service' | 'rush' | 'cash' | 'office';

export interface DutyMarker {
  id: string;
  kind: DutyKind;
  x: number;
  y: number;
  icon: string;
  label: string;
  progress?: number;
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
  muted: boolean;
  lastSave: number;
  player: Vec2;
  carry: ItemId[];
  marketStock: ItemId[];
  tutorialDone: boolean;
}

export interface HudSnapshot {
  coins: number;
  carriedCash: number;
  carry: number;
  capacity: number;
  level: number;
  muted: boolean;
  rushLabel: string;
  rushProgress: number;
  rushActive: boolean;
}
