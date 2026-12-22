import { UPGRADE_INFO, upgradeCost } from './config';
import type { HudSnapshot, UpgradeId, Upgrades } from './types';

export class GameUI {
  readonly coinsEl = document.getElementById('hud-coins')!;
  readonly carryEl = document.getElementById('hud-carry')!;
  readonly levelEl = document.getElementById('hud-level')!;
  readonly muteBtn = document.getElementById('btn-mute')!;
  readonly hintEl = document.getElementById('hint')!;
  readonly upgradeList = document.getElementById('upgrade-list')!;
  readonly offlineText = document.getElementById('offline-text')!;
  modalOpen = false;

  constructor() {
    document.querySelectorAll<HTMLElement>('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => this.close(btn.dataset.close!));
    });
  }

  updateHud(hud: HudSnapshot): void {
    this.coinsEl.textContent = String(Math.floor(Number.isFinite(hud.coins) ? hud.coins : 0));
    this.carryEl.textContent = `${hud.carry}/${hud.capacity}`;
    this.levelEl.textContent = `Taso ${hud.level}`;
    this.muteBtn.textContent = hud.muted ? 'Pois' : 'Ääni';
  }

  hideHint(): void {
    this.hintEl.classList.add('hidden');
  }

  open(id: string): void {
    const el = document.getElementById(id);
    if (!el) return;
    el.hidden = false;
    this.modalOpen = true;
  }

  close(id: string): void {
    const el = document.getElementById(id);
    if (!el) return;
    el.hidden = true;
    this.modalOpen = Boolean(document.querySelector('.modal:not([hidden])'));
  }

  renderUpgrades(upgrades: Upgrades, coins: number, onBuy: (id: UpgradeId) => void): void {
    const ids: UpgradeId[] = ['capacity', 'speed', 'harvest', 'workerSpeed'];
    this.upgradeList.innerHTML = '';
    for (const id of ids) {
      const info = UPGRADE_INFO[id];
      const level = upgrades[id];
      const maxed = level >= info.max;
      const cost = upgradeCost(id, level);
      const row = document.createElement('div');
      row.className = 'upgrade-row';
      row.innerHTML = `<div><strong>${info.name}</strong><span>Taso ${level}/${info.max} ·${info.blurb}</span></div>`;
      const btn = document.createElement('button');
      btn.className = 'buy-btn';
      btn.type = 'button';
      btn.textContent = maxed ? 'Max' : `${cost} €`;
      btn.disabled = maxed || coins < cost;
      btn.addEventListener('click', () => onBuy(id));
      row.appendChild(btn);
      this.upgradeList.appendChild(row);
    }
  }

  showOffline(seconds: number, coins: number): void {
    const mins = Math.max(1, Math.round(seconds / 60));
    this.offlineText.textContent = `Olit poissa noin ${mins} min. Tila tuotti ${coins} € poissaolosi aikana.`;
    this.open('modal-offline');
  }
}
