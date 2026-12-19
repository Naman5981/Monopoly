/**
 * game/debug/actions.js
 * Granular debugging operations: rolls, teleports, ownership, cash, turns, and AI freezing.
 */

import { updateDebugStore } from '../../svelte/stores/debugStore.js';
import { BOARD_TILES, GROUP_META, CHANCE_WHEEL_PRIZES, BOARD_EDITIONS } from '../data.js';
import { gameState, displayedCash, debugState, matchSettings, isHumanTurnActionable } from '../state.js';
import { fmtMoney } from '../utils.js';
import { playSFX } from '../audio.js';
import { checkVictoryConditions, buildTurnOrder, markPlayerBankrupt } from '../rules.js';
import {
  refreshTileTextureAndBuildings,
  refreshTileAndGroup,
  updatePlayerTokenPositions3D,
  showSpeechBubble,
  playCityFreeUpgradeAnimation
} from '../../three/scene.js';
import {
  renderCornerHUDs,
  logEvent,
  spawnFloatingCashOnHUD,
  updateRollButtonsUI
} from '../../ui/hud.js';
import {
  openChanceWheelModal,
  openBuyCityModal,
  openBuyoutCityModal,
  openUpgradeCityModal,
  startSoldPropertiesAuctionSequence,
  openFestivalBoostModal,
  openMonopolyCelebrationModal,
  checkAndTriggerMonopoly,
  showVictoryModal,
  closeAllGameModals
} from '../../ui/modals.js';
import { bannerStore } from '../../svelte/stores/bannerStore.js';
import { modalStore } from '../../svelte/stores/modalStore.js';
import { animateBuyoutHostileStamp, animatePlayerEliminatedBanner } from '../../ui/anim/banners.js';

/** Return the Chance prize list for the currently active board edition. */
export function getActiveEditionChancePrizes() {
  const edition = matchSettings?.boardEdition && BOARD_EDITIONS[matchSettings.boardEdition];
  return edition?.chancePrizes || CHANCE_WHEEL_PRIZES;
}
import {
  executePlayerRoll,
  evaluateTileLanding,
  hopPlayerSteps3D,
  advanceTurn,
  cancelAllGameTimers,
  startNewMatch,
  applyChancePrize
} from '../engine.js';
import { fireConfettiBurst, spawnAnimatedReaction } from '../../three/effects.js';
import { advanceEconomyBoost, createEconomyBoost } from '../economyBoost.js';
import { syncEconomyBoostHUD } from '../../ui/hud/economyBoost.js';
import { networkState, broadcastFullGameState } from '../../network/p2p.js';
import { saveCurrentMatchToStorage } from '../persistence.js';

export function debugSetEconomyBoost(enabled) {
  if (!gameState.gameStarted || gameState.phase === 'VICTORY' || (networkState.isMultiplayer && !networkState.isHost)) return;
  if (enabled) {
    const boost = gameState.economyBoost || createEconomyBoost(matchSettings.matchDurationMinutes);
    boost.startedRound = boost.round;
    boost.roundsLeft = 2;
    gameState.economyBoost = boost;
    const playerIdx = gameState.currentPlayerIdx;
    const player = gameState.players[playerIdx];
    const { granted } = advanceEconomyBoost(boost, false, 0, playerIdx, player);
    syncEconomyBoostHUD({ started: true });
    if (granted) {
      boost.lastGrant = { playerIdx, turn: gameState.turnNumber };
      spawnFloatingCashOnHUD(playerIdx, '+$100K Boost Grant', true);
      logEvent(`Economy Boost awarded <strong>${player.name}</strong> $100K.`);
      renderCornerHUDs();
    }
  } else if (gameState.economyBoost?.roundsLeft) {
    gameState.economyBoost.roundsLeft = 0;
    gameState.economyBoost.startedRound = gameState.economyBoost.round - 2;
    syncEconomyBoostHUD({ ended: true });
  }
  saveCurrentMatchToStorage();
  if (networkState.isMultiplayer) broadcastFullGameState();
}

/** Ensure a game match is active, otherwise start one automatically. */
export function ensureGameStarted() {
  if (!gameState.gameStarted || gameState.phase === 'SETUP') {
    logEvent(`⚡ [DEBUG] Auto-starting fresh match for testing...`);
    startNewMatch();
  }
}

/** Force a specific dice roll for the active player (or specified player). */
export async function debugRoll(d1, d2, playerIdx = null) {
  ensureGameStarted();

  d1 = Math.max(1, Math.min(6, parseInt(d1, 10) || 1));
  d2 = Math.max(1, Math.min(6, parseInt(d2, 10) || 1));

  if (playerIdx !== null && playerIdx !== undefined && playerIdx !== gameState.currentPlayerIdx) {
    debugForceTurn(playerIdx);
    await new Promise(r => setTimeout(r, 100));
  }

  cancelAllGameTimers();
  closeAllGameModals();

  gameState.phase = 'ROLL';
  updateRollButtonsUI(isHumanTurnActionable());

  logEvent(`🎲 <strong>[DEBUG]</strong> Forcing roll: <strong>${d1} + ${d2} = ${d1 + d2}</strong>${d1 === d2 ? ' (DOUBLES!)' : ''}`);
  await executePlayerRoll(d1, d2);
  updateDebugStore();
}

/** Teleport player to any tile with optional landing evaluation or step hopping. */
export async function debugTeleport(playerIdx, tileId, triggerLanding = true, hopAnimate = false) {
  ensureGameStarted();

  playerIdx = playerIdx ?? gameState.currentPlayerIdx;
  const p = gameState.players[playerIdx];
  if (!p) return;

  tileId = ((parseInt(tileId, 10) % 32) + 32) % 32;
  const targetTile = BOARD_TILES[tileId];

  cancelAllGameTimers();
  closeAllGameModals();

  if (hopAnimate) {
    const steps = ((tileId - p.position) % 32 + 32) % 32 || 32;
    showSpeechBubble(`[DEBUG] Hopping ${steps} steps to ${targetTile.name}...`, 2000);
    logEvent(`🏃 <strong>[DEBUG]</strong> <strong>${p.name}</strong> hopping ${steps} steps to <strong>${targetTile.name}</strong>.`);
    gameState.phase = 'MOVING';
    await hopPlayerSteps3D(playerIdx, steps);
    if (triggerLanding) {
      await evaluateTileLanding(playerIdx, false);
    } else {
      gameState.phase = 'ROLL';
      updateRollButtonsUI(isHumanTurnActionable());
    }
  } else {
    const prevPos = p.position;
    p.position = tileId;
    updatePlayerTokenPositions3D();
    playSFX('hop');
    showSpeechBubble(`[DEBUG] Teleported to ${targetTile.name}!`, 2000);
    logEvent(`🚀 <strong>[DEBUG]</strong> Teleported <strong>${p.name}</strong> from <em>${BOARD_TILES[prevPos].name}</em> to <strong>${targetTile.name}</strong>.`);
    renderCornerHUDs();

    if (triggerLanding) {
      await evaluateTileLanding(playerIdx, false);
    } else {
      gameState.phase = 'ROLL';
      updateRollButtonsUI(isHumanTurnActionable());
    }
  }

  updateDebugStore();
}

/** Assign or clear ownership of a city or resort. */
export function debugSetPropertyOwner(tileId, playerIdx, chargePrice = false) {
  ensureGameStarted();

  tileId = parseInt(tileId, 10);
  const tile = BOARD_TILES[tileId];
  if (!tile || (tile.type !== 'city' && tile.type !== 'resort')) {
    logEvent(`⚠️ [DEBUG] Tile ${tileId} is not a purchasable property.`);
    return;
  }

  const st = gameState.properties[tileId];
  if (!st) return;

  if (playerIdx === null || playerIdx === undefined || playerIdx === '' || playerIdx < 0) {
    st.owner = null;
    st.level = 0;
    st.festivalBoost = false;
    logEvent(`🧹 <strong>[DEBUG]</strong> Property <strong>${tile.name}</strong> reset to BANK.`);
  } else {
    playerIdx = parseInt(playerIdx, 10);
    const p = gameState.players[playerIdx];
    if (!p) return;

    if (chargePrice) {
      p.cash -= tile.price;
      spawnFloatingCashOnHUD(playerIdx, `-${fmtMoney(tile.price)}`, false);
    }
    st.owner = playerIdx;
    playSFX('build');
    logEvent(`🏙️ <strong>[DEBUG]</strong> Assigned <strong>${tile.name}</strong> to <strong>${p.name}</strong> (${chargePrice ? `cost ${fmtMoney(tile.price)}` : 'free'}).`);

    if (tile.group) {
      checkAndTriggerMonopoly(playerIdx, tile.group);
    }

    const vic = checkVictoryConditions();
    if (vic) {
      showVictoryModal(vic.winner, vic);
      return;
    }
  }

  refreshTileAndGroup(tileId);
  renderCornerHUDs();
  saveCurrentMatchToStorage();
  updateDebugStore();
}

/** Set building tier (0 to 4) on a city. */
export function debugSetPropertyLevel(tileId, level) {
  ensureGameStarted();

  tileId = parseInt(tileId, 10);
  const tile = BOARD_TILES[tileId];
  if (!tile || tile.type !== 'city') {
    logEvent(`⚠️ [DEBUG] Tile ${tileId} is not a city with building tiers.`);
    return;
  }

  const st = gameState.properties[tileId];
  if (!st) return;

  level = Math.max(0, Math.min(4, parseInt(level, 10) || 0));
  st.level = level;
  playSFX('build');

  const tierNames = ['Vacant (0)', '1 House (1)', '2 Houses (2)', 'Hotel (3)', 'Landmark (4)'];
  logEvent(`🏗️ <strong>[DEBUG]</strong> Set <strong>${tile.name}</strong> to <strong>${tierNames[level]}</strong>.`);

  refreshTileAndGroup(tileId);
  renderCornerHUDs();
  saveCurrentMatchToStorage();
  updateDebugStore();
}

/** Toggle 2x Festival Boost on a city. */
export function debugToggleFestivalBoost(tileId) {
  ensureGameStarted();

  tileId = parseInt(tileId, 10);
  const tile = BOARD_TILES[tileId];
  const st = gameState.properties[tileId];
  if (!tile || !st) return;

  st.festivalBoost = !st.festivalBoost;
  playSFX('cash');
  logEvent(`✨ <strong>[DEBUG]</strong> <strong>${tile.name}</strong> Festival 2× Boost is now <strong>${st.festivalBoost ? 'ENABLED' : 'DISABLED'}</strong>.`);

  refreshTileAndGroup(tileId);
  renderCornerHUDs();
  saveCurrentMatchToStorage();
  updateDebugStore();
}

/** Grant a complete color group monopoly to a player. */
export function debugGrantMonopoly(groupKey, playerIdx, level = 0) {
  ensureGameStarted();

  const groupTiles = BOARD_TILES.filter(t => t.group === groupKey);
  if (groupTiles.length === 0) return;

  playerIdx = parseInt(playerIdx, 10);
  const p = gameState.players[playerIdx];
  if (!p) return;

  groupTiles.forEach(t => {
    const st = gameState.properties[t.id];
    if (st) {
      st.owner = playerIdx;
      st.level = t.type === 'resort' ? 0 : Math.max(0, Math.min(4, level));
      refreshTileTextureAndBuildings(t.id);
    }
  });

  playSFX('monopoly');
  fireConfettiBurst();
  openMonopolyCelebrationModal(playerIdx, groupKey);

  const groupName = GROUP_META[groupKey]?.name || groupKey;
  logEvent(`👑 <strong>[DEBUG]</strong> Granted full <strong>${groupName}</strong> Monopoly to <strong>${p.name}</strong>!`);

  renderCornerHUDs();
  saveCurrentMatchToStorage();
  updateDebugStore();

  const vic = checkVictoryConditions();
  if (vic) {
    showVictoryModal(vic.winner, vic);
  }
}

/** Clear group ownership back to Bank. */
export function debugClearGroup(groupKey) {
  ensureGameStarted();

  const groupTiles = BOARD_TILES.filter(t => t.group === groupKey);
  groupTiles.forEach(t => {
    const st = gameState.properties[t.id];
    if (st) {
      st.owner = null;
      st.level = 0;
      st.festivalBoost = false;
      refreshTileTextureAndBuildings(t.id);
    }
  });

  logEvent(`🧹 <strong>[DEBUG]</strong> Cleared ownership of group <strong>${GROUP_META[groupKey]?.name || groupKey}</strong>.`);
  renderCornerHUDs();
  saveCurrentMatchToStorage();
  updateDebugStore();
}

/** Adjust player cash by delta (+/-). */
export function debugAdjustCash(playerIdx, delta) {
  ensureGameStarted();

  playerIdx = parseInt(playerIdx, 10);
  const p = gameState.players[playerIdx];
  if (!p) return;

  delta = parseInt(delta, 10) || 0;
  p.cash += delta;
  displayedCash[playerIdx] = p.cash;

  playSFX('cash');
  spawnFloatingCashOnHUD(playerIdx, `${delta >= 0 ? '+' : ''}${fmtMoney(delta)}`, delta >= 0);
  logEvent(`💵 <strong>[DEBUG]</strong> Adjusted <strong>${p.name}</strong> cash by <strong>${fmtMoney(delta)}</strong> (New balance: ${fmtMoney(p.cash)}).`);

  renderCornerHUDs();
  saveCurrentMatchToStorage();
  updateDebugStore();
}

/** Set player cash to an exact number. */
export function debugSetCash(playerIdx, amount) {
  ensureGameStarted();

  playerIdx = parseInt(playerIdx, 10);
  const p = gameState.players[playerIdx];
  if (!p) return;

  amount = parseInt(amount, 10) || 0;
  p.cash = amount;
  displayedCash[playerIdx] = p.cash;

  logEvent(`💵 <strong>[DEBUG]</strong> Set <strong>${p.name}</strong> cash to <strong>${fmtMoney(p.cash)}</strong>.`);
  renderCornerHUDs();
  saveCurrentMatchToStorage();
  updateDebugStore();
}

/** Toggle or force player island detention status. */
export function debugToggleIsland(playerIdx, forceIsland = null) {
  ensureGameStarted();

  playerIdx = parseInt(playerIdx, 10);
  const p = gameState.players[playerIdx];
  if (!p) return;

  const inIsland = forceIsland !== null ? forceIsland : !p.inIsland;
  p.inIsland = inIsland;
  p.islandTurns = 0;

  if (inIsland) {
    p.position = 8;
    updatePlayerTokenPositions3D();
    playSFX('hop');
    showSpeechBubble(`[DEBUG] Detained on Tropical Island!`, 2000);
    logEvent(`🏝️ <strong>[DEBUG]</strong> Detained <strong>${p.name}</strong> on the Tropical Island.`);
  } else {
    showSpeechBubble(`[DEBUG] Released from Island!`, 2000);
    logEvent(`🔓 <strong>[DEBUG]</strong> Released <strong>${p.name}</strong> from Island.`);
  }

  renderCornerHUDs();
  updateRollButtonsUI(isHumanTurnActionable());
  saveCurrentMatchToStorage();
  updateDebugStore();
}

/** Force active turn to a specific player. */
export function debugForceTurn(playerIdx) {
  ensureGameStarted();

  playerIdx = parseInt(playerIdx, 10);
  const p = gameState.players[playerIdx];
  if (!p) return;

  cancelAllGameTimers();
  gameState.currentPlayerIdx = playerIdx;
  gameState.phase = 'ROLL';
  gameState.doublesCount = 0;
  gameState.turnTimeLeft = 15;

  showSpeechBubble(`[DEBUG] Turn forced to ${p.name}!`, 2000);
  logEvent(`👑 <strong>[DEBUG]</strong> Active turn transferred to <strong>${p.name}</strong>.`);

  renderCornerHUDs();
  updateRollButtonsUI(isHumanTurnActionable());
  saveCurrentMatchToStorage();
  updateDebugStore();
}

/** Advance turn to next player immediately. */
export function debugAdvanceTurn() {
  ensureGameStarted();
  cancelAllGameTimers();
  advanceTurn();
  updateDebugStore();
}

/** Toggle freezing AI autoplay. */
export function debugToggleFreezeAI(forceValue = null) {
  debugState.freezeAI = forceValue !== null ? forceValue : !debugState.freezeAI;

  const badge = document.getElementById('debug-ai-badge');
  const checkbox = document.getElementById('debug-chk-freeze-ai');

  if (checkbox) checkbox.checked = debugState.freezeAI;
  if (badge) {
    if (debugState.freezeAI) {
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }

  logEvent(`⏸️ <strong>[DEBUG]</strong> AI Autoplay is now <strong>${debugState.freezeAI ? 'PAUSED (Frozen)' : 'ACTIVE (Autonomous)'}</strong>.`);
  updateDebugStore();
}

/** Step AI action once if AI is currently active and paused. */
export async function debugStepAI() {
  ensureGameStarted();
  const p = gameState.players[gameState.currentPlayerIdx];
  if (!p || !p.isAI) {
    logEvent(`⚠️ [DEBUG] Current player is human, not AI.`);
    return;
  }

  if (gameState.phase === 'ROLL') {
    logEvent(`▶️ <strong>[DEBUG]</strong> Stepping AI roll for <strong>${p.name}</strong>...`);
    await executePlayerRoll();
  } else if (gameState.phase === 'END') {
    logEvent(`▶️ <strong>[DEBUG]</strong> Advancing AI turn for <strong>${p.name}</strong>...`);
    advanceTurn();
  } else {
    logEvent(`ℹ️ [DEBUG] AI is in phase ${gameState.phase}. Concluding phase...`);
    advanceTurn();
  }
  updateDebugStore();
}

/** Trigger Chance Prize directly or open the spinning wheel. */
export async function debugTriggerChancePrize(prizeIdx = null, playerIdx = null) {
  ensureGameStarted();
  playerIdx = playerIdx ?? gameState.currentPlayerIdx;

  if (prizeIdx === null || prizeIdx === '' || prizeIdx === undefined) {
    openChanceWheelModal(false);
    return;
  }

  prizeIdx = parseInt(prizeIdx, 10);
  const activePrizes = getActiveEditionChancePrizes();
  const prize = activePrizes[prizeIdx] || activePrizes[0];
  const p = gameState.players[playerIdx];

  logEvent(`🌈 <strong>[DEBUG]</strong> Applying Chance prize to <strong>${p.name}</strong>: <em>${prize.desc}</em>`);

  await applyChancePrize(playerIdx, prize, false);

  renderCornerHUDs();
  saveCurrentMatchToStorage();
  updateDebugStore();
}

/** Trigger Festival jackpot payout & city 2x boost. */
export function debugTriggerFestivalJackpot(playerIdx = null) {
  ensureGameStarted();
  playerIdx = playerIdx ?? gameState.currentPlayerIdx;
  const p = gameState.players[playerIdx];
  if (!p) return;

  const pot = gameState.festivalPot > 0 ? gameState.festivalPot : 1000000;
  p.cash += pot;
  gameState.festivalPot = 0;

  playSFX('cash');
  spawnAnimatedReaction('cash');
  spawnFloatingCashOnHUD(playerIdx, `+${fmtMoney(pot)} Festival!`, true);
  logEvent(`🎉 <strong>[DEBUG]</strong> <strong>${p.name}</strong> won the <strong>${fmtMoney(pot)}</strong> Festival Jackpot!`);

  const myCities = BOARD_TILES.filter(t => t.type === 'city' && gameState.properties[t.id]?.owner === playerIdx);
  if (myCities.length > 0) {
    const target = myCities[0];
    gameState.properties[target.id].festivalBoost = true;
    refreshTileTextureAndBuildings(target.id);
    logEvent(`✨ <strong>[DEBUG]</strong> Boosted <strong>${target.name}</strong> rent by 2×!`);
  }

  renderCornerHUDs();
  saveCurrentMatchToStorage();
  updateDebugStore();
}

/** Adjust Festival Pool Pot. */
export function debugAdjustFestivalPot(delta) {
  ensureGameStarted();
  delta = parseInt(delta, 10) || 0;
  if (delta < 0 && Math.abs(delta) > gameState.festivalPot) {
    gameState.festivalPot = 0;
  } else {
    gameState.festivalPot += delta;
  }
  logEvent(`🏛️ <strong>[DEBUG]</strong> Festival Pot is now <strong>${fmtMoney(gameState.festivalPot)}</strong>.`);
  updateDebugStore();
}

/** Trigger Victory Modal for testing end-of-game celebration. */
export function debugTriggerVictory(playerIdx = null) {
  ensureGameStarted();
  cancelAllGameTimers();
  playerIdx = playerIdx ?? gameState.currentPlayerIdx ?? 0;
  const p = (gameState.players && gameState.players[playerIdx]) || { id: 0, name: 'Player 1', cash: 5400000, isAI: false };
  showVictoryModal(p, {
    type: 'supremacy',
    title: 'GLOBAL TYCOON SUPREMACY!',
    desc: 'Victory triggered via Debug Suite test.'
  });
  updateDebugStore();
}

/** Open Buy City Modal for any selected purchasable tile. */
export function debugTriggerBuyModal(tileId) {
  ensureGameStarted();
  const tile = BOARD_TILES[parseInt(tileId, 10)];
  if (!tile || (tile.type !== 'city' && tile.type !== 'resort')) return;
  openBuyCityModal(tile, false);
}

/** Prepare and open Hostile Buyout Modal for a selected city. */
export function debugTriggerBuyoutModal(tileId) {
  ensureGameStarted();
  const tile = BOARD_TILES[parseInt(tileId, 10)];
  if (!tile || tile.type !== 'city') return;
  const activeIdx = gameState.currentPlayerIdx ?? 0;
  const rivalIdx = gameState.players.findIndex((_, i) => i !== activeIdx);
  if (rivalIdx < 0) return;

  const st = gameState.properties[tile.id];
  if (!st) return;
  if (st.owner === null || st.owner === activeIdx) {
    st.owner = rivalIdx;
    st.level = Math.max(1, st.level || 1);
    refreshTileTextureAndBuildings(tile.id);
  }
  const activePlayer = gameState.players[activeIdx];
  if (activePlayer && activePlayer.cash < (tile.price || 400000) * 4) {
    activePlayer.cash = (tile.price || 400000) * 5;
    displayedCash[activeIdx] = activePlayer.cash;
  }
  renderCornerHUDs();
  openBuyoutCityModal(tile, false);
  updateDebugStore();
}

/** Prepare and open Upgrade City Modal for a selected city. */
export function debugTriggerUpgradeModal(tileId) {
  ensureGameStarted();
  const tile = BOARD_TILES[parseInt(tileId, 10)];
  if (!tile || tile.type !== 'city') return;
  const activeIdx = gameState.currentPlayerIdx ?? 0;
  const st = gameState.properties[tile.id];
  if (!st) return;
  if (st.owner !== activeIdx) {
    st.owner = activeIdx;
    st.level = Math.min(3, st.level || 0);
    refreshTileTextureAndBuildings(tile.id);
  }
  renderCornerHUDs();
  openUpgradeCityModal(tile, false, false);
  updateDebugStore();
}

/** Start a live Bank Auction on a selected purchasable tile. */
export function debugTriggerAuction(tileId = null) {
  ensureGameStarted();
  const tile = tileId !== null && tileId !== undefined
    ? BOARD_TILES[parseInt(tileId, 10)]
    : BOARD_TILES.find(t => (t.type === 'city' || t.type === 'resort') && gameState.properties[t.id]?.owner === null)
      || BOARD_TILES.find(t => t.type === 'city');
  if (!tile || (tile.type !== 'city' && tile.type !== 'resort')) return;
  const st = gameState.properties[tile.id];
  if (st) {
    st.owner = null;
    st.level = 0;
    st.festivalBoost = false;
    refreshTileTextureAndBuildings(tile.id);
  }
  startSoldPropertiesAuctionSequence([tile], gameState.currentPlayerIdx ?? 0, false);
  updateDebugStore();
}

/** Trigger the Three.js City Free Upgrade halo & beacon animation on a selected or owned city. */
export async function debugTriggerUpgradeAnim(tileId = null) {
  ensureGameStarted();
  const activeIdx = gameState.currentPlayerIdx ?? 0;
  const p = gameState.players[activeIdx];
  const candidate = (tileId !== null && tileId !== undefined ? BOARD_TILES[parseInt(tileId, 10)] : null)
    || BOARD_TILES.find(t => t.type === 'city' && gameState.properties[t.id]?.owner === activeIdx)
    || BOARD_TILES.find(t => t.type === 'city');
  if (!candidate) return;
  const st = gameState.properties[candidate.id];
  if (st) {
    if (st.owner === null) st.owner = activeIdx;
    if (st.level < 4) st.level += 1;
    refreshTileTextureAndBuildings(candidate.id);
  }
  await playCityFreeUpgradeAnimation(candidate.id, p?.colorHex || '#f59e0b');
  renderCornerHUDs();
  updateDebugStore();
}

/** Toggle a player's team between Red (0) and Blue (1) and rebuild interleaved turnOrder. */
export function debugTogglePlayerTeam(playerIdx) {
  ensureGameStarted();
  const p = gameState.players[parseInt(playerIdx, 10)];
  if (!p) return;
  p.teamId = p.teamId === 0 ? 1 : 0;
  gameState.turnOrder = buildTurnOrder(gameState.players, gameState.isTeamMode);
  logEvent(`🛡️ <strong>[DEBUG]</strong> Moved <strong>${p.name}</strong> to <strong>${p.teamId === 0 ? 'TEAM RED' : 'TEAM BLUE'}</strong>.`);
  renderCornerHUDs();
  saveCurrentMatchToStorage();
  updateDebugStore();
}

/** Toggle whether a player slot is controlled by AI or Human. */
export function debugTogglePlayerAI(playerIdx) {
  ensureGameStarted();
  const p = gameState.players[parseInt(playerIdx, 10)];
  if (!p) return;
  p.isAI = !p.isAI;
  logEvent(`🤖 <strong>[DEBUG]</strong> <strong>${p.name}</strong> is now <strong>${p.isAI ? 'AI Bot' : 'Human'}</strong>.`);
  renderCornerHUDs();
  updateRollButtonsUI(isHumanTurnActionable());
  updateDebugStore();
}

/** Bankrupt/eliminate a player to test elimination banners and asset liquidation. */
export function debugBankruptPlayer(playerIdx) {
  ensureGameStarted();
  const idx = parseInt(playerIdx, 10);
  const p = gameState.players[idx];
  if (!p) return;
  markPlayerBankrupt(p);
  p.cash = 0;
  displayedCash[idx] = 0;
  BOARD_TILES.forEach(t => {
    const st = gameState.properties[t.id];
    if (st && st.owner === idx) {
      st.owner = null;
      st.level = 0;
      st.festivalBoost = false;
      refreshTileTextureAndBuildings(t.id);
    }
  });
  animatePlayerEliminatedBanner(p, null);
  logEvent(`💀 <strong>[DEBUG]</strong> Eliminated <strong>${p.name}</strong> (Bankrupt).`);
  renderCornerHUDs();
  saveCurrentMatchToStorage();
  updateDebugStore();
}

/** Reset all properties back to Bank ownership and clear festival boosts. */
export function debugResetAllProperties() {
  ensureGameStarted();
  BOARD_TILES.forEach(t => {
    const st = gameState.properties[t.id];
    if (st) {
      st.owner = null;
      st.level = 0;
      st.festivalBoost = false;
      refreshTileTextureAndBuildings(t.id);
    }
  });
  gameState.festivalPot = 0;
  logEvent(`🧹 <strong>[DEBUG]</strong> Reset all board properties and Festival Pot.`);
  renderCornerHUDs();
  saveCurrentMatchToStorage();
  updateDebugStore();
}

/** Trigger QA previews for banners, festival boost modal, and system alert dialogs. */
export function debugTriggerAlertPreview(kind) {
  ensureGameStarted();
  const p = gameState.players[gameState.currentPlayerIdx ?? 0] || { name: 'TYCOON', colorHex: '#ef4444' };
  const sampleCity = BOARD_TILES.find(t => t.type === 'city') || { name: 'CITY', group: 'brown' };
  switch (kind) {
    case 'monopolyThreat':
      bannerStore.set({
        activeBanner: 'monopolyThreat',
        data: {
          playerName: p.name,
          playerColor: p.colorHex,
          missingCityName: sampleCity.name,
          groupName: GROUP_META[sampleCity.group]?.name || 'District'
        }
      });
      setTimeout(() => bannerStore.set({ activeBanner: null, data: {} }), 3200);
      break;
    case 'buyout':
      animateBuyoutHostileStamp(sampleCity.name, p.name, gameState.players[1]?.name || 'BARON');
      break;
    case 'festivalSelect': {
      const owned = BOARD_TILES.filter(t => t.type === 'city' && gameState.properties[t.id]?.owner === (gameState.currentPlayerIdx ?? 0));
      if (owned.length === 0) debugSetPropertyOwner(sampleCity.id, gameState.currentPlayerIdx ?? 0, false);
      const list = BOARD_TILES.filter(t => t.type === 'city' && gameState.properties[t.id]?.owner === (gameState.currentPlayerIdx ?? 0));
      openFestivalBoostModal(list, false, gameState.currentPlayerIdx ?? 0);
      break;
    }
    case 'disconnect':
      modalStore.update(m => ({ ...m, disconnectNotice: { visible: true, message: '[DEBUG] Sample host disconnect alert preview.' } }));
      break;
    case 'reconnect':
      modalStore.update(m => ({ ...m, reconnectGrace: { visible: true, roomCode: 'WT-QA', secondsRemaining: 25, timedOut: false, statusDesc: '[DEBUG] Sample reconnect grace alert preview.' } }));
      break;
  }
}
