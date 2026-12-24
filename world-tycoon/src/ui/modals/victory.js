/**
 * ui/modals/victory.js
 * Victory screen celebration, play again rematch logic, return to lobby, and color-group monopoly celebrations.
 */

import { BOARD_TILES, GROUP_META, PLAYER_THEMES } from '../../game/data.js';
import { gameState, localPlayerIdx, matchSettings } from '../../game/state.js';
import { fmtMoney } from '../../game/utils.js';
import { syncEconomyBoostHUD } from '../hud/economyBoost.js';
import { playSFX, stopAdaptiveMusic } from '../../game/audio.js';
import { ownsFullColorGroup, checkNearMonopolyGroup, calculatePlayerNetWorth, calculateBaseTileRent, comparePlayerStandings } from '../../game/rules.js';
import { networkState, broadcastFullGameState, broadcastAction, broadcastReturnToLobby, broadcastStartOnlineMatch } from '../../network/p2p.js';
import { setMonopolyTileHighlights, setMonopolyThreatBeacon, resetCameraView } from '../../three/scene.js';
import { fireConfettiBurst, spawnAnimatedReaction, startVictoryCelebration, stopVictoryCelebration } from '../../three/effects.js';
import { logEvent } from '../hud.js';
import { buildNetWorthChartData } from './leaderboard.js';
import { buildMatchAwards } from '../../game/matchStats.js';
import { engineCallbacks, closeAllGameModals, isLobbyScreenActive } from './common.js';
import { ARCHETYPES } from '../setup.js';
import { animateModalPunchIn } from '../anim.js';
import { playVictoryCinematicOrbit, playMonopolyThreatCinematic, playMonopolyGroupFocus, cancelActiveCutscene } from '../../three/theatre.js';
import { getTileWorldPosition } from '../../three/board/coords.js';
import { updateLobbyStore } from '../../svelte/stores/lobbyStore.js';
import { context } from '../../three/core/context.js';
import { setPlayerPortraitMood } from '../portraitRenderer.js';
import { get } from 'svelte/store';
import { modalStore, updateModalSlice } from '../../svelte/stores/modalStore.js';
import { triggerBanner } from '../../svelte/stores/bannerStore.js';

let monopolyCloseTimer = null;

function modalIsVisible(modalKey) {
  return Boolean(get(modalStore)[modalKey]?.visible);
}

/* ─────────────────────────────────────────────────────────────────────────────
   VICTORY CELEBRATION MODAL
───────────────────────────────────────────────────────────────────────────── */
export function showVictoryModal(winner, victoryDetails = null) {
  if (gameState.phase === 'VICTORY' && modalIsVisible('victory')) return;

  // Set phase to VICTORY to immediately freeze turn timer, dice rolls, and AI action loops
  gameState.phase = 'VICTORY';
  syncEconomyBoostHUD();
  stopAdaptiveMusic();

  // Cancel all pending timers (AI rolls, auto-end turn, etc.)
  if (typeof window.cancelAllGameTimers === 'function') {
    window.cancelAllGameTimers();
  }

  // Ensure lobby screen is hidden via reactive store so victory dialog box is unconditionally visible
  updateLobbyStore({ visible: false });

  updateModalSlice('monopolyCelebration', { visible: false });

  updateModalSlice('victory', { visible: true });
  animateModalPunchIn('#victory-card');
  playSFX('matchVictory');

  const winnerObj = winner || (gameState.players && gameState.players.find(p => !p.bankrupt)) || (gameState.players && gameState.players[0]) || { id: 0, name: 'Player 1', cash: 5000000 };
  const winnerIndex = winnerObj.id !== undefined ? winnerObj.id : (gameState.players ? gameState.players.indexOf(winnerObj) : 0);
  const { type, title, desc, teamId } = victoryDetails || {};
  gameState.victoryResult = { winnerIndex, type, title, desc, teamId };
  if (networkState.isMultiplayer && networkState.isHost) broadcastFullGameState();
  const myLocalIdx = networkState.isMultiplayer ? networkState.localPlayerIdx : (typeof localPlayerIdx === 'number' ? localPlayerIdx : 0);
  const isLocalHuman = (winnerIndex === myLocalIdx) && !winnerObj.isAI;

  const titleByVictoryType = {
    triple_monopoly: isLocalHuman ? 'TRIPLE MONOPOLY!' : `${winnerObj.name || 'Player'} TRIPLE WIN!`,
    line_monopoly: isLocalHuman ? 'LINE MONOPOLY!' : `${winnerObj.name || 'Player'} LINE WIN!`,
    net_worth_time: isLocalHuman ? 'RICHEST TYCOON!' : `${winnerObj.name || 'Player'} WON!`
  };
  const winnerPropertyCount = BOARD_TILES.filter(tile => gameState.properties[tile.id]?.owner === winnerIndex).length;
  const winnerNetWorth = calculatePlayerNetWorth(winnerIndex);
  const accoladeIcons = { triple_monopoly: '🏙️', line_monopoly: '🌎', net_worth_time: '💰' };

  // Calculate ranked standings for leaderboard list
  const players = gameState.players || [];
  const standings = players.map((p, idx) => {
    const netWorth = calculatePlayerNetWorth(idx);
    let ownedPropsCount = 0;
    if (gameState.properties) {
      for (const t of BOARD_TILES) {
        if (gameState.properties[t.id]?.owner === idx) ownedPropsCount++;
      }
    }
    const theme = PLAYER_THEMES[idx] || { colorHex: p.colorHex || '#6c5ce7' };
    return {
      id: idx,
      name: p.name,
      colorHex: p.colorHex || theme.colorHex,
      teamId: p.teamId,
      netWorth,
      netWorthFormatted: fmtMoney(netWorth),
      cashFormatted: fmtMoney(p.cash || 0),
      citiesCount: ownedPropsCount,
      bankrupt: Boolean(p.bankrupt),
      bankruptOrder: p.bankruptOrder ?? null,
      isWinner: idx === winnerIndex
    };
  });

  standings.sort(comparePlayerStandings);

  const rankedStandings = standings.map((s, i) => ({
    ...s,
    rank: i + 1,
    medal: i === 0 ? '🥇' : (i === 1 ? '🥈' : (i === 2 ? '🥉' : `#${i + 1}`))
  }));

  const winnerTheme = PLAYER_THEMES[winnerIndex] || {};
  const winnerColorHex = winnerObj.colorHex || winnerTheme.colorHex || '#3b82f6';

  updateModalSlice('victory', {
    visible: true,
    title: titleByVictoryType[victoryDetails?.type] || (isLocalHuman ? 'YOU WON!' : `${winnerObj.name || 'Player'} WON!`),
    subtitle: victoryDetails?.title || (isLocalHuman ? 'Supreme World Real Estate Tycoon' : 'Master of the Global Board'),
    accoladeTitle: victoryDetails?.title || 'GLOBAL TYCOON SUPREMACY!',
    accoladeDesc: victoryDetails?.desc || 'All rival tycoons bankrupted. You rule the entire global real estate empire!',
    accoladeIcon: accoladeIcons[victoryDetails?.type] || '👑',
    winnerColorHex,
    isTeamMode: Boolean(matchSettings.teamMode),
    winningTeamId: victoryDetails?.teamId ?? null,
    turnNumber: gameState.turnNumber || 1,
    winnerNetWorthFormatted: fmtMoney(winnerNetWorth),
    finalCashFormatted: fmtMoney(winnerObj.cash || 0),
    empireCitiesCount: `${winnerPropertyCount} Cities`,
    standings: rankedStandings,
    awards: buildMatchAwards(),
    multiplayerStatus: '',
    playAgainText: 'PLAY AGAIN',
    playAgainDisabled: false
  });

  try {
    updateModalSlice('victory', { historyChart: buildNetWorthChartData() });
  } catch (chartErr) {
    console.warn('[Victory] Timeline chart render fallback:', chartErr);
  }

  startVictoryCelebration();
  playVictoryCinematicOrbit(2300);
  const winnerIdx = winnerObj.id !== undefined ? winnerObj.id : (gameState.players ? gameState.players.indexOf(winnerObj) : 0);
  setPlayerPortraitMood(winnerIdx, 'cheering', 15000);
  (gameState.players || []).forEach((p, idx) => {
    if (idx !== winnerIdx) {
      setPlayerPortraitMood(idx, p.bankrupt ? 'bankrupt' : 'crying', 15000);
    }
  });
}

export function handlePlayAgainAction() {
  if (networkState.isMultiplayer && !networkState.isHost) {
    const myName = (matchSettings.customPlayers[networkState.localPlayerIdx] || {}).name || 'Tycoon Friend';
    broadcastAction('ACTION_REQUEST_PLAY_AGAIN', {
      playerName: myName
    });
    updateModalSlice('victory', {
      playAgainText: 'WAITING FOR HOST...',
      playAgainDisabled: true,
      multiplayerStatus: 'Rematch requested! Waiting for Room Host to start...'
    });
    playSFX('hop');
    logEvent('⏳ Rematch requested from Room Host.');
    return;
  }

  cancelActiveCutscene();
  stopVictoryCelebration();
  updateModalSlice('victory', {
    visible: false,
    playAgainText: 'PLAY AGAIN',
    playAgainDisabled: false,
    playAgainHighlight: false
  });
  closeAllGameModals();

  if (networkState.isMultiplayer && networkState.isHost) {
    broadcastStartOnlineMatch();
  }

  if (engineCallbacks.startNewMatch) {
    engineCallbacks.startNewMatch();
  } else if (window.startNewMatch) {
    window.startNewMatch();
  }
}

export function handleReturnToLobbyFromVictory() {
  cancelActiveCutscene();
  stopVictoryCelebration();
  updateModalSlice('victory', { visible: false });
  closeAllGameModals();

  if (engineCallbacks.terminateMatchAndReturnToLobby) {
    engineCallbacks.terminateMatchAndReturnToLobby();
  } else if (typeof window.terminateMatchAndReturnToLobby === 'function') {
    window.terminateMatchAndReturnToLobby();
  } else {
    gameState.gameStarted = false;
    gameState.phase = 'SETUP';

    if (networkState.isMultiplayer) {
      if (networkState.isHost) {
        broadcastReturnToLobby();
        logEvent('👑 Table Host brought all room players back to the lobby.');
      } else {
        broadcastAction('ACTION_GUEST_LOBBY', {
          senderIdx: networkState.localPlayerIdx
        });
        logEvent('🚪 Returned to room lobby.');
      }
    }

    if (window.openLandingSetupScreen) {
      window.openLandingSetupScreen();
    } else if (window.openSetupModal) {
      window.openSetupModal();
    }
  }
}

export function closeVictoryAndPlayAgain() {
  handlePlayAgainAction();
}

/* ─────────────────────────────────────────────────────────────────────────────
   MONOPOLY CELEBRATION MODAL (better-ui)
───────────────────────────────────────────────────────────────────────────── */
export function openMonopolyCelebrationModal(playerIdx, groupKey) {
  if (isLobbyScreenActive()) return;
  if (typeof cancelActiveCutscene === 'function') {
    cancelActiveCutscene(false);
  }
  if (typeof setMonopolyThreatBeacon === 'function') {
    setMonopolyThreatBeacon(null, false);
  }
  const p = (gameState.players && gameState.players[playerIdx]) || { name: 'Player 1', colorHex: '#ef4444' };
  const group = GROUP_META[groupKey];
  if (!group) return;
  const arch = ARCHETYPES ? ARCHETYPES[p.hatStyle || 0] : null;
  const avatarIcon = arch?.icon || '🎩';
  const avatarInitial = p.name || 'YOU';

  // 2. Authoritative Deed Cards Data for Svelte 5 MonopolyCelebrationModal
  const groupTiles = BOARD_TILES.filter(t => t.group === groupKey);
  const deedCards = groupTiles.map(t => {
    let effectiveRent = 0;
    if (typeof calculateBaseTileRent === 'function') {
      effectiveRent = calculateBaseTileRent(t.id);
    }
    if (!effectiveRent) {
      const baseRent = t.rent ? (Array.isArray(t.rent) ? t.rent[0] : t.rent) : (t.price ? Math.round(t.price * 0.1) : 50000);
      effectiveRent = (baseRent || 50000) * 2;
    }
    return {
      name: t.name,
      rentFormatted: fmtMoney(effectiveRent),
      colorHex: group.hex
    };
  });

  updateModalSlice('monopolyCelebration', {
    visible: true,
    winnerName: p.name,
    groupName: group.name,
    isResortSet: groupKey === 'resorts',
    groupColor: group.hex,
    playerColor: p.colorHex || '#ef4444',
    avatarInitial,
    avatarIcon,
    deedCards
  });

  playSFX('monopoly');
  if (typeof window !== 'undefined') {
    fireConfettiBurst(window.innerWidth / 2, window.innerHeight * 0.45, 120);
    spawnAnimatedReaction('money');
  }
  setMonopolyTileHighlights(groupTiles.map(t => t.id), group.hex);
  if (context.camera) {
    playMonopolyGroupFocus(groupTiles.map(t => t.id), 3600);
  }

  clearTimeout(monopolyCloseTimer);
  monopolyCloseTimer = setTimeout(closeMonopolyModal, 4800);

  logEvent(`👑 <strong>${p.name}</strong> completed the <strong>${group.name}</strong>!${groupKey === 'resorts' ? ' Resort rents increased!' : ' All cities collect <strong>2× Rent</strong>!'}`);
}

export function closeMonopolyModal() {
  clearTimeout(monopolyCloseTimer);
  monopolyCloseTimer = null;
  updateModalSlice('monopolyCelebration', { visible: false });
  if (typeof setMonopolyTileHighlights === 'function') {
    setMonopolyTileHighlights([]);
  }
  if (typeof setMonopolyThreatBeacon === 'function') {
    setMonopolyThreatBeacon(null, false);
  }
  if (typeof cancelActiveCutscene === 'function') {
    cancelActiveCutscene(true);
  } else if (typeof resetCameraView === 'function') {
    resetCameraView();
  }
}

export async function triggerMonopolyThreatAlert(playerIdx, groupKey, missingTileId) {
  if (isLobbyScreenActive()) return;
  const player = (gameState.players && gameState.players[playerIdx]) || { name: 'Player', colorHex: '#ef4444' };
  const missingTile = BOARD_TILES[missingTileId];
  const group = GROUP_META[groupKey];
  if (!missingTile || !group) return;

  // 1. Play procedural tension sting
  playSFX('monopolyThreat', 1.0, getTileWorldPosition(missingTileId));

  // 2. Trigger declarative Svelte banner overlay (high-contrast, Anime.js orchestrated)
  const baseRent = missingTile.rent ? (Array.isArray(missingTile.rent) ? missingTile.rent[0] : missingTile.rent) : (missingTile.price ? Math.round(missingTile.price * 0.1) : 50000);
  const isResortSet = missingTile.type === 'resort';
  const boostedRent = isResortSet ? missingTile.rent[1] : (baseRent || 50000) * 2;

  triggerBanner('monopolyThreat', {
    playerName: player.name,
    playerColor: player.colorHex || '#ef4444',
    missingCityName: missingTile.name,
    groupName: group.name,
    groupColor: group.hex,
    missingTileId,
    isResortSet,
    priceFormatted: fmtMoney(missingTile.price || 0),
    baseRentFormatted: fmtMoney(baseRent),
    boostedRentFormatted: `${fmtMoney(boostedRent)} / visit`
  }, 5200);

  // 3. Log event in HUD
  logEvent(`⚠️ <strong>MONOPOLY THREAT!</strong> <strong>${player.name}</strong> needs <strong>${missingTile.name}</strong> to complete the <strong>${group.name}</strong>!${isResortSet ? ' Resort rents will increase!' : ' Rent will DOUBLE (2×)!'}`);

  // 4. Smooth 4.2-second 3D camera pan & golden beacon focus
  if (context.camera) {
    await playMonopolyThreatCinematic(missingTileId, 4200);
  }
}

export function checkAndTriggerMonopolyThreat(playerIdx, groupKey) {
  if (!groupKey || isLobbyScreenActive()) return { triggered: false };
  if (!gameState.triggeredMonopolyThreats) gameState.triggeredMonopolyThreats = {};

  const threatKey = `${playerIdx}_${groupKey}`;
  if (gameState.triggeredMonopolyThreats[threatKey]) return { triggered: false };

  const status = checkNearMonopolyGroup(playerIdx, groupKey);
  if (status.isNear && status.missingTile) {
    gameState.triggeredMonopolyThreats[threatKey] = true;
    try {
      triggerMonopolyThreatAlert(playerIdx, groupKey, status.missingTile.id);
    } catch (err) {
      console.warn('[MonopolyThreatAlert] Error triggering alert:', err);
    }

    if (networkState.isMultiplayer) {
      broadcastAction('ACTION_MONOPOLY_THREAT', {
        playerIdx,
        groupKey,
        missingTileId: status.missingTile.id
      });
    }
    return { triggered: true, missingTileId: status.missingTile.id };
  }
  return { triggered: false };
}

export function checkAndTriggerMonopoly(playerIdx, groupKey) {
  if (!groupKey) return { monopoly: false, threat: false };
  if (!gameState.achievedMonopolies) gameState.achievedMonopolies = {};

  const key = `${playerIdx}_${groupKey}`;
  if (gameState.achievedMonopolies[key]) return { monopoly: false, threat: false };

  if (ownsFullColorGroup(playerIdx, groupKey)) {
    gameState.achievedMonopolies[key] = true;
    try {
      openMonopolyCelebrationModal(playerIdx, groupKey);
    } catch (err) {
      console.warn('[MonopolyCelebration] Error opening celebration modal:', err);
    }
    if (networkState.isMultiplayer) {
      broadcastAction('ACTION_MONOPOLY', { playerIdx, groupKey });
    }
    return { monopoly: true, threat: false };
  } else {
    const threatResult = checkAndTriggerMonopolyThreat(playerIdx, groupKey);
    return { monopoly: false, threat: Boolean(threatResult?.triggered), missingTileId: threatResult?.missingTileId };
  }
}

if (typeof window !== 'undefined') {
  window.openMonopolyCelebrationModal = openMonopolyCelebrationModal;
  window.closeMonopolyModal = closeMonopolyModal;
  window.triggerMonopolyCelebration = (group = 'brown', pIdx = 0) => openMonopolyCelebrationModal(pIdx, group);
  window.triggerMonopolyThreatAlert = triggerMonopolyThreatAlert;
  window.checkAndTriggerMonopolyThreat = checkAndTriggerMonopolyThreat;
}
