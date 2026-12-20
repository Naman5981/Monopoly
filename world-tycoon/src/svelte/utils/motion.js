/**
 * svelte/utils/motion.js
 * Reduced-motion-safe Svelte transition wrappers.
 */

import { fade, fly, scale } from 'svelte/transition';
import { cubicOut, backOut } from 'svelte/easing';
import { isReducedMotion, MOTION_DURATION } from '../../ui/anim/tokens.js';

export function safeFade(node, params = {}) {
  const duration = isReducedMotion() ? 100 : (params.duration ?? MOTION_DURATION.fast);
  return fade(node, { ...params, duration });
}

export function safeFly(node, params = {}) {
  if (isReducedMotion()) {
    return fade(node, { duration: 100 });
  }
  return fly(node, {
    duration: MOTION_DURATION.normal,
    easing: cubicOut,
    ...params
  });
}

export function safeScale(node, params = {}) {
  if (isReducedMotion()) {
    return fade(node, { duration: 100 });
  }
  return scale(node, {
    start: 0.94,
    duration: MOTION_DURATION.normal,
    easing: backOut,
    ...params
  });
}
