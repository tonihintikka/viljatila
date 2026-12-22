export interface MoveInput {
  x: number;
  y: number;
}

export class InputController {
  move: MoveInput = { x: 0, y: 0 };
  active = false;
  origin = { x: 0, y: 0 };
  knob = { x: 0, y: 0 };
  enabled = true;

  private keys = new Set<string>();
  private pointerId: number | null = null;
  private lastTapAt = 0;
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
    this.pointerId = null;
    this.active = false;
    this.move = { x: 0, y: 0 };
    this.knob = { x: 0, y: 0 };
    this.joystick.hidden = true;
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
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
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
      if (e.touches.length > 1) {
        e.preventDefault();
        this.cancel();
      }
    };
    document.addEventListener('touchstart', blockPinch, opts);
    document.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches.length > 1) {
          e.preventDefault();
          this.cancel();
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
    this.pointerId = e.pointerId;
    this.canvas.setPointerCapture(e.pointerId);
    this.active = true;
    this.origin = { x: e.clientX, y: e.clientY };
    this.knob = { x: 0, y: 0 };
    this.joystick.hidden = false;
    this.joystick.style.left = `${e.clientX}px`;
    this.joystick.style.top = `${e.clientY}px`;
    this.placeKnob();
    this.move = { x: 0, y: 0 };
  }

  private onMove(e: PointerEvent): void {
    if (!this.enabled || this.pointerId !== e.pointerId) return;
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
    if (this.pointerId !== e.pointerId) return;
    this.pointerId = null;
    this.active = false;
    this.move = { x: 0, y: 0 };
    this.knob = { x: 0, y: 0 };
    this.joystick.hidden = true;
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
