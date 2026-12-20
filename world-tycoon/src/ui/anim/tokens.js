/**
 * ui/anim/tokens.js
 * Single source of truth for JS / Anime.js / Svelte motion tokens.
 */

export const MOTION_DURATION = Object.freeze({
  press: 150,
  exit: 150,
  fast: 180,
  normal: 260,
  entrance: 320,
  celebration: 420
});

export const MOTION_EASING = Object.freeze({
  standard: 'cubicBezier(0.2, 0, 0, 1)',
  decelerate: 'cubicBezier(0.16, 1, 0.3, 1)',
  springUI: 'spring(1, 85, 10, 0)',
  springPlayful: 'spring(1, 80, 10, 0)',
  exit: 'easeInQuad'
});

export function isReducedMotion() {
  return typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
