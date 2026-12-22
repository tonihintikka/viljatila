export interface ContractHudSlot {
  label: string;
  progress: number;
  needed: number;
  reward: number;
}

export class SessionContractsUi {
  private button: HTMLButtonElement;
  private badge: HTMLElement;
  private panel: HTMLElement;
  private list: HTMLElement;
  open = false;

  constructor() {
    this.button = document.getElementById('btn-contracts') as HTMLButtonElement;
    this.badge = document.getElementById('contracts-badge')!;
    this.panel = document.getElementById('contracts-panel')!;
    this.list = document.getElementById('contracts-list')!;
    this.button.addEventListener('click', () => this.toggle());
  }

  toggle(): void {
    this.open = !this.open;
    this.panel.hidden = !this.open;
    this.button.setAttribute('aria-expanded', this.open ? 'true' : 'false');
  }

  update(slots: ContractHudSlot[], ready: number): void {
    this.badge.hidden = ready <= 0;
    this.badge.textContent = ready > 0 ? String(ready) : '';
    this.button.classList.toggle('ready', ready > 0);
    if (!this.open) return;
    this.list.innerHTML = '';
    for (const slot of slots) {
      const row = document.createElement('div');
      row.className = 'contract-row';
      const pct = slot.needed > 0 ? Math.round((slot.progress / slot.needed) * 100) : 0;
      row.innerHTML = `<strong>${slot.label}</strong><span>${slot.progress}/${slot.needed} · ${slot.reward} €</span><div class="contract-track"><div style="width:${pct}%"></div></div>`;
      this.list.appendChild(row);
    }
  }
}
