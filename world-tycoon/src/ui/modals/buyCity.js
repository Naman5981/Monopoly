/**
 * ui/modals/buyCity.js
 * Purchasing unowned properties and resorts.
 */

import { GROUP_META, PLAYER_THEMES } from '../../game/data.js';
import { gameState, matchSettings } from '../../game/state.js';
import { quoteCityPrice } from '../../game/economyBoost.js';
import { fmtMoney } from '../../game/utils.js';
import { playSFX } from '../../game/audio.js';
import { networkState, broadcastAction, broadcastFullGameState } from '../../network/p2p.js';
import {
  clearCityPreview,
  setTileHighlightRing,
  refreshTileAndGroup,
  getTileWorldPosition,
  getTileScreenPosition
} from '../../three/scene.js';
import { renderCornerHUDs, logEvent, setStatusPill } from '../hud.js';
import { fireConfettiBurst, spawnAnimatedReaction } from '../../three/effects.js';
import { checkAndTriggerMonopoly } from './victory.js';
import { calculatePropertyRentTier, checkNearMonopolyGroup } from '../../game/rules.js';
import { engineCallbacks, isLobbyScreenActive } from './common.js';
import { animateModalSpringOpen, animateModalSpringClose } from '../anim.js';
import { getModalSlice, updateModalSlice } from '../../svelte/stores/modalStore.js';

function quoteSetProgress(tile, playerIdx) {
  const group = GROUP_META[tile.group];
  if (!group) return null;
  const { ownedCount, totalCount, missingTile } = checkNearMonopolyGroup(playerIdx, tile.group);
  if (totalCount < 2) return null;
  const completesSet = missingTile?.id === tile.id;
  return {
    name: group.name,
    ownedCount,
    afterPurchase: Math.min(ownedCount + 1, totalCount),
    totalCount,
    isTeam: Boolean(matchSettings.teamMode),
    completesSet,
    completedRentFormatted: completesSet ? fmtMoney(calculatePropertyRentTier(tile, { completeSet: true })) : ''
  };
}

export function openBuyCityModal(tile, isDoubles) {
  if (isLobbyScreenActive()) return;
  gameState.phase = 'MODAL';
  gameState.pendingBuyTile = tile;
  gameState.pendingDoubles = isDoubles;
  if (engineCallbacks.updateUI) engineCallbacks.updateUI();

  const { price, original, savings } = quoteCityPrice(tile);
  setTileHighlightRing(tile.id, true);
  setStatusPill(`🏢 Deciding whether to buy <strong>${tile.name}</strong> (${fmtMoney(price)})...`, { isThinking: false, playerIdx: gameState.currentPlayerIdx });

  const pIdx = gameState.currentPlayerIdx;
  const p = gameState.players[pIdx] || gameState.players[0];
  const canAfford = p && p.cash >= price;
  const theme = (PLAYER_THEMES && PLAYER_THEMES[pIdx]) || { colorHex: '#3b82f6' };
  const myLocalIdx = networkState.isMultiplayer ? networkState.localPlayerIdx : 0;
  const isLocalHuman = (pIdx === myLocalIdx) && !p.isAI;

  const colorHex = tile.group ? GROUP_META[tile.group].hex : '#0284c7';
  const countryName = tile.group ? GROUP_META[tile.group].name : (tile.subtitle || 'Coastal Resort');
  const setProgress = quoteSetProgress(tile, pIdx);

  updateModalSlice('buyCity', {
    visible: true,
    tile,
    cityName: tile.name,
    countryName,
    colorHex,
    priceFormatted: fmtMoney(price),
    quotedPrice: price,
    originalPriceFormatted: savings ? fmtMoney(original) : '',
    savingsFormatted: savings ? fmtMoney(savings) : '',
    rentFormatted: fmtMoney(calculatePropertyRentTier(tile)),
    buyerName: p.name,
    buyerBadge: p.isAI ? 'BOT' : (isLocalHuman ? 'YOU' : p.name),
    buyerColor: theme.colorHex,
    canAfford,
    balancePreview: canAfford ? `${fmtMoney(p.cash)} → ${fmtMoney(p.cash - price)}` : `${fmtMoney(p.cash)} (Need ${fmtMoney(price - p.cash)} more)`,
    setProgress
  });

  const origin = getTileScreenPosition(tile.id);
  animateModalSpringOpen('#modal-buy-city', '#modal-buy-city-card', origin);
  playSFX('hop');
}

export function confirmBuyCity() {
  if (networkState && networkState.isReconnecting) return;
  const tile = gameState.pendingBuyTile;
  const pIdx = gameState.currentPlayerIdx;
  const p = gameState.players[pIdx];
  if (!tile || !p || gameState.properties[tile.id]?.owner !== null) return;
  const { price } = quoteCityPrice(tile);
  if (price !== getModalSlice('buyCity').quotedPrice) {
    openBuyCityModal(tile, gameState.pendingDoubles);
    return;
  }
  if (p.cash < price) return;

  p.cash -= price;
  gameState.properties[tile.id].owner = pIdx;
  playSFX('build', 1.0, getTileWorldPosition(tile.id));
  fireConfettiBurst(window.innerWidth / 2, window.innerHeight * 0.4, 45);
  spawnAnimatedReaction('money', window.innerWidth / 2, window.innerHeight * 0.4);
  if (engineCallbacks.spawnFloatingCash) engineCallbacks.spawnFloatingCash(pIdx, `-${fmtMoney(price)}`, false);
  logEvent(`🏙️ <strong>${p.name}</strong> bought <strong>${tile.name}</strong> for <strong>${fmtMoney(price)}</strong>!`);

  if (networkState.isMultiplayer) {
    broadcastAction('ACTION_BUY_CITY', {
      playerIdx: pIdx,
      tileId: tile.id,
      quotedPrice: price,
      turnNumber: gameState.turnNumber,
      isDoubles: Boolean(gameState.pendingDoubles)
    });
    if (networkState.isHost) {
      broadcastFullGameState();
    }
  }

  clearCityPreview();
  updateModalSlice('buyCity', { visible: false });
  animateModalSpringClose('#modal-buy-city', '#modal-buy-city-card');
  setTileHighlightRing(tile.id, false);
  gameState.pendingBuyTile = null;
  refreshTileAndGroup(tile.id);
  renderCornerHUDs();
  if (tile.group) {
    try {
      checkAndTriggerMonopoly(pIdx, tile.group);
    } catch (err) {
      console.error('[BuyCity] checkAndTriggerMonopoly error:', err);
    }
  }
  if (engineCallbacks.concludeActionPhase) {
    engineCallbacks.concludeActionPhase(gameState.pendingDoubles);
  }
}

export function passBuyCity() {
  if (networkState && networkState.isReconnecting) return;
  const tile = gameState.pendingBuyTile;
  const isDoubles = gameState.pendingDoubles;
  if (tile) {
    setTileHighlightRing(tile.id, false);
    const p = gameState.players[gameState.currentPlayerIdx];
    if (p) logEvent(`🏷️ <strong>${p.name}</strong> passed on buying <strong>${tile.name}</strong>.`);
  }
  clearCityPreview();
  updateModalSlice('buyCity', { visible: false });
  animateModalSpringClose('#modal-buy-city', '#modal-buy-city-card');
  gameState.pendingBuyTile = null;

  if (networkState.isMultiplayer) {
    broadcastAction('ACTION_PASS_BUY_CITY', {
      playerIdx: gameState.currentPlayerIdx,
      tileId: tile ? tile.id : null,
      isDoubles: Boolean(isDoubles)
    });
    if (networkState.isHost) {
      broadcastFullGameState();
    }
  }

  if (engineCallbacks.concludeActionPhase) {
    engineCallbacks.concludeActionPhase(isDoubles);
  }
}
