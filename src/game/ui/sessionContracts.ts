export interface ContractHudSlot {
  label: string;
  progress: number;
  needed: number;
  reward: number;
  golden: boolean;
}

export class SessionContractsUi {
  private button: HTMLButtonElement;
  private badge: HTMLElement;
  private modal: HTMLElement;
  private list: HTMLElement;
  private lastKey = '';
  open = false;
  onOpenChange: (() => void) | null = null;

  constructor() {
    this.button = document.getElementById('btn-contracts') as HTMLButtonElement;
    this.badge = document.getElementById('contracts-badge')!;
    this.modal = document.getElementById('modal-contracts')!;
    this.list = document.getElementById('contracts-list')!;
    this.button.addEventListener('click', () => this.toggle());
  }

  toggle(): void {
    if (this.open) this.close();
    else this.show();
  }

  show(): void {
    this.open = true;
    this.modal.hidden = false;
    this.button.setAttribute('aria-expanded', 'true');
    this.lastKey = '';
    this.onOpenChange?.();
  }

  close(): void {
    this.open = false;
    this.modal.hidden = true;
    this.button.setAttribute('aria-expanded', 'false');
    this.onOpenChange?.();
  }

  update(slots: ContractHudSlot[], ready: number): void {
    this.badge.hidden = ready <= 0;
    this.badge.textContent = ready > 0 ? String(ready) : '';
    this.button.classList.toggle('ready', ready > 0);
    if (!this.open) return;
    const key = slots.map((slot) => `${slot.label}:${slot.progress}/${slot.needed}:${slot.reward}`).join('|');
    if (key === this.lastKey) return;
    this.lastKey = key;
    this.list.innerHTML = '';
    if (!slots.length) this.list.textContent = 'Ensimmäinen tilaaja tulee, kun olet palvellut asiakkaan.';
    for (const slot of slots) {
      const row = document.createElement('div');
      row.className = slot.golden ? 'contract-row golden' : 'contract-row';
      const pct = slot.needed > 0 ? Math.round((slot.progress / slot.needed) * 100) : 0;
      row.innerHTML = `<strong>${slot.label}</strong><span>${slot.progress >= slot.needed ? 'Valmis' : `${slot.progress}/${slot.needed}`} · ${slot.reward} €</span><div class="contract-track"><div style="width:${pct}%"></div></div>`;
      this.list.appendChild(row);
    }
  }
}
