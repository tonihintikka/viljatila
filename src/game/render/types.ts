import type { Actor, Buyer, Field, Floater, FlyFx, Machine, Particle, PopFx, UnlockPad, Worker } from '../types';

export interface RenderState {
  time: number;
  dt: number;
  player: Actor;
  workers: Worker[];
  machines: Machine[];
  buyers: Buyer[];
  marketStock: number;
  fields: Field[];
  pads: UnlockPad[];
  particles: Particle[];
  floaters: Floater[];
  flies: FlyFx[];
  pops: PopFx[];
  millUnlocked: boolean;
  bakeryUnlocked: boolean;
  siloUnlocked: boolean;
  millInput: number;
  millOutput: number;
  bakeryInput: number;
  bakeryOutput: number;
  nextPad: UnlockPad | null;
  cashPile: number;
  coins: number;
  canvasW: number;
  canvasH: number;
}

export interface Quality {
  dpr: number;
  shadows: boolean;
  cropStride: number;
  decor: boolean;
}
