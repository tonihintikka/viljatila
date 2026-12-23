export interface MoveInput {
  x: number;
  y: number;
}

export const ZOOM_MIN = 0.8;
export const ZOOM_MAX = 2.2;
const ZOOM_DEFAULT = 1.4;
const PINCH_SLOP = 10;
const ZOOM_KEY = 'viljatila-zoom';

function clampZoom(value: number): number {
  return Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, value));
}

function loadZoom(): number {
  const saved = Number(localStorage.getItem(ZOOM_KEY));
  return saved > 0 ? clampZoom(saved) : ZOOM_DEFAULT;
}

export class InputController {
  move: MoveInput = { x: 0, y: 0 };
  active = false;
  origin = { x: 0, y: 0 };
  knob = { x: 0, y: 0 };
  enabled = true;
  zoom = loadZoom();

  private keys = new Set<string>();
  private pointerId: number | null = null;
  private lastTapAt = 0;
  private pointers = new Map<number, { x: number; y: number }>();
  private pinching = false;
  private pinchDist = 0;
  private pinchZoom = 1;
  private readonly canvas: HTMLCanvasElement;
  private readonly joystick: HTMLElement;
  private readonly knobEl: HTMLElement;
  private readonly maxRadius = 46;

  constructor(canvas: HTMLCanvasElement, joystick: HTMLElement) {
    this.canvas = canvas;
    this.joystick = joystick;
    this.knobEl = joystick.querySelector('.joy-knob') as HTMLElement;
    this.bind();
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (!on) this.cancel();
  }

  cancel(): void {
    this.pointers.clear();
    this.endPinch();
    this.releaseStick();
  }

  private releaseStick(): void {
    this.pointerId = null;
    this.active = false;
    this.move = { x: 0, y: 0 };
    this.knob = { x: 0, y: 0 };
    this.joystick.hidden = true;
  }

  setZoom(value: number): void {
    this.zoom = clampZoom(value);
  }

  private saveZoom(): void {
    localStorage.setItem(ZOOM_KEY, this.zoom.toFixed(2));
  }

  updateFromKeys(): void {
    if (!this.enabled) {
      this.move = { x: 0, y: 0 };
      return;
    }
    if (this.pointerId !== null) return;
    let x = 0;
    let y = 0;
    if (this.keys.has('arrowleft') || this.keys.has('a')) x -= 1;
    if (this.keys.has('arrowright') || this.keys.has('d')) x += 1;
    if (this.keys.has('arrowup') || this.keys.has('w')) y -= 1;
    if (this.keys.has('arrowdown') || this.keys.has('s')) y += 1;
    const len = Math.hypot(x, y);
    this.move = len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
  }

  private bind(): void {
    this.bindZoomLock();
    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        if (!this.enabled) return;
        this.setZoom(this.zoom * Math.exp(e.deltaY * 0.0012));
        this.saveZoom();
      },
      { passive: false },
    );

    this.canvas.addEventListener('pointerdown', (e) => this.onDown(e));
    window.addEventListener('pointermove', (e) => this.onMove(e));
    window.addEventListener('pointerup', (e) => this.onUp(e));
    window.addEventListener('pointercancel', (e) => this.onUp(e));

    window.addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', ' '].includes(k)) {
        e.preventDefault();
      }
      if (k === '+' || k === '-') {
        this.setZoom(this.zoom * (k === '-' ? 1.15 : 1 / 1.15));
        this.saveZoom();
      }
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.cancel();
    });
  }

  private bindZoomLock(): void {
    const opts: AddEventListenerOptions = { passive: false, capture: true };
    const prevent = (e: Event) => {
      e.preventDefault();
    };
    document.addEventListener('gesturestart', prevent, opts);
    document.addEventListener('gesturechange', prevent, opts);
    document.addEventListener('gestureend', prevent, opts);

    const blockPinch = (e: TouchEvent) => {
      if (e.touches.length > 1 && !isInteractiveTarget(e.target)) e.preventDefault();
    };
    document.addEventListener('touchstart', blockPinch, opts);
    document.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches.length > 1) {
          e.preventDefault();
          return;
        }
        if (isUiTarget(e.target)) return;
        e.preventDefault();
      },
      opts,
    );
    document.addEventListener(
      'touchend',
      (e) => {
        const now = Date.now();
        if (isTextInput(e.target)) {
          this.lastTapAt = now;
          return;
        }
        if (now - this.lastTapAt > 0 && now - this.lastTapAt < 300 && !isInteractiveTarget(e.target)) {
          e.preventDefault();
        }
        this.lastTapAt = now;
      },
      opts,
    );
  }

  private onDown(e: PointerEvent): void {
    if (!this.enabled) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.canvas.setPointerCapture(e.pointerId);
    if (this.pointers.size === 1) {
      this.grabStick(e.pointerId, e.clientX, e.clientY);
      return;
    }
    this.releaseStick();
    this.beginPinch();
  }

  private grabStick(id: number, x: number, y: number): void {
    this.pointerId = id;
    this.active = true;
    this.origin = { x, y };
    this.knob = { x: 0, y: 0 };
    this.joystick.hidden = false;
    this.joystick.style.left = `${x}px`;
    this.joystick.style.top = `${y}px`;
    this.placeKnob();
    this.move = { x: 0, y: 0 };
  }

  private beginPinch(): void {
    this.pinching = false;
    this.pinchDist = this.pointerDistance();
    this.pinchZoom = this.zoom;
  }

  private updatePinch(): void {
    const dist = this.pointerDistance();
    if (!this.pinching) {
      if (Math.abs(dist - this.pinchDist) < PINCH_SLOP) return;
      this.pinching = true;
      this.pinchDist = dist;
    }
    this.setZoom((this.pinchZoom * this.pinchDist) / dist);
  }

  private endPinch(): void {
    if (this.pinching) this.saveZoom();
    this.pinching = false;
  }

  private pointerDistance(): number {
    const [a, b] = [...this.pointers.values()];
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
  }

  private onMove(e: PointerEvent): void {
    const pointer = this.pointers.get(e.pointerId);
    if (!this.enabled || !pointer) return;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    if (this.pointers.size > 1) {
      this.updatePinch();
      return;
    }
    if (this.pointerId !== e.pointerId) return;
    const dx = e.clientX - this.origin.x;
    const dy = e.clientY - this.origin.y;
    const len = Math.hypot(dx, dy);
    const clamped = Math.min(this.maxRadius, len);
    const nx = len > 0 ? dx / len : 0;
    const ny = len > 0 ? dy / len : 0;
    this.knob = { x: nx * clamped, y: ny * clamped };
    const mag = Math.min(1, len / this.maxRadius);
    this.move = { x: nx * mag, y: ny * mag };
    this.placeKnob();
  }

  private onUp(e: PointerEvent): void {
    if (!this.pointers.delete(e.pointerId)) return;
    if (this.pointers.size === 0) {
      this.releaseStick();
      return;
    }
    this.endPinch();
    if (this.pointers.size > 1) {
      this.beginPinch();
      return;
    }
    const [[id, at]] = this.pointers;
    this.grabStick(id, at.x, at.y);
  }

  private placeKnob(): void {
    this.knobEl.style.transform = `translate(${this.knob.x}px, ${this.knob.y}px)`;
  }
}

export function isUiTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    Boolean(
      target.closest(
        'button, .modal, .modal-card, .sheet-body, .sheet-head, #thumb-bar, #hud, #btn-farm-menu, a, input',
      ),
    )
  );
}

function isTextInput(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && Boolean(target.closest('button, a, input, textarea, select, label, [role="button"]'));
}
