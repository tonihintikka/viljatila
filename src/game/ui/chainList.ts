import { ITEMS } from '../config';
import type { GameState } from '../state';
import { productChains } from '../systems/chains';

export function renderChainList(root: HTMLElement, state: GameState): void {
  root.innerHTML = productChains(state)
    .map((chain) => {
      const steps = chain.steps
        .map((step) => {
          const color = step.item ? ` style="--item:${ITEMS[step.item].color}"` : '';
          return `<span class="chain-step${step.open ? '' : ' locked'}"${color}>${step.label}</span>`;
        })
        .join('<span aria-hidden="true">→</span>');
      return `<section class="chain"><strong>${chain.title}</strong><div class="chain-steps">${steps}</div><span class="chain-note">${chain.note}</span></section>`;
    })
    .join('');
}
