/**
 * game/state.js
 * Central reactive game-state store shared across all modules.
 */

import { PLAYER_THEMES, BOARD_TILES } from './data.js';
import { networkState } from '../network/p2pState.js';

export const PLAYER_NAME_STORAGE_KEY = 'WORLD_TYCOON_PLAYER_NAME';
export const PLAYER_PAWN_STORAGE_KEY = 'WORLD_TYCOON_PAWN_STYLE';

/**
 * Retrieve saved human player pawn style (hatStyle) from persistent storage.
 * @param {number} [maxStyles=7]
 * @returns {number}
 */
export function getSavedPlayerPawnStyle(maxStyles = 7) {
  if (typeof localStorage === 'undefined') return 0;
  try {
    const direct = localStorage.getItem(PLAYER_PAWN_STORAGE_KEY);
    if (direct !== null && direct !== '') {
      const parsed = Number.parseInt(direct, 10);
      if (Number.isInteger(parsed) && parsed >= 0 && parsed < maxStyles) {
        return parsed;
      }
    }
    const profileRaw = localStorage.getItem('WORLD_TYCOON_PROFILE_V3');
    if (profileRaw) {
      const parsedProfile = JSON.parse(profileRaw);
      const pStyle = parsedProfile?.hatStyle;
      if (Number.isInteger(pStyle) && pStyle >= 0 && pStyle < maxStyles) {
        return pStyle;
      }
    }
  } catch (_) {}
  return 0;
}

/**
 * Persist human player pawn style (hatStyle) to localStorage and profile store.
 * @param {number} hatStyle
 * @param {number} [maxStyles=7]
 * @returns {number}
 */
export function savePlayerPawnStyle(hatStyle, maxStyles = 7) {
  const num = Number.parseInt(hatStyle, 10);
  const clean = Number.isInteger(num) ? (((num % maxStyles) + maxStyles) % maxStyles) : 0;
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(PLAYER_PAWN_STORAGE_KEY, String(clean));
      const profileRaw = localStorage.getItem('WORLD_TYCOON_PROFILE_V3');
      if (profileRaw) {
        const parsed = JSON.parse(profileRaw);
        parsed.hatStyle = clean;
        localStorage.setItem('WORLD_TYCOON_PROFILE_V3', JSON.stringify(parsed));
      }
    } catch (_) {}
  }
  return clean;
}

/**
 * Retrieve saved human player name from persistent storage.
 * Defaults to 'TYCOON' if not set or if set to the legacy placeholder 'YOU'.
 * @returns {string}
 */
export function getSavedPlayerName() {
  if (typeof localStorage === 'undefined') return 'TYCOON';
  try {
    const direct = localStorage.getItem(PLAYER_NAME_STORAGE_KEY);
    if (direct && direct.trim() && direct.trim().toUpperCase() !== 'YOU') {
      return direct.trim().toUpperCase().slice(0, 14);
    }
    const profileRaw = localStorage.getItem('WORLD_TYCOON_PROFILE_V3');
    if (profileRaw) {
      const parsed = JSON.parse(profileRaw);
      if (parsed && parsed.name && parsed.name.trim() && parsed.name.trim().toUpperCase() !== 'YOU') {
        return parsed.name.trim().toUpperCase().slice(0, 14);
      }
    }
  } catch (_) {}
  return 'TYCOON';
}

/**
 * Persist human player name to localStorage and profile store.
 * @param {string} rawName
 * @returns {string} The cleaned, persisted name
 */
export function savePlayerName(rawName) {
  const clean = (rawName || '').trim().toUpperCase().slice(0, 14);
  const finalName = (clean && clean !== 'YOU') ? clean : 'TYCOON';
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(PLAYER_NAME_STORAGE_KEY, finalName);
      const profileRaw = localStorage.getItem('WORLD_TYCOON_PROFILE_V3');
      if (profileRaw) {
        const parsed = JSON.parse(profileRaw);
        parsed.name = finalName;
        localStorage.setItem('WORLD_TYCOON_PROFILE_V3', JSON.stringify(parsed));
      }
    } catch (_) {}
  }
  return finalName;
}

const initialPlayerName = getSavedPlayerName();
const initialPawnStyle = getSavedPlayerPawnStyle();
if (PLAYER_THEMES[0]) {
  PLAYER_THEMES[0].name = initialPlayerName;
}

export const matchSettings = {
  startingCash: 2_000_000,
  turnDuration: 15,
  lightingTheme: 'day', // 'day' | 'sunset' | 'night'
  boardStyle: 'wood', // 'wood' | 'sakura' | 'elegant'
  boardEdition: 'world', // 'world' | 'rajasthan'
  monopolySetsToWin: 3, // Complete 3 color groups to win instantly (4 in Team Mode)
  economyBoostEnabled: false,
  lineMonopolyEnabled: true, // Conquering an entire side of the board wins instantly
  matchDurationMinutes: 15, // Match time limit (richest player by Net Worth wins, 0 for unlimited)
  gameSpeed: 1, // 1 | 2 | 4 (Fast-forward multiplier for animations and bot actions)
  teamMode: false, // true | false (2v2, 3v3, or 4v4 Team Alliance)
  teamCount: 2,
  customPlayers: [
    { name: initialPlayerName, isAI: false, charColor: 0x3b82f6, colorHex: '#3b82f6', hatColor: 0xbe123c, hatStyle: initialPawnStyle, teamId: 0 },
    { name: 'BARON', isAI: true, charColor: 0xf97316, colorHex: '#f97316', hatColor: 0xfde047, hatStyle: 1, teamId: 1 },
    { name: 'ATLAS', isAI: true, charColor: 0x22c55e, colorHex: '#22c55e', hatColor: 0x1e293b, hatStyle: 2, teamId: 0 },
    { name: 'NOVA', isAI: true, charColor: 0xec4899, colorHex: '#ec4899', hatColor: 0xffffff, hatStyle: 3, teamId: 1 },
    { name: 'PHOENIX', isAI: true, charColor: 0xef4444, colorHex: '#ef4444', hatColor: 0xf97316, hatStyle: 0, teamId: 0 },
    { name: 'CYBER', isAI: true, charColor: 0x06b6d4, colorHex: '#06b6d4', hatColor: 0x38bdf8, hatStyle: 3, teamId: 1 },
    { name: 'TITAN', isAI: true, charColor: 0x8b5cf6, colorHex: '#8b5cf6', hatColor: 0xc084fc, hatStyle: 6, teamId: 0 },
    { name: 'APEX', isAI: true, charColor: 0x84cc16, colorHex: '#84cc16', hatColor: 0xfef08a, hatStyle: 4, teamId: 1 }
  ]
};

export const setupPlayers = matchSettings.customPlayers;

export const debugState = {
  enabled: false,
  freezeAI: false,
  forcedD1: 3,
  forcedD2: 4,
  selectedTileId: 1,
  selectedPlayerIdx: 0,
};

export const gameState = {
  gameStarted: false,
  players: [],
  /** Ordered player indices for turn progression (interleaved by team in Team Mode) */
  turnOrder: [],
  /** tileId → { owner: idx|null, level: 0..4, festivalBoost: bool } */
  properties: {},
  currentPlayerIdx: 0,
  /** Monotonically increasing turn counter to prevent duplicate/skipped turns in multiplayer */
  turnNumber: 1,
  economyBoost: null,
  resolvedChanceDrawId: null,
  /** 'ROLL' | 'MOVING' | 'MODAL' | 'WORLD_TOUR' | 'END' */
  phase: 'ROLL',
  doublesCount: 0,
  festivalPot: 0,
  turnTimeLeft: 15,
  activeInspectorTile: null,
  auction: null,
  pendingBuyTile: null,
  pendingDoubles: false,
  upgradesThisVisit: 0,
  netWorthHistory: [], // [{ turn: 0, time: '00:00', values: [2000000, 2000000] }]
};

export function cycleGameSpeed() {
  if (networkState && networkState.isMultiplayer) {
    matchSettings.gameSpeed = 1;
    if (typeof window !== 'undefined' && window.updateGameSpeedUI) window.updateGameSpeedUI();
    return 1;
  }
  const speeds = [1, 2, 4];
  const curIdx = speeds.indexOf(matchSettings.gameSpeed || 1);
  const nextSpeed = speeds[(curIdx + 1) % speeds.length];
  matchSettings.gameSpeed = nextSpeed;
  if (typeof window !== 'undefined' && window.updateGameSpeedUI) window.updateGameSpeedUI();
  return nextSpeed;
}

/** Animated cash displayed in the HUD (lags behind real cash for rolling effect) */
export const displayedCash = [2000000, 2000000, 2000000, 2000000, 2000000, 2000000];

export let lobbyPlayerCount = 2;
export function setLobbyPlayerCount(n) {
  lobbyPlayerCount = n;
  if (!matchSettings._startingCashCustomized) {
    matchSettings.startingCash = (n >= 4) ? 1_500_000 : 2_000_000;
  }
}

const SAVED_VOLUME = (typeof localStorage !== 'undefined') ? localStorage.getItem('WORLD_TYCOON_SOUND_VOLUME') : null;
const INITIAL_VOL = SAVED_VOLUME !== null ? Math.max(0, Math.min(1, parseFloat(SAVED_VOLUME))) : 0.55;

export let soundVolume = isNaN(INITIAL_VOL) ? 0.55 : INITIAL_VOL;
let lastNonZeroVolume = soundVolume > 0 ? soundVolume : 0.55;
export let soundEnabled = soundVolume > 0;

const audioChannelKeys = { music: 'WORLD_TYCOON_MUSIC_VOLUME', effects: 'WORLD_TYCOON_EFFECTS_VOLUME' };
export const audioChannelVolumes = { music: 1, effects: 1 };
for (const [channel, key] of Object.entries(audioChannelKeys)) {
  const value = typeof localStorage === 'undefined' ? NaN : parseFloat(localStorage.getItem(key));
  if (Number.isFinite(value)) audioChannelVolumes[channel] = Math.max(0, Math.min(1, value));
}

export function setAudioChannelVolume(channel, value) {
  if (!Object.hasOwn(audioChannelKeys, channel) || !Number.isFinite(value)) return;
  audioChannelVolumes[channel] = Math.max(0, Math.min(1, value));
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(audioChannelKeys[channel], String(audioChannelVolumes[channel]));
  }
}

export function toggleSoundEnabled() {
  soundEnabled = !soundEnabled;
  if (soundEnabled) {
    if (soundVolume === 0) soundVolume = lastNonZeroVolume || 0.55;
  }
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('WORLD_TYCOON_SOUND_VOLUME', (soundEnabled ? soundVolume : 0).toString());
  }
}

export function setSoundVolume(v) {
  const num = Math.max(0, Math.min(1, parseFloat(v)));
  soundVolume = isNaN(num) ? 0.75 : num;
  if (soundVolume > 0) {
    lastNonZeroVolume = soundVolume;
    soundEnabled = true;
  } else {
    soundEnabled = false;
  }
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('WORLD_TYCOON_SOUND_VOLUME', soundVolume.toString());
  }
}

export let matchSeconds = 0;
export function incrementMatchSeconds() { matchSeconds++; }
export function setMatchSeconds(sec) { matchSeconds = typeof sec === 'number' ? sec : 0; }

export let localPlayerIdx = 0;
export function setLocalPlayerIdx(idx) { localPlayerIdx = idx; }

/**
 * Returns true only when it is the local human player's active turn
 * and the game is in an actionable phase.
 */
export function isHumanTurnActionable() {
  if (networkState && networkState.isReconnecting) return false;
  const p = gameState.players ? gameState.players[gameState.currentPlayerIdx] : null;
  const mySlot = (networkState && networkState.isMultiplayer && typeof networkState.localPlayerIdx === 'number')
    ? networkState.localPlayerIdx
    : (typeof localPlayerIdx === 'number' ? localPlayerIdx : 0);
  if (!p || p.isAI || gameState.currentPlayerIdx !== mySlot) return false;
  return (gameState.phase === 'ROLL' || gameState.phase === 'END');
}

/**
 * Build deterministic turn order for a match.
 * In Team Mode, interleaves Team Red (0) and Team Blue (1) so turns strictly alternate
 * between teams even when players swap teams in the lobby.
 * @param {Array} players
 * @param {boolean} teamMode
 * @returns {number[]}
 */
export function buildTurnOrder(players = [], teamMode = false) {
  if (!Array.isArray(players) || players.length === 0) return [];
  if (!teamMode) {
    return players.map((_, idx) => idx);
  }

  const redIndices = [];
  const blueIndices = [];
  players.forEach((p, idx) => {
    const teamId = typeof p?.teamId === 'number' ? p.teamId : (idx % 2);
    if (teamId === 0) redIndices.push(idx);
    else blueIndices.push(idx);
  });

  const order = [];
  const maxLen = Math.max(redIndices.length, blueIndices.length);
  for (let i = 0; i < maxLen; i++) {
    if (i < redIndices.length) order.push(redIndices[i]);
    if (i < blueIndices.length) order.push(blueIndices[i]);
  }
  return order;
}

/**
 * Re-initialise game state for a fresh match with configured settings.
 * @param {number} count — number of players (2-4)
 */
export function resetGameStateForNewMatch(count) {
  gameState.players = [];
  const startCash = matchSettings.startingCash || 2_000_000;

  const isTeam = Boolean(matchSettings.teamMode);
  for (let i = 0; i < count; i++) {
    const cp = matchSettings.customPlayers[i] || PLAYER_THEMES[i];
    const teamId = cp.teamId !== undefined ? cp.teamId : (i % 2);
    const teamHex = teamId === 0 ? '#ef4444' : '#3b82f6';
    const teamChar = teamId === 0 ? 0xef4444 : 0x3b82f6;
    const colorHex = isTeam ? teamHex : (cp.colorHex || PLAYER_THEMES[i]?.colorHex || '#3b82f6');
    const parsedFromHex = colorHex ? parseInt(colorHex.replace('#', '0x'), 16) : null;
    const charColor = isTeam ? teamChar : ((typeof cp.charColor === 'number') ? cp.charColor : (parsedFromHex ?? PLAYER_THEMES[i]?.charColor ?? 0x3b82f6));

    if (isTeam) {
      if (matchSettings.customPlayers[i]) {
        matchSettings.customPlayers[i].colorHex = teamHex;
        matchSettings.customPlayers[i].charColor = teamChar;
        matchSettings.customPlayers[i].teamId = teamId;
      }
      if (PLAYER_THEMES[i]) {
        PLAYER_THEMES[i].colorHex = teamHex;
        PLAYER_THEMES[i].charColor = teamChar;
      }
    } else {
      if (matchSettings.customPlayers[i]) {
        matchSettings.customPlayers[i].colorHex = colorHex;
        matchSettings.customPlayers[i].charColor = charColor;
      }
      if (PLAYER_THEMES[i]) {
        PLAYER_THEMES[i].colorHex = colorHex;
        PLAYER_THEMES[i].charColor = charColor;
        PLAYER_THEMES[i].color = charColor;
      }
    }

    const isOnline = Boolean(networkState && networkState.isMultiplayer);
    const isConnectedPeer = isOnline && (
      Boolean(cp.isOnlinePeer) ||
      Boolean(cp.peerId) ||
      (networkState.isHost && i > 0 && cp.isAI === false)
    );

    let isAI = false;
    if (isOnline) {
      if (i === 0) {
        isAI = false;
      } else if (isConnectedPeer) {
        isAI = false;
        if (cp) {
          cp.isAI = false;
          cp.isOnlinePeer = true;
        }
      } else {
        isAI = cp.isAI !== undefined ? cp.isAI : true;
      }
    } else {
      isAI = cp.isAI !== undefined ? cp.isAI : (i > 0);
    }

    gameState.players.push({
      id: i,
      name: cp.name || PLAYER_THEMES[i].name,
      isAI,
      isOnlinePeer: isConnectedPeer,
      peerId: cp.peerId || null,
      teamId,
      colorHex,
      charColor,
      hatStyle: cp.hatStyle || 0,
      hatColor: cp.hatColor || PLAYER_THEMES[i]?.hatColor || 0x334155,
      cash: startCash,
      position: 0,
      inIsland: false,
      islandTurns: 0,
      bankrupt: false,
      bankruptOrder: null,
    });
    displayedCash[i] = startCash;
  }

  gameState.properties = {};
  BOARD_TILES.forEach(t => {
    if (t.type === 'city' || t.type === 'resort') {
      gameState.properties[t.id] = { owner: null, level: 0, festivalBoost: false };
    }
  });

  const turnOrder = buildTurnOrder(gameState.players, isTeam);
  gameState.turnOrder = turnOrder;
  gameState.currentPlayerIdx = turnOrder.length > 0 ? turnOrder[0] : 0;
  gameState.turnNumber = 1;
  gameState.economyBoost = null;
  gameState.resolvedChanceDrawId = null;
  gameState.phase = 'ROLL';
  gameState.victoryResult = null;
  gameState.festivalPot = 0;
  gameState.turnTimeLeft = matchSettings.turnDuration || 15;
  gameState.doublesCount = 0;
  gameState.auction = null;
  gameState.botAuctionProfiles = {};
  gameState.matchStats = {};
  gameState.pendingBuyTile = null;
  gameState.pendingDoubles = false;
  gameState.upgradesThisVisit = 0;
  gameState.activeInspectorTile = null;
  gameState.achievedMonopolies = {};
  gameState.gameStarted = true;
  matchSeconds = 0;
}
