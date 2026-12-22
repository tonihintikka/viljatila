export interface ReturnSummary {
  seconds: number;
  earned: number;
  cashPile: number;
}

export class ReturnCard {
  private root: HTMLElement;
  private timeEl: HTMLElement;
  private bodyEl: HTMLElement;
  private collectBtn: HTMLButtonElement;
  private onCollect: (() => void) | null = null;
  visible = false;

  constructor() {
    this.root = document.getElementById('modal-return')!;
    this.timeEl = document.getElementById('return-time')!;
    this.bodyEl = document.getElementById('return-body')!;
    this.collectBtn = document.getElementById('btn-return-collect') as HTMLButtonElement;
    this.collectBtn.addEventListener('click', () => this.collect());
  }

  show(summary: ReturnSummary, onCollect: () => void): void {
    this.onCollect = onCollect;
    const mins = Math.max(5, Math.round(summary.seconds / 60));
    this.timeEl.textContent = `Olit poissa noin ${mins} min.`;
    this.bodyEl.textContent =
      `Tila tuotti ${Math.floor(summary.earned)} €. Rahat odottavat Raha-alueella setelipinona, ` +
      `yhteensä ${Math.floor(summary.cashPile)} €. Käy hakemassa ne itse.`;
    this.root.hidden = false;
    this.visible = true;
  }

  hide(): void {
    this.root.hidden = true;
    this.visible = false;
    this.onCollect = null;
  }

  private collect(): void {
    const cb = this.onCollect;
    this.hide();
    cb?.();
  }
}

export function shouldShowReturnCard(secondsAway: number, earned: number, tutorialDone: boolean): boolean {
  return tutorialDone && secondsAway > 300 && earned > 0;
}
