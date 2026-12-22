export function playfieldInsets(): { top: number; bottom: number; left: number; right: number } {
  const overlay = document.getElementById('play-overlay');
  const thumbs = document.getElementById('thumb-bar');
  const overlayBox = overlay?.getBoundingClientRect();
  const thumbBox = thumbs?.getBoundingClientRect();
  const top = overlayBox ? overlayBox.bottom + 10 : 88;
  const bottom = thumbBox ? window.innerHeight - thumbBox.top + 10 : 72;
  return { top, bottom, left: 28, right: 28 };
}

export function placeEdgeArrow(
  targetX: number,
  targetY: number,
  canvasW: number,
  canvasH: number,
): { x: number; y: number; ang: number; onScreen: boolean } {
  const inset = playfieldInsets();
  const onScreen =
    targetX > inset.left &&
    targetX < canvasW - inset.right &&
    targetY > inset.top &&
    targetY < canvasH - inset.bottom;
  const cx = canvasW / 2;
  const cy = (inset.top + (canvasH - inset.bottom)) / 2;
  const ang = Math.atan2(targetY - cy, targetX - cx);
  const rx = canvasW / 2 - 28;
  const ry = Math.max(48, (canvasH - inset.top - inset.bottom) / 2 - 12);
  return {
    x: cx + Math.cos(ang) * rx * 0.92,
    y: cy + Math.sin(ang) * ry * 0.9,
    ang,
    onScreen,
  };
}
