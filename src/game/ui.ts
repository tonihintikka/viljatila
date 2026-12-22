import { UPGRADE_INFO, backpackNameFor, nextBackpackName, nextToolName, toolNameFor, upgradeCost } from './config';
import type { HudSnapshot, UpgradeId, Upgrades } from './types';

export class GameUI {
  readonly coinsEl = document.getElementById('hud-coins')!;
  readonly carriedEl = document.getElementById('hud-carried')!;
  readonly carryEl = document.getElementById('hud-carry')!;
  readonly levelEl = document.getElementById('hud-level')!;
  readonly muteBtn = document.getElementById('btn-mute')!;
  readonly hintEl = document.getElementById('hint')!;
  readonly upgradeList = document.getElementById('upgrade-list')!;
  readonly offlineText = document.getElementById('offline-text')!;
  readonly rushEl = document.getElementById('rush-banner')!;
  readonly rushText = document.getElementById('rush-text')!;
  readonly rushFill = document.getElementById('rush-fill')!;
  modalOpen = false;

  constructor() {
    document.querySelectorAll<HTMLElement>('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => this.close(btn.dataset.close!));
    });
  }

  updateHud(hud: HudSnapshot): void {
    this.coinsEl.textContent = String(Math.floor(Number.isFinite(hud.coins) ? hud.coins : 0));
    const carried = Math.floor(Number.isFinite(hud.carriedCash) ? hud.carriedCash : 0);
    this.carriedEl.textContent = String(carried);
    this.carriedEl.parentElement?.classList.toggle('hot', carried > 0);
    this.carryEl.textContent = `${hud.carry}/${hud.capacity}`;
    this.levelEl.textContent = `Taso ${hud.level}`;
    this.muteBtn.textContent = hud.muted ? 'Pois' : 'Ääni';
    this.rushEl.hidden = !hud.rushActive;
    if (hud.rushActive) {
      this.rushText.textContent = hud.rushLabel;
      this.rushFill.style.width = `${Math.round(Math.max(0, Math.min(1, hud.rushProgress)) * 100)}%`;
    }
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
    const ids: UpgradeId[] = ['harvest', 'capacity', 'speed', 'workerSpeed'];
    this.upgradeList.innerHTML = '';
    for (const id of ids) {
      const info = UPGRADE_INFO[id];
      const level = upgrades[id];
      const maxed = level >= info.max;
      const cost = upgradeCost(id, level);
      const row = document.createElement('div');
      row.className = 'upgrade-row';
      const detail =
        id === 'harvest'
          ? `Taso ${level}/${info.max} · ${toolNameFor(level)}${maxed ? '' : ` → ${nextToolName(level)}`}`
          : id === 'capacity'
            ? `Taso ${level}/${info.max} · ${backpackNameFor(level)}${maxed ? '' : ` → ${nextBackpackName(level)}`}`
            : `Taso ${level}/${info.max} ·${info.blurb}`;
      row.innerHTML = `<div><strong>${info.name}</strong><span>${detail}</span></div>`;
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
    this.offlineText.textContent = `Olit poissa noin ${mins} min. Tila tuotti ${coins} € kassalle. Hae rahat Raha-alueelta.`;
    this.open('modal-offline');
  }
}
