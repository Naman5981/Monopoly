/**
 * ui/hud/cards.js
 * Corner player HUD cards rendering, cash displays, asset property badges, and rent transfer placards.
 */

import { PLAYER_THEMES, GROUP_META, TEAM_META, BOARD_TILES } from '../../game/data.js';
import { addHudEffect } from '../../svelte/stores/hudEffectsStore.js';
import { triggerBanner } from '../../svelte/stores/bannerStore.js';
import { gameState, displayedCash, matchSettings } from '../../game/state.js';
import { fmtMoney } from '../../game/utils.js';
import { ownsFullColorGroup, calculateTeamNetWorth, calculatePlayerNetWorth, isTeammate } from '../../game/rules.js';
import { triggerTokenHurtAnimation } from '../../three/scene.js';
import { networkState } from '../../network/p2p.js';
import { playSFX } from '../../game/audio.js';
import { animateHUDCardSpringAbsorb } from '../anim.js';
import { setPlayerPortraitMood, drawPortraitFrame, initPortraitRenderLoop } from '../portraitRenderer.js';
import { setStatusPill } from './statusPill.js';
import { showFloatingCash, updateHudState } from '../../svelte/stores/hudStore.js';

export { setPlayerPortraitMood, drawPortraitFrame } from '../portraitRenderer.js';

/** Render player HUD data for the Svelte card components. */
export function renderCornerHUDs() {
  initPortraitRenderLoop();
  const leftPlayers = [];
  const rightPlayers = [];

  const isTeamMode = Boolean(matchSettings.teamMode);
  const localPlayerIdx = networkState.isMultiplayer ? (networkState.localPlayerIdx || 0) : 0;
  const localPlayer = gameState.players[localPlayerIdx];
  const localTeamId = localPlayer?.teamId ?? 0;
  const enemyTeamId = (localTeamId === 0) ? 1 : 0;

  gameState.players.forEach((player, id) => {
    const theme = PLAYER_THEMES[id] || { colorHex: '#3b82f6' };
    displayedCash[id] = player.cash;
    const shownMoney = player.cash;
    const playerTeam = player.teamId !== undefined ? player.teamId : (id % 2);
    const isLeft = isTeamMode ? (playerTeam === localTeamId) : (id % 2 === 0);
    const isPartner = isTeamMode && (playerTeam === localTeamId) && (id !== localPlayerIdx);
    const teamHex = TEAM_META[playerTeam]?.colorHex || (playerTeam === 0 ? '#ef4444' : '#3b82f6');
    const colorHex = isTeamMode
      ? teamHex
      : (player.colorHex || matchSettings.customPlayers?.[id]?.colorHex || theme.colorHex);

    const playerRecord = {
      id,
      name: player.name,
      isAI: Boolean(player.isAI),
      isSelf: id === localPlayerIdx,
      isHost: networkState.isMultiplayer && id === 0,
      isCurrent: id === gameState.currentPlayerIdx,
      colorHex,
      cashFormatted: player.bankrupt ? 'OUT' : fmtMoney(shownMoney),
      inIsland: Boolean(player.inIsland),
      islandTurns: player.islandTurns || 0,
      bankrupt: Boolean(player.bankrupt),
      teamId: playerTeam,
      isPartner,
      isTeamMode
    };

    (isLeft ? leftPlayers : rightPlayers).push(playerRecord);


  });

  const aliveCount = gameState.players.filter(player => !player.bankrupt).length;
  const mySets = Object.keys(GROUP_META).filter(group => ownsFullColorGroup(0, group)).length;
  const targetSets = matchSettings.monopolySetsToWin || (isTeamMode ? 4 : 3);

  const rankedByNetWorth = gameState.players
    .map((p, idx) => ({ idx, bankrupt: Boolean(p.bankrupt), nw: calculatePlayerNetWorth(idx) }))
    .sort((a, b) => {
      if (a.bankrupt !== b.bankrupt) return a.bankrupt ? 1 : -1;
      return b.nw - a.nw;
    });
  const localRankEntryIdx = rankedByNetWorth.findIndex(entry => entry.idx === localPlayerIdx);
  const localRank = localRankEntryIdx >= 0 ? localRankEntryIdx + 1 : 1;
  const localNetWorth = localRankEntryIdx >= 0 ? rankedByNetWorth[localRankEntryIdx].nw : calculatePlayerNetWorth(localPlayerIdx);
  const localNetWorthFormatted = fmtMoney(localNetWorth);

  let leftTeamNetWorth = '$0';
  let rightTeamNetWorth = '$0';
  let leftTeamLabel = 'TEAM RED';
  let rightTeamLabel = 'TEAM BLUE';
  let leftTeamColor = '#ef4444';
  let rightTeamColor = '#3b82f6';

  if (isTeamMode) {
    const leftNw = calculateTeamNetWorth(localTeamId);
    const rightNw = calculateTeamNetWorth(enemyTeamId);
    leftTeamNetWorth = fmtMoney(leftNw);
    rightTeamNetWorth = fmtMoney(rightNw);
    const leftMeta = TEAM_META[localTeamId] || { name: 'TEAM RED', colorHex: '#ef4444' };
    const rightMeta = TEAM_META[enemyTeamId] || { name: 'TEAM BLUE', colorHex: '#3b82f6' };
    leftTeamLabel = leftMeta.name;
    rightTeamLabel = rightMeta.name;
    leftTeamColor = leftMeta.colorHex;
    rightTeamColor = rightMeta.colorHex;
  }

  updateHudState({
    playerCount: `${aliveCount}/${gameState.players.length}`,
    localRank,
    localNetWorthFormatted,
    monopolySets: `${mySets}/${targetSets} Sets`,
    isTeamMode,
    leftPlayers,
    rightPlayers,
    leftTeamNetWorth,
    rightTeamNetWorth,
    leftTeamLabel,
    rightTeamLabel,
    leftTeamColor,
    rightTeamColor
  });

  const leaderboard = typeof document !== 'undefined' ? document.getElementById('modal-leaderboard') : null;
  if (leaderboard && !leaderboard.classList.contains('hidden') && window.renderLeaderboardModal) {
    window.renderLeaderboardModal();
  }
}
/** Show a floating cash label next to a player's HUD card and pulse the card. */
export function spawnFloatingCashOnHUD(playerIdx, text, isGain = true) {
  const card = document.getElementById(`hud-card-${playerIdx}`);
  if (card) {
    const pulseClass = isGain ? 'hud-card-receive' : 'hud-card-deduct';
    card.classList.remove('hud-card-receive', 'hud-card-deduct');
    void card.offsetWidth;
    card.classList.add(pulseClass);
    setTimeout(() => {
      card?.classList.remove(pulseClass);
    }, 650);
  }
  const rect = card
    ? card.getBoundingClientRect()
    : { left: window.innerWidth / 2, top: 100, width: 120 };

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
  const rawLeft = rect.left + rect.width / 2;
  const clampedLeft = Math.max(72, Math.min(vw - 72, rawLeft));
  const clampedTop = Math.max(78, Math.min(vh - 48, rect.top + 12));

  showFloatingCash({ text, isGain, left: clampedLeft, top: clampedTop });
}

const rentFeedback = new WeakMap();

/** Match the authoritative packet to visual feedback already started on this client. */
export function consumeRentFeedback(fromIdx, toIdx, amount, tileId) {
  const player = gameState.players?.[fromIdx];
  const feedback = player && rentFeedback.get(player);
  if (!feedback || feedback.toIdx !== toIdx || feedback.amount !== amount ||
      feedback.tileId !== tileId || performance.now() > feedback.expiresAt) {
    return false;
  }
  rentFeedback.delete(player);
  return true;
}

/** Start rent feedback now and resolve when the first bill reaches the creditor. */
export function animateRentTransferOnHUD(fromIdx, toIdx, amount, tileObj = null) {
  if (globalThis.__WT_TEST__) return Promise.resolve();
  const fromPlayer = gameState.players[fromIdx];
  const toPlayer = gameState.players[toIdx];
  if (!fromPlayer || !toPlayer) return Promise.resolve();

  const wasInMatch = gameState.gameStarted;
  const tile = tileObj || BOARD_TILES[fromPlayer.position];
  if (networkState.isMultiplayer) {
    rentFeedback.set(fromPlayer, { toIdx, amount, tileId: tile?.id, expiresAt: performance.now() + 3000 });
  }

  // Start the pawn recoil and the debit pop on the same frame as the first bill.
  triggerTokenHurtAnimation(fromIdx);
  playSFX('payRent');
  setPlayerPortraitMood(fromIdx, 'crying', 3500);
  spawnFloatingCashOnHUD(fromIdx, `-${fmtMoney(amount)} Rent`, false);

  const cityName = tile?.name || 'CITY';
  const groupColor = GROUP_META[tile?.group]?.colorHex || '#f59e0b';
  showRentTransferBanner(fromPlayer.name, toPlayer.name, amount, fromIdx, toIdx, cityName, groupColor);
  setStatusPill(`💸 <strong>${fromPlayer.name}</strong> is paying <strong>${fmtMoney(amount)}</strong> rent to <strong>${toPlayer.name}</strong>`, { isThinking: false, durationMs: 4500 });

  const fromCard = document.getElementById(`hud-card-${fromIdx}`);
  const toCard = document.getElementById(`hud-card-${toIdx}`);
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  function showReceipt() {
    if ((wasInMatch && !gameState.gameStarted) ||
        gameState.players[fromIdx] !== fromPlayer || gameState.players[toIdx] !== toPlayer) return;
    playSFX('receiveRent');
    setPlayerPortraitMood(toIdx, 'smug', 3500);
    spawnFloatingCashOnHUD(toIdx, `+${fmtMoney(amount)} Rent`, true);
    if (toCard && !reducedMotion) animateHUDCardSpringAbsorb(toIdx);
  }

  if (!fromCard || !toCard || reducedMotion) {
    showReceipt();
    return Promise.resolve();
  }

  const fromRect = fromCard.getBoundingClientRect();
  const toRect = toCard.getBoundingClientRect();
  const duration = Math.round(620 / Math.max(1, matchSettings.gameSpeed || 1));
  const flight = {
    kind: 'rent',
    startX: fromRect.left + fromRect.width / 2,
    startY: fromRect.top + fromRect.height / 2,
    endX: toRect.left + toRect.width / 2,
    endY: toRect.top + toRect.height / 2,
    duration
  };

  return new Promise(resolve => {
    // A background tab or interrupted animation must still settle the transfer.
    let hasLanded = false;
    const fallback = setTimeout(firstArrival, duration + 150);

    function firstArrival() {
      if (hasLanded) return;
      hasLanded = true;
      clearTimeout(fallback);
      try {
        showReceipt();
      } finally {
        resolve();
      }
    }

    for (let index = 0; index < 8; index++) {
      addHudEffect({ ...flight, index, onLand: firstArrival });
    }
  });
}

export function showRentTransferBanner(fromName, toName, amount, fromIdx = null, toIdx = null, cityName = 'CITY', groupColor = '#f59e0b') {
  const fromTheme = (fromIdx !== null && PLAYER_THEMES[fromIdx]) ? PLAYER_THEMES[fromIdx] : { colorHex: '#f43f5e' };
  const toTheme = (toIdx !== null && PLAYER_THEMES[toIdx]) ? PLAYER_THEMES[toIdx] : { colorHex: '#10b981' };

  triggerBanner('rentTransfer', {
    fromName,
    toName,
    amount,
    amountFormatted: fmtMoney(amount),
    fromColor: fromTheme.colorHex,
    toColor: toTheme.colorHex,
    cityName,
    groupColor
  }, 2800);
}

if (typeof window !== 'undefined') {
  window.showRentTransferBanner = showRentTransferBanner;
}
