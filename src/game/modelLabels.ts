import * as THREE from 'three';

let labelZoom = 1;

export function setLabelZoom(zoom: number): void {
  labelZoom = zoom;
}

export function getLabelZoom(): number {
  return labelZoom;
}

function scaleLabel(sprite: THREE.Sprite, x: number, y: number): void {
  sprite.userData.baseX = x;
  sprite.userData.baseY = y;
  sprite.scale.set(x * labelZoom, y * labelZoom, 1);
}

export function makeLabelSprite(text: string, sub = '', width = 256, height = 96): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = 'rgba(28,42,22,0.78)';
  roundRect(ctx, 8, 10, width - 16, height - 20, 18);
  ctx.fill();
  ctx.fillStyle = '#fff6dc';
  ctx.textAlign = 'center';
  ctx.font = 'bold 28px Trebuchet MS, sans-serif';
  ctx.fillText(text, width / 2, sub ? 46 : 58);
  if (sub) {
    ctx.font = '22px Trebuchet MS, sans-serif';
    ctx.fillStyle = '#f0c43a';
    ctx.fillText(sub, width / 2, 74);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(3.4, 1.28, 1);
  sprite.userData.canvas = canvas;
  sprite.userData.tex = tex;
  sprite.userData.fullScaleX = 3.4;
  sprite.userData.fullScaleY = 1.28;
  return sprite;
}

export function updateLabelSprite(sprite: THREE.Sprite, text: string, sub = ''): void {
  const canvas = sprite.userData.canvas as HTMLCanvasElement;
  const tex = sprite.userData.tex as THREE.CanvasTexture;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'rgba(28,42,22,0.78)';
  roundRect(ctx, 8, 10, canvas.width - 16, canvas.height - 20, 18);
  ctx.fill();
  ctx.fillStyle = '#fff6dc';
  ctx.textAlign = 'center';
  ctx.font = 'bold 28px Trebuchet MS, sans-serif';
  ctx.fillText(text, canvas.width / 2, sub ? 46 : 58);
  if (sub) {
    ctx.font = '22px Trebuchet MS, sans-serif';
    ctx.fillStyle = '#f0c43a';
    ctx.fillText(sub, canvas.width / 2, 74);
  }
  tex.needsUpdate = true;
  sprite.userData.lod = 'full';
  scaleLabel(sprite, sprite.userData.fullScaleX ?? 3.4, sprite.userData.fullScaleY ?? 1.28);
}

export function updateLodLabel(
  sprite: THREE.Sprite,
  icon: string,
  title: string,
  sub: string,
  near: boolean,
  active: boolean,
): void {
  const key = `${near ? 1 : 0}|${active ? 1 : 0}|${icon}|${title}|${sub}`;
  if (sprite.userData.lodKey === key) {
    scaleLabel(sprite, sprite.userData.baseX, sprite.userData.baseY);
    return;
  }
  sprite.userData.lodKey = key;
  const canvas = sprite.userData.canvas as HTMLCanvasElement;
  const tex = sprite.userData.tex as THREE.CanvasTexture;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!near) {
    ctx.fillStyle = active ? 'rgba(61,122,50,0.92)' : 'rgba(28,42,22,0.82)';
    ctx.beginPath();
    ctx.arc(canvas.width / 2, canvas.height / 2, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff6dc';
    ctx.font = 'bold 36px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(icon, canvas.width / 2, canvas.height / 2 + 2);
    scaleLabel(sprite, (1.15 * canvas.width) / canvas.height, 1.15);
  } else {
    ctx.fillStyle = active ? 'rgba(61,122,50,0.9)' : 'rgba(28,42,22,0.78)';
    roundRect(ctx, 8, 10, canvas.width - 16, canvas.height - 20, 18);
    ctx.fill();
    ctx.fillStyle = '#fff6dc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = 'bold 28px Trebuchet MS, sans-serif';
    ctx.fillText(title, canvas.width / 2, sub ? 46 : 58);
    if (sub) {
      ctx.font = '22px Trebuchet MS, sans-serif';
      ctx.fillStyle = '#f0c43a';
      ctx.fillText(sub, canvas.width / 2, 74);
    }
    scaleLabel(sprite, sprite.userData.fullScaleX ?? 2.4, sprite.userData.fullScaleY ?? 0.9);
  }
  tex.needsUpdate = true;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function makeDutySprite(icon: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgba(28,42,22,0.82)';
  ctx.beginPath();
  ctx.arc(64, 64, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '64px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(icon, 64, 70);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.35, 1.35, 1);
  sprite.userData.canvas = canvas;
  sprite.userData.tex = tex;
  sprite.userData.icon = icon;
  return sprite;
}

export function updateDutySprite(sprite: THREE.Sprite, icon: string): void {
  if (sprite.userData.icon === icon) return;
  const canvas = sprite.userData.canvas as HTMLCanvasElement;
  const tex = sprite.userData.tex as THREE.CanvasTexture;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgba(28,42,22,0.82)';
  ctx.beginPath();
  ctx.arc(64, 64, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '64px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(icon, 64, 70);
  tex.needsUpdate = true;
  sprite.userData.icon = icon;
}
