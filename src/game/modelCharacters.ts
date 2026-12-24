import * as THREE from 'three';
import { bake, stamp } from './modelBake';
import { MAT, ball, box, cylinder, lambert, mesh, shadowless } from './modelKit';
import { makeBackpack, makeHarvestTool, makeOrbitTools } from './modelTools';

interface Look {
  shirt: number;
  pants: number;
  hair: number;
  sleeves?: number;
}

const INK = lambert(0x3a2a24);
const BLUSH = lambert(0xff9f8c);
export const HEAD_Y = 1.27;

function limb(name: string, r: number, len: number, mat: THREE.Material, x: number, y: number, tip: THREE.Object3D): THREE.Mesh {
  const geo = new THREE.CapsuleGeometry(r, len, 3, 8);
  geo.translate(0, -len / 2, 0);
  const part = mesh(geo, mat, x, y, 0);
  part.name = name;
  tip.position.y = -len - r * 0.3;
  part.add(tip);
  return part;
}

function makeBody({ shirt, pants, hair, sleeves = shirt }: Look): THREE.Group {
  const g = new THREE.Group();
  for (const side of [-1, 1]) {
    const boot = mesh(box(0.2, 0.15, 0.32), INK);
    boot.position.z = 0.05;
    g.add(limb(side < 0 ? 'leftLeg' : 'rightLeg', 0.1, 0.24, lambert(pants), side * 0.13, 0.44, boot));
    g.add(limb(side < 0 ? 'leftArm' : 'rightArm', 0.08, 0.28, lambert(sleeves), side * 0.33, 0.92, mesh(ball(0.095), MAT.skin)));
  }
  const torso = mesh(new THREE.CapsuleGeometry(0.27, 0.28, 4, 14), lambert(shirt), 0, 0.7, 0);
  torso.name = 'torso';
  torso.scale.z = 0.88;
  const hips = mesh(cylinder(0.27, 0.22, 0.2), lambert(pants), 0, 0.52, 0);
  hips.scale.z = 0.9;
  g.add(torso, hips);

  const head = mesh(ball(0.34), MAT.skin, 0, HEAD_Y, 0);
  head.scale.set(1, 0.95, 0.96);
  g.add(head);
  const mop = mesh(new THREE.SphereGeometry(0.36, 14, 7, 0, Math.PI * 2, 0, Math.PI * 0.52), lambert(hair), 0, HEAD_Y + 0.02, -0.03);
  mop.rotation.x = -0.35;
  g.add(mop);

  const eyes = new THREE.Group();
  eyes.name = 'eyes';
  eyes.position.set(0, HEAD_Y + 0.01, 0.3);
  for (const side of [-1, 1]) {
    const eye = shadowless(ball(0.055), INK, side * 0.12, 0, 0);
    eye.scale.set(0.85, 1.25, 0.6);
    const glint = shadowless(ball(0.018), MAT.trim, side * 0.12 + 0.018, 0.03, 0.032);
    eyes.add(eye, glint);
    const cheek = shadowless(ball(0.055), BLUSH, side * 0.2, HEAD_Y - 0.09, 0.255);
    cheek.scale.set(1, 0.65, 0.4);
    g.add(cheek);
  }
  const smile = shadowless(new THREE.TorusGeometry(0.065, 0.014, 4, 7, Math.PI), INK, 0, HEAD_Y - 0.09, 0.315);
  smile.rotation.z = Math.PI;
  g.add(eyes, smile, shadowless(ball(0.04), MAT.skin, 0, HEAD_Y - 0.045, 0.33));
  return g;
}

// Hats sit back on the head, because the camera looks down and would otherwise only see brims.
function addHat(g: THREE.Group, parts: THREE.Object3D[], tilt: number): void {
  const hat = new THREE.Group();
  hat.position.set(0, HEAD_Y + 0.04, -0.03);
  hat.rotation.x = -tilt;
  hat.add(...parts);
  g.add(hat);
}

function addStrawHat(g: THREE.Group, color: number, band: number): void {
  addHat(
    g,
    [
      mesh(cylinder(0.43, 0.47, 0.05), lambert(color), 0, 0.2, 0),
      mesh(new THREE.SphereGeometry(0.31, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), lambert(color), 0, 0.2, 0),
      shadowless(cylinder(0.315, 0.325, 0.08), lambert(band), 0, 0.25, 0),
    ],
    0.42,
  );
}

function addCap(g: THREE.Group, color: number): void {
  const peak = mesh(cylinder(0.22, 0.22, 0.05), lambert(color), 0, 0.15, 0.3);
  peak.scale.z = 0.7;
  addHat(g, [mesh(new THREE.SphereGeometry(0.375, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.42), lambert(color), 0, 0, 0), peak], 0.36);
}

function addDungarees(g: THREE.Group, color: number): void {
  g.add(mesh(box(0.34, 0.3, 0.1), lambert(color), 0, 0.72, 0.22));
  for (const x of [-0.13, 0.13]) {
    g.add(shadowless(box(0.07, 0.32, 0.06), lambert(color), x, 0.92, 0.2));
    g.add(shadowless(ball(0.035), MAT.straw, x, 0.82, 0.28));
  }
}

type Kind = 'johtaja' | 'renki' | 'kuljettaja' | 'mekaanikko' | 'myyja' | 'kassalahetti';

const LOOKS: Record<Kind, Look> = {
  johtaja: { shirt: 0xf2694f, pants: 0x3f7fc8, hair: 0x7a4a2a },
  renki: { shirt: 0xf5e6c4, pants: 0x4f9d4a, hair: 0xb87840 },
  kuljettaja: { shirt: 0xf08c3a, pants: 0x5a5f78, hair: 0x4a3226 },
  mekaanikko: { shirt: 0x7f95a8, pants: 0x5b6c7c, hair: 0x2f2a2a },
  myyja: { shirt: 0xffffff, pants: 0xd9513f, hair: 0xe0b060 },
  kassalahetti: { shirt: 0x3d78b0, pants: 0x274a6c, hair: 0x5a3a26 },
};

export function makeCharacter(kind: Kind, toolLevel = 0): THREE.Group {
  return kind === 'johtaja' ? bake(buildCharacter(kind, toolLevel)) : stamp(kind, () => buildCharacter(kind, 0));
}

function buildCharacter(kind: Kind, toolLevel: number): THREE.Group {
  const g = makeBody(LOOKS[kind]);
  if (kind === 'johtaja') addStrawHat(g, 0xffd25a, 0xd9513f);
  else if (kind === 'renki') addStrawHat(g, 0xe6cd94, 0x4f9d4a);
  else if (kind === 'myyja') addCap(g, 0xffffff);
  else addCap(g, kind === 'kuljettaja' ? 0xf08c3a : kind === 'mekaanikko' ? 0xf2b92e : 0x274a6c);
  if (kind === 'johtaja' || kind === 'renki' || kind === 'myyja') addDungarees(g, LOOKS[kind].pants);

  const backpack = kind === 'kassalahetti' ? new THREE.Group() : kind === 'johtaja' ? makeBackpack(0) : makeBackpack(1);
  backpack.name = 'backpack';
  const stack = new THREE.Group();
  stack.name = 'stack';
  stack.position.set(0, 1.08, -0.56);
  const cashStack = new THREE.Group();
  cashStack.name = 'cashStack';
  cashStack.position.set(0.5, 1.02, -0.18);
  const satchel = kind === 'kassalahetti' ? mesh(box(0.34, 0.26, 0.16), lambert(0x9c6a3e), 0.36, 0.56, 0.08) : new THREE.Group();
  satchel.name = 'satchel';

  const harvestKind = kind === 'johtaja' || kind === 'renki';
  const tool = harvestKind ? makeHarvestTool(kind === 'johtaja' ? toolLevel : 0) : new THREE.Group();
  tool.name = 'tool';
  if (!harvestKind) tool.position.set(0.38, 0.7, 0.08);
  const orbit = kind === 'johtaja' ? makeOrbitTools(toolLevel) : new THREE.Group();
  orbit.name = 'orbitTools';

  g.add(backpack, stack, cashStack, satchel, tool, orbit);
  g.userData.kind = kind;
  g.scale.setScalar(kind === 'johtaja' ? 1.28 : 1.12);
  return g;
}

export function makeForeman(): THREE.Group {
  const g = makeBody({ shirt: 0x4a78b8, pants: 0x3f4a5c, hair: 0x9a9a9a });
  const vest = mesh(new THREE.CapsuleGeometry(0.29, 0.18, 4, 14), lambert(0xffc83a), 0, 0.74, 0);
  vest.scale.z = 0.9;
  g.add(vest, mesh(box(0.5, 0.07, 0.1), MAT.trim, 0, 0.74, 0.22));
  addCap(g, 0xffc83a);
  const clipboard = mesh(box(0.26, 0.34, 0.04), MAT.trim, 0.42, 0.62, 0.16);
  g.add(clipboard, mesh(box(0.12, 0.06, 0.06), MAT.wood, 0.42, 0.79, 0.17));
  g.userData.kind = 'tyonjohtaja';
  return bake(g);
}

const CUSTOMER_OUTFITS = [0xef7a6a, 0x5b8fe0, 0xf2b84a, 0x9b7ad0, 0x4fb8a4, 0xf09050, 0xffd24a];
const HAIR = [0x5a3a26, 0xe0b060, 0x2f2a2a, 0xb8603a];

export function makeCustomer(outfit: number): THREE.Group {
  return stamp(`customer-${outfit % 84}`, () => buildCustomer(outfit % 84));
}

function buildCustomer(outfit: number): THREE.Group {
  const look = outfit % CUSTOMER_OUTFITS.length;
  const g = makeBody({ shirt: CUSTOMER_OUTFITS[look], pants: look % 2 ? 0x4a5878 : 0x7a6250, hair: HAIR[outfit % HAIR.length] });
  if (outfit % 3 === 0) g.add(mesh(ball(0.15), lambert(HAIR[outfit % HAIR.length]), 0, HEAD_Y + 0.34, -0.12));
  const bag = mesh(box(0.28, 0.32, 0.18), MAT.woodLight, 0.36, 0.42, 0.1);
  bag.name = 'bag';
  bag.visible = false;
  g.add(bag);
  return g;
}
