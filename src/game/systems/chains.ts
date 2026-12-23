import {
  BAKERY_IN, BAKERY_OUT, BREW_IN, BREW_OUT, CROPS, FIELD_DEFS, ITEMS, MILL_IN, MILL_OUT, OIL_IN, OIL_OUT, SELL_ZONE, SHOP_IN, processorCap,
} from '../config';
import type { GameState } from '../state';
import type { CropId, ItemId, Processor } from '../types';

export interface ProductFlow {
  id: string;
  item: ItemId;
  path: [number, number][];
  moving: boolean;
}

export interface ChainStep {
  label: string;
  item?: ItemId;
  open: boolean;
}

export interface ProductChain {
  title: string;
  steps: ChainStep[];
  note: string;
}

const SERVICE_ROAD_Y = 506;

function center(rect: { x: number; y: number; w: number; h: number }): [number, number] {
  return [rect.x + rect.w / 2, rect.y + rect.h / 2];
}

function viaRoad(from: [number, number], to: [number, number], lane: number, turnX = from[0]): [number, number][] {
  const y = SERVICE_ROAD_Y + lane;
  return [from, [turnX, from[1]], [turnX, y], [to[0], y], to];
}

function fieldOpen(state: GameState, crop: CropId): boolean {
  return state.fields.some((f) => f.crop === crop && f.unlocked);
}

function ripeCount(state: GameState, crop: CropId): number {
  let n = 0;
  for (const field of state.fields) {
    if (field.crop !== crop || !field.unlocked) continue;
    for (const stalk of field.stalks) if (stalk.growth >= 1) n += 1;
  }
  return n;
}

export function productFlows(state: GameState): ProductFlow[] {
  const flows: ProductFlow[] = [];
  const field = (id: string) => FIELD_DEFS.find((f) => f.id === id)!;
  const shopOrStall = (from: [number, number], lane: number, turnX?: number) =>
    viaRoad(from, state.shop.unlocked ? center(SHOP_IN) : [SELL_ZONE.x + SELL_ZONE.w - 24, SELL_ZONE.y + SELL_ZONE.h - 8], lane, turnX);
  const add = (id: string, item: ItemId, open: boolean, moving: boolean, path: () => [number, number][]) => {
    if (open) flows.push({ id, item, moving, path: path() });
  };
  const wheat = field('pelto-vehna-1');
  const wheatReady = ripeCount(state, 'vehna') > 0;
  add('vehna-mylly', 'vehna', state.mill.unlocked, wheatReady, () => viaRoad([wheat.x, wheat.y + 60], center(MILL_IN), 0, wheat.x - 40));
  add('vehna-koju', 'vehna', !state.mill.unlocked, wheatReady, () => viaRoad([wheat.x + 130, wheat.y], [SELL_ZONE.x + 20, SELL_ZONE.y + SELL_ZONE.h - 8], 0));
  add('jauho', 'jauho', state.mill.unlocked, state.mill.output > 0, () =>
    state.bakery.unlocked
      ? viaRoad(center(MILL_OUT), center(BAKERY_IN), 7)
      : viaRoad(center(MILL_OUT), [SELL_ZONE.x + 40, SELL_ZONE.y + SELL_ZONE.h - 8], 7),
  );
  add('leipa', 'leipa', state.bakery.unlocked, state.bakery.output > 0, () => shopOrStall(center(BAKERY_OUT), 0));
  const rape = field('pelto-rypsi');
  add('rypsi', 'rypsi', state.oilPress.unlocked && fieldOpen(state, 'rypsi'), ripeCount(state, 'rypsi') > 0, () => [
    [rape.x + rape.w, rape.y + 60],
    [600, rape.y + 60],
    [600, SERVICE_ROAD_Y + 14],
    [1690, SERVICE_ROAD_Y + 14],
    [1690, OIL_IN.y + OIL_IN.h / 2],
    center(OIL_IN),
  ]);
  add('oljy', 'oljy', state.oilPress.unlocked, state.oilPress.output > 0, () => shopOrStall(center(OIL_OUT), 7, 1950));
  const barley = field('pelto-ohra');
  add('ohra', 'ohra', state.brewery.unlocked && fieldOpen(state, 'ohra'), ripeCount(state, 'ohra') > 0, () => [
    [barley.x + barley.w, barley.y + 60],
    [1050, barley.y + 60],
    [1050, 885],
    [1690, 885],
    [1690, BREW_IN.y + BREW_IN.h / 2],
    center(BREW_IN),
  ]);
  add('tilajuoma', 'tilajuoma', state.brewery.unlocked, state.brewery.output > 0, () => shopOrStall(center(BREW_OUT), 14, 1964));
  return flows;
}

function station(name: string, proc: Processor): ChainStep {
  return { label: proc.unlocked ? `${name} ${proc.input}/${processorCap(proc.level)}` : `${name} (lukittu)`, open: proc.unlocked };
}

function crop(state: GameState, id: CropId): ChainStep {
  const open = fieldOpen(state, id);
  return { label: open ? `${CROPS[id].name} · ${ripeCount(state, id)} kypsää` : `${CROPS[id].name} (lukittu)`, item: id, open };
}

function product(item: ItemId, proc: Processor): ChainStep {
  return { label: `${ITEMS[item].name} ${proc.output}`, item, open: proc.unlocked };
}

function outlet(state: GameState, item: ItemId): ChainStep {
  if (state.shop.unlocked) return { label: `Tilakauppa ${state.shop.stock[item] ?? 0}`, item, open: true };
  return { label: `Myyntikoju ${state.marketStock.filter((good) => good.item === item).length}`, item, open: true };
}

export function productChains(state: GameState): ProductChain[] {
  const customer: ChainStep = { label: 'Asiakas', open: true };
  const chain = (title: string, ...steps: ChainStep[]): ProductChain => ({ title, steps: [...steps, customer], note: '' });
  const { mill, bakery, oilPress, brewery } = state;
  const rows = [
    chain('Leipä', crop(state, 'vehna'), station('Mylly', mill), product('jauho', mill), station('Leipomo', bakery), product('leipa', bakery), outlet(state, 'leipa')),
    chain('Öljy', crop(state, 'rypsi'), station('Puristamo', oilPress), product('oljy', oilPress), outlet(state, 'oljy')),
    chain('Tilajuoma', crop(state, 'ohra'), station('Panimo', brewery), product('tilajuoma', brewery), outlet(state, 'tilajuoma')),
  ];
  rows[0].note = chainNote(rows[0], [[mill, 'jauhoa'], [bakery, 'leipää']]);
  rows[1].note = chainNote(rows[1], [[oilPress, 'öljyä']]);
  rows[2].note = chainNote(rows[2], [[brewery, 'tilajuomaa']]);
  return rows;
}

function chainNote(row: ProductChain, stages: [Processor, string][]): string {
  const locked = row.steps.find((step) => !step.open);
  if (locked) return `Seuraavaksi: avaa ${locked.label.replace(' (lukittu)', '')}`;
  const waiting = stages.find(([proc]) => proc.output >= 10);
  if (waiting) return `Pullonkaula: ${waiting[0].output} ${waiting[1]} odottaa kuljetusta`;
  const idle = stages.find(([proc]) => proc.input === 0);
  if (idle) return `Pullonkaula: ${row.steps[1 + stages.indexOf(idle) * 2].label.split(' ')[0]} odottaa raaka-ainetta`;
  return 'Ketju pyörii';
}
