import {
  BAKERY,
  BAKERY_IN,
  BAKERY_OUT,
  BARN,
  CROPS,
  ITEMS,
  MILL,
  MILL_IN,
  MILL_OUT,
  SELL_ZONE,
  SILO,
  WORLD,
} from './config';
import type { Actor, Field, Floater, Machine, Particle, UnlockPad, Worker } from './types';

export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

export interface RenderState {
  time: number;
  camera: Camera;
  player: Actor;
  workers: Worker[];
  machines: Machine[];
  fields: Field[];
  pads: UnlockPad[];
  particles: Particle[];
  floaters: Floater[];
  millUnlocked: boolean;
  bakeryUnlocked: boolean;
  siloUnlocked: boolean;
  millInput: number;
  millOutput: number;
  bakeryInput: number;
  bakeryOutput: number;
  nextPad: UnlockPad | null;
  canvasW: number;
  canvasH: number;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function worldToScreen(cam: Camera, x: number, y: number, cw: number, ch: number): { x: number; y: number } {
  return {
    x: (x - cam.x) * cam.zoom + cw / 2,
    y: (y - cam.y) * cam.zoom + ch / 2,
  };
}

export function renderGame(ctx: CanvasRenderingContext2D, state: RenderState): void {
  const { canvasW: cw, canvasH: ch, camera: cam } = state;
  const dpr = cw > 0 ? ctx.canvas.width / cw : 1;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cw, ch);
  ctx.fillStyle = '#3f7d34';
  ctx.fillRect(0, 0, cw, ch);

  ctx.save();
  ctx.translate(cw / 2, ch / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);

  drawGround(ctx, state.time);
  drawPaths(ctx);
  for (const field of state.fields) drawField(ctx, field, state.time);
  drawFences(ctx, state.fields);
  drawSellZone(ctx, state.time);
  drawBarn(ctx);
  drawWindmill(ctx, 760, 268, state.time, true);
  if (state.siloUnlocked) drawSilo(ctx);
  drawMill(ctx, state);
  drawBakery(ctx, state);
  for (const pad of state.pads) {
    if (pad.kind === 'upgrade' || padVisible(pad, state.pads)) drawPad(ctx, pad, state.time);
  }
  for (const machine of state.machines) drawMachine(ctx, machine, state.time);
  for (const worker of state.workers) drawPerson(ctx, worker, state.time, worker.kind);
  drawPerson(ctx, state.player, state.time, 'johtaja');
  drawCarryBadge(ctx, state.player);
  for (const p of state.particles) drawParticle(ctx, p);
  for (const f of state.floaters) drawFloater(ctx, f);

  ctx.restore();
  drawOffscreenArrow(ctx, state);
}

function padVisible(pad: UnlockPad, pads: UnlockPad[]): boolean {
  if (pad.repeatable && pad.level >= pad.maxLevel) return false;
  if (!pad.repeatable && pad.unlocked) return false;
  return pad.requires.every((id) => pads.find((p) => p.id === id)?.unlocked || (pads.find((p) => p.id === id)?.level ?? 0) > 0);
}

function drawGround(ctx: CanvasRenderingContext2D, time: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, WORLD.h);
  g.addColorStop(0, '#5aa344');
  g.addColorStop(1, '#3f8634');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  for (let i = 0; i < 70; i++) {
    const x = (i * 173) % WORLD.w;
    const y = (i * 119) % WORLD.h;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(78, 150, 62, 0.35)' : 'rgba(46, 110, 42, 0.22)';
    ctx.beginPath();
    ctx.ellipse(x, y, 70 + (i % 5) * 12, 36 + (i % 4) * 8, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 220; i++) {
    const x = (i * 97) % WORLD.w;
    const y = (i * 53) % WORLD.h;
    const sway = Math.sin(time * 1.6 + i) * 2;
    ctx.strokeStyle = i % 7 === 0 ? '#d7e27a' : '#6fb34a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + sway, y - 6, x + sway * 1.4, y - 11);
    ctx.stroke();
  }
}

function drawPaths(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#cbb07a';
  roundRect(ctx, 860, 400, 180, 860, 28);
  ctx.fill();
  roundRect(ctx, 430, 500, 980, 70, 24);
  ctx.fill();
  roundRect(ctx, 500, 860, 980, 54, 20);
  ctx.fill();
  roundRect(ctx, 860, 1140, 180, 140, 20);
  ctx.fill();
}

function drawField(ctx: CanvasRenderingContext2D, field: Field, time: number): void {
  const { x, y, w, h } = field.rect;
  ctx.fillStyle = field.unlocked ? '#8a6232' : '#6d7a4a';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  if (!field.unlocked) {
    ctx.fillStyle = 'rgba(20,30,16,0.28)';
    ctx.fill();
    ctx.fillStyle = '#f4e7bf';
    ctx.font = 'bold 22px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Lukittu pelto', x + w / 2, y + h / 2);
    return;
  }
  ctx.fillStyle = '#7a5428';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(x + 10, y + 16 + i * ((h - 28) / 6), w - 20, 3);
  }
  const crop = CROPS[field.crop];
  for (const stalk of field.stalks) {
    const g = stalk.growth;
    const sway = Math.sin(time * 2.1 + stalk.x * 0.07 + stalk.y * 0.03) * (2 + g * 4);
    const height = 10 + g * 28;
    ctx.strokeStyle = crop.stem;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(stalk.x, stalk.y);
    ctx.quadraticCurveTo(stalk.x + sway * 0.4, stalk.y - height * 0.55, stalk.x + sway, stalk.y - height);
    ctx.stroke();
    if (g > 0.28) {
      ctx.fillStyle = g >= 1 ? crop.head : '#b7c45a';
      const hx = stalk.x + sway;
      const hy = stalk.y - height;
      if (field.crop === 'auringonkukka' && g > 0.7) {
        ctx.beginPath();
        ctx.arc(hx, hy, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#6b3e12';
        ctx.beginPath();
        ctx.arc(hx, hy, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (field.crop === 'maissi' && g > 0.6) {
        ctx.fillStyle = g >= 1 ? '#f0d24a' : '#c6c85a';
        roundRect(ctx, hx - 3, hy - 10, 6, 14, 3);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.ellipse(hx, hy - 2, 3.4, 8 + g * 3, sway * 0.05, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = g >= 1 ? '#f6de78' : '#c5cf72';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(hx, hy - 10);
        ctx.lineTo(hx + 3, hy - 16);
        ctx.moveTo(hx, hy - 8);
        ctx.lineTo(hx - 3, hy - 14);
        ctx.stroke();
      }
    }
  }
}

function drawFences(ctx: CanvasRenderingContext2D, fields: Field[]): void {
  for (const field of fields) {
    const { x, y, w, h } = field.rect;
    const left = x - 12;
    const top = y - 12;
    const right = x + w + 12;
    const bot = y + h + 12;
    ctx.strokeStyle = '#7a4a22';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(left, top + 6);
    ctx.lineTo(right, top + 6);
    ctx.moveTo(left, top + 14);
    ctx.lineTo(right, top + 14);
    ctx.moveTo(left, bot - 6);
    ctx.lineTo(right, bot - 6);
    ctx.moveTo(left, bot + 2);
    ctx.lineTo(right, bot + 2);
    ctx.moveTo(left + 4, top);
    ctx.lineTo(left + 4, bot);
    ctx.moveTo(right - 4, top);
    ctx.lineTo(right - 4, bot);
    ctx.stroke();
    ctx.fillStyle = '#a56b32';
    for (let px = left; px <= right; px += 26) {
      ctx.fillRect(px, top - 4, 7, 24);
      ctx.fillRect(px, bot - 12, 7, 24);
    }
    for (let py = top; py <= bot; py += 26) {
      ctx.fillRect(left, py, 7, 18);
      ctx.fillRect(right - 7, py, 7, 18);
    }
  }
}

function drawSellZone(ctx: CanvasRenderingContext2D, time: number): void {
  const z = SELL_ZONE;
  ctx.fillStyle = 'rgba(240, 196, 58, 0.28)';
  roundRect(ctx, z.x, z.y, z.w, z.h, 14);
  ctx.fill();
  ctx.strokeStyle = `rgba(255, 230, 140, ${0.55 + Math.sin(time * 3) * 0.2})`;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fff6dc';
  ctx.font = 'bold 16px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Myynti', z.x + z.w / 2, z.y + 30);
  ctx.font = '12px Trebuchet MS, sans-serif';
  ctx.fillText('Viljavarasto', z.x + z.w / 2, z.y + 50);
}

function drawBarn(ctx: CanvasRenderingContext2D): void {
  const b = BARN;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(b.x + b.w / 2, b.y + b.h + 8, b.w * 0.48, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(b.x, b.y + 36, b.w, b.h - 36);
  ctx.fillStyle = '#f4ead0';
  ctx.fillRect(b.x, b.y + 36, 10, b.h - 36);
  ctx.fillRect(b.x + b.w - 10, b.y + 36, 10, b.h - 36);
  ctx.fillStyle = '#8e241e';
  ctx.fillRect(b.x + 10, b.y + 36, 8, b.h - 36);
  ctx.fillStyle = '#6b2e22';
  ctx.beginPath();
  ctx.moveTo(b.x - 12, b.y + 42);
  ctx.lineTo(b.x + b.w / 2, b.y);
  ctx.lineTo(b.x + b.w + 12, b.y + 42);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f4ead0';
  ctx.fillRect(b.x + b.w / 2 - 22, b.y + 78, 44, 72);
  ctx.fillStyle = '#d9c79a';
  ctx.fillRect(b.x + 28, b.y + 70, 28, 24);
  ctx.fillRect(b.x + b.w - 56, b.y + 70, 28, 24);
  ctx.fillStyle = '#fff6dc';
  ctx.font = 'bold 18px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VILJATILA', b.x + b.w / 2, b.y + 62);
}

function drawSilo(ctx: CanvasRenderingContext2D): void {
  const s = SILO;
  ctx.fillStyle = '#cfd6dc';
  roundRect(ctx, s.x, s.y + 20, s.w, s.h - 20, 16);
  ctx.fill();
  ctx.fillStyle = '#9aa6b0';
  ctx.beginPath();
  ctx.ellipse(s.x + s.w / 2, s.y + 22, s.w / 2, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5c6a74';
  ctx.font = 'bold 11px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SIILO', s.x + s.w / 2, s.y + 80);
}

function drawWindmill(ctx: CanvasRenderingContext2D, x: number, y: number, time: number, spinning: boolean): void {
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.ellipse(x, y + 78, 28, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8d7b0';
  ctx.beginPath();
  ctx.moveTo(x - 22, y + 78);
  ctx.lineTo(x - 12, y + 18);
  ctx.lineTo(x + 12, y + 18);
  ctx.lineTo(x + 22, y + 78);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8b5a2b';
  ctx.beginPath();
  ctx.moveTo(x - 18, y + 22);
  ctx.lineTo(x, y);
  ctx.lineTo(x + 18, y + 22);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.translate(x, y + 28);
  ctx.rotate(time * (spinning ? 1.3 : 0.15));
  ctx.strokeStyle = '#f7efd4';
  ctx.lineWidth = 5;
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -38);
    ctx.stroke();
    ctx.fillStyle = '#efe2c0';
    ctx.fillRect(-6, -38, 12, 18);
  }
  ctx.restore();
}

function drawMill(ctx: CanvasRenderingContext2D, state: RenderState): void {
  const m = MILL;
  ctx.globalAlpha = state.millUnlocked ? 1 : 0.45;
  ctx.fillStyle = '#d9c7a0';
  ctx.beginPath();
  ctx.moveTo(m.x + 20, m.y + m.h);
  ctx.lineTo(m.x + 40, m.y + 40);
  ctx.lineTo(m.x + m.w - 40, m.y + 40);
  ctx.lineTo(m.x + m.w - 20, m.y + m.h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8b5a2b';
  ctx.beginPath();
  ctx.moveTo(m.x + 30, m.y + 46);
  ctx.lineTo(m.x + m.w / 2, m.y + 8);
  ctx.lineTo(m.x + m.w - 30, m.y + 46);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.translate(m.x + m.w / 2, m.y + 58);
  ctx.rotate(state.time * (state.millUnlocked ? 1.4 : 0.2));
  ctx.strokeStyle = '#f4ead0';
  ctx.lineWidth = 6;
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -46);
    ctx.stroke();
    ctx.fillStyle = '#efe2c0';
    ctx.fillRect(-7, -46, 14, 22);
  }
  ctx.restore();
  ctx.fillStyle = '#fff6dc';
  ctx.font = 'bold 13px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.millUnlocked ? 'Mylly' : 'Mylly (lukittu)', m.x + m.w / 2, m.y + m.h - 12);
  ctx.globalAlpha = 1;
  if (state.millUnlocked) {
    drawStation(ctx, MILL_IN, 'Jätä vehnä', `${state.millInput}`);
    drawStation(ctx, MILL_OUT, 'Ota jauhot', `${state.millOutput}`);
  }
}

function drawBakery(ctx: CanvasRenderingContext2D, state: RenderState): void {
  const b = BAKERY;
  ctx.globalAlpha = state.bakeryUnlocked ? 1 : 0.4;
  ctx.fillStyle = '#c9843a';
  roundRect(ctx, b.x, b.y + 30, b.w, b.h - 30, 8);
  ctx.fill();
  ctx.fillStyle = '#7a3e22';
  ctx.fillRect(b.x - 8, b.y + 24, b.w + 16, 16);
  ctx.fillStyle = '#f4ead0';
  ctx.fillRect(b.x + 24, b.y + 70, 36, 30);
  ctx.fillRect(b.x + b.w - 60, b.y + 70, 36, 30);
  ctx.fillStyle = '#5a2a16';
  ctx.fillRect(b.x + b.w / 2 - 16, b.y + 88, 32, 52);
  ctx.fillStyle = '#fff6dc';
  ctx.font = 'bold 14px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.bakeryUnlocked ? 'Leipomo' : 'Leipomo (lukittu)', b.x + b.w / 2, b.y + 58);
  ctx.globalAlpha = 1;
  if (state.bakeryUnlocked) {
    drawStation(ctx, BAKERY_IN, 'Jätä jauhot', `${state.bakeryInput}`);
    drawStation(ctx, BAKERY_OUT, 'Ota leivät', `${state.bakeryOutput}`);
  }
}

function drawStation(ctx: CanvasRenderingContext2D, r: { x: number; y: number; w: number; h: number }, label: string, count: string): void {
  ctx.fillStyle = 'rgba(255,246,220,0.35)';
  roundRect(ctx, r.x, r.y, r.w, r.h, 10);
  ctx.fill();
  ctx.fillStyle = '#1d2a16';
  ctx.font = 'bold 11px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, r.x + r.w / 2, r.y + 22);
  ctx.fillText(count, r.x + r.w / 2, r.y + 40);
}

function drawPad(ctx: CanvasRenderingContext2D, pad: UnlockPad, time: number): void {
  const progress = pad.cost <= 0 ? 1 : 1 - pad.remaining / Math.max(1, padCost(pad));
  ctx.fillStyle = 'rgba(255,246,220,0.22)';
  ctx.beginPath();
  ctx.arc(pad.x, pad.y, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(pad.x, pad.y, 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#f0c43a';
  ctx.beginPath();
  ctx.arc(pad.x, pad.y, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, progress));
  ctx.stroke();
  ctx.fillStyle = '#1d2a16';
  ctx.beginPath();
  ctx.arc(pad.x, pad.y, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff6dc';
  ctx.font = 'bold 11px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(pad.label, pad.x, pad.y - 2);
  ctx.font = '10px Trebuchet MS, sans-serif';
  ctx.fillText(`${Math.ceil(pad.remaining)} €`, pad.x, pad.y + 12);
  const labelY = pad.y - 46 + Math.sin(time * 2 + pad.x) * 1.5;
  ctx.fillStyle = 'rgba(28,42,22,0.72)';
  const tw = ctx.measureText(pad.detail).width + 12;
  roundRect(ctx, pad.x - tw / 2, labelY - 12, tw, 16, 8);
  ctx.fill();
  ctx.fillStyle = '#fff6dc';
  ctx.font = 'bold 12px Trebuchet MS, sans-serif';
  ctx.fillText(pad.detail, pad.x, labelY);
}

function padCost(pad: UnlockPad): number {
  if (!pad.repeatable) return pad.cost;
  return Math.round(pad.cost * Math.pow(1.7, pad.level));
}

function drawPerson(
  ctx: CanvasRenderingContext2D,
  actor: Actor,
  time: number,
  kind: 'johtaja' | 'renki' | 'kuljettaja',
): void {
  const bob = Math.sin(time * 8 + actor.x * 0.05) * 1.4;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(actor.x, actor.y + 16, 16, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  const stack = actor.carry.length;
  for (let i = 0; i < stack; i++) {
    const item = ITEMS[actor.carry[i]];
    ctx.fillStyle = item.color;
    roundRect(ctx, actor.x - 11, actor.y - 6 - i * 3.4, 22, 5, 2);
    ctx.fill();
  }

  const body = kind === 'johtaja' ? '#2f5f9a' : kind === 'renki' ? '#3d7a32' : '#d07a28';
  ctx.fillStyle = '#3b2a1a';
  ctx.fillRect(actor.x - 8, actor.y + 8 + bob, 6, 8);
  ctx.fillRect(actor.x + 2, actor.y + 8 + bob, 6, 8);
  ctx.fillStyle = body;
  roundRect(ctx, actor.x - 12, actor.y - 12 + bob, 24, 24, 8);
  ctx.fill();
  ctx.fillStyle = '#f0c7a0';
  ctx.beginPath();
  ctx.arc(actor.x, actor.y - 20 + bob, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = kind === 'johtaja' ? '#e8c547' : '#c4a574';
  ctx.beginPath();
  ctx.ellipse(actor.x, actor.y - 27 + bob, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(actor.x - 7, actor.y - 34 + bob, 14, 8);

  if (actor.swing > 0) {
    ctx.strokeStyle = '#d9c27a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(actor.x + 10, actor.y - 4);
    ctx.lineTo(actor.x + 24, actor.y - 18 + actor.swing * 12);
    ctx.stroke();
  }
}

function drawCarryBadge(ctx: CanvasRenderingContext2D, player: Actor): void {
  ctx.fillStyle = 'rgba(28,42,22,0.78)';
  roundRect(ctx, player.x - 24, player.y - 62 - player.carry.length * 2, 48, 18, 8);
  ctx.fill();
  ctx.fillStyle = '#fff6dc';
  ctx.font = 'bold 12px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${player.carry.length}/${player.capacity}`, player.x, player.y - 49 - player.carry.length * 2);
}

function drawMachine(ctx: CanvasRenderingContext2D, machine: Machine, time: number): void {
  ctx.save();
  ctx.translate(machine.x, machine.y);
  ctx.rotate(machine.angle);
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 22, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  if (machine.kind === 'traktori') {
    ctx.fillStyle = '#c0392b';
    roundRect(ctx, -16, -12, 32, 22, 5);
    ctx.fill();
    ctx.fillStyle = '#2c3e50';
    ctx.fillRect(-10, -20, 16, 10);
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(-12, 10, 7, 0, Math.PI * 2);
    ctx.arc(12, 10, 9, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#d4a017';
    roundRect(ctx, -26, -14, 52, 26, 6);
    ctx.fill();
    ctx.fillStyle = '#7a5428';
    ctx.fillRect(18, -8, 16, 16);
    ctx.strokeStyle = '#f4ead0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(26, 0, 10, time * 8, time * 8 + Math.PI);
    ctx.stroke();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(-16, 12, 8, 0, Math.PI * 2);
    ctx.arc(12, 12, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawParticle(ctx: CanvasRenderingContext2D, p: Particle): void {
  ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawFloater(ctx: CanvasRenderingContext2D, f: Floater): void {
  ctx.globalAlpha = Math.max(0, f.life);
  ctx.fillStyle = f.color;
  ctx.font = 'bold 16px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(f.text, f.x, f.y);
  ctx.globalAlpha = 1;
}

function drawOffscreenArrow(ctx: CanvasRenderingContext2D, state: RenderState): void {
  const pad = state.nextPad;
  if (!pad) return;
  const p = worldToScreen(state.camera, pad.x, pad.y, state.canvasW, state.canvasH);
  const margin = 36;
  if (p.x > margin && p.x < state.canvasW - margin && p.y > 90 && p.y < state.canvasH - margin) return;
  const cx = state.canvasW / 2;
  const cy = state.canvasH / 2;
  const ang = Math.atan2(p.y - cy, p.x - cx);
  const rx = state.canvasW / 2 - 28;
  const ry = state.canvasH / 2 - 70;
  const x = cx + Math.cos(ang) * rx * 0.92;
  const y = cy + Math.sin(ang) * ry * 0.86;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = '#f0c43a';
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-10, 10);
  ctx.lineTo(-10, -10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
