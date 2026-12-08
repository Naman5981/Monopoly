/**
 * svelte/stores/hudStore.js
 * Central reactive HUD store for World Tycoon.
 * Bridges game engine state to reactive Svelte HUD components.
 */

import { writable } from 'svelte/store';

const initialHudState = {
  hudVisible: false,
  clock: '00:00',
  gameSpeed: 1,
  monopolySets: '0/3 Sets',
  playerCount: '2/2',
  localRank: 1,
  localNetWorthFormatted: '$0',
  roomCode: '',
  isMultiplayer: false,
  isHost: false,
  lightingMode: 'Day',
  boardStyle: 'wood',
  soundVolume: 75,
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
  turnTimerOffset: 0,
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
  }
};

export const hudStore = writable(initialHudState);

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
