import * as THREE from 'three';

const lambert = (color: number, extras: THREE.MeshLambertMaterialParameters = {}) =>
  new THREE.MeshLambertMaterial({ color, flatShading: true, ...extras });

export const MAT = {
  grass: lambert(0x4a7d38),
  grassDark: lambert(0x3a6a30),
  dirt: lambert(0xc4a46a),
  dirtDark: lambert(0x8a6232),
  pathEdge: lambert(0x9a7040),
  contact: new THREE.MeshLambertMaterial({ color: 0x1d2a16, transparent: true, opacity: 0.28, flatShading: true }),
  wood: lambert(0x8a5428),
  woodLight: lambert(0xb07a3c),
  barn: lambert(0xc0392b),
  barnDark: lambert(0x8e241e),
  trim: lambert(0xf4ead0),
  roof: lambert(0x6b2e22),
  skin: lambert(0xf0c7a0),
  overalls: lambert(0x2f5f9a),
  straw: lambert(0xe8c547),
  renki: lambert(0x3d7a32),
  kuljettaja: lambert(0xd07a28),
  hatRenki: lambert(0xc4a574),
  mill: lambert(0xd9c7a0),
  bakery: lambert(0xc9843a),
  silo: lambert(0xcfd6dc),
  siloDark: lambert(0x9aa6b0),
  tractor: lambert(0xc0392b),
  combine: lambert(0xd4a017),
  tire: lambert(0x1a1a1a),
  cash: new THREE.MeshLambertMaterial({ color: 0x2fbf5a, emissive: 0x146b32, emissiveIntensity: 0.28, flatShading: true }),
  leaf: lambert(0x2f7a34),
  leafLite: lambert(0x4ea33c),
  rock: lambert(0x8b8f86),
  pad: lambert(0xf4ead0),
  padGlow: new THREE.MeshLambertMaterial({
    color: 0xf0c43a,
    emissive: 0xf0c43a,
    emissiveIntensity: 0.35,
    flatShading: true,
  }),
  window: lambert(0xd9c79a),
  smoke: new THREE.MeshLambertMaterial({ color: 0xf2f2f2, transparent: true, opacity: 0.55, flatShading: true }),
  oil: lambert(0xc4922a),
  brew: lambert(0x8a4a22),
  shop: lambert(0xd9a441),
  exportHall: lambert(0x4d6a88),
  berry: lambert(0xd62828),
  rape: lambert(0xffe14a),
};

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function shadowless(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.receiveShadow = true;
  return m;
}

let labelZoom = 1;

export function setLabelZoom(zoom: number): void {
  labelZoom = zoom;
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
    scaleLabel(sprite, 1.15, 1.15);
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

const GOLD = lambert(0xf0c43a);
const STEEL = lambert(0xdfe6ee);
const BLADE = lambert(0xe8d48a);
const CANVAS_RED = lambert(0xc0392b);
const CANVAS_CREAM = lambert(0xf4ead0);
const LANTERN = new THREE.MeshLambertMaterial({
  color: 0xffd27a,
  emissive: 0xf0a030,
  emissiveIntensity: 0.7,
  flatShading: true,
});
const SLASH = new THREE.MeshLambertMaterial({
  color: 0xf0c43a,
  emissive: 0xf0c43a,
  emissiveIntensity: 0.55,
  transparent: true,
  opacity: 0.55,
  flatShading: true,
});

export function makeHarvestTool(level: number): THREE.Group {
  const tool = new THREE.Group();
  tool.name = 'tool';
  tool.position.set(0.38, 0.7, 0.08);
  const n = Math.max(0, Math.floor(level));
  const tier = n <= 0 ? 0 : n === 1 ? 1 : n === 2 ? 2 : n <= 4 ? 3 : 4;
  if (tier === 0) {
    const handle = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.42, 5), MAT.woodLight, 0, 0.04, 0);
    handle.rotation.z = 0.55;
    const blade = mesh(new THREE.TorusGeometry(0.12, 0.02, 4, 8, Math.PI), lambert(0xc4b48a), 0.1, 0.26, 0);
    blade.rotation.z = -0.55;
    tool.add(handle, blade);
  } else if (tier === 1) {
    const handle = mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.05, 5), MAT.woodLight, 0, 0.18, 0);
    handle.rotation.z = 0.22;
    const blade = mesh(new THREE.TorusGeometry(0.26, 0.026, 4, 10, Math.PI * 0.95), BLADE, 0.2, 0.68, 0);
    blade.rotation.z = -0.28;
    const grip = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 5), MAT.wood, -0.08, 0.02, 0);
    tool.add(handle, blade, grip);
  } else {
    tool.visible = false;
  }
  tool.userData.tier = tier;
  tool.userData.level = n;
  return tool;
}

function makeScytheBlade(gold: boolean): THREE.Group {
  const g = new THREE.Group();
  const handle = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 5), gold ? GOLD : MAT.woodLight, 0, 0, 0);
  handle.rotation.z = Math.PI / 2;
  const blade = mesh(
    new THREE.TorusGeometry(0.32, 0.038, 5, 12, Math.PI * 0.98),
    gold ? GOLD : STEEL,
    0.52,
    0.1,
    0,
  );
  blade.rotation.z = -0.35;
  g.add(handle, blade);
  return g;
}

export function makeOrbitTools(level: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'orbitTools';
  const n = Math.max(0, Math.floor(level));
  const count = n >= 5 ? 4 : n >= 3 ? 3 : n >= 2 ? 2 : 0;
  g.userData.tier = n >= 5 ? 4 : n >= 3 ? 3 : n >= 2 ? 2 : 0;
  g.userData.level = n;
  for (let i = 0; i < count; i++) {
    const arm = new THREE.Group();
    arm.name = `orbit-${i}`;
    arm.rotation.y = (i * Math.PI * 2) / count;
    const scythe = makeScytheBlade(true);
    scythe.position.set(n >= 5 ? 1.28 : 1.12, 0.78, 0);
    arm.add(scythe);
    g.add(arm);
  }
  const trail = mesh(
    new THREE.TorusGeometry(n >= 5 ? 1.52 : n >= 3 ? 1.38 : 1.18, n >= 3 ? 0.055 : 0.042, 6, 24),
    SLASH,
    0,
    0.7,
    0,
  );
  trail.rotation.x = Math.PI / 2;
  trail.name = 'slashTrail';
  trail.visible = count > 0;
  g.add(trail);
  g.visible = count > 0;
  return g;
}

export function makeBackpack(level: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'backpack';
  const n = Math.max(0, Math.floor(level));
  const tier = n <= 0 ? 0 : n <= 2 ? 1 : n <= 4 ? 2 : n <= 6 ? 3 : n <= 8 ? 4 : n <= 10 ? 5 : 6;
  g.userData.tier = tier;
  g.userData.level = n;
  if (tier === 0) {
    const sack = mesh(new THREE.SphereGeometry(0.24, 7, 6), lambert(0xc4b48a), 0, 0.78, -0.34);
    sack.scale.set(1.1, 1.2, 0.78);
    const tie = mesh(new THREE.TorusGeometry(0.09, 0.02, 4, 8), MAT.wood, 0, 0.98, -0.3);
    tie.rotation.x = Math.PI / 2;
    g.add(sack, tie);
  } else if (tier === 1) {
    const body = mesh(new THREE.BoxGeometry(0.46, 0.5, 0.28), lambert(0x7a4a28), 0, 0.8, -0.38);
    const flap = mesh(new THREE.BoxGeometry(0.48, 0.14, 0.3), lambert(0x5a3418), 0, 1.06, -0.38);
    const strapL = mesh(new THREE.BoxGeometry(0.06, 0.48, 0.05), lambert(0x3b2a1a), -0.14, 0.94, -0.18);
    const strapR = mesh(new THREE.BoxGeometry(0.06, 0.48, 0.05), lambert(0x3b2a1a), 0.14, 0.94, -0.18);
    g.add(body, flap, strapL, strapR);
  } else if (tier === 2) {
    const frame = mesh(new THREE.BoxGeometry(0.54, 0.6, 0.1), MAT.wood, 0, 0.84, -0.46);
    const body = mesh(new THREE.BoxGeometry(0.5, 0.56, 0.3), lambert(0x6b4a32), 0, 0.84, -0.36);
    const strapL = mesh(new THREE.BoxGeometry(0.065, 0.56, 0.05), lambert(0x3b2a1a), -0.16, 0.96, -0.16);
    const strapR = mesh(new THREE.BoxGeometry(0.065, 0.56, 0.05), lambert(0x3b2a1a), 0.16, 0.96, -0.16);
    g.add(frame, body, strapL, strapR);
  } else if (tier === 3) {
    const frame = mesh(new THREE.BoxGeometry(0.6, 0.68, 0.1), lambert(0x8d939c), 0, 0.86, -0.5);
    const body = mesh(new THREE.BoxGeometry(0.54, 0.62, 0.32), lambert(0x5a3a22), 0, 0.86, -0.36);
    const pouchL = mesh(new THREE.BoxGeometry(0.18, 0.28, 0.2), lambert(0x7a4a28), -0.36, 0.74, -0.32);
    const pouchR = mesh(new THREE.BoxGeometry(0.18, 0.28, 0.2), lambert(0x7a4a28), 0.36, 0.74, -0.32);
    const strapL = mesh(new THREE.BoxGeometry(0.07, 0.6, 0.05), lambert(0x2a1c10), -0.17, 0.98, -0.16);
    const strapR = mesh(new THREE.BoxGeometry(0.07, 0.6, 0.05), lambert(0x2a1c10), 0.17, 0.98, -0.16);
    g.add(frame, body, pouchL, pouchR, strapL, strapR);
  } else if (tier === 4) {
    const frame = mesh(new THREE.BoxGeometry(0.64, 0.72, 0.1), GOLD, 0, 0.88, -0.52);
    const body = mesh(new THREE.BoxGeometry(0.58, 0.66, 0.34), lambert(0x4a2e18), 0, 0.88, -0.36);
    const pouchL = mesh(new THREE.BoxGeometry(0.2, 0.3, 0.22), lambert(0x6b4a32), -0.4, 0.76, -0.32);
    const pouchR = mesh(new THREE.BoxGeometry(0.2, 0.3, 0.22), lambert(0x6b4a32), 0.4, 0.76, -0.32);
    const trim = mesh(new THREE.BoxGeometry(0.6, 0.07, 0.36), GOLD, 0, 1.22, -0.36);
    const strapL = mesh(new THREE.BoxGeometry(0.07, 0.64, 0.05), GOLD, -0.18, 1.0, -0.16);
    const strapR = mesh(new THREE.BoxGeometry(0.07, 0.64, 0.05), GOLD, 0.18, 1.0, -0.16);
    g.add(frame, body, pouchL, pouchR, trim, strapL, strapR);
  } else if (tier === 5) {
    const frame = mesh(new THREE.BoxGeometry(0.68, 0.76, 0.1), lambert(0x7ec8ff), 0, 0.9, -0.54);
    const body = mesh(new THREE.BoxGeometry(0.6, 0.7, 0.36), lambert(0x2f4a6b), 0, 0.9, -0.36);
    const star = mesh(new THREE.OctahedronGeometry(0.1, 0), GOLD, 0, 1.18, -0.52);
    const strapL = mesh(new THREE.BoxGeometry(0.07, 0.66, 0.05), GOLD, -0.18, 1.02, -0.16);
    const strapR = mesh(new THREE.BoxGeometry(0.07, 0.66, 0.05), GOLD, 0.18, 1.02, -0.16);
    g.add(frame, body, star, strapL, strapR);
  } else {
    const frame = mesh(new THREE.BoxGeometry(0.72, 0.8, 0.12), GOLD, 0, 0.92, -0.56);
    const body = mesh(new THREE.BoxGeometry(0.64, 0.74, 0.38), lambert(0x3a2416), 0, 0.92, -0.36);
    const crown = mesh(new THREE.ConeGeometry(0.12, 0.16, 5), GOLD, 0, 1.38, -0.4);
    const strapL = mesh(new THREE.BoxGeometry(0.075, 0.7, 0.05), GOLD, -0.2, 1.04, -0.16);
    const strapR = mesh(new THREE.BoxGeometry(0.075, 0.7, 0.05), GOLD, 0.2, 1.04, -0.16);
    g.add(frame, body, crown, strapL, strapR);
  }
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.userData.owned = false;
  });
  return g;
}

export function makeCharacter(
  kind: 'johtaja' | 'renki' | 'kuljettaja' | 'mekaanikko' | 'myyja' | 'kassalahetti',
  toolLevel = 0,
): THREE.Group {
  const g = new THREE.Group();
  const bodyMat =
    kind === 'johtaja'
      ? MAT.overalls
      : kind === 'renki'
        ? MAT.renki
        : kind === 'kuljettaja'
          ? MAT.kuljettaja
          : kind === 'mekaanikko'
            ? lambert(0x5a6570)
            : kind === 'kassalahetti'
              ? lambert(0x1f4f78)
              : lambert(0xb4332a);
  const hatMat =
    kind === 'johtaja'
      ? MAT.straw
      : kind === 'renki'
        ? MAT.hatRenki
        : kind === 'myyja'
          ? lambert(0xf4ead0)
          : kind === 'kassalahetti'
            ? lambert(0x16324c)
            : lambert(0x6b3e12);

  const leftLeg = mesh(new THREE.CapsuleGeometry(0.09, 0.28, 3, 6), lambert(0x3b2a1a), -0.12, 0.28, 0);
  const rightLeg = mesh(new THREE.CapsuleGeometry(0.09, 0.28, 3, 6), lambert(0x3b2a1a), 0.12, 0.28, 0);
  leftLeg.name = 'leftLeg';
  rightLeg.name = 'rightLeg';

  const torso = mesh(new THREE.CapsuleGeometry(0.28, 0.38, 4, 8), bodyMat, 0, 0.78, 0);
  torso.name = 'torso';
  const head = mesh(new THREE.SphereGeometry(0.22, 10, 8), MAT.skin, 0, 1.22, 0);
  const brim = mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 10), hatMat, 0, 1.38, 0);
  const crown = mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.16, 8), hatMat, 0, 1.48, 0);

  const leftArm = mesh(new THREE.CapsuleGeometry(0.07, 0.28, 3, 6), bodyMat, -0.34, 0.82, 0);
  const rightArm = mesh(new THREE.CapsuleGeometry(0.07, 0.28, 3, 6), bodyMat, 0.34, 0.82, 0);
  leftArm.name = 'leftArm';
  rightArm.name = 'rightArm';

  const backpack = kind === 'kassalahetti' ? new THREE.Group() : kind === 'johtaja' ? makeBackpack(0) : makeBackpack(1);
  backpack.name = 'backpack';
  const stack = new THREE.Group();
  stack.name = 'stack';
  stack.position.set(0, 1.08, -0.34);
  const cashStack = new THREE.Group();
  cashStack.name = 'cashStack';
  cashStack.position.set(0.42, 1.02, -0.18);
  const satchel =
    kind === 'kassalahetti'
      ? mesh(new THREE.BoxGeometry(0.28, 0.22, 0.12), lambert(0x6b3e12), 0.34, 0.62, 0.1)
      : new THREE.Group();
  satchel.name = 'satchel';

  const harvestKind = kind === 'johtaja' || kind === 'renki';
  const tool = harvestKind ? makeHarvestTool(kind === 'johtaja' ? toolLevel : 0) : new THREE.Group();
  tool.name = 'tool';
  if (!harvestKind) tool.position.set(0.38, 0.7, 0.08);
  const orbit = kind === 'johtaja' ? makeOrbitTools(toolLevel) : new THREE.Group();
  orbit.name = 'orbitTools';

  g.add(leftLeg, rightLeg, torso, head, brim, crown, leftArm, rightArm, backpack, stack, cashStack, satchel, tool, orbit);
  g.userData.kind = kind;
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.userData.owned = false;
  });
  return g;
}

export function makeForeman(): THREE.Group {
  const g = new THREE.Group();
  const vest = lambert(0xf0c43a);
  const shirt = lambert(0x2a4a78);
  const cap = lambert(0x1f3a28);
  const leftLeg = mesh(new THREE.CapsuleGeometry(0.09, 0.28, 3, 6), lambert(0x2c3340), -0.12, 0.28, 0);
  const rightLeg = mesh(new THREE.CapsuleGeometry(0.09, 0.28, 3, 6), lambert(0x2c3340), 0.12, 0.28, 0);
  leftLeg.name = 'leftLeg';
  rightLeg.name = 'rightLeg';
  const torso = mesh(new THREE.CapsuleGeometry(0.28, 0.38, 4, 8), shirt, 0, 0.78, 0);
  const vestMesh = mesh(new THREE.CapsuleGeometry(0.3, 0.28, 4, 8), vest, 0, 0.8, 0);
  vestMesh.name = 'vest';
  const stripe = mesh(new THREE.BoxGeometry(0.52, 0.06, 0.08), lambert(0xfff6dc), 0, 0.86, 0.22);
  const head = mesh(new THREE.SphereGeometry(0.22, 10, 8), MAT.skin, 0, 1.22, 0);
  const brim = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 10), cap, 0, 1.38, 0);
  const crown = mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.14, 8), cap, 0, 1.47, 0);
  const leftArm = mesh(new THREE.CapsuleGeometry(0.07, 0.28, 3, 6), shirt, -0.34, 0.82, 0);
  const rightArm = mesh(new THREE.CapsuleGeometry(0.07, 0.28, 3, 6), shirt, 0.34, 0.82, 0);
  leftArm.name = 'leftArm';
  rightArm.name = 'rightArm';
  const clipboard = mesh(new THREE.BoxGeometry(0.22, 0.3, 0.03), lambert(0xf4ead0), 0.4, 0.72, 0.12);
  clipboard.name = 'clipboard';
  const clip = mesh(new THREE.BoxGeometry(0.1, 0.04, 0.04), lambert(0x6b3e12), 0.4, 0.86, 0.13);
  g.add(leftLeg, rightLeg, torso, vestMesh, stripe, head, brim, crown, leftArm, rightArm, clipboard, clip);
  g.userData.kind = 'tyonjohtaja';
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.userData.owned = false;
  });
  return g;
}

const CUSTOMER_OUTFITS = [0xc45c4a, 0x3d6ea8, 0xd4a017, 0x6b4c9a, 0x2f8f7a, 0xc46b2c, 0xffd24a];

export function makeCustomer(outfit: number): THREE.Group {
  const g = new THREE.Group();
  const cloth = lambert(CUSTOMER_OUTFITS[outfit % CUSTOMER_OUTFITS.length]);
  const leftLeg = mesh(new THREE.CapsuleGeometry(0.08, 0.26, 3, 6), lambert(0x3b2a1a), -0.11, 0.26, 0);
  const rightLeg = mesh(new THREE.CapsuleGeometry(0.08, 0.26, 3, 6), lambert(0x3b2a1a), 0.11, 0.26, 0);
  leftLeg.name = 'leftLeg';
  rightLeg.name = 'rightLeg';
  const torso = mesh(new THREE.CapsuleGeometry(0.24, 0.34, 4, 8), cloth, 0, 0.72, 0);
  const head = mesh(new THREE.SphereGeometry(0.2, 8, 7), MAT.skin, 0, 1.14, 0);
  const hair = mesh(new THREE.SphereGeometry(0.18, 7, 6), lambert(outfit % 2 === 0 ? 0x3b2a1a : 0xc4a574), 0, 1.26, 0);
  const leftArm = mesh(new THREE.CapsuleGeometry(0.06, 0.26, 3, 6), cloth, -0.3, 0.76, 0);
  const rightArm = mesh(new THREE.CapsuleGeometry(0.06, 0.26, 3, 6), cloth, 0.3, 0.76, 0);
  leftArm.name = 'leftArm';
  rightArm.name = 'rightArm';
  const bag = mesh(new THREE.BoxGeometry(0.22, 0.26, 0.14), lambert(0xc4a574), 0.28, 0.62, 0.08);
  bag.name = 'bag';
  bag.visible = false;
  g.add(leftLeg, rightLeg, torso, head, hair, leftArm, rightArm, bag);
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.userData.owned = true;
  });
  return g;
}

export function makeVan(): THREE.Group {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(1.5, 0.85, 2.8), lambert(0x3d6ea8), 0, 0.85, 0);
  const cab = mesh(new THREE.BoxGeometry(1.4, 0.7, 0.9), lambert(0x2c3e50), 0, 1.35, 0.85);
  const bed = mesh(new THREE.BoxGeometry(1.35, 0.18, 1.3), MAT.woodLight, 0, 0.95, -0.7);
  bed.name = 'bed';
  const cargo = new THREE.Group();
  cargo.name = 'cargo';
  cargo.position.set(0, 1.15, -0.7);
  for (const [x, z] of [
    [-0.7, 0.85],
    [0.7, 0.85],
    [-0.7, -0.9],
    [0.7, -0.9],
  ] as [number, number][]) {
    const w = mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 8), MAT.tire, x, 0.28, z);
    w.rotation.z = Math.PI / 2;
    w.name = 'wheel';
    g.add(w);
  }
  g.add(body, cab, bed, cargo);
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.userData.owned = o.material !== MAT.tire && o.material !== MAT.woodLight;
  });
  return g;
}

export function makeTruck(): THREE.Group {
  const g = new THREE.Group();
  const cab = mesh(new THREE.BoxGeometry(1.7, 1.15, 1.2), lambert(0xc45c4a), 0, 1.15, 1.35);
  const box = mesh(new THREE.BoxGeometry(1.85, 1.35, 2.8), lambert(0xf4ead0), 0, 1.25, -0.55);
  const cargo = new THREE.Group();
  cargo.name = 'cargo';
  cargo.position.set(0, 1.15, -0.4);
  for (const [x, z] of [
    [-0.85, 1.25],
    [0.85, 1.25],
    [-0.85, -0.2],
    [0.85, -0.2],
    [-0.85, -1.35],
    [0.85, -1.35],
  ] as [number, number][]) {
    const w = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 8), MAT.tire, x, 0.34, z);
    w.rotation.z = Math.PI / 2;
    w.name = 'wheel';
    g.add(w);
  }
  g.add(cab, box, cargo);
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.userData.owned = o.material !== MAT.tire;
  });
  return g;
}

export function makeBarn(): THREE.Group {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(8.4, 4.2, 6.2), MAT.barn, 0, 2.1, 0);
  const trimL = mesh(new THREE.BoxGeometry(0.28, 4.2, 6.24), MAT.trim, -4.1, 2.1, 0);
  const trimR = mesh(new THREE.BoxGeometry(0.28, 4.2, 6.24), MAT.trim, 4.1, 2.1, 0);
  const roofL = mesh(new THREE.BoxGeometry(8.8, 0.22, 4.4), MAT.roof, 0, 5.05, -1.45);
  roofL.rotation.x = 0.62;
  const roofR = mesh(new THREE.BoxGeometry(8.8, 0.22, 4.4), MAT.roof, 0, 5.05, 1.45);
  roofR.rotation.x = -0.62;
  const ridge = mesh(new THREE.BoxGeometry(8.9, 0.18, 0.28), MAT.trim, 0, 6.15, 0);
  const door = mesh(new THREE.BoxGeometry(1.8, 2.6, 0.12), MAT.trim, 0, 1.3, 3.16);
  const doorBar = mesh(new THREE.BoxGeometry(1.8, 0.12, 0.14), MAT.barnDark, 0, 1.3, 3.2);
  const winL = mesh(new THREE.BoxGeometry(1.1, 0.9, 0.1), MAT.window, -2.4, 2.6, 3.16);
  const winR = mesh(new THREE.BoxGeometry(1.1, 0.9, 0.1), MAT.window, 2.4, 2.6, 3.16);
  g.add(body, trimL, trimR, roofL, roofR, ridge, door, doorBar, winL, winR);
  const label = makeLabelSprite('VILJAVARASTO', 'Myynti');
  label.position.set(0, 7.4, 0);
  g.add(label);
  return g;
}

export function makeMill(): THREE.Group {
  const g = new THREE.Group();
  const body = mesh(new THREE.CylinderGeometry(1.5, 2.3, 4.4, 8), MAT.mill, 0, 2.2, 0);
  const roof = mesh(new THREE.ConeGeometry(2.1, 1.4, 8), MAT.roof, 0, 5.05, 0);
  const hub = new THREE.Group();
  hub.name = 'sails';
  hub.position.set(0, 3.5, 2.15);
  const axle = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.4, 6), MAT.wood, 0, 0, 0.1);
  axle.rotation.x = Math.PI / 2;
  hub.add(axle);
  for (let i = 0; i < 4; i++) {
    const sail = mesh(new THREE.BoxGeometry(0.28, 2.5, 0.08), MAT.trim, 0, 1.15, 0.22);
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    arm.add(sail);
    hub.add(arm);
  }
  g.add(body, roof, hub);
  addUpgradeBits(g, 0xd9c7a0);
  const label = makeLabelSprite('Mylly');
  label.position.set(0, 6.4, 0);
  g.add(label);
  return g;
}

export function makeBakery(): THREE.Group {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(6.6, 3.4, 5.2), MAT.bakery, 0, 1.7, 0);
  const roof = mesh(new THREE.BoxGeometry(7.2, 0.4, 5.8), MAT.roof, 0, 3.55, 0);
  const door = mesh(new THREE.BoxGeometry(1.3, 2.1, 0.1), lambert(0x5a2a16), 0, 1.05, 2.66);
  const winL = mesh(new THREE.BoxGeometry(1.2, 1.0, 0.1), MAT.trim, -2.0, 2.1, 2.66);
  const winR = mesh(new THREE.BoxGeometry(1.2, 1.0, 0.1), MAT.trim, 2.0, 2.1, 2.66);
  const chimney = mesh(new THREE.BoxGeometry(0.7, 1.6, 0.7), MAT.barnDark, 2.2, 4.3, -1.2);
  chimney.name = 'chimney';
  const smoke = new THREE.Group();
  smoke.name = 'smoke';
  smoke.position.set(2.2, 5.2, -1.2);
  for (let i = 0; i < 4; i++) {
    const puff = shadowless(new THREE.SphereGeometry(0.22 + i * 0.05, 6, 5), MAT.smoke, 0, i * 0.38, 0);
    puff.userData.baseY = i * 0.38;
    smoke.add(puff);
  }
  g.add(body, roof, door, winL, winR, chimney, smoke);
  addUpgradeBits(g, 0xc9843a);
  const label = makeLabelSprite('Leipomo');
  label.position.set(0, 5.4, 0);
  g.add(label);
  return g;
}

export function makeSilo(): THREE.Group {
  const g = new THREE.Group();
  const body = mesh(new THREE.CylinderGeometry(1.35, 1.45, 5.2, 10), MAT.silo, 0, 2.6, 0);
  const cap = mesh(new THREE.SphereGeometry(1.38, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), MAT.siloDark, 0, 5.2, 0);
  g.add(body, cap);
  const label = makeLabelSprite('Siilo');
  label.position.set(0, 6.6, 0);
  g.add(label);
  return g;
}

export function makeScenicWindmill(): THREE.Group {
  const g = makeMill();
  g.scale.setScalar(0.72);
  return g;
}

export function makeTractor(): THREE.Group {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(1.5, 0.7, 2.3), MAT.tractor, 0, 0.85, 0);
  const cab = mesh(new THREE.BoxGeometry(1.2, 0.8, 1.0), lambert(0x2c3e50), 0, 1.5, -0.35);
  const hood = mesh(new THREE.BoxGeometry(1.3, 0.45, 0.8), MAT.barnDark, 0, 1.05, 0.7);
  const header = mesh(new THREE.BoxGeometry(2.6, 0.28, 0.55), MAT.straw, 0, 0.45, 1.45);
  header.name = 'header';
  const wheels: THREE.Mesh[] = [];
  const positions: [number, number, number, number][] = [
    [-0.85, 0.42, 0.7, 0.42],
    [0.85, 0.42, 0.7, 0.42],
    [-0.9, 0.55, -0.75, 0.55],
    [0.9, 0.55, -0.75, 0.55],
  ];
  for (const [x, y, z, r] of positions) {
    const w = mesh(new THREE.CylinderGeometry(r, r, 0.28, 8), MAT.tire, x, y, z);
    w.rotation.z = Math.PI / 2;
    w.name = 'wheel';
    wheels.push(w);
    g.add(w);
  }
  g.add(body, cab, hood, header);
  g.userData.wheels = wheels;
  return g;
}

export function makeCombine(): THREE.Group {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(2.1, 1.1, 3.2), MAT.combine, 0, 1.05, 0);
  const cab = mesh(new THREE.BoxGeometry(1.4, 0.9, 1.1), lambert(0x2c3e50), 0, 1.9, -0.6);
  const reel = new THREE.Group();
  reel.name = 'reel';
  reel.position.set(0, 0.85, 1.9);
  const drum = mesh(new THREE.CylinderGeometry(0.42, 0.42, 2.8, 8), MAT.trim);
  drum.rotation.z = Math.PI / 2;
  reel.add(drum);
  for (let i = 0; i < 6; i++) {
    const bar = mesh(new THREE.BoxGeometry(2.8, 0.06, 0.08), MAT.wood, 0, 0, 0);
    bar.rotation.x = (i * Math.PI) / 3;
    reel.add(bar);
  }
  const header = mesh(new THREE.BoxGeometry(3.1, 0.3, 0.7), MAT.straw, 0, 0.4, 1.7);
  for (const [x, z, r] of [
    [-1.15, 0.9, 0.48],
    [1.15, 0.9, 0.48],
    [-1.15, -1.05, 0.55],
    [1.15, -1.05, 0.55],
  ] as [number, number, number][]) {
    const w = mesh(new THREE.CylinderGeometry(r, r, 0.3, 8), MAT.tire, x, r, z);
    w.rotation.z = Math.PI / 2;
    w.name = 'wheel';
    g.add(w);
  }
  g.add(body, cab, reel, header);
  return g;
}

export function makeTree(variant = 0): THREE.Group {
  const g = new THREE.Group();
  const trunk = mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.1, 5), MAT.wood, 0, 0.55, 0);
  const crown = mesh(
    new THREE.ConeGeometry(0.9 + (variant % 3) * 0.12, 1.8 + (variant % 2) * 0.3, 6),
    variant % 2 === 0 ? MAT.leaf : MAT.leafLite,
    0,
    1.9,
    0,
  );
  const crown2 = mesh(new THREE.ConeGeometry(0.7, 1.2, 6), MAT.leafLite, 0, 2.6, 0);
  g.add(trunk, crown, crown2);
  return g;
}

export function makeBush(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.SphereGeometry(0.42, 6, 5), MAT.leaf, 0, 0.32, 0));
  g.add(mesh(new THREE.SphereGeometry(0.3, 6, 5), MAT.leafLite, 0.28, 0.28, 0.1));
  return g;
}

export function makeRock(): THREE.Mesh {
  return mesh(new THREE.DodecahedronGeometry(0.38, 0), MAT.rock, 0, 0.22, 0);
}

export function makeFencePost(): THREE.Mesh {
  return mesh(new THREE.BoxGeometry(0.12, 0.85, 0.12), MAT.woodLight, 0, 0.42, 0);
}

export function makeUnlockPad(): THREE.Group {
  const g = new THREE.Group();
  const base = shadowless(new THREE.CylinderGeometry(1.15, 1.15, 0.12, 16), MAT.pad, 0, 0.06, 0);
  const ring = shadowless(new THREE.TorusGeometry(1.12, 0.07, 6, 20), MAT.padGlow, 0, 0.14, 0);
  ring.rotation.x = Math.PI / 2;
  const fill = shadowless(new THREE.CylinderGeometry(0.95, 0.95, 0.04, 16), MAT.padGlow, 0, 0.13, 0);
  fill.name = 'fill';
  fill.scale.set(0.05, 1, 0.05);
  g.add(base, ring, fill);
  const label = makeLabelSprite('Avaa', '0 €');
  label.position.set(0, 2.1, 0);
  label.name = 'label';
  g.add(label);
  return g;
}

export function makeOffice(): THREE.Group {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(5.4, 3.1, 4.2), lambert(0x6b4a32), 0, 1.55, 0);
  const roof = mesh(new THREE.BoxGeometry(5.9, 0.28, 4.7), MAT.roof, 0, 3.22, 0);
  const door = mesh(new THREE.BoxGeometry(1.15, 1.9, 0.1), MAT.trim, 0, 0.95, 2.16);
  const win = mesh(new THREE.BoxGeometry(1.1, 0.8, 0.1), MAT.window, -1.6, 1.9, 2.16);
  const safe = mesh(new THREE.BoxGeometry(0.9, 1.05, 0.7), lambert(0x4d5964), 1.55, 0.7, 1.4);
  const dial = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 8), MAT.straw, 1.55, 0.78, 1.78);
  dial.rotation.x = Math.PI / 2;
  g.add(body, roof, door, win, safe, dial);
  const label = makeLabelSprite('TILITOIMISTO', 'Kassakaappi');
  label.position.set(0, 4.5, 0);
  g.add(label);
  return g;
}

export function makeWorkshop(): THREE.Group {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(4.8, 2.6, 3.8), MAT.wood, 0, 1.3, 0);
  const roof = mesh(new THREE.BoxGeometry(5.3, 0.24, 4.3), MAT.roof, 0, 2.72, 0);
  const bench = mesh(new THREE.BoxGeometry(1.8, 0.18, 0.7), MAT.woodLight, 0, 0.85, 1.7);
  const anvil = mesh(new THREE.BoxGeometry(0.55, 0.28, 0.28), lambert(0x6d7278), 0.7, 1.08, 1.7);
  g.add(body, roof, bench, anvil);
  const label = makeLabelSprite('TYÖKALUPAJA', 'Varusteet');
  label.position.set(0, 4.0, 0);
  g.add(label);
  return g;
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

export function makeCashPad(): THREE.Group {
  const g = new THREE.Group();
  const base = shadowless(new THREE.BoxGeometry(8.6, 0.12, 5.2), lambert(0x1f7a38), 0, 0.06, 0);
  const rim = shadowless(new THREE.BoxGeometry(8.9, 0.1, 5.5), MAT.cash, 0, 0.04, 0);
  g.add(rim, base);
  const posts: [number, number][] = [
    [-4.2, -2.4],
    [4.2, -2.4],
    [-4.2, 2.4],
    [4.2, 2.4],
  ];
  for (const [x, z] of posts) {
    g.add(mesh(new THREE.BoxGeometry(0.16, 0.42, 0.16), MAT.wood, x, 0.22, z));
  }
  const label = makeLabelSprite('Raha-alue', 'Kassa');
  label.name = 'label';
  label.position.set(0, 2.7, 0);
  g.add(label);
  return g;
}

export function makeMarketStall(): THREE.Group {
  const g = new THREE.Group();
  const postGeo = new THREE.CylinderGeometry(0.08, 0.1, 2.35, 6);
  const posts: [number, number][] = [
    [-1.7, -1.05],
    [1.7, -1.05],
    [-1.7, 1.15],
    [1.7, 1.15],
  ];
  for (const [x, z] of posts) g.add(mesh(postGeo, MAT.wood, x, 1.18, z));

  for (let i = 0; i < 10; i++) {
    const stripe = mesh(
      new THREE.BoxGeometry(0.42, 0.1, 2.85),
      i % 2 === 0 ? CANVAS_RED : CANVAS_CREAM,
      -1.89 + i * 0.42,
      2.52,
      0.08,
    );
    stripe.rotation.x = -0.22;
    g.add(stripe);
  }
  const valance = mesh(new THREE.BoxGeometry(4.15, 0.28, 0.1), CANVAS_RED, 0, 2.22, 1.42);
  g.add(valance);
  for (let i = 0; i < 8; i++) {
    g.add(mesh(new THREE.BoxGeometry(0.42, 0.18, 0.08), i % 2 === 0 ? CANVAS_CREAM : CANVAS_RED, -1.47 + i * 0.42, 2.08, 1.44));
  }

  const counter = mesh(new THREE.BoxGeometry(3.3, 0.16, 0.85), MAT.woodLight, 0, 0.92, 0.55);
  const counterFront = mesh(new THREE.BoxGeometry(3.3, 0.78, 0.12), MAT.wood, 0, 0.48, 0.96);
  const shelf = mesh(new THREE.BoxGeometry(3.1, 0.08, 0.7), MAT.wood, 0, 0.42, 0.5);
  g.add(counter, counterFront, shelf);

  const crateA = makeCrate(-1.15, 0.28, -0.55);
  const crateB = makeCrate(1.15, 0.28, -0.55);
  const crateC = makeCrate(0, 0.28, -0.85);
  g.add(crateA, crateB, crateC);

  for (let i = 0; i < 3; i++) {
    const sheaf = mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.42, 6), MAT.straw, -1.15, 0.62, -0.55 + (i - 1) * 0.12);
    sheaf.rotation.z = Math.PI / 2;
    g.add(sheaf);
  }
  g.add(mesh(new THREE.BoxGeometry(0.28, 0.32, 0.2), lambert(0xf3efe2), 1.05, 0.62, -0.55));
  g.add(mesh(new THREE.BoxGeometry(0.28, 0.32, 0.2), lambert(0xe8e0cc), 1.28, 0.62, -0.42));
  const loafA = mesh(new THREE.CapsuleGeometry(0.08, 0.22, 3, 6), lambert(0xc9843a), -0.12, 1.08, 0.55);
  loafA.rotation.z = Math.PI / 2;
  const loafB = mesh(new THREE.CapsuleGeometry(0.08, 0.22, 3, 6), lambert(0xb8732e), 0.16, 1.08, 0.55);
  loafB.rotation.z = Math.PI / 2;
  g.add(loafA, loafB);

  const signPost = mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 5), MAT.wood, 2.05, 0.75, 0.9);
  const sign = mesh(new THREE.BoxGeometry(1.15, 0.55, 0.08), MAT.woodLight, 2.05, 1.55, 0.9);
  const emblem = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 8), MAT.straw, 2.05, 1.55, 0.96);
  emblem.rotation.x = Math.PI / 2;
  g.add(signPost, sign, emblem);

  g.add(makeLantern(-1.45, 2.05, 1.05), makeLantern(1.45, 2.05, 1.05));

  const border: [number, number, number, number, number][] = [
    [0, 0.08, 2.15, 4.6, 0.16],
    [0, 0.08, -1.55, 4.6, 0.16],
    [-2.3, 0.08, 0.3, 0.16, 3.5],
    [2.3, 0.08, 0.3, 0.16, 3.5],
  ];
  for (const [x, y, z, w, d] of border) {
    g.add(mesh(new THREE.BoxGeometry(w, 0.12, d), MAT.rock, x, y, z));
  }

  const dropCrate = makeCrate(0, 0.22, 1.82);
  dropCrate.scale.set(1.35, 1.15, 1.25);
  g.add(dropCrate);
  const drop = new THREE.Group();
  drop.name = 'marketDrop';
  drop.position.set(0, 0.48, 1.82);
  g.add(drop);

  const label = makeLabelSprite('MYYNTI', 'Viljatori');
  label.position.set(0, 3.35, 0);
  g.add(label);
  return g;
}

function makeCrate(x: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.7, 0.38, 0.55), MAT.woodLight, x, y, z));
  g.add(mesh(new THREE.BoxGeometry(0.74, 0.05, 0.08), MAT.wood, x, y + 0.18, z + 0.24));
  return g;
}

function makeLantern(x: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.28, 4), MAT.wood, x, y + 0.18, z));
  g.add(mesh(new THREE.BoxGeometry(0.16, 0.2, 0.16), LANTERN, x, y, z));
  g.add(mesh(new THREE.BoxGeometry(0.18, 0.04, 0.18), MAT.wood, x, y + 0.12, z));
  return g;
}

export function makeStationCrate(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(1.7, 0.12, 1.15), MAT.woodLight, 0, 0.08, 0));
  g.add(mesh(new THREE.BoxGeometry(1.78, 0.22, 0.08), MAT.wood, 0, 0.16, 0.54));
  g.add(mesh(new THREE.BoxGeometry(1.78, 0.22, 0.08), MAT.wood, 0, 0.16, -0.54));
  const stack = new THREE.Group();
  stack.name = 'dropStack';
  stack.position.set(0, 0.18, 0);
  g.add(stack);
  return g;
}

export function makeDropItem(item: string): THREE.Object3D {
  const g = new THREE.Group();
  g.userData.owned = true;
  if (item === 'jauho') {
    g.add(mesh(new THREE.BoxGeometry(0.28, 0.22, 0.2), lambert(0xf3efe2)));
  } else if (item === 'leipa') {
    const loaf = mesh(new THREE.CapsuleGeometry(0.08, 0.2, 3, 6), lambert(0xc9843a));
    loaf.rotation.z = Math.PI / 2;
    g.add(loaf);
  } else if (item === 'oljy') {
    const crate = mesh(new THREE.BoxGeometry(0.3, 0.16, 0.22), MAT.woodLight);
    const bottle = mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.2, 6), lambert(0xe0b43a), 0, 0.16, 0);
    g.add(crate, bottle);
  } else if (item === 'tilajuoma') {
    const crate = mesh(new THREE.BoxGeometry(0.3, 0.14, 0.22), MAT.wood);
    const bottle = mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.22, 6), lambert(0xc47a28), 0, 0.16, 0);
    g.add(crate, bottle);
  } else if (item === 'mansikka') {
    const crate = mesh(new THREE.BoxGeometry(0.32, 0.12, 0.24), MAT.woodLight);
    const berryA = mesh(new THREE.SphereGeometry(0.07, 5, 4), MAT.berry, -0.06, 0.13, 0.02);
    const berryB = mesh(new THREE.SphereGeometry(0.065, 5, 4), MAT.berry, 0.06, 0.13, -0.02);
    const berryC = mesh(new THREE.SphereGeometry(0.06, 5, 4), lambert(0xff3b3b), 0, 0.16, 0.04);
    g.add(crate, berryA, berryB, berryC);
  } else if (item === 'rypsi') {
    const sack = mesh(new THREE.BoxGeometry(0.26, 0.2, 0.18), lambert(0xc6d46a));
    const bloom = mesh(new THREE.SphereGeometry(0.09, 5, 4), MAT.rape, 0, 0.16, 0);
    const bloomB = mesh(new THREE.SphereGeometry(0.06, 5, 4), lambert(0xfff08a), 0.08, 0.14, 0.04);
    g.add(sack, bloom, bloomB);
  } else if (item === 'auringonkukka') {
    const crate = mesh(new THREE.BoxGeometry(0.28, 0.12, 0.2), MAT.woodLight);
    const head = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 8), lambert(0xf2b21b), 0, 0.14, 0);
    const disk = mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 6), lambert(0x5a3214), 0, 0.15, 0);
    g.add(crate, head, disk);
  } else if (item === 'maissi') {
    const cob = mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.28, 6), lambert(0xf0d24a));
    cob.rotation.z = Math.PI / 2;
    g.add(cob);
  } else if (item === 'ohra') {
    const sheaf = mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.34, 6), lambert(0xd9c27a));
    sheaf.rotation.z = Math.PI / 2;
    const tie = mesh(new THREE.TorusGeometry(0.06, 0.012, 4, 8), MAT.wood);
    tie.rotation.y = Math.PI / 2;
    g.add(sheaf, tie);
  } else {
    const sheaf = mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.36, 6), lambert(0xe8c547));
    sheaf.rotation.z = Math.PI / 2;
    const tie = mesh(new THREE.TorusGeometry(0.065, 0.014, 4, 8), lambert(0xc4a46a));
    tie.rotation.y = Math.PI / 2;
    g.add(sheaf, tie);
  }
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.userData.owned = true;
  });
  return g;
}

export function makeCarryItem(item: string): THREE.Object3D {
  const obj = makeDropItem(item);
  obj.scale.setScalar(0.92);
  return obj;
}

export function makeStationPad(color: number): THREE.Mesh {
  return shadowless(new THREE.BoxGeometry(2.4, 0.08, 1.6), lambert(color), 0, 0.04, 0);
}

export function cropGeometry(): THREE.BufferGeometry {
  const stem = new THREE.CylinderGeometry(0.035, 0.05, 0.78, 5);
  stem.translate(0, 0.39, 0);
  const head = new THREE.SphereGeometry(0.11, 6, 5);
  head.scale(0.85, 1.85, 0.85);
  head.translate(0, 0.88, 0);
  return mergeSimple([stem, head]);
}

function mergeSimple(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = new THREE.BufferGeometry();
  const positions: number[] = [];
  const normals: number[] = [];
  for (const geo of geos) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const pos = g.getAttribute('position');
    const nor = g.getAttribute('normal');
    for (let i = 0; i < pos.count; i++) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      normals.push(nor.getX(i), nor.getY(i), nor.getZ(i));
    }
  }
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return merged;
}

export function cashGeometry(): THREE.BufferGeometry {
  return new THREE.BoxGeometry(0.52, 0.12, 0.3);
}

export function bundleGeometry(): THREE.BufferGeometry {
  return new THREE.BoxGeometry(0.28, 0.12, 0.18);
}

function addUpgradeBits(g: THREE.Group, color: number): void {
  const extra = new THREE.Group();
  extra.name = 'upgradeBits';
  extra.visible = false;
  extra.add(mesh(new THREE.CylinderGeometry(0.42, 0.48, 1.6, 8), lambert(color), 2.4, 0.8, -1.4));
  extra.add(mesh(new THREE.BoxGeometry(1.6, 0.08, 0.7), MAT.trim, 0, 3.9, 2.2));
  extra.add(mesh(new THREE.BoxGeometry(1.1, 0.42, 0.08), MAT.woodLight, 0, 3.55, 2.35));
  g.add(extra);
}

export function makeOilPress(): THREE.Group {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(6.2, 3.2, 5.0), MAT.oil, 0, 1.6, 0);
  const roof = mesh(new THREE.BoxGeometry(6.8, 0.28, 5.5), MAT.roof, 0, 3.34, 0);
  const tank = mesh(new THREE.CylinderGeometry(1.05, 1.15, 2.8, 8), lambert(0xd9c27a), -1.9, 2.6, -1.2);
  const press = mesh(new THREE.CylinderGeometry(0.7, 0.85, 1.8, 8), lambert(0x8d939c), 1.6, 1.6, 1.5);
  const pipe = mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.8, 6), lambert(0xcfd6dc), -0.2, 2.4, -1.2);
  pipe.rotation.z = Math.PI / 2;
  const door = mesh(new THREE.BoxGeometry(1.2, 1.9, 0.1), MAT.wood, 0, 0.95, 2.55);
  g.add(body, roof, tank, press, pipe, door);
  addUpgradeBits(g, 0xc4922a);
  const label = makeLabelSprite('ÖLJYNPURISTAMO', 'Kylmäpuristus');
  label.position.set(0, 4.8, 0);
  g.add(label);
  return g;
}

export function makeBrewery(): THREE.Group {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(6.6, 3.3, 5.2), MAT.brew, 0, 1.65, 0);
  const roof = mesh(new THREE.ConeGeometry(4.2, 1.5, 6), MAT.roof, 0, 4.05, 0);
  const vatL = mesh(new THREE.CylinderGeometry(0.85, 0.9, 2.2, 8), lambert(0xb07a3c), -2.0, 1.5, 1.7);
  const vatR = mesh(new THREE.CylinderGeometry(0.85, 0.9, 2.2, 8), lambert(0xb07a3c), 2.0, 1.5, 1.7);
  const door = mesh(new THREE.BoxGeometry(1.2, 2.0, 0.1), MAT.trim, 0, 1.0, 2.66);
  g.add(body, roof, vatL, vatR, door);
  addUpgradeBits(g, 0x8a4a22);
  const label = makeLabelSprite('KÄSITYÖPANIMO', 'Tilajuoma');
  label.position.set(0, 5.4, 0);
  g.add(label);
  return g;
}

export function makeFarmShop(): THREE.Group {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(7.2, 3.4, 5.4), MAT.shop, 0, 1.7, 0);
  const roof = mesh(new THREE.BoxGeometry(7.8, 0.28, 6.0), MAT.roof, 0, 3.54, 0);
  const awning = mesh(new THREE.BoxGeometry(6.4, 0.1, 1.4), CANVAS_RED, 0, 2.55, 2.9);
  awning.rotation.x = -0.2;
  const door = mesh(new THREE.BoxGeometry(1.3, 2.1, 0.1), MAT.trim, 0, 1.05, 2.76);
  const winL = mesh(new THREE.BoxGeometry(1.3, 1.0, 0.1), MAT.window, -2.2, 2.0, 2.76);
  const winR = mesh(new THREE.BoxGeometry(1.3, 1.0, 0.1), MAT.window, 2.2, 2.0, 2.76);
  const table = mesh(new THREE.BoxGeometry(1.6, 0.12, 0.8), MAT.woodLight, 2.4, 0.7, 3.3);
  g.add(body, roof, awning, door, winL, winR, table);
  addUpgradeBits(g, 0xd9a441);
  const label = makeLabelSprite('TILAKAUPPA', 'Kahvila');
  label.position.set(0, 4.9, 0);
  g.add(label);
  return g;
}

export function makeExportTerminal(): THREE.Group {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(8.4, 3.6, 5.6), MAT.exportHall, 0, 1.8, 0);
  const roof = mesh(new THREE.BoxGeometry(9.0, 0.26, 6.2), lambert(0x2c3e50), 0, 3.74, 0);
  const dock = mesh(new THREE.BoxGeometry(7.6, 0.28, 2.2), MAT.woodLight, 0, 0.2, 3.4);
  const door = mesh(new THREE.BoxGeometry(2.4, 2.4, 0.12), lambert(0x1f2a36), 0, 1.2, 2.86);
  const crane = mesh(new THREE.BoxGeometry(0.22, 3.2, 0.22), lambert(0xf0c43a), 3.4, 2.4, 2.2);
  g.add(body, roof, dock, door, crane);
  addUpgradeBits(g, 0x4d6a88);
  const label = makeLabelSprite('VIENTITERMINAALI', 'Rahti');
  label.position.set(0, 5.2, 0);
  g.add(label);
  return g;
}

export function makeFreightTruck(): THREE.Group {
  const g = makeTruck();
  g.scale.setScalar(1.18);
  return g;
}

export function makeVipTruck(): THREE.Group {
  const g = new THREE.Group();
  const gold = lambert(0xf0c43a, { emissive: 0xc4922a, emissiveIntensity: 0.28 });
  const cream = lambert(0xfff1c2, { emissive: 0xf0c43a, emissiveIntensity: 0.12 });
  const cab = mesh(new THREE.BoxGeometry(1.7, 1.15, 1.2), gold, 0, 1.15, 1.35);
  const box = mesh(new THREE.BoxGeometry(1.85, 1.35, 2.8), cream, 0, 1.25, -0.55);
  const stripe = mesh(new THREE.BoxGeometry(1.9, 0.16, 2.82), gold, 0, 1.55, -0.55);
  const cargo = new THREE.Group();
  cargo.name = 'cargo';
  cargo.position.set(0, 1.15, -0.4);
  for (const [x, z] of [
    [-0.85, 1.25],
    [0.85, 1.25],
    [-0.85, -0.2],
    [0.85, -0.2],
    [-0.85, -1.35],
    [0.85, -1.35],
  ] as [number, number][]) {
    const w = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 8), MAT.tire, x, 0.34, z);
    w.rotation.z = Math.PI / 2;
    w.name = 'wheel';
    g.add(w);
  }
  g.add(cab, box, stripe, cargo);
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.userData.owned = o.material !== MAT.tire;
  });
  return g;
}

export function makeMysteryCrate(): THREE.Group {
  const g = new THREE.Group();
  const wood = lambert(0xb07a3c, { emissive: 0xf0c43a, emissiveIntensity: 0.22 });
  const lid = mesh(new THREE.BoxGeometry(0.92, 0.16, 0.72), lambert(0xd9a441, { emissive: 0xf0c43a, emissiveIntensity: 0.35 }), 0, 0.62, 0);
  const body = mesh(new THREE.BoxGeometry(0.86, 0.52, 0.66), wood, 0, 0.3, 0);
  const band = mesh(new THREE.BoxGeometry(0.9, 0.08, 0.7), lambert(0xf0c43a), 0, 0.34, 0);
  g.add(body, lid, band);
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.userData.owned = true;
  });
  return g;
}

export function makeHauler(): THREE.Group {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(1.45, 0.7, 2.4), lambert(0x3d6ea8), 0, 0.8, 0);
  const cab = mesh(new THREE.BoxGeometry(1.3, 0.7, 0.85), lambert(0x2c3e50), 0, 1.3, 0.7);
  const bed = mesh(new THREE.BoxGeometry(1.3, 0.16, 1.15), MAT.woodLight, 0, 0.95, -0.55);
  for (const [x, z] of [
    [-0.7, 0.75],
    [0.7, 0.75],
    [-0.7, -0.8],
    [0.7, -0.8],
  ] as [number, number][]) {
    const w = mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.2, 8), MAT.tire, x, 0.26, z);
    w.rotation.z = Math.PI / 2;
    w.name = 'wheel';
    g.add(w);
  }
  g.add(body, cab, bed);
  return g;
}

export function makeSeeder(): THREE.Group {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(1.6, 0.55, 1.8), lambert(0x3d7a32), 0, 0.7, 0);
  const hopper = mesh(new THREE.BoxGeometry(1.2, 0.7, 0.8), lambert(0xc4a46a), 0, 1.2, -0.2);
  const bar = mesh(new THREE.BoxGeometry(2.4, 0.12, 0.28), MAT.wood, 0, 0.38, 1.05);
  for (const [x, z] of [
    [-0.75, 0.55],
    [0.75, 0.55],
    [-0.75, -0.6],
    [0.75, -0.6],
  ] as [number, number][]) {
    const w = mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 8), MAT.tire, x, 0.28, z);
    w.rotation.z = Math.PI / 2;
    w.name = 'wheel';
    g.add(w);
  }
  g.add(body, hopper, bar);
  return g;
}

export function setBuildingLevelVisual(rig: THREE.Group, level: number): void {
  const bits = rig.getObjectByName('upgradeBits');
  if (bits) bits.visible = level >= 3;
}
