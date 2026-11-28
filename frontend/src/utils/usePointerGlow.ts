import type { PointerEvent } from 'react';

/**
 * Lightweight, zero-rerender pointer spotlight tracker.
 * Updates `--mx` and `--my` CSS custom properties on the hovered card
 * using `requestAnimationFrame` on hover-capable devices.
 */
export function handleSpotlightMove(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== 'mouse') return;
  const el = event.currentTarget;
  const rect = el.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;

  window.requestAnimationFrame(() => {
    el.style.setProperty('--mx', `${x.toFixed(1)}px`);
    el.style.setProperty('--my', `${y.toFixed(1)}px`);
  });
}

export const spotlightHandlers = {
  onPointerMove: handleSpotlightMove,
} as const;
