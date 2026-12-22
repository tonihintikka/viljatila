const svg = (body: string, label = ''): string =>
  `<svg class="ico" viewBox="0 0 24 24" aria-hidden="${label ? 'false' : 'true'}" focusable="false">${body}</svg>`;

export const ICONS = {
  bank: svg(
    '<rect x="3" y="10" width="18" height="10" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4 10 12 4l8 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 14v4M12 14v4M16 14v4" stroke="currentColor" stroke-width="1.8"/>',
  ),
  cash: svg(
    '<rect x="3" y="6" width="18" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="2.4" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  ),
  pack: svg(
    '<path d="M8 8V6.5A4 4 0 0 1 16 6.5V8" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="5" y="8" width="14" height="12" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9 13h6" stroke="currentColor" stroke-width="1.8"/>',
  ),
  farm: svg(
    '<path d="M4 11 12 4l8 7v9H4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M10 20v-6h4v6" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  ),
  upgrade: svg(
    '<path d="M14.5 5.5 18 9l-8.5 8.5H6v-3.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M13 7l4 4" stroke="currentColor" stroke-width="1.8"/>',
  ),
  contract: svg(
    '<rect x="5" y="3.5" width="14" height="17" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 8h8M8 12h8M8 16h5" stroke="currentColor" stroke-width="1.8"/>',
  ),
  close: svg('<path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  book: svg(
    '<path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v16H7.5A2.5 2.5 0 0 0 5 21.5z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M5 5.5V21" stroke="currentColor" stroke-width="1.8"/>',
  ),
  star: svg(
    '<path d="m12 3.5 2.4 5 5.5.8-4 3.9.9 5.5L12 16.8 7.2 18.7l.9-5.5-4-3.9 5.5-.8z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  ),
  license: svg(
    '<rect x="4" y="5" width="16" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="9" cy="12" r="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M13 10.5h5M13 14h4" stroke="currentColor" stroke-width="1.8"/>',
  ),
  settings: svg(
    '<circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 3.5v2.2M12 18.3v2.2M4.8 7.2l1.9 1.1M17.3 15.7l1.9 1.1M4.8 16.8l1.9-1.1M17.3 8.3l1.9-1.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  ),
  mute: svg(
    '<path d="M4 10v4h3l4 3V7L7 10H4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M16 9.5a4 4 0 0 1 0 5" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  ),
  weather: svg(
    '<circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2" stroke="currentColor" stroke-width="1.8"/>',
  ),
  rain: svg(
    '<path d="M7 14h10a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.6-1.4A3.2 3.2 0 0 0 7 14z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9 16.5 8 20M12 16.5 11 20M15 16.5 14 20" stroke="currentColor" stroke-width="1.8"/>',
  ),
  boost: svg('<path d="M13 3 6 13h5l-1 8 8-12h-5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>'),
  combo: svg(
    '<path d="M12 20s-6.5-4.1-6.5-9A3.6 3.6 0 0 1 12 8.2 3.6 3.6 0 0 1 18.5 11c0 4.9-6.5 9-6.5 9z" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  ),
} as const;

export function iconHtml(name: keyof typeof ICONS): string {
  return ICONS[name];
}
