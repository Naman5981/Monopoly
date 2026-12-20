/**
 * ui/anim/banners.js
 * In-game banner overlays: doubles pop, boarding pass zoom, monopoly ribbon, hostile takeover stamp, and player eliminated banner.
 * Dispatches banner state to the Svelte HUD.
 */

import { isReducedMotion } from './common.js';
import { triggerBanner } from '../../svelte/stores/bannerStore.js';


/**
 * Comic-book pop banner when rolling doubles.
 * @param {string} playerName - Player who rolled doubles
 */
export function animateDoublesBurstBanner(playerName = '') {
  triggerBanner('doubles', { playerName }, 1600);
}

/**
 * World Tour Flight Boarding Pass Zoom & Perforation Stamp
 * @param {string} destinationName
 */
export function animateBoardingPassZoom(destinationName = 'AIRPORT') {
  triggerBanner('boardingPass', { destinationName }, 2000);
}

/**
 * Monopoly Ribbon SVG Unfurl Across Screen
 * @param {string} groupName - e.g. 'United States'
 * @param {string} colorHex - Group color hex
 */
export function animateMonopolyRibbonUnfurl(groupName = 'COLOR GROUP', colorHex = '#eab308') {
  triggerBanner('monopoly', { groupName, colorHex }, 2000);
}

/**
 * Hostile Buyout Stamp Slam & Banner
 * @param {string} [cityName='PROPERTY'] - Name of bought out property
 * @param {string|null} [buyerName=null] - Name of buyer executing takeover
 * @param {string|null} [prevOwnerName=null] - Name of previous owner
 */
export function animateBuyoutHostileStamp(cityName = 'PROPERTY', buyerName = null, prevOwnerName = null) {
  triggerBanner('takeover', { cityName, buyerName, prevOwnerName }, 2200);
}

/**
 * High-impact Player Elimination Announcement Banner
 * Displays across all peers when any player goes bankrupt.
 * Optimized for performance: compositor properties only (transform, opacity).
 * @param {object} player - Bankrupt player
 * @param {object|null} [creditor=null] - Creditor who inherited assets, or null for Bank
 */
export function animatePlayerEliminatedBanner(player, creditor = null) {
  const playerName = player ? (player.name || `Player ${player.id !== undefined ? player.id + 1 : ''}`) : 'Player';
  const creditorName = creditor ? creditor.name : null;

  triggerBanner('eliminated', { playerName, creditorName }, 2800);
}

/**
 * Kept as a no-op export for backwards compatibility.
 * Entrance and ambient glow pulse are now handled declaratively by GameBanners.svelte + CSS opacity pulse.
 * @param {HTMLElement} bannerEl
 */
export function animateMonopolyThreatBannerEntrance(bannerEl) {
  if (!bannerEl || isReducedMotion()) return;
}
