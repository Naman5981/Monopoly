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

/**
 * Animate cash deduction on payer HUD card, streaming flying bills across screen,
 * and cash receipt pulse on receiver HUD card.
 */
export function animateRentTransferOnHUD(fromIdx, toIdx, amount, tileObj = null) {
  return new Promise(resolve => {
    const fromCard = document.getElementById(`hud-card-${fromIdx}`);
    const toCard = document.getElementById(`hud-card-${toIdx}`);
    const fromPlayer = gameState.players[fromIdx];
    const toPlayer = gameState.players[toIdx];

    if (globalThis.__WT_TEST__ || !fromCard || !toCard || !fromPlayer || !toPlayer) {
      if (!globalThis.__WT_TEST__) {
        spawnFloatingCashOnHUD(fromIdx, `-${fmtMoney(amount)}`, false);
        spawnFloatingCashOnHUD(toIdx, `+${fmtMoney(amount)}`, true);
      }
      resolve();
      return;
    }

    const fromRect = fromCard.getBoundingClientRect();
    const toRect = toCard.getBoundingClientRect();

    const startX = fromRect.left + fromRect.width / 2;
    const startY = fromRect.top + fromRect.height / 2;
    const endX = toRect.left + toRect.width / 2;
    const endY = toRect.top + toRect.height / 2;

    // 1. Shake payer card, trigger 3D token hurt recoil, set mood reactions, and pop deduction text
    fromCard.classList.add('hud-card-deduct');
    playSFX('payRent');
    setPlayerPortraitMood(fromIdx, 'crying', 3500);
    setPlayerPortraitMood(toIdx, 'smug', 3500);
    spawnFloatingCashOnHUD(fromIdx, `-${fmtMoney(amount)} Rent`, false);
    triggerTokenHurtAnimation(fromIdx);

    // Update bottom-center status pill in real-time
    setStatusPill(`💸 <strong>${fromPlayer.name}</strong> transferred <strong>${fmtMoney(amount)}</strong> rent to <strong>${toPlayer.name}</strong>`, { isThinking: false, durationMs: 4500 });

    const tile = tileObj || (fromPlayer && typeof fromPlayer.position === 'number' ? BOARD_TILES[fromPlayer.position] : null);
    const cityName = tile?.name || 'CITY';
    const groupColor = (tile?.group && GROUP_META[tile.group]) ? GROUP_META[tile.group].colorHex : '#f59e0b';

    // 2. Display declarative Svelte rent settlement pill
    showRentTransferBanner(fromPlayer.name, toPlayer.name, amount, fromIdx, toIdx, cityName, groupColor);

    // 3. Staggered flying engraved Dollar Bills & Gold Coins with multi-particle ballistic spring physics
    const billCount = 16;
    const duration = 1450;
    let landedCount = 0;

    function handleBillLand() {
      landedCount++;
      if (landedCount === 1) {
        toCard.classList.add('hud-card-receive');
        playSFX('receiveRent');
        animateHUDCardSpringAbsorb(toIdx);
      } else if (landedCount % 4 === 0) {
        playSFX('hop', 0.25);
        animateHUDCardSpringAbsorb(toIdx);
      }
    }

    for (let i = 0; i < billCount; i++) {
      addHudEffect({ kind: 'rent', startX, startY, endX, endY, duration, index: i, onLand: handleBillLand });
    }

    // 4. When bills stream into receiver card
    const totalFlightTime = billCount * 75 + duration;

    setTimeout(() => {
      fromCard.classList.remove('hud-card-deduct');
      spawnFloatingCashOnHUD(toIdx, `+${fmtMoney(amount)} Rent`, true);

      const fromEl = document.getElementById(`hud-cash-val-${fromIdx}`);
      const toEl = document.getElementById(`hud-cash-val-${toIdx}`);
      if (fromEl) fromEl.classList.add('text-rose-600');
      if (toEl) toEl.classList.add('text-emerald-600');

      setTimeout(() => {
        toCard.classList.remove('hud-card-receive');
        if (fromEl) fromEl.classList.remove('text-rose-600');
        if (toEl) toEl.classList.remove('text-emerald-600');
        resolve();
      }, 650);
    }, totalFlightTime - 80);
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
