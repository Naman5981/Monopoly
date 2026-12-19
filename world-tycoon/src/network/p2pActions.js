/**
 * network/p2pActions.js
 * In-game multiplayer action dispatching: rolls, purchases, buyouts, auctions, trades, and rent settlements.
 */

import { gameState, setupPlayers, lobbyPlayerCount, displayedCash } from '../game/state.js';
import { logEvent, renderCornerHUDs, refreshActivePlayerTurnStatus, spawnFloatingCashOnHUD, setStatusPill } from '../ui/hud.js';
import { consumeRentFeedback } from '../ui/hud/cards.js';
import { playSFX } from '../game/audio.js';
import { fmtMoney } from '../game/utils.js';
import { spawnAnimatedReaction, fireConfettiBurst } from '../three/effects.js';
import { BOARD_TILES, GROUP_META } from '../game/data.js';
import {
  refreshTileTextureAndBuildings,
  refreshTileAndGroup,
  refreshTilesAndGroups,
  showSpeechBubble,
  triggerTokenHurtAnimation,
  spawnShatterDebris,
  triggerBoardShockwave,
  playFestivalCinematicFocus,
  getTileWorldPosition,
  setTileHighlightRing
} from '../three/scene.js';
import { checkVictoryConditions, calculateTileRent, markPlayerBankrupt } from '../game/rules.js';
import { showVictoryModal } from '../ui/modals.js';
import { animatePlayerEliminatedBanner, animateBankruptcyQuake, animateIslandJailbreak } from '../ui/anim.js';
import { startSoldPropertiesAuctionSequence } from '../game/engine/auction.js';
import { clearRentDebtWatchdog } from '../game/engine/strategies/PropertyLandingStrategy.js';
import { networkState, networkCallbacks } from './p2pState.js';
import { broadcastToAll, broadcastFullGameState } from './p2pHost.js';
import { triggerBanner } from '../svelte/stores/bannerStore.js';
import { triggerPlayerCardEmoji } from '../svelte/stores/hudStore.js';
import { triggerTokenReactionHop } from '../three/scene.js';

export function broadcastAction(actionType, payload = {}) {
  const msg = {
    type: actionType,
    senderIdx: networkState.localPlayerIdx,
    timestamp: Date.now(),
    ...payload
  };

  if (!networkState.isMultiplayer) return;

  if (networkState.isHost) {
    broadcastToAll(msg);
  } else if (networkState.hostConn && networkState.hostConn.open) {
    networkState.hostConn.send(msg);
  }
}

export function executeIncomingNetworkAction(msg) {
  // If we were the sender, we already initiated this locally
  if (msg.senderIdx === networkState.localPlayerIdx) return;

  switch (msg.type) {
    case 'ACTION_ROLL':
      if (networkCallbacks.onDiceRoll) {
        networkCallbacks.onDiceRoll(msg.playerIdx, msg.d1, msg.d2, msg.total, msg.isDoubles);
      }
      break;

    case 'ACTION_DOUBLES_ROLL': {
      const update = networkCallbacks.onDoublesRoll?.(msg.playerIdx, msg.doublesCount, msg.turnTimeLeft);
      if (networkState.isHost) {
        if (update?.then) return update.then(() => broadcastFullGameState());
        broadcastFullGameState();
      }
      return update;
    }

    case 'ACTION_BUY_CITY':
      if (networkCallbacks.onBuyCity) {
        networkCallbacks.onBuyCity(msg.playerIdx, msg.tileId, Boolean(msg.isDoubles));
      }
      break;

    case 'ACTION_PASS_BUY_CITY':
      if (networkCallbacks.onPassBuyCity) {
        networkCallbacks.onPassBuyCity(msg.playerIdx, msg.tileId, Boolean(msg.isDoubles));
      }
      break;

    case 'ACTION_BUYOUT_CITY':
      if (networkCallbacks.onBuyoutCity) {
        const prevOwnerIdx = msg.prevOwnerIdx !== undefined ? msg.prevOwnerIdx : msg.previousOwnerIdx;
        networkCallbacks.onBuyoutCity(msg.playerIdx, msg.tileId, prevOwnerIdx, msg.buyoutCost, Boolean(msg.isDoubles));
      }
      break;

    case 'ACTION_PASS_BUYOUT':
      if (networkCallbacks.onPassBuyout) {
        networkCallbacks.onPassBuyout(msg.playerIdx, msg.tileId, Boolean(msg.isDoubles));
      }
      break;

    case 'ACTION_UPGRADE_CITY':
      if (networkCallbacks.onUpgradeCity) {
        const count = msg.count !== undefined ? msg.count : (msg.levelsToAdd || 1);
        networkCallbacks.onUpgradeCity(msg.playerIdx, msg.tileId, count);
      }
      break;

    case 'ACTION_DOWNGRADE_CITY':
      if (networkCallbacks.onDowngradeCity) {
        networkCallbacks.onDowngradeCity(msg.playerIdx, msg.tileId, msg.refund);
      } else {
        const p = gameState.players ? gameState.players[msg.playerIdx] : null;
        const t = BOARD_TILES[msg.tileId];
        const st = gameState.properties[msg.tileId];
        if (st && st.level > 0) {
          st.level--;
          refreshTileTextureAndBuildings(msg.tileId);
        }
        if (p && typeof msg.refund === 'number') {
          p.cash += msg.refund;
          playSFX('cash');
          spawnFloatingCashOnHUD(msg.playerIdx, `+${fmtMoney(msg.refund)}`, true);
        }
        if (p && t) {
          logEvent(`🏷️ <strong>${p.name}</strong> sold a building in <strong>${t.name}</strong> (now Level ${st ? st.level : 0}).`);
        }
        renderCornerHUDs();
        refreshActivePlayerTurnStatus();
        if (networkState.isHost) {
          broadcastFullGameState();
        }
      }
      break;

    case 'ACTION_END_UPGRADE':
      if (networkCallbacks.onEndUpgrade) {
        networkCallbacks.onEndUpgrade(msg.playerIdx, msg.tileId, Boolean(msg.isDoubles));
      }
      break;

    case 'ACTION_PAY_BAIL': {
      const p = gameState.players[msg.playerIdx];
      if (p) {
        p.inIsland = false;
        p.islandTurns = 0;
        p.cash -= 150000;
        if (displayedCash) displayedCash[msg.playerIdx] = p.cash;
        gameState.festivalPot += 150000;
        animateIslandJailbreak(msg.playerIdx);
        spawnFloatingCashOnHUD(msg.playerIdx, '-150K Bail', false);
        renderCornerHUDs();
        refreshActivePlayerTurnStatus();
      }
      logEvent(`🏝️ <strong>${p ? p.name : 'Player'}</strong> paid 150K Island Bail.`);
      if (networkState.isHost) {
        broadcastFullGameState();
      }
      break;
    }

    case 'ACTION_PAY_RENT': {
      const debtor = gameState.players ? gameState.players[msg.playerIdx] : null;
      const creditor = gameState.players ? gameState.players[msg.ownerIdx] : null;
      if (debtor && creditor && typeof msg.rent === 'number') {
        const paid = Math.max(0, Math.min(debtor.cash, msg.rent));
        debtor.cash -= paid;
        creditor.cash += paid;
        if (displayedCash) {
          displayedCash[msg.playerIdx] = debtor.cash;
          displayedCash[msg.ownerIdx] = creditor.cash;
        }
        if (paid > 0 && !consumeRentFeedback(msg.playerIdx, msg.ownerIdx, msg.rent, msg.tileId)) {
          triggerTokenHurtAnimation(msg.playerIdx);
          playSFX('cash');
          spawnFloatingCashOnHUD(msg.playerIdx, `-${fmtMoney(paid)}`, false);
          spawnFloatingCashOnHUD(msg.ownerIdx, `+${fmtMoney(paid)}`, true);
        }
        renderCornerHUDs();
        refreshActivePlayerTurnStatus();
      }
      if (networkState.isHost) {
        broadcastFullGameState();
      }
      break;
    }

    case 'ACTION_SELL_CITY_FOR_RENT': {
      const p = gameState.players[msg.playerIdx];
      const t = BOARD_TILES[msg.tileId];
      const st = gameState.properties[msg.tileId];
      // The sale may have already arrived through a full state sync.
      const proceeds = msg.saleVal ?? msg.saleRefund;
      if (!p || !t || !st || st.owner !== msg.playerIdx ||
          !Number.isFinite(proceeds) || proceeds < 0) break;

      st.owner = null;
      st.level = 0;
      st.mortgaged = false;
      p.cash += proceeds;
      refreshTileAndGroup(msg.tileId);
      renderCornerHUDs();
      refreshActivePlayerTurnStatus();
      logEvent(`🏷️ <strong>${p.name}</strong> sold <strong>${t.name}</strong> to pay rent.`);
      if (networkState.isHost) {
        broadcastFullGameState();
      }
      break;
    }

    case 'ACTION_RENT_DEBT': {
      if (networkCallbacks.onRentDebt) {
        networkCallbacks.onRentDebt(msg);
      }
      break;
    }

    case 'ACTION_SETTLE_RENT': {
      clearRentDebtWatchdog();
      gameState.pendingRentDebt = null;
      const debtor = gameState.players[msg.debtorIdx];
      const hasCreditor = msg.creditorIdx !== undefined && msg.creditorIdx !== null;
      const creditor = hasCreditor ? gameState.players[msg.creditorIdx] : null;
      if (debtor) {
        const paid = Math.max(0, Math.min(debtor.cash, msg.rentOwed));
        debtor.cash -= paid;
        if (displayedCash) displayedCash[msg.debtorIdx] = debtor.cash;
        if (creditor) {
          creditor.cash += paid;
          if (displayedCash) displayedCash[msg.creditorIdx] = creditor.cash;
          logEvent(`💸 <strong>${debtor.name}</strong> settled <strong>${fmtMoney(paid)}</strong> rent to <strong>${creditor.name}</strong>.`);
        } else {
          logEvent(`💸 <strong>${debtor.name}</strong> settled <strong>${fmtMoney(paid)}</strong> debt to the Bank.`);
        }
        playSFX('cash');
        renderCornerHUDs();
        refreshActivePlayerTurnStatus();
      }
      if (networkState.isHost) {
        broadcastFullGameState();
        if (msg.soldTileIds && Array.isArray(msg.soldTileIds) && msg.soldTileIds.length > 0) {
          const soldTiles = msg.soldTileIds.map(id => BOARD_TILES[id]).filter(Boolean);
          startSoldPropertiesAuctionSequence(soldTiles, msg.debtorIdx, Boolean(msg.isDoubles));
        } else if (window.concludeActionPhase) {
          window.concludeActionPhase(Boolean(msg.isDoubles));
        }
      }
      break;
    }

    case 'ACTION_TEAM_BAILOUT': {
      const partner = gameState.players ? gameState.players[msg.partnerIdx] : null;
      const player = gameState.players ? gameState.players[msg.playerIdx] : null;
      if (partner && player && typeof msg.deficit === 'number') {
        partner.cash -= msg.deficit;
        player.cash += msg.deficit;
        playSFX('cash');
        spawnFloatingCashOnHUD(msg.partnerIdx, `-${fmtMoney(msg.deficit)} Bailout`, false);
        spawnFloatingCashOnHUD(msg.playerIdx, `+${fmtMoney(msg.deficit)} Bailed out!`, true);
        logEvent(`🤝 <strong>TEAM BAILOUT!</strong> <strong>${partner.name}</strong> transferred <strong>${fmtMoney(msg.deficit)}</strong> to rescue teammate <strong>${player.name}</strong> from rent bankruptcy!`);
        renderCornerHUDs();
      }
      if (networkState.isHost) {
        broadcastFullGameState();
      }
      break;
    }

    case 'ACTION_BANKRUPTCY': {
      clearRentDebtWatchdog();
      gameState.pendingRentDebt = null;
      const bankruptP = gameState.players[msg.bankruptIdx];
      const hasCreditor = msg.creditorIdx !== undefined && msg.creditorIdx !== null;
      const creditorP = hasCreditor ? gameState.players[msg.creditorIdx] : null;
      if (bankruptP && !bankruptP.bankrupt) {
        bankruptP.cash = 0;
        markPlayerBankrupt(bankruptP);
        if (displayedCash) displayedCash[msg.bankruptIdx] = 0;
        if (creditorP && msg.paidCash) {
          creditorP.cash += msg.paidCash;
          if (displayedCash) displayedCash[msg.creditorIdx] = creditorP.cash;
        }
        const transferredTileIds = [];
        BOARD_TILES.forEach(t => {
          const st = gameState.properties[t.id];
          if (st && st.owner === msg.bankruptIdx) {
            if (creditorP && !creditorP.bankrupt) {
              st.owner = msg.creditorIdx;
            } else {
              st.owner = null;
              st.level = 0;
            }
            transferredTileIds.push(t.id);
          }
        });
        refreshTilesAndGroups(transferredTileIds);
        if (creditorP) {
          logEvent(`💥 <strong>${bankruptP.name}</strong> went bankrupt to <strong>${creditorP.name}</strong>!`);
        } else {
          logEvent(`💥 <strong>${bankruptP.name}</strong> declared bankruptcy!`);
        }
        renderCornerHUDs();
        refreshActivePlayerTurnStatus();

        // Broadcast elimination effects: dramatic SFX, announcement banner, HUD quake, shockwave, debris
        playSFX('bankrupt');
        animatePlayerEliminatedBanner(bankruptP, creditorP);
        animateBankruptcyQuake(msg.bankruptIdx);
        spawnShatterDebris(0, 0, 0xef4444, 36);
        triggerBoardShockwave(0, 0, 26, 32);

        const vic = checkVictoryConditions();
        if (vic) {
          showVictoryModal(vic.winner, vic);
        }
      }
      if (networkState.isHost) {
        broadcastFullGameState();
        if (msg.soldTileIds && Array.isArray(msg.soldTileIds) && msg.soldTileIds.length > 0) {
          const soldTiles = msg.soldTileIds.map(id => BOARD_TILES[id]).filter(Boolean);
          startSoldPropertiesAuctionSequence(soldTiles, msg.bankruptIdx, Boolean(msg.isDoubles));
        } else if (window.concludeActionPhase) {
          window.concludeActionPhase(Boolean(msg.isDoubles));
        }
      }
      break;
    }

    case 'ACTION_AUCTION_START':
    case 'ACTION_AUCTION_BID':
    case 'ACTION_AUCTION_PASS':
    case 'ACTION_AUCTION_CONCLUDE':
      if (networkCallbacks.onAuctionAction) {
        networkCallbacks.onAuctionAction(msg);
      }
      break;

    case 'ACTION_WORLD_TOUR':
      if (networkCallbacks.onWorldTour) {
        networkCallbacks.onWorldTour(msg.playerIdx, msg.destTileId);
      }
      break;

    case 'ACTION_CHANCE_SPIN':
      if (networkCallbacks.onChanceSpin) {
        networkCallbacks.onChanceSpin(msg.playerIdx, msg.prizeIdx, msg.fullSpins, msg.isDoubles, msg.targetTileId ?? null, msg);
      }
      break;

    case 'ACTION_CHANCE_PRIZE':
      if (networkCallbacks.onChancePrize) {
        networkCallbacks.onChancePrize(msg.playerIdx, msg.prize, msg.isDoubles, msg.prizeIdx, msg);
      }
      break;

    case 'ACTION_MONOPOLY':
      if (networkCallbacks.onMonopoly) {
        networkCallbacks.onMonopoly(msg.playerIdx, msg.groupKey);
      }
      break;

    case 'ACTION_MONOPOLY_THREAT':
      if (networkCallbacks.onMonopolyThreat) {
        networkCallbacks.onMonopolyThreat(msg.playerIdx, msg.groupKey, msg.missingTileId);
      }
      break;

    case 'ACTION_FESTIVAL_BOOST': {
      const p = gameState.players ? gameState.players[msg.playerIdx] : null;
      const t = BOARD_TILES[msg.tileId];
      let prevHostTile = null;

      // Restore any previous city's festival boost across the board (no player constraint)
      for (const bt of BOARD_TILES) {
        if (bt.id !== msg.tileId && gameState.properties[bt.id]?.festivalBoost) {
          prevHostTile = bt;
          gameState.properties[bt.id].festivalBoost = false;
          refreshTileTextureAndBuildings(bt.id);
        }
      }

      const st = gameState.properties[msg.tileId];
      if (st) {
        st.festivalBoost = true;
        refreshTileTextureAndBuildings(msg.tileId);
      }

      const newRent = calculateTileRent(msg.tileId);
      const tilePos = (typeof getTileWorldPosition === 'function') ? getTileWorldPosition(msg.tileId) : null;

      // Synchronized audio fanfare, camera pan, highlight ring, and celebration banner
      playSFX('festivalBoost', 1.0, tilePos);
      if (typeof playFestivalCinematicFocus === 'function') {
        playFestivalCinematicFocus(msg.tileId, 2200);
      }
      if (typeof setTileHighlightRing === 'function') {
        setTileHighlightRing(msg.tileId, true);
        setTimeout(() => setTileHighlightRing(msg.tileId, false), 2200);
      }
      if (typeof fireConfettiBurst === 'function' && typeof window !== 'undefined') {
        fireConfettiBurst(window.innerWidth / 2, window.innerHeight * 0.45, 60);
      }
      if (tilePos && typeof triggerBoardShockwave === 'function') {
        triggerBoardShockwave(tilePos.x, tilePos.z, 16, 24);
      }

      if (p && t) {
        triggerBanner('festival', {
          cityName: t.name,
          groupColor: (t.group && GROUP_META[t.group]) ? GROUP_META[t.group].hex : '#f59e0b',
          rentFormatted: fmtMoney(newRent),
          playerName: p.name,
          playerColor: p.colorHex || '#fde047',
          prevCityName: prevHostTile ? prevHostTile.name : null
        }, 3200);

        if (typeof setStatusPill === 'function') {
          setStatusPill(`🎪 <strong>${p.name}</strong> doubled rent on <strong>${t.name}</strong> (2× Rent)!`, { isThinking: false, playerIdx: msg.playerIdx });
        }

        if (prevHostTile) {
          logEvent(`🎉 <strong>${p.name}</strong> moved the World Festival to <strong>${t.name}</strong> (2× Rent Boost)! <strong>${prevHostTile.name}</strong> rent restored to normal.`);
        } else {
          logEvent(`🎉 <strong>${p.name}</strong> selected <strong>${t.name}</strong> to host the World Festival (2× Rent Boost)!`);
        }
      }
      renderCornerHUDs();
      if (networkCallbacks.onFestivalBoost) {
        networkCallbacks.onFestivalBoost(msg.playerIdx, msg.tileId, Boolean(msg.isDoubles));
      } else if (networkState.isHost) {
        broadcastFullGameState();
        if (typeof window !== 'undefined' && typeof window.concludeActionPhase === 'function') {
          window.concludeActionPhase(Boolean(msg.isDoubles));
        }
      }
      break;
    }

    case 'ACTION_REACTION':
      if (msg.reactionType) {
        spawnAnimatedReaction(msg.reactionType);
        playSFX('pop');
      }
      break;

    case 'ACTION_HUD_EMOJI': {
      if (typeof msg.playerIdx === 'number' && msg.emoji) {
        triggerPlayerCardEmoji(msg.playerIdx, msg.emoji);
        triggerTokenReactionHop(msg.playerIdx);
        playSFX('pop');
      }
      break;
    }

    case 'ACTION_CHAT_EMOTE': {
      const p = gameState.players ? gameState.players[msg.senderIdx] : null;
      const text = msg.text || '';
      if (text) {
        showSpeechBubble(text, 2800);
        logEvent(`💬 <strong>${p ? p.name : 'Player'}</strong>: ${text}`);
        if (text.includes('🍅')) {
          playSFX('splat');
        } else {
          playSFX('pop');
        }
      }
      break;
    }

    case 'ACTION_END_TURN':
      if (networkCallbacks.onEndTurn) {
        networkCallbacks.onEndTurn(msg.nextPlayerIdx, msg.turnNumber);
      }
      break;

    case 'ACTION_REQUEST_PLAY_AGAIN': {
      const pName = msg.playerName || setupPlayers[msg.senderIdx]?.name || 'Tycoon Friend';
      logEvent(`🔔 <strong>${pName}</strong> wants to Play Again!`);
      updateModalSlice('victory', {
        multiplayerStatus: `🔔 ${pName} wants to Play Again! Click PLAY AGAIN to start.`,
        playAgainHighlight: true
      });
      setTimeout(() => {
        updateModalSlice('victory', { playAgainHighlight: false });
      }, 5000);
      playSFX('hop');
      break;
    }

    case 'ACTION_GUEST_LOBBY': {
      const pName = setupPlayers[msg.senderIdx]?.name || 'A player';
      logEvent(`🚪 <strong>${pName}</strong> returned to the lobby.`);
      if (gameState.gameStarted && networkState.isHost && msg.senderIdx !== undefined) {
        if (setupPlayers[msg.senderIdx]) {
          setupPlayers[msg.senderIdx].isAI = true;
          setupPlayers[msg.senderIdx].isOnlinePeer = false;
          setupPlayers[msg.senderIdx].peerId = null;
          setupPlayers[msg.senderIdx].name = `${setupPlayers[msg.senderIdx].name.replace(' (AI)', '')} (AI)`;
        }
        if (networkCallbacks.onPlayerConvertedToAI) {
          networkCallbacks.onPlayerConvertedToAI(msg.senderIdx);
        }
        broadcastToAll({
          type: 'PLAYER_DISCONNECTED',
          playerIdx: msg.senderIdx,
          setupPlayers,
          lobbyPlayerCount
        });
        broadcastFullGameState();
      }
      break;
    }

    default:
      break;
  }
}
