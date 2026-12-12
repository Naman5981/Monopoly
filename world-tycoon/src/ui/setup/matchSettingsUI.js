/**
 * ui/setup/matchSettingsUI.js
 * Match settings buttons: Starting Cash, Turn Timer, Duration, Atmosphere, Board Styles & Editions, and Color Swatches.
 */

import { gameState, matchSettings, lobbyPlayerCount, setupPlayers } from '../../game/state.js';
import { applyBoardEdition, PLAYER_THEMES } from '../../game/data.js';
import { playSFX } from '../../game/audio.js';
import { applyLightingMode } from '../../three/effects.js';
import { getSceneLighting, applyBoardStyle, refreshAllTileTexturesAndMaterials, updateLobbyHeroAvatar } from '../../three/scene.js';
import { networkState, broadcastLobbySettings, broadcastAction } from '../../network/p2p.js';
import { CANDY_PALETTE, canCurrentPlayerChangeColor, selectedSetupPlayerIdx } from './playerCustomization.js';
import { updateLobbyStore } from '../../svelte/stores/lobbyStore.js';
import { updateHudState } from '../../svelte/stores/hudStore.js';
import { validateTeamModeBalance } from '../../game/rules.js';

const MATCH_DURATION_OPTIONS = [15, 30, 45, 60, 75];

export function setStartingCash(amt) {
  if (networkState.isMultiplayer && !networkState.isHost) return;
  matchSettings.startingCash = amt;
  renderMatchSettingButtons();
  playSFX('uiTap');
  if (networkState.isMultiplayer && networkState.isHost) {
    broadcastLobbySettings();
  }
}

export function stepDecisionTime(delta) {
  if (networkState.isMultiplayer && !networkState.isHost) return;
  const cur = matchSettings.turnDuration || 20;
  matchSettings.turnDuration = Math.max(10, Math.min(60, cur + delta * 5));
  renderMatchSettingButtons();
  playSFX('uiTap');
  if (networkState.isMultiplayer && networkState.isHost) {
    broadcastLobbySettings();
  }
}

export function setEconomyBoostEnabled(enabled) {
  if (gameState.gameStarted || (networkState.isMultiplayer && !networkState.isHost)) return;
  matchSettings.economyBoostEnabled = Boolean(enabled);
  renderMatchSettingButtons();
  if (networkState.isMultiplayer) broadcastLobbySettings();
}

export function stepMatchDuration(delta) {
  if (networkState.isMultiplayer && !networkState.isHost) return;
  const cur = matchSettings.matchDurationMinutes || 15;
  const idx = MATCH_DURATION_OPTIONS.indexOf(cur);
  const nextIdx = Math.max(0, Math.min(MATCH_DURATION_OPTIONS.length - 1, (idx === -1 ? 0 : idx) + delta));
  matchSettings.matchDurationMinutes = MATCH_DURATION_OPTIONS[nextIdx];
  renderMatchSettingButtons();
  playSFX('uiTap');
  if (networkState.isMultiplayer && networkState.isHost) {
    broadcastLobbySettings();
  }
}

export function stepAtmosphere(delta) {
  if (networkState.isMultiplayer && !networkState.isHost) return;
  if (matchSettings.boardStyle === 'cyberpunk') return; // Sunset and Night are removed from Cyber
  const modes = ['day', 'sunset', 'night'];
  const curIdx = modes.indexOf(matchSettings.lightingTheme || 'day');
  const nextIdx = (curIdx + delta + modes.length) % modes.length;
  setAtmosphereMode(modes[nextIdx]);
}

export const stepMatchLength = stepAtmosphere;

export function setTurnTimerDuration(sec) {
  if (networkState.isMultiplayer && !networkState.isHost) return;
  matchSettings.turnDuration = sec;
  renderMatchSettingButtons();
  playSFX('uiTap');
  if (networkState.isMultiplayer && networkState.isHost) {
    broadcastLobbySettings();
  }
}

export function setAtmosphereMode(mode) {
  if (networkState.isMultiplayer && !networkState.isHost) return;
  if (matchSettings.boardStyle === 'cyberpunk') {
    mode = 'day';
  }
  matchSettings.lightingTheme = mode;
  applyLightingMode(mode, getSceneLighting());
  renderMatchSettingButtons();
  playSFX('uiTap');
  if (networkState.isMultiplayer && networkState.isHost) {
    broadcastLobbySettings();
  }
}

export function setBoardStyle(style) {
  if (networkState.isMultiplayer && !networkState.isHost) return;
  if (['wood', 'cyberpunk', 'elegant'].includes(style)) {
    matchSettings.boardStyle = style;
    if (style === 'cyberpunk') {
      matchSettings.lightingTheme = 'day';
    }
    applyBoardStyle(style);
    renderMatchSettingButtons();
    playSFX('uiTap');
    if (networkState.isMultiplayer && networkState.isHost) {
      broadcastLobbySettings();
    }
  }
}

export function cycleBoardStyle() {
  if (networkState.isMultiplayer && !networkState.isHost) return;
  const styles = ['wood', 'cyberpunk', 'elegant'];
  const curIdx = styles.indexOf(matchSettings.boardStyle || 'wood');
  const nextStyle = styles[(curIdx + 1) % styles.length];
  setBoardStyle(nextStyle);
}

export function setBoardEdition(edition) {
  if (networkState.isMultiplayer && !networkState.isHost) return;
  if (['world', 'rajasthan'].includes(edition)) {
    matchSettings.boardEdition = edition;
    applyBoardEdition(edition);
    refreshAllTileTexturesAndMaterials();
    renderMatchSettingButtons();
    playSFX('uiTap');
    if (networkState.isMultiplayer && networkState.isHost) {
      broadcastLobbySettings();
      broadcastAction('ACTION_SYNC_BOARD_EDITION', { boardEdition: edition });
    }
  }
}

export function cycleBoardEdition() {
  if (networkState.isMultiplayer && !networkState.isHost) return;
  const editions = ['world', 'rajasthan'];
  const curIdx = editions.indexOf(matchSettings.boardEdition || 'world');
  const nextEdition = editions[(curIdx + 1) % editions.length];
  setBoardEdition(nextEdition);
}

export function setTeamMode(enabled) {
  if (networkState.isMultiplayer && !networkState.isHost) return;
  matchSettings.teamMode = Boolean(enabled);
  if (matchSettings.teamMode) {
    matchSettings.monopolySetsToWin = 4;
    matchSettings.customPlayers.forEach((p, idx) => {
      if (p.teamId === undefined) p.teamId = idx % 2;
      const teamHex = p.teamId === 0 ? '#ef4444' : '#3b82f6';
      const teamChar = p.teamId === 0 ? 0xef4444 : 0x3b82f6;
      p.colorHex = teamHex;
      p.charColor = teamChar;
      if (PLAYER_THEMES[idx]) {
        PLAYER_THEMES[idx].colorHex = teamHex;
        PLAYER_THEMES[idx].charColor = teamChar;
      }
      if (setupPlayers[idx]) {
        setupPlayers[idx].teamId = p.teamId;
        setupPlayers[idx].colorHex = teamHex;
        setupPlayers[idx].charColor = teamChar;
      }
    });
  } else {
    matchSettings.monopolySetsToWin = 3;
  }
  const curP = matchSettings.customPlayers[selectedSetupPlayerIdx] || matchSettings.customPlayers[0];
  if (curP) {
    updateLobbyHeroAvatar(curP.hatStyle || 0, curP.colorHex || '#3b82f6', curP.charColor || 0x3b82f6);
  }
  playSFX('uiTap');
  renderMatchSettingButtons();
  if (typeof window !== 'undefined' && window.renderPlayerCards) {
    window.renderPlayerCards();
  }
  if (networkState.isMultiplayer && networkState.isHost) {
    broadcastLobbySettings();
  }
}

export function toggleTeamMode() {
  setTeamMode(!matchSettings.teamMode);
}

if (typeof window !== 'undefined') {
  window.setTeamMode = setTeamMode;
  window.toggleTeamMode = toggleTeamMode;
}

export function renderMatchSettingButtons() {
  const isGuest = networkState.isMultiplayer && !networkState.isHost;
  const isCyber = (matchSettings.boardStyle === 'cyberpunk');
  const curAtmo = matchSettings.lightingTheme || 'day';

  // Reactive Svelte 5 Lobby & HUD Store synchronization
  const isTeamMode = Boolean(matchSettings.teamMode);
  const teamValidation = isTeamMode
    ? validateTeamModeBalance(lobbyPlayerCount, matchSettings.customPlayers)
    : { valid: true, error: null };

  updateHudState({
    boardStyle: matchSettings.boardStyle || 'wood',
    boardEdition: matchSettings.boardEdition || 'world'
  });

  updateLobbyStore({
    startingCash: matchSettings.startingCash || 2000000,
    decisionTime: matchSettings.turnDuration || 20,
    matchDuration: matchSettings.matchDurationMinutes || 15,
    economyBoostEnabled: matchSettings.economyBoostEnabled,
    boardEdition: matchSettings.boardEdition || 'world',
    boardStyle: matchSettings.boardStyle || 'wood',
    lightingTheme: curAtmo,
    atmosphereDesc: (curAtmo === 'night') ? 'Night' : ((curAtmo === 'sunset') ? 'Sunset' : 'Morning'),
    isMultiplayer: Boolean(networkState.isMultiplayer),
    isHost: !isGuest,
    isTeamMode,
    isTeamBalanceValid: teamValidation.valid,
    teamBalanceError: teamValidation.error,
    monopolySetsToWin: matchSettings.monopolySetsToWin || (isTeamMode ? 4 : 3)
  });
}
