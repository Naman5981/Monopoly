/**
 * test/multiplayer/auctionAIBehavior.test.js
 * Verifies multiplayer parity for revamped AI auction decisions:
 * - Jump bids from Host relay cleanly and reset timer to 5.0s on Guest
 * - Per-auction bluff counter initializes cleanly on both Host and Guest
 */

import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { setupBrowserMocks } from '../setup.js';
setupBrowserMocks();

import { gameState } from '../../src/game/state.js';
import { networkState } from '../../src/network/p2pState.js';
import { BOARD_TILES } from '../../src/game/data.js';
import {
  startSoldPropertiesAuctionSequence,
  applyAuctionStartFromHost,
  applyAuctionBidFromHost,
  clearAuctionTimers,
  evaluateBotAuctionBid,
  resetAuctionAIMemory
} from '../../src/game/engine/auction.js';
import { engineCallbacks } from '../../src/ui/modals/common.js';

describe('Multiplayer AI Auction Behavior Parity', () => {
  let targetTile;

  beforeEach(() => {
    engineCallbacks.concludeActionPhase = () => {};
    engineCallbacks.spawnFloatingCash = () => {};

    targetTile = BOARD_TILES.find(t => t.price >= 350000 && t.price <= 410000 && t.type === 'city')
      || { id: 11, name: 'Dubai', price: 350000, group: 'orange', type: 'city' };

    gameState.gameStarted = true;
    gameState.pendingAuctions = [];
    gameState.auction = null;
    gameState.auctionQueueMeta = null;
    resetAuctionAIMemory();

    gameState.players = [
      { id: 0, name: 'HostDebtor', cash: 100000, isAI: false, bankrupt: false },
      { id: 1, name: 'GuestPlayer', cash: 1200000, isAI: false, bankrupt: false },
      { id: 2, name: 'SharkBot', cash: 2500000, isAI: true, bankrupt: false, auctionArchetype: 'shark' }
    ];

    gameState.properties = {};
    BOARD_TILES.forEach(t => {
      gameState.properties[t.id] = { owner: null, level: 0, mortgaged: false };
    });
  });

  afterEach(() => {
    clearAuctionTimers();
    networkState.isMultiplayer = false;
    networkState.isHost = false;
  });

  it('initializes botBluffCounts on Host start and Guest start packet', () => {
    networkState.isMultiplayer = true;
    networkState.isHost = true;
    startSoldPropertiesAuctionSequence([targetTile], 0, false);
    assert.deepEqual(gameState.auction.botBluffCounts, {});

    networkState.isHost = false;
    networkState.localPlayerIdx = 1;
    applyAuctionStartFromHost({
      type: 'ACTION_AUCTION_START',
      tileId: targetTile.id,
      sellerIdx: 0,
      currentBid: 170000,
      increments: [30000, 75000, 150000],
      secondsLeft: 5.0
    });
    assert.deepEqual(gameState.auction.botBluffCounts, {});
  });

  it('relays Host AI jump bid (increment 2) to Guest and resets timer to 5.0s', () => {
    networkState.isMultiplayer = true;
    networkState.isHost = true;
    const groupSiblings = BOARD_TILES.filter(t => t.group === targetTile.group && t.id !== targetTile.id);
    groupSiblings.forEach(t => { gameState.properties[t.id].owner = 2; });

    startSoldPropertiesAuctionSequence([targetTile], 0, false);
    const chosenJumpBid = evaluateBotAuctionBid(gameState.players[2], 2, () => 0.1);
    assert.equal(chosenJumpBid, gameState.auction.currentBid + gameState.auction.increments[2]);

    networkState.isHost = false;
    networkState.localPlayerIdx = 1;
    gameState.auction.secondsLeft = 1.5;

    applyAuctionBidFromHost({
      type: 'ACTION_AUCTION_BID',
      tileId: targetTile.id,
      bidAmount: chosenJumpBid,
      bidderIdx: 2,
      secondsLeft: 5.0
    });

    assert.equal(gameState.auction.currentBid, chosenJumpBid);
    assert.equal(gameState.auction.highBidderIdx, 2);
    assert.equal(gameState.auction.hasBids, true);
    assert.equal(gameState.auction.secondsLeft, 5.0);
  });
});
