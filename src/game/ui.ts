import {
  LICENSE_INFO,
  LICENSE_ORDER,
  UPGRADE_INFO,
  backpackNameFor,
  bootNameFor,
  capacityFor,
  displayUpgradeLevel,
  harvestCutsFor,
  harvestRadiusFor,
  licenseCost,
  speedFor,
  toolNameFor,
  upgradeCost,
  workerSpeedFor,
} from './config';
import type { HudSnapshot, LicenseId, Licenses, UpgradeId, Upgrades } from './types';
import type { GameState } from './state';
import { AchievementBookUi } from './ui/achievementBook';
import { ICONS } from './ui/icons';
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
  readonly muteLabel = document.getElementById('mute-label')!;
  readonly hintEl = document.getElementById('hint')!;
  readonly upgradeList = document.getElementById('upgrade-list')!;
  readonly licenseList = document.getElementById('license-list')!;
  readonly offlineText = document.getElementById('offline-text')!;
  readonly rushEl = document.getElementById('rush-banner')!;
  readonly rushText = document.getElementById('rush-text')!;
  readonly rushFill = document.getElementById('rush-fill')!;
  readonly rushRemain = document.getElementById('rush-remain')!;
  readonly goalEl = document.getElementById('goal-banner')!;
  readonly goalCopy = document.getElementById('goal-copy')!;
  readonly goalTask = document.getElementById('goal-task')!;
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
  readonly farmStarsEl = document.getElementById('farm-stars-line');
  readonly farmMenuBtn = document.getElementById('btn-farm-menu')!;
  readonly farmMenuBadge = document.getElementById('farm-menu-badge')!;
  readonly vipEl = document.getElementById('vip-banner')!;
  readonly vipText = document.getElementById('vip-text')!;
  readonly vipFill = document.getElementById('vip-fill')!;
  readonly vipRemain = document.getElementById('vip-remain')!;
  readonly weatherEl = document.getElementById('weather-pill')!;
  readonly boostEl = document.getElementById('boost-chip')!;
  readonly statusStrip = document.getElementById('status-strip')!;
  readonly deadlineStack = document.getElementById('deadline-stack')!;
  readonly carriedChip = document.getElementById('chip-carried')!;
  readonly coinsChip = document.getElementById('chip-coins')!;
  readonly carryChip = document.getElementById('chip-carry')!;
  onReturnCollect: (() => void) | null = null;
  onBlockingChange: ((blocked: boolean) => void) | null = null;
  modalOpen = false;
  private lastCarry = -1;
  private lastCoins = -1;
  private lastCarried = -1;
  private upgradeKey = '';
  private licenseKey = '';

  constructor() {
    this.paintIcons();
    document.querySelectorAll<HTMLElement>('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => this.close(btn.dataset.close!));
    });
    document.getElementById('btn-farm-menu')!.addEventListener('click', () => this.open('modal-farm'));
    this.contractsUi.onOpenChange = () => this.syncBlocking();
  }

  get blocking(): boolean {
    return this.modalOpen || this.contractsUi.open;
  }

  updateHud(hud: HudSnapshot): void {
    const coins = Math.floor(Number.isFinite(hud.coins) ? hud.coins : 0);
    const carried = Math.floor(Number.isFinite(hud.carriedCash) ? hud.carriedCash : 0);
    this.coinsEl.textContent = String(coins);
    this.carriedEl.textContent = String(carried);
    this.carriedChip.hidden = carried <= 0;
    this.carriedChip.classList.toggle('hot', carried > 0);
    this.carryEl.textContent = `${hud.carry}/${hud.capacity}`;
    this.levelEl.textContent = hud.estateName || `Tila ${hud.level}`;
    this.starsEl.textContent = String(Math.max(0, Math.floor(hud.stars)));
    if (this.farmStarsEl) this.farmStarsEl.textContent = `Tila-tähdet: ${Math.max(0, Math.floor(hud.stars))}`;
    this.bookUi.updateHud(hud.bookUnread);
    if (this.bookBonusEl) this.bookBonusEl.textContent = hud.bookBonusLabel;
    this.muteLabel.textContent = hud.muted ? 'Äänet pois' : 'Äänet päällä';
    this.farmMenuBtn.classList.toggle('ready', hud.bookUnread > 0 || hud.prestigeReady);
    this.farmMenuBadge.hidden = !(hud.bookUnread > 0 || hud.prestigeReady);

    if (this.lastCarry >= 0 && hud.carry > this.lastCarry) this.pulse(this.carryChip);
    if (this.lastCoins >= 0 && coins > this.lastCoins) this.pulse(this.coinsChip);
    if (this.lastCarried >= 0 && carried > this.lastCarried) this.pulse(this.carriedChip);
    this.lastCarry = hud.carry;
    this.lastCoins = coins;
    this.lastCarried = carried;

    this.goalCopy.textContent = hud.goalLabel || 'Seuraava tavoite';
    this.goalTask.textContent = hud.goalTask;
    this.goalTask.hidden = !hud.goalTask;
    this.goalFill.style.width = `${Math.round(Math.max(0, Math.min(100, hud.goalPercent)))}%`;
    this.goalEl.classList.toggle('near-ready', hud.goalNearReady);
    this.goalEl.classList.toggle('ready', hud.goalReady);

    this.rushEl.hidden = !hud.rushActive;
    if (hud.rushActive) {
      this.rushText.textContent = hud.rushLabel;
      this.rushRemain.textContent = `${Math.max(0, Math.ceil(hud.rushRemaining))} s`;
      this.rushFill.style.width = `${Math.round(Math.max(0, Math.min(1, hud.rushProgress)) * 100)}%`;
    }
    this.vipEl.hidden = !hud.vipActive;
    if (hud.vipActive) {
      this.vipText.textContent = hud.vipLabel;
      this.vipRemain.textContent = `${Math.max(0, Math.ceil(hud.vipRemaining))} s`;
      this.vipFill.style.width = `${Math.round(Math.max(0, Math.min(1, hud.vipProgress)) * 100)}%`;
    }
    this.sortDeadlines(hud);

    this.weatherEl.hidden = !hud.weatherActive;
    this.weatherEl.textContent = hud.weatherLabel;
    this.boostEl.hidden = !hud.boostActive;
    this.boostEl.textContent = hud.boostLabel;
    this.comboEl.hidden = !hud.comboVisible;
    this.comboEl.classList.toggle('fever', hud.feverActive);
    this.comboLabel.textContent = hud.comboLabel;
    this.comboFill.style.width = `${Math.round(Math.max(0, Math.min(1, hud.comboMeter)) * 100)}%`;
    this.statusStrip.hidden = !(hud.weatherActive || hud.boostActive || hud.comboVisible);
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
    this.syncBlocking();
  }

  close(id: string): void {
    if (id === 'modal-contracts') {
      this.contractsUi.close();
      this.syncBlocking();
      return;
    }
    const el = document.getElementById(id);
    if (!el) return;
    el.hidden = true;
    this.syncBlocking();
  }

  closeAllSheets(): void {
    document.querySelectorAll<HTMLElement>('.modal').forEach((el) => {
      if (el.id !== 'modal-return') el.hidden = true;
    });
    this.contractsUi.close();
    this.syncBlocking();
  }

  renderUpgrades(
    upgrades: Upgrades,
    funds: number,
    onBuy: (id: UpgradeId) => void,
    courier?: {
      level: number;
      max: number;
      cost: number;
      ready: boolean;
      capacity: number;
      speed: number;
    },
    onHireCourier?: () => void,
  ): void {
    const ids: UpgradeId[] = ['harvest', 'capacity', 'speed', 'workerSpeed'];
    const key = `${ids.map((id) => upgrades[id]).join(',')}|${Math.floor(funds)}|${courier ? `${courier.level}:${courier.ready ? 1 : 0}:${courier.capacity}:${courier.speed}` : ''}`;
    if (key === this.upgradeKey && this.upgradeList.childElementCount) return;
    this.upgradeKey = key;
    this.upgradeList.innerHTML = '';
    for (const id of ids) {
      const info = UPGRADE_INFO[id];
      const level = upgrades[id];
      const maxed = level >= info.max;
      const cost = upgradeCost(id, level);
      const missing = Math.max(0, cost - funds);
      const row = document.createElement('div');
      row.className = 'upgrade-row';
      const shown = displayUpgradeLevel(level);
      const shownMax = info.max + 1;
      row.innerHTML = `<div><strong>${info.name}</strong>
        <span class="upgrade-meta">Taso ${shown}/${shownMax}</span>
        <span class="upgrade-meta">Nyt: ${currentBenefit(id, level)}</span>
        <span class="upgrade-meta">${maxed ? 'Seuraava: enimmäistaso' : `Seuraava: ${nextBenefit(id, level)}`}</span>
        <span class="upgrade-meta">${maxed ? 'Hinta: —' : `Hinta: ${cost} €`}</span>
        ${!maxed && missing > 0 ? `<span class="upgrade-missing">Puuttuu ${missing} €</span>` : ''}
      </div>`;
      const btn = document.createElement('button');
      btn.className = 'buy-btn';
      btn.type = 'button';
      btn.textContent = maxed ? 'Max' : `${cost} €`;
      btn.disabled = maxed || funds < cost;
      btn.addEventListener('click', () => onBuy(id));
      row.appendChild(btn);
      this.upgradeList.appendChild(row);
    }
    if (courier && onHireCourier) {
      const maxed = courier.level >= courier.max;
      const missing = Math.max(0, courier.cost - funds);
      const row = document.createElement('div');
      row.className = 'upgrade-row';
      const nextCount = Math.min(courier.max, courier.level + 1);
      row.innerHTML = `<div><strong>Kassalähetti</strong>
        <span class="upgrade-meta">Taso ${courier.level}/${courier.max}</span>
        <span class="upgrade-meta">Nyt: ${courier.level <= 0 ? 'ei lähettiä · kannat kassan itse' : `${courier.level} ${courier.level === 1 ? 'lähetti' : 'lähettiä'} · ${courier.capacity} € / reissu · nopeus ${courier.speed}`}</span>
        <span class="upgrade-meta">${
          !courier.ready
            ? 'Vaatii: kanna rahat kassalta ensin'
            : maxed
              ? 'Seuraava: enimmäistaso'
              : `Seuraava: ${nextCount} ${nextCount === 1 ? 'lähetti' : 'lähettiä'} · kanto ja nopeus paranevat`
        }</span>
        <span class="upgrade-meta">${maxed ? 'Hinta: —' : `Hinta: ${courier.cost} €`}</span>
        ${courier.ready && !maxed && missing > 0 ? `<span class="upgrade-missing">Puuttuu ${missing} €</span>` : ''}
      </div>`;
      const btn = document.createElement('button');
      btn.className = 'buy-btn';
      btn.type = 'button';
      btn.textContent = maxed ? 'Max' : `${courier.cost} €`;
      btn.disabled = maxed || !courier.ready || funds < courier.cost;
      btn.addEventListener('click', () => onHireCourier());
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
    const key = `${LICENSE_ORDER.map((id) => licenses[id]).join(',')}|${Math.floor(funds)}|${onPrestige ? 1 : 0}`;
    if (key === this.licenseKey && this.licenseList.childElementCount) return;
    this.licenseKey = key;
    this.licenseList.innerHTML = '';
    for (const id of LICENSE_ORDER) {
      const info = LICENSE_INFO[id];
      const owned = licenses[id];
      const locked = id !== 'lahiruoka' && licenses[LICENSE_ORDER[LICENSE_ORDER.indexOf(id) - 1]] <= 0;
      const maxed = !info.repeatable && owned > 0;
      const cost = licenseCost(id, licenses);
      const missing = Math.max(0, cost - funds);
      const row = document.createElement('div');
      row.className = 'upgrade-row';
      const detail = info.repeatable
        ? `Taso ${owned} · ${info.blurb}`
        : maxed
          ? `Ostettu · ${info.blurb}`
          : locked
            ? `Lukittu · ${info.blurb}`
            : info.blurb;
      row.innerHTML = `<div><strong>${info.name}</strong><span>${detail}</span>${
        !maxed && !locked && missing > 0 ? `<span class="upgrade-missing">Puuttuu ${missing} €</span>` : ''
      }</div>`;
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
      this.syncBlocking();
      this.onReturnCollect?.();
    });
    this.syncBlocking();
  }

  private sortDeadlines(hud: HudSnapshot): void {
    const rushFirst = !hud.vipActive || (hud.rushActive && hud.rushRemaining <= hud.vipRemaining);
    if (rushFirst) {
      this.deadlineStack.append(this.rushEl, this.vipEl);
    } else {
      this.deadlineStack.append(this.vipEl, this.rushEl);
    }
  }

  private pulse(el: HTMLElement): void {
    el.classList.remove('pulse');
    void el.offsetWidth;
    el.classList.add('pulse');
  }

  private paintIcons(): void {
    document.querySelectorAll<HTMLElement>('[data-ico]').forEach((el) => {
      const name = el.dataset.ico as keyof typeof ICONS;
      if (name && ICONS[name]) el.innerHTML = ICONS[name];
    });
  }

  private syncBlocking(): void {
    this.modalOpen = Boolean(document.querySelector('.modal:not([hidden])')) || this.returnCard.visible;
    this.onBlockingChange?.(this.blocking);
  }
}

function currentBenefit(id: UpgradeId, level: number): string {
  if (id === 'harvest') return `${toolNameFor(level)} · kaari ${Math.round(harvestRadiusFor(level))} · ${harvestCutsFor(level)} satoa`;
  if (id === 'capacity') return `${backpackNameFor(level)} · ${capacityFor(level, false)} paikkaa`;
  if (id === 'speed') return `${bootNameFor(level)} · nopeus ${Math.round(speedFor(level))}`;
  return `työntekijät ${Math.round(workerSpeedFor(level))}`;
}

function nextBenefit(id: UpgradeId, level: number): string {
  return currentBenefit(id, level + 1);
}
