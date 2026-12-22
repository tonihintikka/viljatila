import {
  ACHIEVEMENTS,
  bookBonusLabel,
  isUnlocked,
  markBookRead,
  type AchievementCategory,
} from '../systems/achievements';
import type { GameState } from '../state';

const SECTIONS: { id: AchievementCategory; title: string }[] = [
  { id: 'lajikkeet', title: 'Lajikkeet' },
  { id: 'jalosteet', title: 'Jalosteet' },
  { id: 'virstanpylvaat', title: 'Ennätykset & virstanpylväät' },
];

export class AchievementBookUi {
  private button: HTMLButtonElement;
  private badge: HTMLElement;
  private bonusEl: HTMLElement;
  private listEl: HTMLElement;

  constructor() {
    this.button = document.getElementById('btn-book') as HTMLButtonElement;
    this.badge = document.getElementById('book-badge')!;
    this.bonusEl = document.getElementById('book-bonus')!;
    this.listEl = document.getElementById('book-list')!;
    this.badge.hidden = true;
  }

  bind(open: () => void): void {
    this.button.addEventListener('click', open);
  }

  updateHud(unread: number): void {
    this.badge.hidden = unread <= 0;
    this.button.classList.toggle('ready', unread > 0);
  }

  render(state: GameState): void {
    markBookRead(state);
    this.bonusEl.textContent = `${bookBonusLabel(state)} · pysyy myös uuden tilan jälkeen`;
    this.listEl.innerHTML = '';
    for (const section of SECTIONS) {
      const wrap = document.createElement('section');
      wrap.className = 'book-section';
      const heading = document.createElement('h3');
      heading.textContent = section.title;
      wrap.appendChild(heading);
      for (const entry of ACHIEVEMENTS.filter((row) => row.category === section.id)) {
        const unlocked = isUnlocked(state, entry.id);
        const row = document.createElement('div');
        row.className = `book-entry${unlocked ? ' open' : ' locked'}`;
        row.innerHTML = `<strong>${unlocked ? entry.title : '???'}</strong><span>${
          unlocked ? `${entry.hint} · +5 %` : entry.hint
        }</span>`;
        wrap.appendChild(row);
      }
      this.listEl.appendChild(wrap);
    }
    this.updateHud(0);
  }
}
