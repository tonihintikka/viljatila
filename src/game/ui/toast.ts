export class GameToast {
  private el: HTMLElement;
  private hideAt = 0;
  private timer = 0;

  constructor() {
    this.el = document.getElementById('game-toast')!;
  }

  show(text: string, ms = 2400): void {
    this.el.textContent = text;
    this.el.hidden = false;
    this.el.classList.add('show');
    this.hideAt = performance.now() + ms;
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.hide(), ms);
  }

  hide(): void {
    this.el.classList.remove('show');
    this.el.hidden = true;
  }

  get visible(): boolean {
    return !this.el.hidden && performance.now() < this.hideAt;
  }
}
