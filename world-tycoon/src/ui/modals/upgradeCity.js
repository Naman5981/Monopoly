/**
 * ui/modals/upgradeCity.js
 * In-visit property upgrading (Cottages, Villas, Manors, Skyscrapers).
 */

import { GROUP_META } from '../../game/data.js';
import { gameState } from '../../game/state.js';
import { quoteCityPrice } from '../../game/economyBoost.js';
import { fmtMoney } from '../../game/utils.js';
import { playSFX } from '../../game/audio.js';
import { calculateTileRent, getPropertyLevelMetadata, isTeammate } from '../../game/rules.js';
import { networkState, broadcastAction, broadcastFullGameState } from '../../network/p2p.js';
import {
  clearCityPreview,
  setTileHighlightRing,
  spawnGoldCoinShower,
  triggerBoardShockwave,
  getTileWorldPosition,
  getTileScreenPosition
} from '../../three/scene.js';
import { setStatusPill, showTurnLockToast } from '../hud.js';
import { fireConfettiBurst, spawnAnimatedReaction } from '../../three/effects.js';
import { upgradeCityLevel } from './inspector.js';
import { engineCallbacks, isLobbyScreenActive } from './common.js';
import { animateModalSpringOpen, animateModalSpringClose } from '../anim.js';
import { playLandmarkCinematicReveal } from '../../three/theatre.js';
import { setPlayerPortraitMood } from '../portraitRenderer.js';
import { getModalSlice, updateModalSlice } from '../../svelte/stores/modalStore.js';

export function openUpgradeCityModal(tile, isDoubles, isAlly = false) {
  if (isLobbyScreenActive()) return;
  const st = tile ? gameState.properties[tile.id] : null;
  const p = gameState.players?.[gameState.currentPlayerIdx];
  if ((st && st.level >= 4) || (p && tile?.houseCost && p.cash < quoteCityPrice(tile, 1).price)) {
    if (engineCallbacks.concludeActionPhase) {
      engineCallbacks.concludeActionPhase(isDoubles);
    }
    return;
  }
  gameState.phase = 'MODAL';
  gameState.pendingUpgradeTile = tile;
  gameState.pendingDoubles = isDoubles;
  gameState.upgradesThisVisit = 0;
  if (engineCallbacks.updateUI) engineCallbacks.updateUI();

  setTileHighlightRing(tile.id, true);
  setStatusPill(`🏗️ Managing property upgrades for <strong>${tile.name}</strong>...`, { isThinking: false, playerIdx: gameState.currentPlayerIdx });
  renderUpgradeModalContent(tile, isAlly);

  const origin = getTileScreenPosition(tile.id);
  animateModalSpringOpen('#modal-upgrade-city', '#modal-upgrade-city-card', origin);
  playSFX('hop');
}

export function renderUpgradeModalContent(tile, isAlly = false) {
  const st = gameState.properties[tile.id];
  if (!st) return;
  const pIdx = gameState.currentPlayerIdx;
  const p = gameState.players[pIdx] || gameState.players[0];

  const isTeammateAlly = Boolean(isAlly || (st.owner !== null && st.owner !== undefined && st.owner !== pIdx && isTeammate(pIdx, st.owner)));
  const owner = (st.owner !== null && st.owner !== undefined) ? gameState.players[st.owner] : null;
  const ownerName = owner ? owner.name : 'Ally';

  const groupColor = tile.group ? GROUP_META[tile.group].hex : '#10b981';
  const countryName = tile.group ? GROUP_META[tile.group].name : 'ESTATE';
  const curRent = calculateTileRent(tile.id);
  const nextRent = (st.level < 4) ? tile.rent[st.level + 1] : curRent;
  const one = quoteCityPrice(tile, 1);
  const two = quoteCityPrice(tile, 2);
  const remainingCash = Math.max(0, p.cash - one.price);

  const tiers = [0, 1, 2, 3, 4].map(idx => ({
    label: getPropertyLevelMetadata(idx).shortLabel,
    rent: fmtMoney(tile.rent[idx]),
    isCurrent: (st.level === idx),
    isSkyscraper: (idx === 4)
  }));

  const canAfford1 = p.cash >= one.price && st.level < 4;
  const canAfford2 = p.cash >= two.price && st.level <= 2;

  updateModalSlice('upgradeCity', {
    visible: true,
    tile,
    cityName: tile.name,
    countryName,
    isAlly: isTeammateAlly,
    ownerName,
    levelLabel: `Level ${st.level}: ${getPropertyLevelMetadata(st.level).label}`,
    colorHex: groupColor,
    currentRentFormatted: fmtMoney(curRent),
    nextRentFormatted: fmtMoney(nextRent),
    upgradeCostFormatted: fmtMoney(one.price),
    playerCashFormatted: fmtMoney(p.cash),
    remainingCashFormatted: fmtMoney(remainingCash),
    canAfford: canAfford1,
    canUpgrade: canAfford1,
    showUpgradeTwo: st.level <= 2,
    canUpgradeTwo: canAfford2,
    costOneFormatted: fmtMoney(one.price),
    costTwoFormatted: fmtMoney(two.price),
    quotedOne: one.price,
    quotedTwo: two.price,
    originalOneFormatted: one.savings ? fmtMoney(one.original) : '',
    originalTwoFormatted: two.savings ? fmtMoney(two.original) : '',
    savingsOneFormatted: one.savings ? fmtMoney(one.savings) : '',
    savingsTwoFormatted: two.savings ? fmtMoney(two.savings) : '',
    tiers
  });
}

export function confirmUpgradeFromModal() {
  if (networkState && networkState.isReconnecting) return;
  const tile = gameState.pendingUpgradeTile;
  if (!tile) return;
  const st = gameState.properties[tile.id];
  const pIdx = gameState.currentPlayerIdx;
  const p = gameState.players[pIdx];
  if (!st || !p) return;

  const cost = quoteCityPrice(tile, 1).price;
  if (cost !== getModalSlice('upgradeCity').quotedOne) {
    renderUpgradeModalContent(tile);
    return;
  }
  if (st.level >= 4 || p.cash < cost) return;

  let upgraded = false;
  try {
    upgraded = upgradeCityLevel(tile.id, true, pIdx, 1);
  } catch (err) {
    console.error('[confirmUpgradeFromModal] Error in upgradeCityLevel:', err);
  }
  if (!upgraded) {
    closeUpgradeCityModal();
    return;
  }

  gameState.upgradesThisVisit = (gameState.upgradesThisVisit || 0) + 1;
  const newLevel = gameState.properties[tile.id]?.level;
  if (newLevel >= 4) {
    setPlayerPortraitMood(pIdx, 'cheering', 4500);
  }
  fireConfettiBurst(window.innerWidth / 2, window.innerHeight * 0.4, 40);
  spawnAnimatedReaction('star', window.innerWidth / 2, window.innerHeight * 0.4);

  if (networkState.isMultiplayer) {
    broadcastAction('ACTION_UPGRADE_CITY', { playerIdx: pIdx, tileId: tile.id, count: 1, previousLevel: newLevel - 1, quotedPrice: cost, turnNumber: gameState.turnNumber });
    if (networkState.isHost) {
      broadcastFullGameState();
    }
  }

  // Decisive conclusion: close modal and conclude turn cleanly
  closeUpgradeCityModal();
}

export function confirmUpgradeTwoLevelsFromModal() {
  if (networkState && networkState.isReconnecting) return;
  const tile = gameState.pendingUpgradeTile;
  if (!tile) return;
  const st = gameState.properties[tile.id];
  const pIdx = gameState.currentPlayerIdx;
  const p = gameState.players[pIdx];
  if (!st || !p) return;

  const cost2 = quoteCityPrice(tile, 2).price;
  if (cost2 !== getModalSlice('upgradeCity').quotedTwo) {
    renderUpgradeModalContent(tile);
    return;
  }
  if (st.level > 2 || p.cash < cost2) return;

  let upgraded = false;
  try {
    upgraded = upgradeCityLevel(tile.id, true, pIdx, 2);
  } catch (err) {
    console.error('[confirmUpgradeTwoLevelsFromModal] Error in upgradeCityLevel:', err);
  }
  if (!upgraded) {
    closeUpgradeCityModal();
    return;
  }

  gameState.upgradesThisVisit = (gameState.upgradesThisVisit || 0) + 2;
  const newLevel2 = gameState.properties[tile.id]?.level;
  if (newLevel2 >= 4) {
    setPlayerPortraitMood(pIdx, 'cheering', 4500);
  }
  fireConfettiBurst(window.innerWidth / 2, window.innerHeight * 0.4, 55);
  spawnAnimatedReaction('star', window.innerWidth / 2, window.innerHeight * 0.4);

  if (networkState.isMultiplayer) {
    broadcastAction('ACTION_UPGRADE_CITY', { playerIdx: pIdx, tileId: tile.id, count: 2, previousLevel: newLevel2 - 2, quotedPrice: cost2, turnNumber: gameState.turnNumber });
    if (networkState.isHost) {
      broadcastFullGameState();
    }
  }

  // Decisive conclusion: close modal and conclude turn cleanly
  closeUpgradeCityModal();
}

export function closeUpgradeCityModal() {
  const tile = gameState.pendingUpgradeTile;
  const didBuildLandmark = tile && (gameState.upgradesThisVisit > 0) && (gameState.properties[tile.id]?.level >= 4);
  const landmarkTileId = tile ? tile.id : null;

  if (tile) {
    setTileHighlightRing(tile.id, false);
  }
  clearCityPreview();
  updateModalSlice('upgradeCity', { visible: false });
  animateModalSpringClose('#modal-upgrade-city', '#modal-upgrade-city-card');
  gameState.pendingUpgradeTile = null;

  if (didBuildLandmark && landmarkTileId !== null) {
    playLandmarkCinematicReveal(landmarkTileId);
  }

  if (networkState.isMultiplayer) {
    broadcastAction('ACTION_END_UPGRADE', {
      playerIdx: gameState.currentPlayerIdx,
      tileId: tile ? tile.id : null,
      isDoubles: Boolean(gameState.pendingDoubles)
    });
    if (networkState.isHost) {
      broadcastFullGameState();
    }
  }

  if (engineCallbacks.concludeActionPhase) {
    engineCallbacks.concludeActionPhase(gameState.pendingDoubles);
  }
}
