import { CROPS } from '../config';
import type { GameState } from '../state';
import type { CropId } from '../types';
import { noteFever } from './achievements';

export const COMBO_RESET_SECONDS = 1.2;
export const FEVER_STREAK = 25;
export const FEVER_DURATION = 12;
export const FEVER_SPEED_MUL = 1.25;
export const FEVER_VALUE_MUL = 1.5;

export interface ComboFeverState {
  combo: number;
  sinceHarvest: number;
  feverLeft: number;
  feverMeter: number;
}

export interface ComboHud {
  visible: boolean;
  combo: number;
  fever: boolean;
  feverLeft: number;
  meter: number;
  label: string;
}

export function emptyComboFever(): ComboFeverState {
  return { combo: 0, sinceHarvest: COMBO_RESET_SECONDS, feverLeft: 0, feverMeter: 0 };
}

export function feverActive(state: GameState): boolean {
  return state.combo.feverLeft > 0;
}

export function feverSpeedMul(state: GameState): number {
  return feverActive(state) ? FEVER_SPEED_MUL : 1;
}

export function feverValueMul(state: GameState): number {
  return feverActive(state) ? FEVER_VALUE_MUL : 1;
}

export function updateComboFever(state: GameState, dt: number): void {
  const combo = state.combo;
  if (combo.feverLeft > 0) {
    combo.feverLeft = Math.max(0, combo.feverLeft - dt);
    combo.feverMeter = combo.feverLeft / FEVER_DURATION;
    if (combo.feverLeft <= 0) {
      combo.combo = 0;
      combo.feverMeter = 0;
      state.floaters.push({
        x: state.player.x,
        y: state.player.y - 34,
        text: 'Kuume laantui',
        life: 0.9,
        color: '#ffe08a',
      });
    }
    return;
  }
  combo.sinceHarvest += dt;
  if (combo.sinceHarvest >= COMBO_RESET_SECONDS && combo.combo > 0) {
    combo.combo = 0;
    combo.feverMeter = 0;
  }
}

export function notePlayerHarvest(state: GameState, crop: CropId, x: number, y: number, golden = false): void {
  const combo = state.combo;
  if (combo.feverLeft <= 0) {
    if (combo.sinceHarvest >= COMBO_RESET_SECONDS) combo.combo = 0;
    combo.combo += 1;
    combo.sinceHarvest = 0;
    combo.feverMeter = Math.min(1, combo.combo / FEVER_STREAK);
  }
  state.audio.harvestNote(combo.combo);
  const base = CROPS[crop].value;
  const boosted = Math.round(base * feverValueMul(state));
  if (!golden) {
    state.floaters.push({
      x,
      y: y - 18,
      text: feverActive(state) ? `+${boosted} €` : CROPS[crop].name,
      life: feverActive(state) ? 0.85 : 0.55,
      color: feverActive(state) ? '#ffd24a' : '#fff6dc',
    });
  }
  if (combo.feverLeft <= 0 && combo.combo >= FEVER_STREAK) startFever(state);
}

export function startFever(state: GameState): void {
  state.combo.feverLeft = FEVER_DURATION;
  state.combo.feverMeter = 1;
  state.combo.combo = FEVER_STREAK;
  state.combo.sinceHarvest = 0;
  noteFever(state);
  state.audio.celebrate();
  state.floaters.push({
    x: state.player.x,
    y: state.player.y - 42,
    text: 'Sadonkorjuukuume!',
    life: 1.3,
    color: '#ffd24a',
  });
}

export function comboHud(state: GameState): ComboHud {
  const fever = feverActive(state);
  const visible = fever || state.combo.combo >= 3;
  const meter = fever ? state.combo.feverLeft / FEVER_DURATION : state.combo.feverMeter;
  const label = fever
    ? `Sadonkorjuukuume · ${Math.ceil(state.combo.feverLeft)} s`
    : `Niittokombo ${state.combo.combo}`;
  return {
    visible,
    combo: state.combo.combo,
    fever,
    feverLeft: state.combo.feverLeft,
    meter,
    label,
  };
}
