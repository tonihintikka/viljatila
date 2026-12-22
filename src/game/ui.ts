import {
  LICENSE_INFO,
  LICENSE_ORDER,
  UPGRADE_INFO,
  backpackNameFor,
  bootNameFor,
  licenseCost,
  nextBackpackName,
  nextBootName,
  nextToolName,
  toolNameFor,
  upgradeCost,
} from './config';
import type { HudSnapshot, LicenseId, Licenses, UpgradeId, Upgrades } from './types';

export class GameUI {
  readonly coinsEl = document.getElementById('hud-coins')!;
  readonly carriedEl = document.getElementById('hud-carried')!;
  readonly carryEl = document.getElementById('hud-carry')!;
  readonly levelEl = document.getElementById('hud-level')!;
  readonly starsEl = document.getElementById('hud-stars')!;
  readonly muteBtn = document.getElementById('btn-mute')!;
  readonly hintEl = document.getElementById('hint')!;
  readonly upgradeList = document.getElementById('upgrade-list')!;
  readonly licenseList = document.getElementById('license-list')!;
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
    this.starsEl.textContent = String(Math.max(0, Math.floor(hud.stars)));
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
            : id === 'speed'
              ? `Taso ${level}/${info.max} · ${bootNameFor(level)}${maxed ? '' : ` → ${nextBootName(level)}`}`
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

  renderLicenses(licenses: Licenses, coins: number, onBuy: (id: LicenseId) => void): void {
    this.licenseList.innerHTML = '';
    for (const id of LICENSE_ORDER) {
      const info = LICENSE_INFO[id];
      const owned = licenses[id];
      const locked = id !== 'lahiruoka' && licenses[LICENSE_ORDER[LICENSE_ORDER.indexOf(id) - 1]] <= 0;
      const maxed = !info.repeatable && owned > 0;
      const cost = licenseCost(id, licenses);
      const row = document.createElement('div');
      row.className = 'upgrade-row';
      const detail = info.repeatable
        ? `Taso ${owned} · ${info.blurb}`
        : maxed
          ? `Ostettu · ${info.blurb}`
          : locked
            ? `Lukittu · ${info.blurb}`
            : info.blurb;
      row.innerHTML = `<div><strong>${info.name}</strong><span>${detail}</span></div>`;
      const btn = document.createElement('button');
      btn.className = 'buy-btn';
      btn.type = 'button';
      btn.textContent = maxed ? 'OK' : `${cost} €`;
      btn.disabled = maxed || locked || coins < cost;
      btn.addEventListener('click', () => onBuy(id));
      row.appendChild(btn);
      this.licenseList.appendChild(row);
    }
  }

  showOffline(seconds: number, coins: number): void {
    const mins = Math.max(1, Math.round(seconds / 60));
    this.offlineText.textContent = `Olit poissa noin ${mins} min. Tila tuotti ${coins} € kassalle. Hae rahat Raha-alueelta.`;
    this.open('modal-offline');
  }
}
