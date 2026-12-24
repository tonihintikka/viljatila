import * as THREE from 'three';
import { wx, wz } from '../config';

interface Motion {
  x: number;
  z: number;
  speed: number;
  stride: number;
  phase: number;
}

const SNAP_DISTANCE = 6;

export function damp(current: number, target: number, rate: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}

export function dampAngle(current: number, target: number, rate: number, dt: number): number {
  const delta = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + delta * (1 - Math.exp(-rate * dt));
}

export function growIn(obj: THREE.Object3D, dt: number, seconds = 0.3): number {
  const u = Math.min(1, ((obj.userData.grow as number | undefined) ?? 0) + dt / seconds);
  obj.userData.grow = u;
  const back = u - 1;
  return Math.max(0.01, 1 + 2.2 * back * back * back + 1.2 * back * back);
}

export function glide(rig: THREE.Object3D, x: number, y: number, yaw: number, dt: number, follow = 20): Motion {
  const tx = wx(x);
  const tz = wz(y);
  let motion = rig.userData.motion as Motion | undefined;
  if (!motion) {
    motion = { x: tx, z: tz, speed: 0, stride: 0, phase: 0 };
    rig.userData.motion = motion;
    rig.position.set(tx, 0, tz);
    rig.rotation.y = yaw;
  }
  const moved = Math.hypot(tx - motion.x, tz - motion.z);
  motion.x = tx;
  motion.z = tz;
  if (dt <= 0) return motion;
  const jumped = moved > SNAP_DISTANCE;
  motion.speed = damp(motion.speed, jumped ? 0 : moved / dt, 14, dt);
  const snap = jumped || follow <= 0;
  rig.position.x = snap ? tx : damp(rig.position.x, tx, follow, dt);
  rig.position.z = snap ? tz : damp(rig.position.z, tz, follow, dt);
  rig.rotation.y = dampAngle(rig.rotation.y, yaw, 12, dt);
  return motion;
}

export function walk(rig: THREE.Object3D, motion: Motion, dt: number, armSwing = 0.8): number {
  motion.stride = damp(motion.stride, Math.min(1, motion.speed / 2.5), 10, dt);
  motion.phase += dt * 10 * THREE.MathUtils.clamp(motion.speed / 6, 0.6, 1.6);
  const swing = Math.sin(motion.phase) * 0.55 * motion.stride;
  rig.position.y = Math.abs(Math.sin(motion.phase)) * 0.06 * motion.stride;
  setPitch(rig, 'leftLeg', swing);
  setPitch(rig, 'rightLeg', -swing);
  setPitch(rig, 'leftArm', -swing * armSwing);
  setPitch(rig, 'rightArm', swing * armSwing);
  blink(rig, dt);
  return swing;
}

function blink(rig: THREE.Object3D, dt: number): void {
  const eyes = rig.getObjectByName('eyes');
  if (!eyes) return;
  const wait = ((eyes.userData.wait as number | undefined) ?? 1 + Math.random() * 3) - dt;
  eyes.userData.wait = wait < -0.12 ? 2 + Math.random() * 3 : wait;
  eyes.scale.y = wait < 0 ? 0.12 : 1;
}

export function rollWheels(rig: THREE.Object3D, motion: Motion, dt: number): void {
  const turn = (motion.speed * dt) / 0.36;
  rig.traverse((o) => {
    if (o.name === 'wheel') o.rotateY(turn);
  });
}

function setPitch(rig: THREE.Object3D, name: string, angle: number): void {
  const part = rig.getObjectByName(name);
  if (part) part.rotation.x = angle;
}
