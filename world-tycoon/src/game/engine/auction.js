/**
 * game/engine/auction.js
 * Sold property auction sequence, realistic 3-option dynamic bid calculation,
 * 5-second countdown timer, and AI bidding heuristics.
 * Refactored to core game engine service adhering to Clean Code and Svelte architecture.
 */

import { GROUP_META, BOARD_TILES } from '../data.js';
import { gameState, localPlayerIdx, displayedCash } from '../state.js';
import { fmtMoney } from '../utils.js';
import { playSFX } from '../audio.js';
import { showBotCallout } from '../botCallouts.js';
import { networkState, broadcastAction, broadcastFullGameState } from '../../network/p2p.js';
import { refreshTileAndGroup } from '../../three/scene.js';
import { renderCornerHUDs, logEvent, updateRollButtonsUI, setStatusPill } from '../../ui/hud.js';
import { checkAndTriggerMonopoly } from '../../ui/modals/victory.js';
import { engineCallbacks } from '../../ui/modals/common.js';
import { updateModalSlice } from '../../svelte/stores/modalStore.js';
import { cancelAllGameTimers } from './turnCycle.js';
import {
  evaluateBotAuctionBid,
  getBotAuctionDelayMs,
  resetAuctionAIMemory
} from './strategies/aiAuctionDecisions.js';
import { recordMatchStat } from '../matchStats.js';

export { evaluateBotAuctionBid, resetAuctionAIMemory };

let lastUrgencyStep = -1;

function resolveBidTag(auction, delta, explicitTag = null) {
  if (explicitTag) return explicitTag;
  if (auction.secondsLeft <= 2.0 && auction.hasBids) return 'last';
  if (auction.increments && delta >= auction.increments[2]) return 'jump';
  return null;
}

let auctionTimerInterval = null;
let botBidTimeouts = [];

/**
 * Calculates realistic, scaled 3-option bidding increments based on city price tiers.
 * - Tier 1 (<= $200K): +$10K, +$25K, +$50K
 * - Tier 2 ($240K - $330K): +$20K, +$50K, +$100K
 * - Tier 3 ($350K - $410K): +$30K, +$75K, +$150K
 * - Tier 4 (>= $450K): +$50K, +$100K, +$200K
 * @param {number} price
 * @returns {[number, number, number]}
 */
export function calculateAuctionBidIncrements(price) {
  const p = Number(price) || 120000;
  if (p <= 200000) {
    return [10000, 25000, 50000];
  }
  if (p <= 330000) {
    return [20000, 50000, 100000];
  }
  if (p <= 410000) {
    return [30000, 75000, 150000];
  }
  return [50000, 100000, 200000];
}

/**
 * Calculates opening reserve bid (50% of base price rounded to clean 10K step).
 * @param {number} price
 * @returns {number}
 */
export function calculateAuctionReservePrice(price) {
  const p = Number(price) || 120000;
  return Math.max(10000, Math.floor((p * 0.5) / 10000) * 10000);
}

/**
 * Clears any active 5-second countdown and pending bot evaluation timers.
 */
export function clearAuctionTimers() {
  if (auctionTimerInterval) {
    clearInterval(auctionTimerInterval);
    auctionTimerInterval = null;
  }
  botBidTimeouts.forEach(t => clearTimeout(t));
  botBidTimeouts = [];
}

export function scheduleSoldPropertiesAuction(soldTiles, sellerIdx, isDoubles = false, delayMs = 700) {
  if (!soldTiles || soldTiles.length === 0) return;
  cancelAllGameTimers();
  clearAuctionTimers();
  gameState.phase = 'AUCTION';
  updateRollButtonsUI(false);
  if (!networkState.isMultiplayer || networkState.isHost) {
    const delay = globalThis.__WT_TEST__ ? 0 : delayMs;
    if (delay > 0) {
      setTimeout(() => {
        startSoldPropertiesAuctionSequence(soldTiles, sellerIdx, Boolean(isDoubles));
      }, delay);
    } else {
      startSoldPropertiesAuctionSequence(soldTiles, sellerIdx, Boolean(isDoubles));
    }
  }
}

/**
 * Starts the sequential auction queue for all properties sold to cover rent.
 * @param {Array<Object>} soldTiles - Array of tile definitions sold
 * @param {number} sellerIdx - Player index who had to sell
 * @param {boolean} isDoubles - Whether turn had doubles roll
 */
export function startSoldPropertiesAuctionSequence(soldTiles, sellerIdx, isDoubles = false) {
  if (!soldTiles || soldTiles.length === 0) return;

  cancelAllGameTimers();
  clearAuctionTimers();
  gameState.phase = 'AUCTION';
  updateRollButtonsUI(false);
  setStatusPill('🔨 Property Auction in Progress...', { isThinking: false });

  gameState.pendingAuctions = [...soldTiles];
  gameState.auctionQueueMeta = {
    sellerIdx,
    isDoubles,
    totalCount: soldTiles.length
  };

  logEvent(`📢 <strong>${soldTiles.length}</strong> property liquidation${soldTiles.length > 1 ? 's' : ''} queued for public auction!`);
  startNextAuctionFromQueue();
}

/**
 * Pops and opens the next property auction from the queue, or concludes turn if done.
 */
export function startNextAuctionFromQueue() {
  clearAuctionTimers();

  if (!gameState.pendingAuctions || gameState.pendingAuctions.length === 0) {
    // Auction queue complete! Close auction modal and conclude turn
    updateModalSlice('auction', { visible: false });
    const meta = gameState.auctionQueueMeta;
    gameState.auction = null;
    gameState.auctionQueueMeta = null;
    gameState.phase = 'END';

    if (networkState.isMultiplayer && networkState.isHost) {
      broadcastAction('ACTION_AUCTION_CONCLUDE', {
        queueFinished: true
      });
      broadcastFullGameState();
    }

    if (engineCallbacks.concludeActionPhase && meta) {
      engineCallbacks.concludeActionPhase(meta.isDoubles);
    }
    return;
  }

  cancelAllGameTimers();
  gameState.phase = 'AUCTION';
  updateRollButtonsUI(false);

  const tile = gameState.pendingAuctions.shift();
  const meta = gameState.auctionQueueMeta || { sellerIdx: -1, isDoubles: false, totalCount: 1 };

  const reservePrice = calculateAuctionReservePrice(tile.price);
  const increments = calculateAuctionBidIncrements(tile.price);

  gameState.auction = {
    active: true,
    tile,
    sellerIdx: meta.sellerIdx,
    currentBid: reservePrice,
    hasBids: false,
    highBidderIdx: null,
    isDoubles: meta.isDoubles,
    increments,
    secondsLeft: 5.0,
    passedPlayerIndices: new Set(),
    botBluffCounts: {},
    lastBidTag: null
  };
  lastUrgencyStep = -1;

  syncAuctionModalUI();

  playSFX('hop');
  startAuctionCountdownTimer();

  if (networkState.isMultiplayer && networkState.isHost) {
    broadcastAction('ACTION_AUCTION_START', {
      tileId: tile.id,
      sellerIdx: meta.sellerIdx,
      currentBid: reservePrice,
      increments,
      secondsLeft: 5.0,
      totalCount: meta.totalCount,
      queueRemaining: gameState.pendingAuctions.length,
      isDoubles: meta.isDoubles
    });
  }

  scheduleBotAuctionBids();
}

/**
 * Synchronizes auction state into reactive Svelte modalStore slice.
 */
export function syncAuctionModalUI() {
  const a = gameState.auction;
  if (!a || !a.tile) {
    updateModalSlice('auction', { visible: false });
    return;
  }

  const tile = a.tile;
  const seller = gameState.players ? gameState.players[a.sellerIdx] : null;
  const highBidder = (a.highBidderIdx !== null && gameState.players) ? gameState.players[a.highBidderIdx] : null;

  const myIdx = networkState.isMultiplayer ? networkState.localPlayerIdx : (typeof localPlayerIdx === 'number' ? localPlayerIdx : 0);
  const myPlayer = gameState.players ? gameState.players[myIdx] : null;
  const isSeller = myIdx === a.sellerIdx;
  const isLeading = highBidder && (myIdx === a.highBidderIdx);
  const hasPassed = Boolean(a.passedPlayerIndices && a.passedPlayerIndices.has(myIdx));

  const opt1 = a.currentBid + a.increments[0];
  const opt2 = a.currentBid + a.increments[1];
  const opt3 = a.currentBid + a.increments[2];

  const canAffordOpt1 = Boolean(myPlayer && myPlayer.cash >= opt1 && !myPlayer.bankrupt && !isSeller && !isLeading && !hasPassed);
  const canAffordOpt2 = Boolean(myPlayer && myPlayer.cash >= opt2 && !myPlayer.bankrupt && !isSeller && !isLeading && !hasPassed);
  const canAffordOpt3 = Boolean(myPlayer && myPlayer.cash >= opt3 && !myPlayer.bankrupt && !isSeller && !isLeading && !hasPassed);

  const meta = gameState.auctionQueueMeta;
  const queueRemaining = gameState.pendingAuctions ? gameState.pendingAuctions.length : 0;
  const queueProgressText = meta ? `Auction ${meta.totalCount - queueRemaining} of ${meta.totalCount}` : 'CITY AUCTION';

  const groupInfo = tile.group && GROUP_META[tile.group] ? GROUP_META[tile.group] : { hex: '#0284c7', name: 'ESTATE' };

  updateModalSlice('auction', {
    visible: true,
    tile,
    cityName: tile.name,
    groupColor: groupInfo.hex,
    groupName: groupInfo.name,
    baseValFormatted: fmtMoney(tile.price || 0),
    currentBid: a.currentBid,
    currentBidFormatted: fmtMoney(a.currentBid),
    hasBids: a.hasBids,
    highBidderName: a.hasBids && highBidder ? highBidder.name : 'No bids yet (Reserve)',
    highBidderColor: highBidder?.colorHex || '#94a3b8',
    highBidderBadge: highBidder ? (isLeading ? 'YOU' : highBidder.name) : 'RESERVE',
    isLeading,
    isSeller,
    hasPassed,
    sellerName: seller ? seller.name : 'Bank',
    secondsLeft: Math.max(0, a.secondsLeft),
    timerPercent: Math.max(0, Math.min(100, (a.secondsLeft / 5.0) * 100)),
    increments: a.increments,
    incrementsFormatted: [
      `+${fmtMoney(a.increments[0])}`,
      `+${fmtMoney(a.increments[1])}`,
      `+${fmtMoney(a.increments[2])}`
    ],
    bidOptions: [opt1, opt2, opt3],
    bidOptionsFormatted: [
      fmtMoney(opt1),
      fmtMoney(opt2),
      fmtMoney(opt3)
    ],
    optionsAffordable: [canAffordOpt1, canAffordOpt2, canAffordOpt3],
    canBid: !isSeller && !isLeading && !hasPassed && (canAffordOpt1 || canAffordOpt2 || canAffordOpt3),
    queueProgress: queueProgressText,
    lastBidTag: a.lastBidTag || null
  });
}

/**
 * Runs the 5-second countdown timer.
 */
export function startAuctionCountdownTimer() {
  clearAuctionTimers();

  const TICK_MS = 100;
  auctionTimerInterval = setInterval(() => {
    if (!gameState.auction || !gameState.auction.active) {
      clearAuctionTimers();
      return;
    }

    gameState.auction.secondsLeft -= (TICK_MS / 1000);

    // Gavel urgency pulse ramp below 2.0s (2.0, 1.5, 1.0, 0.5)
    if (gameState.auction.secondsLeft > 0 && gameState.auction.secondsLeft <= 2.0) {
      const step = Math.ceil(gameState.auction.secondsLeft * 2);
      if (step !== lastUrgencyStep) {
        lastUrgencyStep = step;
        const urgencyVol = 0.25 + (4 - step) * 0.12;
        playSFX('gavel', urgencyVol);
      }
    }

    const concludeThreshold = (networkState.isMultiplayer && networkState.isHost) ? -0.8 : 0;
    if (gameState.auction.secondsLeft <= concludeThreshold) {
      gameState.auction.secondsLeft = 0;
      clearAuctionTimers();
      syncAuctionModalUI();
      // In multiplayer, ONLY Host concludes the auction authoritatively
      if (!networkState.isMultiplayer || networkState.isHost) {
        concludeCurrentAuction();
      }
      return;
    }

    syncAuctionModalUI();
  }, TICK_MS);
}

/**
 * Resets the 5-second countdown on a new bid increase.
 */
export function resetAuctionTimer() {
  if (gameState.auction) {
    gameState.auction.secondsLeft = 5.0;
  }
  lastUrgencyStep = -1;
  startAuctionCountdownTimer();
  if (!networkState.isMultiplayer || networkState.isHost) {
    scheduleBotAuctionBids();
  }
}

/**
 * Places a bid on the active auction.
 * @param {number} bidAmount
 * @param {number} [playerIdx]
 * @param {string|null} [explicitTag]
 */
export function placeAuctionBid(bidAmount, playerIdx = null, explicitTag = null) {
  const a = gameState.auction;
  if (!a || !a.active) return false;

  const bidderIdx = playerIdx !== null && playerIdx !== undefined
    ? playerIdx
    : (networkState.isMultiplayer ? networkState.localPlayerIdx : (typeof localPlayerIdx === 'number' ? localPlayerIdx : 0));

  const bidder = gameState.players ? gameState.players[bidderIdx] : null;
  if (!bidder || bidder.bankrupt) return false;
  if (bidderIdx === a.sellerIdx) {
    logEvent(`⚠️ <strong>${bidder.name}</strong> cannot bid on their own liquidated property.`);
    return false;
  }
  if (bidAmount <= a.currentBid) return false;
  if (bidder.cash < bidAmount) return false;

  const bidDelta = bidAmount - a.currentBid;
  const bidTag = resolveBidTag(a, bidDelta, explicitTag);

  // In multiplayer, if guest peer, forward bid to Host for authoritative validation
  if (networkState.isMultiplayer && !networkState.isHost) {
    broadcastAction('ACTION_AUCTION_BID', {
      tileId: a.tile.id,
      bidAmount,
      bidderIdx,
      bidTag
    });
    return true;
  }

  a.currentBid = bidAmount;
  a.highBidderIdx = bidderIdx;
  a.hasBids = true;
  a.lastBidTag = bidTag;
  a.passedPlayerIndices.delete(bidderIdx);
  if (bidTag === 'bluff') {
    recordMatchStat(bidderIdx, 'auctionBluffs', 1);
  }

  playBidSound(a.lastBidTag);
  logEvent(`🔨 <strong>${bidder.name}</strong> raised bid to <strong>${fmtMoney(bidAmount)}</strong> on <strong>${a.tile.name}</strong>! Timer reset to 5s.`);

  resetAuctionTimer();
  syncAuctionModalUI();

  if (networkState.isMultiplayer && networkState.isHost) {
    broadcastAction('ACTION_AUCTION_BID', {
      tileId: a.tile.id,
      bidAmount,
      bidderIdx,
      secondsLeft: 5.0,
      bidTag
    });
    broadcastFullGameState();
  }

  return true;
}

/**
 * Pass on the current auction.
 * @param {number} [playerIdx]
 */
export function passAuctionBid(playerIdx = null) {
  const a = gameState.auction;
  if (!a || !a.active) return;

  const pIdx = playerIdx !== null && playerIdx !== undefined
    ? playerIdx
    : (networkState.isMultiplayer ? networkState.localPlayerIdx : (typeof localPlayerIdx === 'number' ? localPlayerIdx : 0));

  if (networkState.isMultiplayer && !networkState.isHost) {
    broadcastAction('ACTION_AUCTION_PASS', {
      tileId: a.tile.id,
      playerIdx: pIdx
    });
    a.passedPlayerIndices.add(pIdx);
    syncAuctionModalUI();
    return;
  }

  a.passedPlayerIndices.add(pIdx);
  syncAuctionModalUI();

  if (networkState.isMultiplayer && networkState.isHost) {
    broadcastAction('ACTION_AUCTION_PASS', {
      tileId: a.tile.id,
      playerIdx: pIdx
    });
  }

  const eligibleBidders = (gameState.players || []).filter((p, idx) => {
    const pId = p.id !== undefined ? p.id : idx;
    if (p.bankrupt || pId === a.sellerIdx) return false;
    if (a.hasBids && pId === a.highBidderIdx) return false;
    return true;
  });

  const allPassed = eligibleBidders.length > 0 && eligibleBidders.every((p, idx) => {
    const pId = p.id !== undefined ? p.id : idx;
    return a.passedPlayerIndices.has(pId);
  });

  if (allPassed) {
    clearAuctionTimers();
    concludeCurrentAuction();
  }
}

/**
 * Schedules AI bot bids with dynamic snap, normal, or late-snipe reaction timing.
 */
function scheduleBotAuctionBids() {
  botBidTimeouts.forEach(t => clearTimeout(t));
  botBidTimeouts = [];

  const a = gameState.auction;
  if (!a || !a.active) return;

  if (networkState.isMultiplayer && !networkState.isHost) {
    return; // Only host executes AI decisions in multiplayer
  }

  const players = gameState.players || [];
  players.forEach((p, idx) => {
    if (!p.isAI || p.bankrupt || idx === a.sellerIdx || idx === a.highBidderIdx) return;
    if (a.passedPlayerIndices?.has(idx)) return;

    const jitterMs = getBotAuctionDelayMs(p, idx, a);

    const timeout = setTimeout(() => {
      if (!gameState.auction || !gameState.auction.active) return;
      gameState.auction.pendingBotBidTag = null;
      const chosenBid = evaluateBotAuctionBid(p, idx);
      const pendingTag = gameState.auction.pendingBotBidTag || null;
      gameState.auction.pendingBotBidTag = null;
      if (chosenBid !== null && chosenBid > gameState.auction.currentBid) {
        const auctionTile = gameState.auction.tile;
        if (placeAuctionBid(chosenBid, idx, pendingTag)) {
          showBotCallout('auction', idx, { tile: auctionTile, amount: chosenBid });
        }
      } else {
        passAuctionBid(idx);
      }
    }, jitterMs);

    botBidTimeouts.push(timeout);
  });
}

/**
 * Concludes the active auction round and awards the property to highest bidder.
 */
export function concludeCurrentAuction() {
  clearAuctionTimers();

  const a = gameState.auction;
  if (!a || !a.active || !a.tile) return;

  // In multiplayer, ONLY Host concludes the auction authoritatively
  if (networkState.isMultiplayer && !networkState.isHost) return;

  a.active = false;
  const tile = a.tile;
  const propState = gameState.properties[tile.id];

  if (a.hasBids && a.highBidderIdx !== null) {
    const winner = gameState.players[a.highBidderIdx];
    if (winner && propState) {
      propState.owner = a.highBidderIdx;
      propState.level = 0;
      propState.mortgaged = false;
      winner.cash -= a.currentBid;
      recordMatchStat(a.highBidderIdx, 'highestAuctionWin', a.currentBid);
      if (displayedCash) {
        displayedCash[a.highBidderIdx] = winner.cash;
      }

      playSFX('auctionWon');
      logEvent(`🏆 <strong>${winner.name}</strong> won the auction for <strong>${tile.name}</strong> at <strong>${fmtMoney(a.currentBid)}</strong>!`);

      if (engineCallbacks.spawnFloatingCash) {
        engineCallbacks.spawnFloatingCash(a.highBidderIdx, `-${fmtMoney(a.currentBid)}`, false);
      }

      refreshTileAndGroup(tile.id);
      renderCornerHUDs();
      checkAndTriggerMonopoly(a.highBidderIdx, tile.group);
    }
  } else {
    // No bids placed: remains unowned bank property
    if (propState) {
      propState.owner = null;
      propState.level = 0;
      propState.mortgaged = false;
      refreshTileAndGroup(tile.id);
    }
    logEvent(`🔨 No bids were placed for <strong>${tile.name}</strong>. It returns to the Bank.`);
  }

  syncAuctionModalUI();

  if (networkState.isMultiplayer && networkState.isHost) {
    broadcastAction('ACTION_AUCTION_CONCLUDE', {
      tileId: tile.id,
      winnerIdx: a.highBidderIdx,
      winningBid: a.hasBids ? a.currentBid : 0,
      hasBids: a.hasBids
    });
    broadcastFullGameState();
  }

  // Display winning banner briefly (1.1s) before launching next auction in queue
  setTimeout(() => {
    startNextAuctionFromQueue();
  }, 1100);
}

/**
 * Handles incoming ACTION_AUCTION_START on non-host peers.
 * @param {Object} msg
 */
export function applyAuctionStartFromHost(msg) {
  if (!msg || msg.tileId === undefined) return;
  const tile = BOARD_TILES[msg.tileId];
  if (!tile) return;

  cancelAllGameTimers();
  clearAuctionTimers();
  gameState.phase = 'AUCTION';
  updateRollButtonsUI(false);
  setStatusPill('🔨 Property Auction in Progress...', { isThinking: false });

  const reservePrice = typeof msg.currentBid === 'number' ? msg.currentBid : calculateAuctionReservePrice(tile.price);
  const increments = msg.increments || calculateAuctionBidIncrements(tile.price);

  gameState.auctionQueueMeta = {
    sellerIdx: msg.sellerIdx !== undefined ? msg.sellerIdx : -1,
    isDoubles: Boolean(msg.isDoubles),
    totalCount: msg.totalCount || 1
  };
  gameState.pendingAuctions = new Array(msg.queueRemaining || 0);

  gameState.auction = {
    active: true,
    tile,
    sellerIdx: msg.sellerIdx !== undefined ? msg.sellerIdx : null,
    currentBid: reservePrice,
    hasBids: false,
    highBidderIdx: null,
    isDoubles: Boolean(msg.isDoubles),
    increments,
    secondsLeft: typeof msg.secondsLeft === 'number' ? msg.secondsLeft : 5.0,
    passedPlayerIndices: new Set(),
    botBluffCounts: {},
    lastBidTag: null
  };
  lastUrgencyStep = -1;

  syncAuctionModalUI();
  playSFX('hop');
  startAuctionCountdownTimer();
}

/**
 * Handles incoming ACTION_AUCTION_BID on non-host peers.
 * @param {Object} msg
 */
export function applyAuctionBidFromHost(msg) {
  const a = gameState.auction;
  if (!a || !a.active) return;
  if (typeof msg.bidAmount !== 'number') return;

  const delta = msg.bidAmount - a.currentBid;
  a.lastBidTag = resolveBidTag(a, delta, msg.bidTag || null);
  a.currentBid = msg.bidAmount;
  a.highBidderIdx = typeof msg.bidderIdx === 'number' ? msg.bidderIdx : a.highBidderIdx;
  a.hasBids = true;
  if (a.lastBidTag === 'bluff' && typeof msg.bidderIdx === 'number') {
    recordMatchStat(msg.bidderIdx, 'auctionBluffs', 1);
  }
  if (typeof msg.bidderIdx === 'number') {
    a.passedPlayerIndices.delete(msg.bidderIdx);
  }

  const bidder = gameState.players ? gameState.players[a.highBidderIdx] : null;
  if (bidder) {
    logEvent(`🔨 <strong>${bidder.name}</strong> raised bid to <strong>${fmtMoney(msg.bidAmount)}</strong> on <strong>${a.tile.name}</strong>! Timer reset to 5s.`);
  }

  playBidSound(a.lastBidTag);
  resetAuctionTimer();
  syncAuctionModalUI();
}

function playBidSound(tag) {
  playSFX(tag === 'jump' ? 'auctionJump' : 'auctionBid', 0.85);
}

/**
 * Handles incoming ACTION_AUCTION_CONCLUDE on non-host peers.
 * @param {Object} msg
 */
export function applyAuctionConcludeFromHost(msg) {
  clearAuctionTimers();

  if (msg.queueFinished) {
    updateModalSlice('auction', { visible: false });
    gameState.auction = null;
    gameState.auctionQueueMeta = null;
    gameState.phase = 'END';
    renderCornerHUDs();
    return;
  }

  const a = gameState.auction;
  const tileId = msg.tileId !== undefined ? msg.tileId : (a && a.tile ? a.tile.id : null);
  const tile = tileId !== null ? BOARD_TILES[tileId] : (a ? a.tile : null);
  const propState = tile ? gameState.properties[tile.id] : null;

  if (a) {
    a.active = false;
    a.hasBids = Boolean(msg.hasBids);
    a.highBidderIdx = msg.winnerIdx !== undefined ? msg.winnerIdx : null;
    a.currentBid = typeof msg.winningBid === 'number' ? msg.winningBid : a.currentBid;
  }

  if (msg.hasBids && typeof msg.winnerIdx === 'number' && msg.winnerIdx !== null) {
    const winner = gameState.players ? gameState.players[msg.winnerIdx] : null;
    if (winner && propState) {
      propState.owner = msg.winnerIdx;
      propState.level = 0;
      propState.mortgaged = false;
      winner.cash -= (msg.winningBid || 0);
      recordMatchStat(msg.winnerIdx, 'highestAuctionWin', msg.winningBid || 0);
      if (displayedCash) {
        displayedCash[msg.winnerIdx] = winner.cash;
      }

      playSFX('auctionWon');
      logEvent(`🏆 <strong>${winner.name}</strong> won the auction for <strong>${tile ? tile.name : 'Property'}</strong> at <strong>${fmtMoney(msg.winningBid || 0)}</strong>!`);

      if (engineCallbacks.spawnFloatingCash) {
        engineCallbacks.spawnFloatingCash(msg.winnerIdx, `-${fmtMoney(msg.winningBid || 0)}`, false);
      }

      refreshTileAndGroup(tile.id);
      renderCornerHUDs();
      checkAndTriggerMonopoly(msg.winnerIdx, tile.group);
    }
  } else {
    if (propState) {
      propState.owner = null;
      propState.level = 0;
      propState.mortgaged = false;
      if (tile) refreshTileAndGroup(tile.id);
    }
    logEvent(`🔨 No bids were placed for <strong>${tile ? tile.name : 'Property'}</strong>. It returns to the Bank.`);
  }

  syncAuctionModalUI();
}

// Window self-registration for inline event handlers and global accessibility
if (typeof window !== 'undefined') {
  window.placeAuctionBid = placeAuctionBid;
  window.passAuctionBid = passAuctionBid;
  window.startSoldPropertiesAuctionSequence = startSoldPropertiesAuctionSequence;
}
