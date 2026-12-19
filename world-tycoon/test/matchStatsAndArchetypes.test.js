/**
 * test/matchStatsAndArchetypes.test.js
 * Covers:
 * - matchStats tracking & Victory Modal Awards & Roasts builder
 * - Archetype-aware normal AI property reserves & buyout cushions
 * - Auction bid-war tag classification (jump, bluff, last)
 */

import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { setupBrowserMocks } from './setup.js';
setupBrowserMocks();

import { gameState, matchSettings } from '../src/game/state.js';
import { BOARD_TILES } from '../src/game/data.js';
import { recordMatchStat, resetMatchStats, buildMatchAwards } from '../src/game/matchStats.js';
import { resetAuctionAIMemory } from '../src/game/engine/strategies/aiAuctionDecisions.js';
import { getAICityPurchaseReserve, shouldAIBuyoutTile } from '../src/game/engine/strategies/aiPropertyDecisions.js';
import {
  startSoldPropertiesAuctionSequence,
  placeAuctionBid,
  clearAuctionTimers,
  syncAuctionModalUI
} from '../src/game/engine/auction.js';
import { modalStore } from '../src/svelte/stores/modalStore.js';
import { engineCallbacks } from '../src/ui/modals/common.js';

describe('Match Stats, Awards & AI Archetype Parity', () => {
  beforeEach(() => {
    engineCallbacks.concludeActionPhase = () => {};
    engineCallbacks.spawnFloatingCash = () => {};
    resetMatchStats();
    resetAuctionAIMemory();
    matchSettings.teamMode = false;
    gameState.gameStarted = true;
    gameState.turnNumber = 10;
    gameState.players = [
      { id: 0, name: 'Shark', cash: 1000000, isAI: true, bankrupt: false, auctionArchetype: 'shark', colorHex: '#ef4444' },
      { id: 1, name: 'Calc', cash: 1000000, isAI: true, bankrupt: false, auctionArchetype: 'calculated', colorHex: '#3b82f6' },
      { id: 2, name: 'Bluffer', cash: 1200000, isAI: true, bankrupt: false, auctionArchetype: 'bluffer', colorHex: '#8b5cf6' }
    ];
    gameState.properties = {};
    BOARD_TILES.forEach(t => {
      gameState.properties[t.id] = { owner: null, level: 0, mortgaged: false };
    });
  });

  afterEach(() => {
    clearAuctionTimers();
  });

  it('builds Biggest Shark, Auction Menace, and Rent Victim awards from tracked stats', () => {
    recordMatchStat(0, 'buyouts', 3);
    recordMatchStat(2, 'highestAuctionWin', 620000);
    recordMatchStat(2, 'auctionBluffs', 2);
    recordMatchStat(1, 'rentPaid', 950000);

    const awards = buildMatchAwards();
    assert.equal(awards.length, 3);
    assert.equal(awards.find(a => a.id === 'shark')?.playerName, 'Shark');
    assert.equal(awards.find(a => a.id === 'menace')?.playerName, 'Bluffer');
    assert.equal(awards.find(a => a.id === 'victim')?.playerName, 'Calc');
  });

  it('resets stats cleanly on resetMatchStats()', () => {
    recordMatchStat(0, 'buyouts', 2);
    resetMatchStats();
    assert.equal(buildMatchAwards().length, 0);
  });

  it('applies tighter purchase reserves for shark vs calculated bots', () => {
    const city = BOARD_TILES.find(t => t.type === 'city');
    const sharkReserve = getAICityPurchaseReserve(0, city);
    const calcReserve = getAICityPurchaseReserve(1, city);
    assert.ok(sharkReserve < calcReserve);
  });

  it('allows shark bot to execute buyout at lower cash cushion than calculated bot', () => {
    const city = BOARD_TILES.find(t => t.type === 'city' && t.price >= 200000);
    const siblings = BOARD_TILES.filter(t => t.group === city.group && t.id !== city.id);
    const buyoutCost = city.price * 2;
    gameState.properties[city.id] = { owner: 2, level: 0, mortgaged: false };
    gameState.players[0].cash = buyoutCost + 450000;
    gameState.players[1].cash = buyoutCost + 450000;

    siblings.forEach(t => { gameState.properties[t.id].owner = 0; });
    assert.equal(shouldAIBuyoutTile(0, city, gameState.properties[city.id], buyoutCost), true);

    siblings.forEach(t => { gameState.properties[t.id].owner = 1; });
    assert.equal(shouldAIBuyoutTile(1, city, gameState.properties[city.id], buyoutCost), false);
  });

  it('tags jump bids, bluffs, and last-second bids in modalStore and records bluff stat', () => {
    const city = BOARD_TILES.find(t => t.type === 'city' && t.price >= 350000 && t.price <= 410000);
    startSoldPropertiesAuctionSequence([city], 1, false);

    // Jump bid (increments[2])
    const jumpAmt = gameState.auction.currentBid + gameState.auction.increments[2];
    placeAuctionBid(jumpAmt, 0);
    syncAuctionModalUI();
    let slice;
    const unsub1 = modalStore.subscribe(v => { slice = v.auction; });
    unsub1();
    assert.equal(slice.lastBidTag, 'jump');

    // Explicit bluff bid records auctionBluffs stat
    const bluffAmt = gameState.auction.currentBid + gameState.auction.increments[0];
    placeAuctionBid(bluffAmt, 2, 'bluff');
    assert.equal(gameState.auction.lastBidTag, 'bluff');
    assert.equal(gameState.matchStats[2].auctionBluffs, 1);

    // Last-second bid when <= 2.0s left
    gameState.auction.secondsLeft = 1.2;
    const snipeAmt = gameState.auction.currentBid + gameState.auction.increments[0];
    placeAuctionBid(snipeAmt, 0);
    assert.equal(gameState.auction.lastBidTag, 'last');
  });
});
