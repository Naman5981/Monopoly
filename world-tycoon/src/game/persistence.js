/**
 * game/persistence.js
 * Match state persistence in localStorage and resume management.
 */

import { gameState, matchSettings, setupPlayers, setLobbyPlayerCount, displayedCash, matchSeconds, setMatchSeconds, isHumanTurnActionable, localPlayerIdx, buildTurnOrder } from './state.js';
import { BOARD_TILES, PLAYER_THEMES, applyBoardEdition } from './data.js';
import { fmtMoney } from './utils.js';
import { refreshTileTextureAndBuildings, spawnAllPlayerTokens3D, updatePlayerTokenPositions3D, showSpeechBubble, applyBoardStyle } from '../three/scene.js';
import { renderCornerHUDs, updateRollButtonsUI, revealGameHud, logEvent } from '../ui/hud.js';
import { updateModalSlice } from '../svelte/stores/modalStore.js';
import { updateLobbyStore } from '../svelte/stores/lobbyStore.js';
import { syncEconomyBoostHUD } from '../ui/hud/economyBoost.js';
import { playSFX, startAdaptiveMusic } from './audio.js';
import { resumeActiveTurn } from './engine.js';
import { recordNetWorthSnapshot } from './engine/turnCycle.js';
import { closeAllGameModals } from '../ui/modals/common.js';
import { networkState } from '../network/p2pState.js';

const STORAGE_KEY = 'WORLD_TYCOON_SAVED_MATCH_V1';

/**
 * Save complete snapshot of current match to localStorage.
 */
export function saveCurrentMatchToStorage() {
  if (!gameState.gameStarted || !gameState.players || gameState.players.length === 0) return;
  // Don't save if match already won (all except 1 bankrupt)
  const activePlayers = gameState.players.filter(p => !p.bankrupt);
  if (activePlayers.length <= 1) return;

  try {
    const data = {
      version: 1,
      timestamp: Date.now(),
      matchSeconds: matchSeconds || 0,
      matchSettings: {
        startingCash: matchSettings.startingCash,
        turnDuration: matchSettings.turnDuration,
        lightingTheme: matchSettings.lightingTheme,
        boardStyle: matchSettings.boardStyle,
        boardEdition: matchSettings.boardEdition,
        monopolySetsToWin: matchSettings.monopolySetsToWin,
        economyBoostEnabled: Boolean(matchSettings.economyBoostEnabled),
        lineMonopolyEnabled: Boolean(matchSettings.lineMonopolyEnabled),
        matchDurationMinutes: matchSettings.matchDurationMinutes,
        teamMode: Boolean(matchSettings.teamMode),
        teamCount: matchSettings.teamCount || 2,
        customPlayers: matchSettings.customPlayers,
        playerCount: gameState.players.length
      },
      gameState: {
        gameStarted: true,
        currentPlayerIdx: gameState.currentPlayerIdx,
        turnOrder: Array.isArray(gameState.turnOrder) && gameState.turnOrder.length === gameState.players.length
          ? [...gameState.turnOrder]
          : buildTurnOrder(gameState.players, Boolean(matchSettings.teamMode)),
        turnNumber: gameState.turnNumber || 1,
        economyBoost: gameState.economyBoost,
        phase: gameState.phase,
        turnTimeLeft: gameState.turnTimeLeft,
        festivalPot: gameState.festivalPot,
        doublesCount: gameState.doublesCount,
        achievedMonopolies: gameState.achievedMonopolies || {},
        players: gameState.players.map(p => ({ ...p })),
        properties: JSON.parse(JSON.stringify(gameState.properties)),
        netWorthHistory: Array.isArray(gameState.netWorthHistory)
          ? gameState.netWorthHistory.map(pt => ({
              turn: pt.turn,
              time: pt.time,
              values: Array.isArray(pt.values) ? [...pt.values] : []
            }))
          : []
      },
      displayedCash: [...displayedCash],
      isMultiplayer: Boolean(networkState.isMultiplayer),
      isHost: Boolean(networkState.isHost),
      roomCode: networkState.roomCode || null,
      localPlayerIdx: typeof localPlayerIdx === 'number' ? localPlayerIdx : (networkState.localPlayerIdx || 0)
    };

    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (err) {
    console.warn('[Persistence] Failed to save match:', err);
  }
}

/**
 * Check if a valid unfinished saved match exists in localStorage.
 */
export function getSavedMatchData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (data && data.gameState && data.gameState.gameStarted && Array.isArray(data.gameState.players)) {
      const active = data.gameState.players.filter(p => !p.bankrupt);
      if (active.length > 1) {
        return data;
      }
    }
    return null;
  } catch (e) {
    return null;
  }
}

/**
 * Remove saved match from storage.
 */
export function clearSavedMatch() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (_) {}
}

/**
 * Resume saved match into live game engine.
 */
export function resumeSavedMatch() {
  const data = getSavedMatchData();
  if (!data) return false;

  try {
    // 1. Restore match settings
    matchSettings.economyBoostEnabled = Boolean(data.matchSettings?.economyBoostEnabled);
    if (data.matchSettings) {
      matchSettings.startingCash = data.matchSettings.startingCash;
      matchSettings.turnDuration = data.matchSettings.turnDuration;
      matchSettings.lightingTheme = data.matchSettings.lightingTheme;
      if (typeof data.matchSettings.monopolySetsToWin === 'number') {
        matchSettings.monopolySetsToWin = data.matchSettings.monopolySetsToWin;
      }
      if (typeof data.matchSettings.lineMonopolyEnabled === 'boolean') {
        matchSettings.lineMonopolyEnabled = data.matchSettings.lineMonopolyEnabled;
      }
      if (typeof data.matchSettings.matchDurationMinutes === 'number') {
        matchSettings.matchDurationMinutes = data.matchSettings.matchDurationMinutes;
      }
      matchSettings.teamMode = Boolean(data.matchSettings.teamMode);
      matchSettings.gameMode = matchSettings.teamMode ? 'team' : 'solo';
      if (typeof data.matchSettings.teamCount === 'number') {
        matchSettings.teamCount = data.matchSettings.teamCount;
      }
      if (data.matchSettings.boardStyle) {
        matchSettings.boardStyle = data.matchSettings.boardStyle;
        applyBoardStyle(matchSettings.boardStyle);
      }
      if (data.matchSettings.boardEdition) {
        matchSettings.boardEdition = data.matchSettings.boardEdition;
        applyBoardEdition(matchSettings.boardEdition);
      }
      if (Array.isArray(data.matchSettings.customPlayers)) {
        // Mutate in-place so setupPlayers (aliased to matchSettings.customPlayers) stays in sync
        const restoredCustom = data.matchSettings.customPlayers.map(cp => ({ ...cp }));
        matchSettings.customPlayers.splice(0, matchSettings.customPlayers.length, ...restoredCustom);
      }
      const restoredCount = Number(data.matchSettings.playerCount || data.gameState.players?.length || 0);
      if (restoredCount >= 2 && restoredCount <= 8) {
        setLobbyPlayerCount(restoredCount);
      }
    }

    // 2. Restore game state
    gameState.gameStarted = true;
    gameState.currentPlayerIdx = data.gameState.currentPlayerIdx ?? 0;
    gameState.turnNumber = data.gameState.turnNumber || 1;
    gameState.economyBoost = data.gameState.economyBoost || null;
    // Always sanitize phase to ROLL so match doesn't hang if previously saved mid-action/mid-hop
    gameState.phase = 'ROLL';
    gameState.turnTimeLeft = data.gameState.turnTimeLeft || 15;
    gameState.festivalPot = data.gameState.festivalPot || 0;
    gameState.doublesCount = data.gameState.doublesCount || 0;
    gameState.achievedMonopolies = data.gameState.achievedMonopolies || {};
    gameState.players = data.gameState.players.map(p => ({ ...p }));
    gameState.properties = JSON.parse(JSON.stringify(data.gameState.properties));
    gameState.turnOrder = (Array.isArray(data.gameState.turnOrder) && data.gameState.turnOrder.length === gameState.players.length)
      ? [...data.gameState.turnOrder]
      : buildTurnOrder(gameState.players, Boolean(matchSettings.teamMode));
    gameState.netWorthHistory = Array.isArray(data.gameState.netWorthHistory)
      ? data.gameState.netWorthHistory.map(pt => ({
          turn: pt.turn,
          time: pt.time,
          values: Array.isArray(pt.values) ? [...pt.values] : []
        }))
      : [];
    if (gameState.netWorthHistory.length === 0) {
      recordNetWorthSnapshot();
    }

    // Synchronize teamMode, teamId, colorHex, charColor, and PLAYER_THEMES before 3D board & HUD render
    const isTeam = Boolean(matchSettings.teamMode);
    gameState.players.forEach((p, idx) => {
      const cp = matchSettings.customPlayers[idx] || setupPlayers[idx] || {};
      const teamId = typeof p.teamId === 'number'
        ? p.teamId
        : (typeof cp.teamId === 'number' ? cp.teamId : (idx % 2));
      p.teamId = teamId;

      const colorHex = isTeam
        ? (teamId === 0 ? '#ef4444' : '#3b82f6')
        : (p.colorHex || cp.colorHex || PLAYER_THEMES[idx]?.colorHex || '#3b82f6');
      const charColor = isTeam
        ? (teamId === 0 ? 0xef4444 : 0x3b82f6)
        : (typeof p.charColor === 'number'
          ? p.charColor
          : (typeof cp.charColor === 'number' ? cp.charColor : (PLAYER_THEMES[idx]?.charColor ?? 0x3b82f6)));

      p.colorHex = colorHex;
      p.charColor = charColor;

      if (matchSettings.customPlayers[idx]) {
        matchSettings.customPlayers[idx].teamId = teamId;
        matchSettings.customPlayers[idx].colorHex = colorHex;
        matchSettings.customPlayers[idx].charColor = charColor;
        if (p.name) matchSettings.customPlayers[idx].name = p.name;
        matchSettings.customPlayers[idx].isAI = Boolean(p.isAI);
      }
      if (PLAYER_THEMES[idx]) {
        PLAYER_THEMES[idx].teamId = teamId;
        PLAYER_THEMES[idx].colorHex = colorHex;
        PLAYER_THEMES[idx].charColor = charColor;
        PLAYER_THEMES[idx].color = charColor;
        if (p.name) PLAYER_THEMES[idx].name = p.name;
        PLAYER_THEMES[idx].isAI = Boolean(p.isAI);
        if (typeof p.hatColor === 'number') PLAYER_THEMES[idx].hatColor = p.hatColor;
        if (typeof p.hatStyle === 'number') PLAYER_THEMES[idx].hatStyle = p.hatStyle;
      }
    });

    // 3. Restore clock & displayed cash
    if (typeof data.matchSeconds === 'number') {
      setMatchSeconds(data.matchSeconds);
    }
    if (Array.isArray(data.displayedCash)) {
      displayedCash.splice(0, displayedCash.length, ...data.displayedCash);
    }

    // 4. Update 3D Scene
    BOARD_TILES.forEach(t => {
      refreshTileTextureAndBuildings(t.id);
    });
    spawnAllPlayerTokens3D();
    updatePlayerTokenPositions3D();

    // 5. Update HUD
    revealGameHud();
    renderCornerHUDs();
    updateRollButtonsUI(isHumanTurnActionable());

    // 6. Close all setup/resume modals
    closeAllGameModals();
    closeResumeModal();
    updateLobbyStore({ visible: false });

    try {
      playSFX('win');
      startAdaptiveMusic();
    } catch (_) {}
    showSpeechBubble('🎮 Match resumed! Welcome back!', 3000);
    logEvent(`💾 <strong>Unfinished match resumed</strong> from previous session.`);

    // 7. If this was a multiplayer match, attempt resilient P2P session resurrection
    if (data.isMultiplayer && data.roomCode) {
      if (data.isHost) {
        if (typeof window !== 'undefined' && typeof window.reconnectHostRoom === 'function') {
          window.reconnectHostRoom(data.roomCode);
        }
      } else {
        if (typeof window !== 'undefined' && typeof window.startGuestReconnectGracePeriod === 'function') {
          window.startGuestReconnectGracePeriod(data.roomCode, 30);
        }
      }
    } else {
      // Offline local continuation: ensure no phantom human players stall turn rotation
      const myIdx = (typeof localPlayerIdx === 'number' ? localPlayerIdx : 0);
      gameState.players.forEach((p, idx) => {
        if (idx !== myIdx && !p.isAI && data.isMultiplayer) {
          p.isAI = true;
        }
      });
    }

    // 8. Kick off the active turn immediately (starts AI dice roll timer or enables human roll)
    syncEconomyBoostHUD();
    resumeActiveTurn();

    return true;
  } catch (err) {
    console.error('[Persistence] Error resuming match:', err);
    clearSavedMatch();
    return false;
  }
}

/**
 * Open the "Resume Last Match?" dialog if a saved match is detected.
 */
export function checkAndPromptResumeMatch() {
  const data = getSavedMatchData();
  if (!data) return false;

  const curP = data.gameState.players[data.gameState.currentPlayerIdx] || data.gameState.players[0];
  const mins = String(Math.floor((data.matchSeconds || 0) / 60)).padStart(2, '0');
  const secs = String((data.matchSeconds || 0) % 60).padStart(2, '0');

  const players = (data.gameState.players || []).map((p, idx) => {
    const ownedCount = Object.values(data.gameState.properties || {}).filter(pr => pr && pr.owner === idx).length;
    return {
      name: p.name,
      colorHex: p.colorHex || '#6366f1',
      isAI: Boolean(p.isAI),
      cashFormatted: fmtMoney(p.cash),
      ownedCount
    };
  });

  updateModalSlice('resumeMatch', {
    visible: true,
    matchTimeFormatted: `${mins}:${secs}`,
    currentPlayerName: curP?.name || 'Player',
    currentPlayerColor: curP?.colorHex || '#10b981',
    isMultiplayer: Boolean(data.isMultiplayer),
    isHost: Boolean(data.isHost),
    roomCode: data.roomCode || '',
    players
  });

  return true;
}

export function closeResumeModal() {
  updateModalSlice('resumeMatch', { visible: false });
  const m = document.getElementById('modal-resume-match');
  if (m) {
    if (typeof anime !== 'undefined') anime.remove(m);
    m.classList.add('hidden');
    m.classList.remove('flex');
    m.style.setProperty('display', 'none', 'important');
    m.style.removeProperty('opacity');
    m.style.removeProperty('pointer-events');
  }
}
