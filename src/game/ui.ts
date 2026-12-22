import {
  LICENSE_INFO,
  LICENSE_ORDER,
  UPGRADE_INFO,
  backpackNameFor,
  bootNameFor,
  licenseCost,
  nextBackpackName,
  nextBootName,
  displayUpgradeLevel,
  nextToolName,
  toolNameFor,
  upgradeCost,
} from './config';
import type { HudSnapshot, LicenseId, Licenses, UpgradeId, Upgrades } from './types';
import type { GameState } from './state';
import { AchievementBookUi } from './ui/achievementBook';
import { PrestigeModalUi } from './ui/prestigeModal';
import { ReturnCard } from './ui/returnCard';
import { SessionContractsUi } from './ui/sessionContracts';
import { GameToast } from './ui/toast';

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
  readonly goalEl = document.getElementById('goal-banner')!;
  readonly goalCopy = document.getElementById('goal-copy')!;
  readonly goalFill = document.getElementById('goal-fill')!;
  readonly comboEl = document.getElementById('combo-hud')!;
  readonly comboLabel = document.getElementById('combo-label')!;
  readonly comboFill = document.getElementById('combo-fill')!;
  readonly returnCard = new ReturnCard();
  readonly toast = new GameToast();
  readonly contractsUi = new SessionContractsUi();
  readonly bookUi = new AchievementBookUi();
  readonly prestigeUi = new PrestigeModalUi();
  readonly bookBonusEl = document.getElementById('book-bonus-hud');
  readonly vipEl = document.getElementById('vip-banner')!;
  readonly vipText = document.getElementById('vip-text')!;
  readonly vipFill = document.getElementById('vip-fill')!;
  readonly weatherEl = document.getElementById('weather-pill')!;
  readonly boostEl = document.getElementById('boost-chip')!;
  onReturnCollect: (() => void) | null = null;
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
    this.levelEl.textContent = hud.estateName || `Tila ${hud.level}`;
    this.starsEl.textContent = String(Math.max(0, Math.floor(hud.stars)));
    this.starsEl.parentElement?.setAttribute('title', `${hud.estateName} · Tila-tähdet`);
    this.starsEl.parentElement?.classList.toggle('ready', hud.prestigeReady);
    this.bookUi.updateHud(hud.bookUnread);
    if (this.bookBonusEl) this.bookBonusEl.textContent = hud.bookBonusLabel;
    this.muteBtn.textContent = hud.muted ? 'Pois' : 'Ääni';
    this.rushEl.hidden = !hud.rushActive;
    if (hud.rushActive) {
      this.rushText.textContent = hud.rushLabel;
      this.rushFill.style.width = `${Math.round(Math.max(0, Math.min(1, hud.rushProgress)) * 100)}%`;
    }
    this.goalCopy.textContent = hud.goalLabel || 'Seuraava tavoite';
    this.goalFill.style.width = `${Math.round(Math.max(0, Math.min(100, hud.goalPercent)))}%`;
    this.goalEl.classList.toggle('near-ready', hud.goalNearReady);
    this.goalEl.classList.toggle('ready', hud.goalReady);
    this.comboEl.hidden = !hud.comboVisible;
    this.comboEl.classList.toggle('fever', hud.feverActive);
    this.comboLabel.textContent = hud.comboLabel;
    this.comboFill.style.width = `${Math.round(Math.max(0, Math.min(1, hud.comboMeter)) * 100)}%`;
    this.vipEl.hidden = !hud.vipActive;
    if (hud.vipActive) {
      this.vipText.textContent = hud.vipLabel;
      this.vipFill.style.width = `${Math.round(Math.max(0, Math.min(1, hud.vipProgress)) * 100)}%`;
    }
    this.weatherEl.hidden = !hud.weatherActive;
    this.weatherEl.textContent = hud.weatherLabel;
    this.boostEl.hidden = !hud.boostActive;
    this.boostEl.textContent = hud.boostLabel;
    this.contractsUi.update(hud.contracts, hud.contractsReady);
  }

  showToast(text: string): void {
    this.toast.show(text);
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
    this.modalOpen = Boolean(document.querySelector('.modal:not([hidden])')) || this.returnCard.visible;
  }

  renderUpgrades(upgrades: Upgrades, funds: number, onBuy: (id: UpgradeId) => void): void {
    const ids: UpgradeId[] = ['harvest', 'capacity', 'speed', 'workerSpeed'];
    this.upgradeList.innerHTML = '';
    for (const id of ids) {
      const info = UPGRADE_INFO[id];
      const level = upgrades[id];
      const maxed = level >= info.max;
      const cost = upgradeCost(id, level);
      const row = document.createElement('div');
      row.className = 'upgrade-row';
      const shown = displayUpgradeLevel(level);
      const shownMax = info.max + 1;
      const detail =
        id === 'harvest'
          ? `Taso ${shown}/${shownMax} · ${toolNameFor(level)}${maxed ? '' : ` → ${nextToolName(level)}`}`
          : id === 'capacity'
            ? `Taso ${shown}/${shownMax} · ${backpackNameFor(level)}${maxed ? '' : ` → ${nextBackpackName(level)}`}`
            : id === 'speed'
              ? `Taso ${shown}/${shownMax} · ${bootNameFor(level)}${maxed ? '' : ` → ${nextBootName(level)}`}`
              : `Taso ${shown}/${shownMax} ·${info.blurb}`;
      row.innerHTML = `<div><strong>${info.name}</strong><span>${detail}</span></div>`;
      const btn = document.createElement('button');
      btn.className = 'buy-btn';
      btn.type = 'button';
      btn.textContent = maxed ? 'Max' : `${cost} €`;
      btn.disabled = maxed || funds < cost;
      btn.addEventListener('click', () => onBuy(id));
      row.appendChild(btn);
      this.upgradeList.appendChild(row);
    }
  }

  bindBook(open: () => void): void {
    this.bookUi.bind(open);
  }

  bindPrestige(onConfirm: () => void): void {
    this.prestigeUi.bind(onConfirm);
  }

  renderBook(state: GameState): void {
    this.bookUi.render(state);
  }

  renderPrestige(state: GameState): void {
    this.prestigeUi.render(state);
  }

  renderLicenses(
    licenses: Licenses,
    funds: number,
    onBuy: (id: LicenseId) => void,
    onPrestige?: () => void,
  ): void {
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
      btn.disabled = maxed || locked || funds < cost;
      btn.addEventListener('click', () => onBuy(id));
      row.appendChild(btn);
      this.licenseList.appendChild(row);
    }
    if (onPrestige) {
      const row = document.createElement('div');
      row.className = 'upgrade-row';
      row.innerHTML = `<div><strong>Uusi tila</strong><span>Tilitoimisto · prestige ja tilaketju</span></div>`;
      const btn = document.createElement('button');
      btn.className = 'buy-btn';
      btn.type = 'button';
      btn.id = 'btn-open-prestige';
      btn.textContent = 'Avaa';
      btn.addEventListener('click', onPrestige);
      row.appendChild(btn);
      this.licenseList.appendChild(row);
    }
  }

  showOffline(seconds: number, coins: number): void {
    const mins = Math.max(1, Math.round(seconds / 60));
    this.offlineText.textContent = `Olit poissa noin ${mins} min. Tila tuotti ${coins} € kassalle. Hae rahat Raha-alueelta.`;
    this.open('modal-offline');
  }

  showReturn(seconds: number, earned: number, cashPile: number): void {
    this.returnCard.show({ seconds, earned, cashPile }, () => {
      this.modalOpen = Boolean(document.querySelector('.modal:not([hidden])'));
      this.onReturnCollect?.();
    });
    this.modalOpen = true;
  }
}
