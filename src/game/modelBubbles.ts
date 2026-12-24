import * as THREE from 'three';
import { ITEMS } from './config';
import { getLabelZoom } from './modelLabels';
import type { ItemId } from './types';

export type BubbleTone = 'plain' | 'tip' | 'dream' | 'order' | 'golden';

const WIDTH = 176;
const HEIGHT = 112;
const INK = '#2c3a22';
const TONES: Record<BubbleTone, { fill: string; edge: string }> = {
  plain: { fill: '#fffaf0', edge: '#b9ad92' },
  tip: { fill: '#fffaf0', edge: '#3fae57' },
  dream: { fill: '#e6e3dc', edge: '#8d8778' },
  order: { fill: '#e9f3ff', edge: '#3c7fc4' },
  golden: { fill: '#fff1b8', edge: '#e0a21a' },
};

export function makeWishBubble(): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sprite.renderOrder = 6;
  sprite.center.set(0.5, 0);
  sprite.userData.canvas = canvas;
  sprite.userData.tex = tex;
  return sprite;
}

export function disposeWishBubble(sprite: THREE.Sprite): void {
  (sprite.userData.tex as THREE.Texture).dispose();
  sprite.material.dispose();
}

export function updateWishBubble(sprite: THREE.Sprite, item: ItemId, text: string, tone: BubbleTone): void {
  const big = tone === 'order' || tone === 'golden';
  const width = (big ? 1.95 : 1.65) * Math.pow(getLabelZoom(), 0.4);
  sprite.scale.set(width, width * (HEIGHT / WIDTH), 1);
  const key = `${item}|${text}|${tone}`;
  if (sprite.userData.key === key) return;
  sprite.userData.key = key;
  const ctx = (sprite.userData.canvas as HTMLCanvasElement).getContext('2d')!;
  const { fill, edge } = TONES[tone];
  ctx.clearRect(0, 0, WIDTH, HEIGHT);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.roundRect(5, 5, WIDTH - 10, 80, 24);
  ctx.moveTo(WIDTH / 2 - 13, 84);
  ctx.lineTo(WIDTH / 2, 106);
  ctx.lineTo(WIDTH / 2 + 13, 84);
  ctx.strokeStyle = edge;
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.save();
  ctx.translate(48, 45);
  if (tone === 'dream') ctx.globalAlpha = 0.55;
  drawItem(ctx, item);
  ctx.restore();
  if (tone === 'dream') drawLock(ctx, 122, 47);
  else {
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold ${text.length > 3 ? 34 : 46}px Trebuchet MS, sans-serif`;
    ctx.fillText(text, 122, 48);
  }
  (sprite.userData.tex as THREE.Texture).needsUpdate = true;
}

function drawLock(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(x, y - 8, 13, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = '#d99a1c';
  ctx.beginPath();
  ctx.roundRect(x - 21, y - 8, 42, 32, 6);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.fillRect(x - 3, y + 2, 6, 13);
}

function blob(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, rx: number, ry: number, turn = 0): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  ctx.fill();
}

function drawItem(ctx: CanvasRenderingContext2D, item: ItemId): void {
  const color = ITEMS[item].color;
  if (item === 'vehna' || item === 'ohra') drawEar(ctx, item === 'vehna' ? '#dba520' : '#b98f3e', item === 'ohra');
  else if (item === 'maissi') {
    blob(ctx, '#f0b91e', 0, -4, 13, 29);
    ctx.fillStyle = 'rgba(150,95,0,0.35)';
    for (let y = -24; y < 16; y += 8) ctx.fillRect(-12, y, 24, 2);
    blob(ctx, '#4f9a3a', -11, 14, 8, 21, 0.4);
    blob(ctx, '#5fae46', 11, 14, 8, 21, -0.4);
  } else if (item === 'auringonkukka' || item === 'rypsi') {
    const petals = item === 'rypsi' ? 4 : 12;
    ctx.fillStyle = '#4f9a3a';
    ctx.fillRect(-3, 8, 6, 26);
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2 + 0.4;
      const wide = item === 'rypsi' ? 11 : 6;
      blob(ctx, item === 'rypsi' ? '#f2cf1d' : '#f2a51b', Math.cos(a) * 16, Math.sin(a) * 16 - 5, 13, wide, a);
    }
    blob(ctx, item === 'rypsi' ? '#b98d10' : '#5b3518', 0, -5, item === 'rypsi' ? 6 : 12, item === 'rypsi' ? 6 : 12);
  } else if (item === 'mansikka') {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 32);
    ctx.bezierCurveTo(-34, 6, -28, -20, 0, -14);
    ctx.bezierCurveTo(28, -20, 34, 6, 0, 32);
    ctx.fill();
    for (const [x, y] of [[-11, -2], [2, 4], [13, -3], [-5, 14], [7, 16]]) blob(ctx, '#ffe9a8', x, y, 2, 3);
    for (const turn of [-0.9, 0, 0.9]) blob(ctx, '#4f9a3a', turn * 13, -17, 6, 11, turn);
  } else if (item === 'jauho') {
    ctx.fillStyle = '#d8c9a4';
    ctx.beginPath();
    ctx.roundRect(-24, -18, 48, 48, 12);
    ctx.fill();
    blob(ctx, '#ffffff', 0, -18, 22, 9);
    ctx.fillStyle = '#a58a55';
    ctx.fillRect(-13, 5, 26, 8);
  } else if (item === 'leipa') {
    blob(ctx, '#a9632a', 0, 5, 34, 22);
    blob(ctx, '#d08a45', 0, 0, 31, 18);
    ctx.strokeStyle = '#f3d7a4';
    ctx.lineWidth = 5;
    for (const x of [-14, 0, 14]) {
      ctx.beginPath();
      ctx.moveTo(x - 5, 7);
      ctx.lineTo(x + 5, -10);
      ctx.stroke();
    }
  } else {
    const oil = item === 'oljy';
    ctx.fillStyle = oil ? '#d9a515' : '#8a4a1c';
    ctx.beginPath();
    ctx.roundRect(-15, -10, 30, 43, 8);
    ctx.fill();
    ctx.fillRect(-6, -28, 12, 22);
    ctx.fillStyle = oil ? '#3f7a34' : '#d9b24a';
    ctx.fillRect(-8, -34, 16, 9);
    ctx.fillStyle = '#fff6dc';
    ctx.fillRect(-15, 3, 30, 15);
  }
}

function drawEar(ctx: CanvasRenderingContext2D, color: string, awns: boolean): void {
  ctx.save();
  ctx.rotate(0.2);
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 36);
  ctx.lineTo(0, -20);
  ctx.stroke();
  if (awns) {
    ctx.lineWidth = 2.5;
    for (const x of [-20, -9, 0, 9, 20]) {
      ctx.beginPath();
      ctx.moveTo(x * 0.4, -10);
      ctx.lineTo(x, -40);
      ctx.stroke();
    }
  }
  for (let i = 0; i < 4; i++) {
    const y = 10 - i * 11;
    blob(ctx, color, -9, y, 6, 10, -0.5);
    blob(ctx, color, 9, y, 6, 10, 0.5);
  }
  if (!awns) blob(ctx, color, 0, -31, 6, 10);
  ctx.restore();
}
