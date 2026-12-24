import type {
  Actor,
  Buyer,
  DutyMarker,
  Field,
  Floater,
  FlyFx,
  ItemId,
  Machine,
  HarvestPopFx,
  NextGoal,
  Particle,
  PopFx,
  RushOrder,
  UnlockPad,
  Worker,
} from '../types';
import type { ProductFlow } from '../systems/chains';
import type { GoalProgress } from '../systems/goalTracker';

export interface RenderState {
  time: number;
  dt: number;
  player: Actor;
  workers: Worker[];
  machines: Machine[];
  buyers: Buyer[];
  marketStock: number;
  reputation: number;
  marketGoods: ItemId[];
  shopGoods: ItemId[];
  exportGoods: ItemId[];
  capacityLevel: number;
  fields: Field[];
  pads: UnlockPad[];
  particles: Particle[];
  floaters: Floater[];
  flies: FlyFx[];
  pops: PopFx[];
  harvestPops: HarvestPopFx[];
  feverActive: boolean;
  goalProgress: GoalProgress | null;
  ghostPad: UnlockPad | null;
  flows: ProductFlow[];
  millUnlocked: boolean;
  bakeryUnlocked: boolean;
  oilUnlocked: boolean;
  brewUnlocked: boolean;
  shopUnlocked: boolean;
  exportUnlocked: boolean;
  siloUnlocked: boolean;
  millInput: number;
  millOutput: number;
  bakeryInput: number;
  bakeryOutput: number;
  oilInput: number;
  oilOutput: number;
  brewInput: number;
  brewOutput: number;
  shopStock: number;
  millLevel: number;
  bakeryLevel: number;
  oilLevel: number;
  brewLevel: number;
  shopLevel: number;
  exportLevel: number;
  landWest: boolean;
  landSouth: boolean;
  landExport: boolean;
  exportLabel: string;
  nextPad: UnlockPad | null;
  nextGoal: NextGoal | null;
  cashPile: number;
  cashCap: number;
  coins: number;
  carriedCash: number;
  harvestLevel: number;
  duties: DutyMarker[];
  rush: RushOrder;
  weatherKind: 'none' | 'sun' | 'rain';
  crateActive: boolean;
  crateX: number;
  crateY: number;
  vipActive: boolean;
  vipX: number;
  vipY: number;
  vipFacing: number;
  vipMoving: boolean;
  foremanHired: boolean;
  foremanX: number;
  foremanY: number;
  foremanFacing: number;
  estateTheme: string;
  canvasW: number;
  canvasH: number;
}

export interface Quality {
  dpr: number;
  shadows: boolean;
  lazyShadows: boolean;
  cropStride: number;
  decor: boolean;
}
