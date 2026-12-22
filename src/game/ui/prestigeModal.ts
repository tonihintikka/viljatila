import type { GameState } from '../state';
import { bookBonusLabel } from '../systems/achievements';
import {
  chainMultiplier,
  PRESTIGE_STAR_NEED,
  estateName,
  estateStars,
  nextEstateName,
  prestigeReady,
} from '../systems/prestige';

export class PrestigeModalUi {
  private modal: HTMLElement;
  private estateEl: HTMLElement;
  private starsEl: HTMLElement;
  private keepEl: HTMLElement;
  private resetEl: HTMLElement;
  private startBtn: HTMLButtonElement;
  private confirmEl: HTMLElement;
  private lockedEl: HTMLElement;

  constructor() {
    this.modal = document.getElementById('modal-prestige')!;
    this.estateEl = document.getElementById('prestige-estate')!;
    this.starsEl = document.getElementById('prestige-stars')!;
    this.keepEl = document.getElementById('prestige-keep')!;
    this.resetEl = document.getElementById('prestige-reset')!;
    this.startBtn = document.getElementById('btn-prestige-start') as HTMLButtonElement;
    this.confirmEl = document.getElementById('prestige-confirm')!;
    this.lockedEl = document.getElementById('prestige-locked')!;
  }

  bind(onConfirm: () => void): void {
    document.getElementById('btn-prestige-no')!.addEventListener('click', () => {
      this.confirmEl.hidden = true;
    });
    document.getElementById('btn-prestige-yes')!.addEventListener('click', onConfirm);
    this.startBtn.addEventListener('click', () => {
      this.confirmEl.hidden = false;
    });
  }

  render(state: GameState): void {
    const ready = prestigeReady(state);
    const chain = state.prestige.chain;
    const nextMul = chainMultiplier(chain + 1);
    this.estateEl.textContent = `${estateName(chain)} · ketju ${chain + 1} · kerroin ×${chainMultiplier(chain)}`;
    this.starsEl.textContent = `Tila-tähdet: ${Math.floor(state.stars)} · tällä tilalla ansaittu ${estateStars(state)}/${PRESTIGE_STAR_NEED}`;
    this.keepEl.textContent =
      `Säilyy: Tilan saavutuskirja ja ${bookBonusLabel(state)}, Tila-tähdet sekä pysyvä tilaketjukerroin ×${nextMul} seuraavalla tilalla.`;
    this.resetEl.textContent =
      `Aloitetaan alusta: perusraha, tontit, rakennukset ja työntekijät. Uusi tila on ${nextEstateName(chain)}, ja kasvu on selvästi vauhdikkaampaa.`;
    this.lockedEl.hidden = ready;
    this.lockedEl.textContent = ready
      ? ''
      : 'Uusi tila aukeaa, kun ansaitset tällä tilalla 6 uutta Tila-tähteä tai avaat keskeiset rakennukset ja vientiterminaali.';
    this.startBtn.hidden = !ready;
    this.startBtn.disabled = !ready;
    this.confirmEl.hidden = true;
    this.modal.hidden = false;
  }
}
