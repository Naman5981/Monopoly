/**
 * ui/anim/celebrations.js
 * In-game victory, salary, and festival jackpot celebration animations.
 */

import { isReducedMotion } from './common.js';
import { addHudEffect } from '../../svelte/stores/hudEffectsStore.js';
import { triggerBanner } from '../../svelte/stores/bannerStore.js';

/**
 * Animated tally reveal for match victory rewards breakdown.
 * @param {string} containerSelector - Selector for breakdown container
 */
export function animateVictoryTally(containerSelector = '#victory-breakdown-list > div') {
  if (typeof anime === 'undefined' || isReducedMotion()) return;
  const items = document.querySelectorAll(containerSelector);
  if (!items.length) return;

  anime.remove(items);
  anime({
    targets: items,
    translateX: [36, 0],
    opacity: [0, 1],
    delay: anime.stagger(80),
    duration: 450,
    easing: 'easeOutBack'
  });
}

/**
 * Festival Pot Jackpot Golden Rain: 24 gold coins fountain up & rain down
 * @param {number} targetPlayerIdx - Winner HUD index
 */
export function animateFestivalPotGoldenRain(targetPlayerIdx = 0) {
  if (typeof anime === 'undefined' || isReducedMotion()) return;
  addHudEffect({ kind: 'festival', targetPlayerIdx });
}

/** Stream the START salary to the player's HUD card. */
export function animateGoSalaryStream(targetPlayerIdx = 0, amountLabel = '+300K') {
  if (typeof anime === 'undefined' || isReducedMotion()) return;
  triggerBanner('salary', { amountLabel }, 1500);
  addHudEffect({ kind: 'salary', targetPlayerIdx });
}
