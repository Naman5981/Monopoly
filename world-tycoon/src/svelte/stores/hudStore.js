/**
 * svelte/stores/hudStore.js
 * Central reactive HUD store for World Tycoon.
 * Bridges game engine state to reactive Svelte HUD components.
 */

import { writable } from 'svelte/store';

const initialHudState = {
  matchCover: null,
  matchIntro: false,
  hudVisible: false,
  clock: '00:00',
  diceSum: '',
  gameSpeed: 1,
  monopolySets: '0/3 Sets',
  playerCount: '2/2',
  localRank: 1,
  localNetWorthFormatted: '$0',
  roomCode: '',
  isMultiplayer: false,
  isHost: false,
  lightingMode: 'Morning',
  boardStyle: 'wood',
  soundVolume: 75,
  musicVolume: 100,
  effectsVolume: 100,
  soundEnabled: true,
  isCameraOffCenter: false,
  statusPill: {
    text: 'Welcome to World Tycoon! Roll to start.',
    dotColor: '#10b981',
    isThinking: false,
    icon: '🎲',
    visible: true
  },
  turnTimeLeft: 15,
  turnMax: 15,
  rollButton: {
    visible: false,
    label: 'Roll',
    enabled: false
  },
  bailButton: {
    visible: false,
    label: 'Pay 150K Bail',
    canAfford: false
  },
  leftPlayers: [],
  rightPlayers: [],
  isTeamMode: false,
  leftTeamNetWorth: '$0',
  rightTeamNetWorth: '$0',
  leftTeamLabel: 'TEAM RED',
  rightTeamLabel: 'TEAM BLUE',
  leftTeamColor: '#ef4444',
  rightTeamColor: '#3b82f6',
  toast: {
    visible: false,
    text: ''
  },
  isEventLogOpen: false,
  events: [],
  flightBannerVisible: false,
  floatingCash: [],
  isEmotePopoverOpen: false,
  speechBubble: {
    visible: false,
    text: '',
    colorHex: '#f97316',
    playerIdx: null,
    isBotCallout: false,
    key: 0
  },
  botCallout: {
    visible: false,
    text: '',
    colorHex: '#f97316',
    playerIdx: null,
    key: 0
  },
  playerReactions: {}
};

export const hudStore = writable(initialHudState);
export const fullscreenMode = writable('windowed');

if (typeof document !== 'undefined') {
  hudStore.subscribe((s) => {
    if (document.body?.classList) {
      const isDark = s?.lightingMode === 'Night' || s?.boardStyle === 'cyberpunk';
      document.body.classList.toggle('theme-dark-ui', isDark);
    }
  });
}

/**
 * Partial state updater helper for Clean Code callers.
 * @param {Partial<typeof initialHudState>} patch
 */
export function updateHudState(patch) {
  hudStore.update(s => ({ ...s, ...patch }));
}

/**
 * Resets HUD store to initial defaults.
 */
export function resetHudState() {
  hudStore.set({ ...initialHudState });
}

const initialTooltipState = {
  visible: false,
  x: 0,
  y: 0,
  below: false,
  mode: 'tile', // 'world-tour' | 'world-tour-blocked' | 'festival' | 'tile'
  title: '',
  subtitle: '',
  accentHex: '#38bdf8',
  rentFormatted: '',
  boostRentFormatted: ''
};

export const tileTooltipStore = writable(initialTooltipState);

export function showTileTooltip(payload) {
  tileTooltipStore.set({
    ...initialTooltipState,
    ...payload,
    visible: true,
    below: Number(payload?.y || 0) < 120
  });
}

export function hideTileTooltip() {
  tileTooltipStore.update(s => (s.visible ? { ...s, visible: false } : s));
}

const reactionClearTimers = new Map();

/**
 * Triggers a reactive emoji popup anchored to a player's HUD card avatar.
 * Works identically in Single Mode and Team Mode.
 * @param {number} playerIdx
 * @param {string} emoji
 */
export function triggerPlayerCardEmoji(playerIdx, emoji) {
  if (playerIdx === null || playerIdx === undefined || !emoji) return;
  const key = Date.now() + Math.random();
  hudStore.update(s => ({
    ...s,
    playerReactions: {
      ...(s.playerReactions || {}),
      [playerIdx]: { emoji, key }
    }
  }));

  if (reactionClearTimers.has(playerIdx)) {
    clearTimeout(reactionClearTimers.get(playerIdx));
  }
  const timer = setTimeout(() => {
    reactionClearTimers.delete(playerIdx);
    hudStore.update(s => {
      if (!s.playerReactions?.[playerIdx] || s.playerReactions[playerIdx].key !== key) return s;
      const next = { ...s.playerReactions };
      delete next[playerIdx];
      return { ...s, playerReactions: next };
    });
  }, 1600);
  reactionClearTimers.set(playerIdx, timer);
}

let nextEventId = 0;

export function appendHudEvent(html) {
  hudStore.update(state => ({
    ...state,
    events: [{ id: nextEventId++, html }, ...state.events]
  }));
}

let nextCashEffectId = 0;

export function showFloatingCash(effect) {
  const id = nextCashEffectId++;
  hudStore.update(state => ({
    ...state,
    floatingCash: [...state.floatingCash, { ...effect, id }]
  }));
  setTimeout(() => hudStore.update(state => ({
    ...state,
    floatingCash: state.floatingCash.filter(item => item.id !== id)
  })), 1500);
}
