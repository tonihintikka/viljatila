import { capacityFor } from '../config';
import { dist } from '../math';
import type { GameState } from '../state';
import { burst } from './fx';
import { noteStalkGrowth } from './goldenCrops';

export const WEATHER_DURATION = 60;
export const WEATHER_GAP_MIN = 150;
export const WEATHER_GAP_MAX = 210;
export const SUN_GROW_MUL = 1.4;
export const RAIN_GROW_MUL = 1.3;
export const CRATE_BOOST_SECONDS = 30;
export const CRATE_SPEED_MUL = 1.35;
export const CRATE_CAPACITY_MUL = 1.5;
export const CRATE_PICKUP_RADIUS = 34;

export type WeatherKind = 'none' | 'sun' | 'rain';
export type CrateBoostKind = 'speed' | 'capacity';

export interface WeatherState {
  kind: WeatherKind;
  remaining: number;
  nextIn: number;
}

export interface MysteryCrateState {
  active: boolean;
  x: number;
  y: number;
  nextIn: number;
}

export interface CrateBoostState {
  kind: CrateBoostKind | null;
  remaining: number;
}

export interface WeatherAndCratesState {
  weather: WeatherState;
  crate: MysteryCrateState;
  boost: CrateBoostState;
}

export function emptyWeatherAndCrates(): WeatherAndCratesState {
  return {
    weather: { kind: 'none', remaining: 0, nextIn: 38 },
    crate: { active: false, x: 0, y: 0, nextIn: 52 },
    boost: { kind: null, remaining: 0 },
  };
}

export function weatherGrowMul(state: GameState): number {
  if (state.weatherFx.weather.kind === 'sun') return SUN_GROW_MUL;
  if (state.weatherFx.weather.kind === 'rain') return RAIN_GROW_MUL;
  return 1;
}

export function crateSpeedMul(state: GameState): number {
  return state.weatherFx.boost.kind === 'speed' && state.weatherFx.boost.remaining > 0 ? CRATE_SPEED_MUL : 1;
}

export function crateCapacityMul(state: GameState): number {
  return state.weatherFx.boost.kind === 'capacity' && state.weatherFx.boost.remaining > 0 ? CRATE_CAPACITY_MUL : 1;
}

export function applyCrateCapacity(state: GameState): void {
  const silo = Boolean(state.pads.find((p) => p.id === 'unlock-silo')?.unlocked);
  const base = capacityFor(state.save.upgrades.capacity, silo);
  state.player.capacity = Math.max(base, Math.round(base * crateCapacityMul(state)));
}

export function updateWeatherAndCrates(state: GameState, dt: number): void {
  updateWeather(state, dt);
  updateCrate(state, dt);
  updateBoost(state, dt);
}

export function forceWeather(state: GameState, kind: 'sun' | 'rain'): void {
  startWeather(state, kind);
}

export function forceCrate(state: GameState): void {
  spawnCrate(state);
}

export function forceCrateBoost(state: GameState, kind: CrateBoostKind): void {
  applyBoost(state, kind);
}

function updateWeather(state: GameState, dt: number): void {
  const weather = state.weatherFx.weather;
  if (weather.kind !== 'none') {
    weather.remaining -= dt;
    if (weather.kind === 'rain') hydrateFields(state, dt);
    if (weather.remaining <= 0) {
      weather.kind = 'none';
      weather.remaining = 0;
      weather.nextIn = WEATHER_GAP_MIN + Math.random() * (WEATHER_GAP_MAX - WEATHER_GAP_MIN);
      state.ui.showToast('Sää tasaantui');
    }
    return;
  }
  weather.nextIn -= dt;
  if (weather.nextIn > 0) return;
  startWeather(state, Math.random() < 0.5 ? 'sun' : 'rain');
}

function startWeather(state: GameState, kind: 'sun' | 'rain'): void {
  state.weatherFx.weather.kind = kind;
  state.weatherFx.weather.remaining = WEATHER_DURATION;
  if (kind === 'sun') {
    state.ui.showToast('Auringonpaiste: sato kasvaa 40 % nopeammin');
    state.floaters.push({
      x: state.player.x,
      y: state.player.y - 36,
      text: 'Auringonpaiste!',
      life: 1.3,
      color: '#ffd24a',
    });
  } else {
    state.ui.showToast('Kesäsade: pellot virkistyvät ja kasvu kiihtyy');
    state.floaters.push({
      x: state.player.x,
      y: state.player.y - 36,
      text: 'Kesäsade!',
      life: 1.3,
      color: '#9ad7ff',
    });
    hydrateFields(state, 1.6);
  }
  state.audio.unlock();
}

function hydrateFields(state: GameState, dt: number): void {
  const bump = dt * 0.012;
  for (const field of state.fields) {
    if (!field.unlocked) continue;
    for (const stalk of field.stalks) {
      if (stalk.growth > 0 && stalk.growth < 1) {
        const previous = stalk.growth;
        stalk.growth = Math.min(1, stalk.growth + bump);
        noteStalkGrowth(stalk, previous);
      }
    }
  }
}

function updateCrate(state: GameState, dt: number): void {
  const crate = state.weatherFx.crate;
  if (crate.active) {
    if (dist(state.player.x, state.player.y, crate.x, crate.y) <= CRATE_PICKUP_RADIUS) openCrate(state);
    return;
  }
  crate.nextIn -= dt;
  if (crate.nextIn > 0) return;
  if (!state.fields.some((f) => f.unlocked)) {
    crate.nextIn = 12;
    return;
  }
  spawnCrate(state);
}

function spawnCrate(state: GameState): void {
  const fields = state.fields.filter((f) => f.unlocked);
  const field = fields[Math.floor(Math.random() * fields.length)] ?? state.fields[0];
  if (!field) return;
  const edge = Math.floor(Math.random() * 4);
  const pad = 18;
  let x = field.rect.x + field.rect.w / 2;
  let y = field.rect.y + field.rect.h / 2;
  if (edge === 0) {
    x = field.rect.x - pad;
    y = field.rect.y + 24 + Math.random() * Math.max(20, field.rect.h - 48);
  } else if (edge === 1) {
    x = field.rect.x + field.rect.w + pad;
    y = field.rect.y + 24 + Math.random() * Math.max(20, field.rect.h - 48);
  } else if (edge === 2) {
    x = field.rect.x + 24 + Math.random() * Math.max(20, field.rect.w - 48);
    y = field.rect.y - pad;
  } else {
    x = field.rect.x + 24 + Math.random() * Math.max(20, field.rect.w - 48);
    y = field.rect.y + field.rect.h + pad;
  }
  state.weatherFx.crate = { active: true, x, y, nextIn: 0 };
  state.floaters.push({ x, y: y - 24, text: 'Yllätyslaatikko!', life: 1.3, color: '#ffe08a' });
}

function openCrate(state: GameState): void {
  const crate = state.weatherFx.crate;
  burst(state, crate.x, crate.y, '#f0c43a', 16);
  const kind: CrateBoostKind = Math.random() < 0.5 ? 'speed' : 'capacity';
  applyBoost(state, kind);
  crate.active = false;
  crate.nextIn = 70 + Math.random() * 50;
}

function applyBoost(state: GameState, kind: CrateBoostKind): void {
  state.weatherFx.boost.kind = kind;
  state.weatherFx.boost.remaining = CRATE_BOOST_SECONDS;
  applyCrateCapacity(state);
  const label = kind === 'speed' ? '+35 % liikenopeus' : '+50 % kantokapasiteetti';
  state.ui.showToast(`Yllätyslaatikko: ${label} 30 s`);
  state.floaters.push({
    x: state.player.x,
    y: state.player.y - 34,
    text: label,
    life: 1.2,
    color: '#ffd24a',
  });
  state.audio.celebrate();
}

function updateBoost(state: GameState, dt: number): void {
  const boost = state.weatherFx.boost;
  if (!boost.kind) return;
  boost.remaining -= dt;
  if (boost.remaining > 0) return;
  boost.kind = null;
  boost.remaining = 0;
  applyCrateCapacity(state);
  state.ui.showToast('Laatikkoboosti päättyi');
}

export function weatherHud(state: GameState): { active: boolean; label: string } {
  const weather = state.weatherFx.weather;
  if (weather.kind === 'none') return { active: false, label: '' };
  const left = Math.max(0, Math.ceil(weather.remaining));
  if (weather.kind === 'sun') return { active: true, label: `Auringonpaiste · ${left} s` };
  return { active: true, label: `Kesäsade · ${left} s` };
}

export function boostHud(state: GameState): { active: boolean; label: string } {
  const boost = state.weatherFx.boost;
  if (!boost.kind || boost.remaining <= 0) return { active: false, label: '' };
  const left = Math.max(0, Math.ceil(boost.remaining));
  const name = boost.kind === 'speed' ? 'Vauhti +35 %' : 'Kanto +50 %';
  return { active: true, label: `${name} · ${left} s` };
}
