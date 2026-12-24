import { deferChanceSync } from './engine/chanceSync.js';
import { resetChanceDraws } from '../ui/modals/chanceWheel.js';
/**
 * game/engine.js
 * Turn engine orchestrator and facade barrel for World Tycoon: Global Edition.
 *
 * Sub-modules:
 * - game/engine/flight.js: World Tour airline flight mode and animations
 * - game/engine/chance.js: Chance wheel prize resolutions
 * - game/engine/landings.js: Board tile landings, buyout, AI decisions
 * - game/engine/turnCycle.js: Dice tumbling, hop steps, turns progression, and Island bail
 */

import { BOARD_TILES, PLAYER_THEMES } from './data.js';
import {
  gameState,
  matchSettings,
  debugState,
  lobbyPlayerCount,
  resetGameStateForNewMatch,
  buildTurnOrder,
  isHumanTurnActionable,
  setMatchSeconds,
  displayedCash
} from './state.js';
import { fmtMoney } from './utils.js';
import { createEconomyBoost, quoteCityPrice } from './economyBoost.js';
import { syncEconomyBoostHUD } from '../ui/hud/economyBoost.js';
import { playSFX, startAdaptiveMusic, stopAdaptiveMusic } from './audio.js';
import { getTileWorldPosition } from '../three/board/coords.js';
import {
  refreshTileTextureAndBuildings,
  refreshTileAndGroup,
  refreshTilesAndGroups,
  spawnAllPlayerTokens3D,
  showSpeechBubble,
  setTileHighlightRing,
  setMonopolyThreatBeacon,
  setEmpireSpotlight,
  cancelActiveCutscene,
  playIntroCinematicFlyIn,
  resetCameraView,
  updatePlayerTokenPositions3D,
  playBuyoutCinematicFocus,
  spawnGoldCoinShower,
  triggerBoardShockwave,
  playLandmarkCinematicReveal
} from '../three/scene.js';
import { context } from '../three/core/context.js';
import {
  renderCornerHUDs,
  updateRollButtonsUI,
  revealGameHud,
  hideGameHud,
  logEvent,
  refreshActivePlayerTurnStatus,
  setStatusPill,
  spawnFloatingCashOnHUD,
  setPlayerPortraitMood
} from '../ui/hud.js';
import { stopVictoryCelebration } from '../three/effects.js';
import { resetAllPlayerPortraitMoods } from '../ui/portraitRenderer.js';
import { updateHudState } from '../svelte/stores/hudStore.js';
import { updateLobbyStore } from '../svelte/stores/lobbyStore.js';
import { updateModalSlice } from '../svelte/stores/modalStore.js';
import { animateDoublesBurstBanner, animateBuyoutHostileStamp } from '../ui/anim.js';
import { saveCurrentMatchToStorage, clearSavedMatch } from './persistence.js';
import {
  networkState,
  finishGuestReconnect,
  broadcastAction,
  broadcastReturnToLobby,
  broadcastFullGameState,
  registerNetworkCallbacks
} from '../network/p2p.js';
import {
  closeAllGameModals,
  closeTurnActionModals,
  showVictoryModal,
  registerEngineCallbacks,
  openMonopolyCelebrationModal,
  checkAndTriggerMonopoly,
  triggerMonopolyThreatAlert,
  showChanceAwardPopup,
  handleRemoteChancePrize,
  executeRemoteChanceSpin,
  calculateAuctionBidIncrements,
  syncAuctionModalUI,
  placeAuctionBid,
  passAuctionBid,
  applyAuctionStartFromHost,
  applyAuctionBidFromHost,
  applyAuctionConcludeFromHost,
  openSellCitiesModal
} from '../ui/modals.js';

import { executeWorldTourFlight } from './engine/flight.js';
import { clearAuctionTimers } from './engine/auction.js';
import { isDetentionPending } from './engine/detention.js';
import { getChanceAirportArrival } from './engine/chanceAirport.js';
import { applyChancePrize } from './engine/chance.js';
import { evaluateTileLanding } from './engine/landings.js';
import { PlayerControllerFactory } from './controllers/PlayerControllerFactory.js';
import {
  cancelAllGameTimers,
  scheduleTurnHandoff,
  getGameDelay,
  recordNetWorthSnapshot,
  handleRollButtonClick,
  executePlayerRoll,
  getPendingDiceRoll,
  hopPlayerSteps3D,
  concludeActionPhase,
  advanceTurn,
  resumeActiveTurn,
  handlePayIslandBail
} from './engine/turnCycle.js';

let lastProcessedStateSeq = 0;

function prepareRecoveredTurn(snapshot) {
  closeTurnActionModals();
  gameState.isRentTransferring = false;
  gameState.pendingRentCreditor = null;
  if (gameState.auction?.active) {
    clearAuctionTimers();
    gameState.auction = null;
    gameState.auctionQueueMeta = null;
    gameState.pendingAuctions = [];
  }
  if (snapshot.phase && snapshot.phase !== 'MODAL') {
    gameState.pendingBuyTile = null;
    gameState.pendingBuyoutTile = null;
    gameState.pendingUpgradeTile = null;
    gameState.pendingRentDebt = null;
  }
}

function resetStateSequenceTracker() {
  lastProcessedStateSeq = 0;
  gameState.resolvedChanceDrawId = null;
  resetChanceDraws();
}
export * from './engine/flight.js';
export * from './engine/chance.js';
export * from './engine/landings.js';
export * from './engine/turnCycle.js';

export function initEngine() {
  registerEngineCallbacks({
    updateUI: () => updateRollButtonsUI(isHumanTurnActionable()),
    spawnFloatingCash: spawnFloatingCashOnHUD,
    concludeActionPhase,
    applyChancePrize,
    startNewMatch,
    terminateMatchAndReturnToLobby
  });

  registerNetworkCallbacks({
    onResetStateSeq: () => {
      resetStateSequenceTracker();
    },
    onStartGame: () => {
      startNewMatch();
    },
    onDiceRoll: async (playerIdx, d1, d2) => {
      const precedingRoll = getPendingDiceRoll(playerIdx);
      if (precedingRoll) {
        const turn = gameState.turnNumber;
        await precedingRoll;
        if (gameState.turnNumber !== turn || gameState.currentPlayerIdx !== playerIdx || gameState.phase !== 'ROLL') return;
      }
      gameState.currentPlayerIdx = playerIdx;
      refreshActivePlayerTurnStatus();
      await executePlayerRoll(d1, d2);
    },
    onDoublesRoll: async (playerIdx, doublesCount, turnTimeLeft = 15) => {
      const turn = gameState.turnNumber;
      const roll = getPendingDiceRoll(playerIdx);
      if (roll) await roll;
      if (!gameState.gameStarted || gameState.turnNumber !== turn || gameState.currentPlayerIdx !== playerIdx ||
          gameState.players[playerIdx]?.inIsland || ['SETUP', 'VICTORY'].includes(gameState.phase)) return;
      if (doublesCount <= gameState.doublesCount) return;
      gameState.currentPlayerIdx = playerIdx;
      gameState.doublesCount = typeof doublesCount === 'number' ? doublesCount : ((gameState.doublesCount || 0) + 1);
      gameState.phase = 'ROLL';
      gameState.turnTimeLeft = typeof turnTimeLeft === 'number' ? turnTimeLeft : 15;

      const p = gameState.players ? gameState.players[playerIdx] : null;
      if (p) {
        logEvent(`🎲 <strong>${p.name}</strong> rolled doubles! Granted an extra roll.`);
        animateDoublesBurstBanner(p.name);
      }

      renderCornerHUDs();
      refreshActivePlayerTurnStatus();
      updateRollButtonsUI(isHumanTurnActionable());

      const controller = PlayerControllerFactory.create(playerIdx);
      controller.onTurnStart({ executeRollFn: executePlayerRoll });
    },
    onBuyCity: (playerIdx, tileId, isDoubles) => {
      const tile = BOARD_TILES[tileId];
      const p = gameState.players[playerIdx];
      const { price } = quoteCityPrice(tile);
      if (tile && p && gameState.properties[tileId]?.owner === null && p.cash >= price) {
        p.cash -= price;
        gameState.properties[tileId].owner = playerIdx;
        playSFX('build', 1.0, getTileWorldPosition(tileId));
        spawnFloatingCashOnHUD(playerIdx, `-${fmtMoney(price)}`, false);
        logEvent(`🏙️ <strong>${p.name}</strong> bought <strong>${tile.name}</strong> for <strong>${fmtMoney(price)}</strong>!`);
        refreshTileAndGroup(tileId);
        renderCornerHUDs();
        if (tile.group) {
          try {
            checkAndTriggerMonopoly(playerIdx, tile.group);
          } catch (err) {
            console.error('[Engine onBuyCity] checkAndTriggerMonopoly error:', err);
          }
        }
        saveCurrentMatchToStorage();
        if (networkState.isMultiplayer && networkState.isHost) {
          broadcastFullGameState();
        }
        const effectiveDoubles = isDoubles !== undefined ? Boolean(isDoubles) : Boolean(gameState.pendingDoubles);
        if (concludeActionPhase) {
          concludeActionPhase(effectiveDoubles);
        }
      }
    },
    onPassBuyCity: (playerIdx, tileId, isDoubles) => {
      const p = gameState.players[playerIdx];
      const tileName = BOARD_TILES[tileId]?.name || 'City';
      logEvent(`🏷️ <strong>${p ? p.name : 'Player'}</strong> passed on buying <strong>${tileName}</strong>.`);
      if (networkState.isMultiplayer && networkState.isHost) {
        broadcastFullGameState();
      }
      if (concludeActionPhase) {
        concludeActionPhase(Boolean(isDoubles));
      }
    },
    onMonopoly: (playerIdx, groupKey) => {
      try {
        openMonopolyCelebrationModal(playerIdx, groupKey);
      } catch (err) {
        console.error('[Engine onMonopoly] error:', err);
      }
    },
    onMonopolyThreat: (playerIdx, groupKey, missingTileId) => {
      try {
        triggerMonopolyThreatAlert(playerIdx, groupKey, missingTileId);
      } catch (err) {
        console.error('[Engine onMonopolyThreat] error:', err);
      }
    },
    onUpgradeCity: (playerIdx, tileId, count = 1) => {
      const st = gameState.properties[tileId];
      const tile = BOARD_TILES[tileId];
      const p = gameState.players[playerIdx];
      const upgradeTimes = count || 1;
      const { price } = quoteCityPrice(tile, upgradeTimes);
      if (st && tile && p && st.level + upgradeTimes <= 4 && p.cash >= price) {
        p.cash -= price;
        gameState.upgradesThisVisit = (gameState.upgradesThisVisit || 0) + upgradeTimes;
        st.level += upgradeTimes;
        const tilePos = getTileWorldPosition(tileId);
        playSFX('build', 1.0, tilePos);
        spawnFloatingCashOnHUD(playerIdx, `-${fmtMoney(price)}`, false);
        if (tilePos) {
          const coinCount = upgradeTimes > 1 ? 36 : 20;
          spawnGoldCoinShower(tilePos.x, tilePos.z, coinCount);
          triggerBoardShockwave(tilePos.x, tilePos.z, upgradeTimes > 1 ? 24 : 18, upgradeTimes > 1 ? 30 : 26);
        }
        if (st.level >= 4) {
          setPlayerPortraitMood(playerIdx, 'cheering', 4500);
          if (typeof playLandmarkCinematicReveal === 'function') {
            playLandmarkCinematicReveal(tileId);
          }
        }
        const owner = (st.owner !== null && st.owner !== undefined) ? gameState.players[st.owner] : null;
        if (owner && owner !== p) {
          logEvent(`🏗️ <strong>${p.name}</strong> upgraded teammate <strong>${owner.name}</strong>'s city <strong>${tile.name}</strong> to level ${st.level}!`);
        } else {
          logEvent(`🏗️ <strong>${p.name}</strong> upgraded <strong>${tile.name}</strong> to level ${st.level}!`);
        }
        refreshTileTextureAndBuildings(tileId);
        renderCornerHUDs();
        saveCurrentMatchToStorage();
        if (networkState.isMultiplayer && networkState.isHost) {
          broadcastFullGameState();
        }
      }
    },
    onEndUpgrade: (playerIdx, tileId, isDoubles) => {
      const p = gameState.players[playerIdx];
      const tileName = BOARD_TILES[tileId]?.name || 'City';
      logEvent(`🏗️ <strong>${p ? p.name : 'Player'}</strong> concluded visit to <strong>${tileName}</strong>.`);
      if (networkState.isMultiplayer && networkState.isHost) {
        broadcastFullGameState();
      }
      if (concludeActionPhase) {
        concludeActionPhase(Boolean(isDoubles));
      }
    },
    onRentDebt: (msg) => {
      if (!msg) return;
      const debtorIdx = msg.debtorIdx;
      const hasCreditor = msg.creditorIdx !== undefined && msg.creditorIdx !== null;
      const creditorIdx = hasCreditor ? msg.creditorIdx : null;
      const tile = BOARD_TILES[msg.tileId];
      const rentOwed = msg.rentOwed;
      const isDoubles = Boolean(msg.isDoubles);

      gameState.phase = 'MODAL';
      gameState.pendingRentDebt = {
        tile,
        rentOwed,
        creditorIdx,
        debtorIdx,
        isDoubles
      };

      const debtor = gameState.players ? gameState.players[debtorIdx] : null;
      const creditor = hasCreditor ? gameState.players[creditorIdx] : null;

      if (debtorIdx === networkState.localPlayerIdx) {
        openSellCitiesModal(tile, rentOwed, creditorIdx, isDoubles, debtorIdx);
      } else {
        const creditorName = creditor ? creditor.name : 'the Bank';
        setStatusPill(`💸 Waiting for <strong>${debtor ? debtor.name : 'Player'}</strong> to sell cities to pay <strong>${fmtMoney(rentOwed)}</strong> to <strong>${creditorName}</strong>...`, { isThinking: true, playerIdx: debtorIdx });
        if (debtor) {
          showSpeechBubble(`${debtor.name} is selling cities to pay rent...`, 3000);
        }
      }
      renderCornerHUDs();
      refreshActivePlayerTurnStatus();
    },
    onDowngradeCity: (playerIdx, tileId, refund) => {
      const st = gameState.properties[tileId];
      const p = gameState.players[playerIdx];
      const tile = BOARD_TILES[tileId];
      if (st && st.level > 0) {
        st.level--;
        refreshTileTextureAndBuildings(tileId);
      }
      if (p && typeof refund === 'number') {
        p.cash += refund;
        playSFX('cash');
        spawnFloatingCashOnHUD(playerIdx, `+${fmtMoney(refund)}`, true);
      }
      if (p && tile) {
        logEvent(`🏷️ <strong>${p.name}</strong> sold a building in <strong>${tile.name}</strong> (now Level ${st ? st.level : 0}).`);
      }
      renderCornerHUDs();
      refreshActivePlayerTurnStatus();
      if (networkState.isMultiplayer && networkState.isHost) {
        broadcastFullGameState();
      }
    },
    onAuctionAction: (msg) => {
      if (!msg) return;
      if (msg.type === 'ACTION_AUCTION_START' || (msg.type === 'ACTION_AUCTION_BID' && msg.isNewAuction)) {
        if (!networkState.isHost) {
          applyAuctionStartFromHost(msg);
        }
      } else if (msg.type === 'ACTION_AUCTION_BID') {
        if (networkState.isHost) {
          placeAuctionBid(msg.bidAmount, msg.bidderIdx);
        } else {
          applyAuctionBidFromHost(msg);
        }
      } else if (msg.type === 'ACTION_AUCTION_PASS') {
        if (networkState.isHost) {
          passAuctionBid(msg.playerIdx);
        } else {
          if (gameState.auction && gameState.auction.passedPlayerIndices && typeof msg.playerIdx === 'number') {
            gameState.auction.passedPlayerIndices.add(msg.playerIdx);
            syncAuctionModalUI();
          }
        }
      } else if (msg.type === 'ACTION_AUCTION_CONCLUDE') {
        if (!networkState.isHost) {
          applyAuctionConcludeFromHost(msg);
        }
      }
    },
    onBuyoutCity: (playerIdx, tileId, prevOwnerIdx, buyoutCost, isDoubles) => {
      if (gameState.buyoutWatchdogTimer) {
        clearTimeout(gameState.buyoutWatchdogTimer);
        gameState.buyoutWatchdogTimer = null;
      }
      const st = gameState.properties[tileId];
      const buyer = gameState.players[playerIdx];
      const prevOwner = gameState.players[prevOwnerIdx];
      const tile = BOARD_TILES[tileId];
      if (st && buyer) {
        const housesCost = (st.level || 0) * (tile?.houseCost || 0);
        const sellerPayout = Math.round((tile?.price || 0) * 1.4) + housesCost;
        const bankFee = buyoutCost - sellerPayout;

        buyer.cash -= buyoutCost;
        if (prevOwner) prevOwner.cash += sellerPayout;
        st.owner = playerIdx;
        st.takeoverCount = (st.takeoverCount || 0) + 1;
        playSFX('takeover', 1.0, getTileWorldPosition(tileId));
        animateBuyoutHostileStamp(tile ? tile.name : 'PROPERTY', buyer.name, prevOwner ? prevOwner.name : 'Opponent');
        spawnFloatingCashOnHUD(playerIdx, `-${fmtMoney(buyoutCost)}`, false);
        if (prevOwner) spawnFloatingCashOnHUD(prevOwnerIdx, `+${fmtMoney(sellerPayout)}`, true);
        if (st.takeoverCount >= 2) {
          logEvent(`🏛️ <strong>${buyer.name}</strong> executed the FINAL takeover on <strong>${tile ? tile.name : 'City'}</strong>! It is now a <strong>Protected Landmark</strong>!`);
        } else {
          logEvent(`⚔️ <strong>${buyer.name}</strong> bought out <strong>${tile ? tile.name : 'City'}</strong> from <strong>${prevOwner ? prevOwner.name : 'Opponent'}</strong> (${fmtMoney(bankFee)} Bank Tax burned)!`);
        }
        refreshTileAndGroup(tileId);
        renderCornerHUDs();
        if (tile?.group) {
          try {
            checkAndTriggerMonopoly(playerIdx, tile.group);
          } catch (err) {
            console.error('[Engine onBuyoutCity] checkAndTriggerMonopoly error:', err);
          }
        }
        saveCurrentMatchToStorage();
        if (networkState.isMultiplayer && networkState.isHost) {
          broadcastFullGameState();
        }
        const finish = () => {
          if (concludeActionPhase) {
            concludeActionPhase(Boolean(isDoubles));
          }
        };

        if (context.camera) {
          playBuyoutCinematicFocus(tileId, 1500).then(finish);
        } else {
          finish();
        }
      }
    },
    onPassBuyout: (playerIdx, tileId, isDoubles) => {
      if (gameState.buyoutWatchdogTimer) {
        clearTimeout(gameState.buyoutWatchdogTimer);
        gameState.buyoutWatchdogTimer = null;
      }
      const buyer = gameState.players[playerIdx];
      const tileName = BOARD_TILES[tileId]?.name || 'City';
      logEvent(`🏷️ <strong>${buyer ? buyer.name : 'Player'}</strong> passed on hostile buyout of <strong>${tileName}</strong>.`);
      if (concludeActionPhase) {
        concludeActionPhase(Boolean(isDoubles));
      }
    },
    onWorldTour: async (playerIdx, destTileId) => {
      const arrival = getChanceAirportArrival(playerIdx);
      if (arrival) {
        const turnNumber = gameState.turnNumber;
        if (!await arrival || gameState.turnNumber !== turnNumber || gameState.currentPlayerIdx !== playerIdx) return;
      }
      executeWorldTourFlight(destTileId, true, playerIdx, evaluateTileLanding);
    },
    onChanceSpin: (playerIdx, prizeIdx, fullSpins, isDoubles, targetTileId, metadata) => {
      executeRemoteChanceSpin(playerIdx, prizeIdx, fullSpins, isDoubles, targetTileId, metadata);
    },
    onChancePrize: (playerIdx, prize, isDoubles, prizeIdx, metadata) => {
      handleRemoteChancePrize(playerIdx, prize, isDoubles, prizeIdx, metadata);
    },
    onFestivalBoost: (playerIdx, tileId, isDoubles) => {
      if (networkState.isMultiplayer && networkState.isHost) {
        if (concludeActionPhase) {
          concludeActionPhase(Boolean(isDoubles));
        }
        broadcastFullGameState();
      }
    },
    onEndTurn: (nextPlayerIdx, turnNumber) => {
      advanceTurn(true, nextPlayerIdx, turnNumber);
    },
    onPlayerConvertedToAI: (leavingIdx) => {
      if (gameState.players && gameState.players[leavingIdx]) {
        gameState.players[leavingIdx].isAI = true;
        if (gameState.currentPlayerIdx === leavingIdx) {
          if (gameState.phase === 'ROLL') {
            executePlayerRoll();
          } else if (gameState.phase === 'END') {
            scheduleTurnHandoff();
          } else if (gameState.phase === 'MODAL' || gameState.phase === 'WORLD_TOUR' || gameState.phase === 'FESTIVAL_SELECT') {
            if (gameState.pendingRentDebt && gameState.pendingRentDebt.debtorIdx === leavingIdx && typeof window.autoSellCheapestForRent === 'function') {
              try {
                window.autoSellCheapestForRent();
              } catch (err) {
                console.warn('[onPlayerConvertedToAI] Error auto-liquidating rent debt:', err);
              }
            }
            if (window.closeAllGameModals) window.closeAllGameModals();
            if (window.concludeActionPhase) window.concludeActionPhase(false);
          }
        }
      }
    },
    onSyncState: (incomingState, stateSeq = null) => {
      if (!incomingState || (stateSeq != null && (!Number.isSafeInteger(stateSeq) || stateSeq <= lastProcessedStateSeq))) return;
      if (deferChanceSync(incomingState, stateSeq)) return;
      if (stateSeq != null) lastProcessedStateSeq = stateSeq;
      const rollingPlayerIdx = gameState.currentPlayerIdx;
      const sameTurn = (incomingState.turnNumber ?? gameState.turnNumber) === gameState.turnNumber &&
        (incomingState.currentPlayerIdx ?? rollingPlayerIdx) === rollingPlayerIdx;
      const isRolling = sameTurn && Boolean(getPendingDiceRoll(rollingPlayerIdx));
      const wasReconnecting = Boolean(networkState.isReconnecting);
      if (wasReconnecting) prepareRecoveredTurn(incomingState);
      if (!networkState.isHost && Object.hasOwn(incomingState, 'economyBoost')) {
        const previous = gameState.economyBoost;
        const boost = incomingState.economyBoost;
        gameState.economyBoost = boost;
        const live = previous && !wasReconnecting;
        const started = Boolean(live && !previous.roundsLeft && boost?.roundsLeft);
        const ended = Boolean(live && previous.roundsLeft && !boost?.roundsLeft && incomingState.phase !== 'VICTORY');
        syncEconomyBoostHUD({ started, ended });
        const grant = boost?.lastGrant;
        if (live && grant && grant.turn !== previous.lastGrant?.turn) {
          spawnFloatingCashOnHUD(grant.playerIdx, '+$100K Boost Grant', true);
          const recipient = gameState.players[grant.playerIdx];
          if (recipient) logEvent(`Economy Boost awarded <strong>${recipient.name}</strong> $100K.`);
        }
      }
      if (typeof incomingState.teamMode === 'boolean') {
        matchSettings.teamMode = incomingState.teamMode;
      }
      if (Array.isArray(incomingState.netWorthHistory)) {
        gameState.netWorthHistory = incomingState.netWorthHistory.map(pt => ({
          turn: pt.turn,
          time: pt.time,
          values: [...(pt.values || [])]
        }));
      }
      if (incomingState.players && Array.isArray(incomingState.players)) {
        const isTeam = Boolean(matchSettings.teamMode);
        incomingState.players.forEach((srcP, idx) => {
          const p = gameState.players[idx];
          if (p && srcP) {
            p.id = srcP.id !== undefined ? srcP.id : idx;
            if (srcP.name) p.name = srcP.name;
            if (srcP.isAI !== undefined) p.isAI = Boolean(srcP.isAI);
            // Shield cash during local rent transfer animation to avoid double deductions
            const isLocalDebtorTransferring = gameState.isRentTransferring && (idx === gameState.currentPlayerIdx || idx === gameState.pendingRentCreditor);
            if (!isLocalDebtorTransferring) {
              p.cash = srcP.cash;
              if (displayedCash) displayedCash[idx] = p.cash;
            }
            const isCurrentlyMoving = !wasReconnecting && gameState.phase === 'MOVING' && gameState.currentPlayerIdx === idx;
            if (!isCurrentlyMoving) {
              p.position = srcP.position;
            }
            p.bankrupt = Boolean(srcP.bankrupt);
            if (srcP.bankruptOrder !== undefined) {
              p.bankruptOrder = srcP.bankruptOrder;
            }
            if (!(isRolling && idx === rollingPlayerIdx) && !isDetentionPending(idx)) {
              p.inIsland = Boolean(srcP.inIsland);
              p.islandTurns = srcP.islandTurns || 0;
            }
            if (typeof srcP.teamId === 'number') {
              p.teamId = srcP.teamId;
            }
            const resolvedColorHex = isTeam
              ? ((p.teamId ?? (idx % 2)) === 0 ? '#ef4444' : '#3b82f6')
              : (srcP.colorHex || p.colorHex);
            const resolvedCharColor = isTeam
              ? ((p.teamId ?? (idx % 2)) === 0 ? 0xef4444 : 0x3b82f6)
              : (typeof srcP.charColor === 'number' ? srcP.charColor : p.charColor);
            if (resolvedColorHex) p.colorHex = resolvedColorHex;
            if (typeof resolvedCharColor === 'number') p.charColor = resolvedCharColor;
            if (PLAYER_THEMES[idx]) {
              if (p.name) PLAYER_THEMES[idx].name = p.name;
              if (typeof p.teamId === 'number') PLAYER_THEMES[idx].teamId = p.teamId;
              if (resolvedColorHex) PLAYER_THEMES[idx].colorHex = resolvedColorHex;
              if (typeof resolvedCharColor === 'number') {
                PLAYER_THEMES[idx].charColor = resolvedCharColor;
                PLAYER_THEMES[idx].color = resolvedCharColor;
              }
            }
          }
        });
        if (gameState.phase !== 'MOVING') {
          updatePlayerTokenPositions3D();
        }
        renderCornerHUDs();
      }
      if (Array.isArray(incomingState.turnOrder) && incomingState.turnOrder.length === gameState.players.length) {
        gameState.turnOrder = [...incomingState.turnOrder];
      } else if (gameState.players.length > 0) {
        gameState.turnOrder = buildTurnOrder(gameState.players, Boolean(matchSettings.teamMode));
      }
      if (incomingState.properties) {
        const syncedTileIds = [];
        Object.keys(incomingState.properties).forEach(id => {
          const src = incomingState.properties[id];
          if (!src) return;
          const tid = Number(id);
          if (!gameState.properties[tid]) {
            gameState.properties[tid] = { ...src, festivalBoost: Boolean(src.festivalBoost || src.festival) };
          } else {
            gameState.properties[tid].owner = src.owner;
            gameState.properties[tid].level = src.level;
            gameState.properties[tid].festivalBoost = Boolean(src.festivalBoost || src.festival);
            gameState.properties[tid].takeoverCount = Number(src.takeoverCount || 0);
          }
          syncedTileIds.push(tid);
        });
        refreshTilesAndGroups(syncedTileIds);
      }
      if (typeof incomingState.festivalPot === 'number') {
        gameState.festivalPot = incomingState.festivalPot;
      }

      if (incomingState.auction && incomingState.auction.active && !networkState.isHost) {
        if (!gameState.auction || !gameState.auction.active) {
          applyAuctionStartFromHost({
            tileId: incomingState.auction.tileId,
            sellerIdx: incomingState.auction.sellerIdx,
            currentBid: incomingState.auction.currentBid,
            increments: incomingState.auction.increments,
            secondsLeft: incomingState.auction.secondsLeft,
            totalCount: incomingState.auctionQueueMeta?.totalCount || 1,
            queueRemaining: incomingState.pendingAuctionsCount || 0,
            isDoubles: incomingState.auction.isDoubles
          });
        }
        if (gameState.auction) {
          gameState.auction.hasBids = Boolean(incomingState.auction.hasBids);
          gameState.auction.highBidderIdx = incomingState.auction.highBidderIdx;
          gameState.auction.currentBid = incomingState.auction.currentBid;
          if (Array.isArray(incomingState.auction.passedPlayerIndices)) {
            gameState.auction.passedPlayerIndices = new Set(incomingState.auction.passedPlayerIndices);
          }
          syncAuctionModalUI();
        }
      }

      const curIdx = gameState.currentPlayerIdx;
      const incomingIdx = incomingState.currentPlayerIdx;
      const incomingTurnNumber = typeof incomingState.turnNumber === 'number' ? incomingState.turnNumber : null;
      const curTurnNumber = typeof gameState.turnNumber === 'number' ? gameState.turnNumber : 1;

      const turnNumberIncreased = incomingTurnNumber !== null && incomingTurnNumber > curTurnNumber;
      const turnIdxChanged = typeof incomingIdx === 'number' && incomingIdx !== curIdx;
      const stuckInEndPhase = gameState.phase === 'END' && incomingState.phase === 'ROLL';
      const isAuctionActive = (gameState.phase === 'AUCTION' || Boolean(gameState.auction?.active) || incomingState.phase === 'AUCTION');

      if (!isAuctionActive && (turnNumberIncreased || (incomingTurnNumber === null && (turnIdxChanged || stuckInEndPhase))) && gameState.gameStarted && gameState.phase !== 'SETUP' && gameState.phase !== 'VICTORY') {
        advanceTurn(true, typeof incomingIdx === 'number' ? incomingIdx : curIdx, incomingTurnNumber);
      } else {
        if (incomingTurnNumber !== null) {
          gameState.turnNumber = incomingTurnNumber;
        }
        if (typeof incomingIdx === 'number' && gameState.phase !== 'SETUP') {
          gameState.currentPlayerIdx = incomingIdx;
        }
        if (incomingState.phase && gameState.phase !== 'SETUP' && gameState.phase !== 'VICTORY') {
          // If local player is actively moving (hopping/flight), in modal liquidation, or selecting World Tour flight, protect local phase
          const isApproachingAirport = Boolean(getChanceAirportArrival(curIdx));
          const isLocalPlayerMoving = (isRolling && gameState.phase === 'MOVING') || isApproachingAirport || isDetentionPending(curIdx) || (gameState.phase === 'MOVING' && gameState.currentPlayerIdx === networkState.localPlayerIdx);
          const isLocalPlayerInModal = (gameState.phase === 'MODAL' && (
            (gameState.pendingRentDebt && gameState.pendingRentDebt.debtorIdx === networkState.localPlayerIdx) ||
            gameState.pendingBuyTile ||
            gameState.pendingBuyoutTile ||
            gameState.pendingUpgradeTile
          ));
          const isLocalPlayerInWorldTour = (gameState.phase === 'WORLD_TOUR' && gameState.currentPlayerIdx === networkState.localPlayerIdx);
          const isLocalPlayerInFestivalSelect = (gameState.phase === 'FESTIVAL_SELECT' && gameState.currentPlayerIdx === networkState.localPlayerIdx);
          if (wasReconnecting) {
            gameState.phase = incomingState.phase;
          } else if (isAuctionActive) {
            gameState.phase = 'AUCTION';
          } else if (isApproachingAirport) {
            gameState.phase = 'MOVING';
          } else if (incomingState.phase === 'WORLD_TOUR' || isLocalPlayerInWorldTour) {
            gameState.phase = 'WORLD_TOUR';
          } else if (incomingState.phase === 'FESTIVAL_SELECT' || isLocalPlayerInFestivalSelect) {
            gameState.phase = 'FESTIVAL_SELECT';
          } else if (!isLocalPlayerMoving && (!isLocalPlayerInModal || incomingState.phase === 'MODAL')) {
            gameState.phase = incomingState.phase;
          }
          if (!isAuctionActive && incomingState.phase && incomingState.phase !== 'MODAL' && !isLocalPlayerInModal && !isLocalPlayerInWorldTour && !isLocalPlayerInFestivalSelect && !isLocalPlayerMoving) {
            closeTurnActionModals();
          }
        }
      }

      if (!isRolling && typeof incomingState.doublesCount === 'number') {
        gameState.doublesCount = incomingState.doublesCount;
      }
      if (typeof incomingState.turnTimeLeft === 'number') {
        gameState.turnTimeLeft = incomingState.turnTimeLeft;
      }
      if (typeof incomingState.matchSeconds === 'number') {
        setMatchSeconds(incomingState.matchSeconds);
      }
      if (wasReconnecting) finishGuestReconnect();
      const result = incomingState.victoryResult;
      if (incomingState.phase === 'VICTORY' && result && gameState.players[result.winnerIndex]) {
        showVictoryModal(gameState.players[result.winnerIndex], result);
      }
      renderCornerHUDs();
      refreshActivePlayerTurnStatus();
      updateRollButtonsUI(isHumanTurnActionable());
    }
  });
}

export function presentMatchOpening(cover) {
  stopAdaptiveMusic();
  playSFX('gameStart');
  playIntroCinematicFlyIn(cover).then(() => {
    if (gameState.gameStarted && gameState.phase !== 'VICTORY') startAdaptiveMusic();
  });
}

export function startNewMatch() {
  const cover = gameState.phase === 'VICTORY' ? null : 'lobby';
  cancelActiveCutscene();
  stopVictoryCelebration();
  resetAllPlayerPortraitMoods();
  closeAllGameModals();
  updateModalSlice('victory', {
    visible: false,
    playAgainText: 'PLAY AGAIN',
    playAgainDisabled: false,
    playAgainHighlight: false
  });
  try {
    setTileHighlightRing(0, false);
    setMonopolyThreatBeacon(null, false);
    setEmpireSpotlight(null);
    resetCameraView(true);
  } catch (_) {}
  updateHudState({
    speechBubble: { visible: false, text: '', colorHex: '#f97316', playerIdx: null, isBotCallout: false, key: 0 },
    botCallout: { visible: false, text: '', colorHex: '#f97316', playerIdx: null, key: 0 },
    isCameraOffCenter: false
  });
  updateHudState({ events: [] });
  updateLobbyStore({ visible: false });

  cancelAllGameTimers();
  clearSavedMatch();
  resetStateSequenceTracker();
  resetGameStateForNewMatch(lobbyPlayerCount);
  if (matchSettings.economyBoostEnabled && (!networkState.isMultiplayer || networkState.isHost)) {
    gameState.economyBoost = createEconomyBoost(matchSettings.matchDurationMinutes);
  }
  syncEconomyBoostHUD();

  gameState.netWorthHistory = [];
  recordNetWorthSnapshot();

  BOARD_TILES.forEach(t => {
    refreshTileTextureAndBuildings(t.id);
  });

  // Reveal in-game HUD layers
  revealGameHud();

  spawnAllPlayerTokens3D();
  renderCornerHUDs();
  updateRollButtonsUI(isHumanTurnActionable());
  presentMatchOpening(cover);
  const editionName = matchSettings.boardEdition === 'rajasthan' ? 'Rajasthan Edition' : 'World Cities Edition';
  logEvent(`🎲 <strong>New Match Started (${editionName})!</strong> All players begin with <strong>${fmtMoney(matchSettings.startingCash || 2000000)}</strong>.`);
  refreshActivePlayerTurnStatus();
  saveCurrentMatchToStorage();

  if (networkState.isMultiplayer && networkState.isHost) {
    broadcastFullGameState();
  }

  const controller = PlayerControllerFactory.create(gameState.currentPlayerIdx);
  controller.onTurnStart({ executeRollFn: executePlayerRoll });
}

/**
 * Cleanly terminate the active match and return to the lobby.
 * Ensures the match does NOT keep running in the background.
 * @param {boolean} [isRemote=false] - True if triggered remotely by Host
 */
export function terminateMatchAndReturnToLobby(isRemote = false) {
  cancelAllGameTimers();

  gameState.gameStarted = false;
  gameState.phase = 'SETUP';
  gameState.activeInspectorTile = null;
  gameState.pendingBuyTile = null;
  gameState.auction = null;
  gameState.economyBoost = null;
  syncEconomyBoostHUD();

  clearSavedMatch();
  cancelActiveCutscene();
  stopVictoryCelebration();
  stopAdaptiveMusic();
  closeAllGameModals();

  try {
    setTileHighlightRing(0, false);
    resetCameraView(true);
  } catch (_) {}

  // Hide all in-game overlays and badges
  hideGameHud();

  if (networkState.isMultiplayer) {
    if (networkState.isHost) {
      broadcastReturnToLobby();
      logEvent('👑 Host returned table to lobby.');
    } else if (!isRemote) {
      broadcastAction('ACTION_GUEST_LOBBY', {
        senderIdx: networkState.localPlayerIdx
      });
      logEvent('🚪 Exited to lobby.');
    }
  }

  if (window.openLandingSetupScreen) {
    window.openLandingSetupScreen();
  }
}

if (typeof window !== 'undefined') {
  window.handleRollButtonClick = handleRollButtonClick;
  window.handlePayIslandBail = handlePayIslandBail;
  window.cancelAllGameTimers = cancelAllGameTimers;
  window.startNewMatch = startNewMatch;
  window.terminateMatchAndReturnToLobby = terminateMatchAndReturnToLobby;
  window.resumeActiveTurn = resumeActiveTurn;
  window.concludeActionPhase = concludeActionPhase;
  window.advanceTurn = advanceTurn;
  window.executeWorldTourFlight = (destTileId) => executeWorldTourFlight(destTileId, false, null, evaluateTileLanding);
}
