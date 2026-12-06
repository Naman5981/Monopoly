import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { setupBrowserMocks } from './setup.js';
setupBrowserMocks();

import { gameState, localPlayerIdx } from '../src/game/state.js';
import { BOARD_TILES } from '../src/game/data.js';
import {
  shouldAIBuyoutTile,
  resetBuyoutMemory
} from '../src/game/engine/strategies/PropertyLandingStrategy.js';
import { calculateBuyoutCost, openBuyoutCityModal } from '../src/ui/modals/buyoutCity.js';
import { startSoldPropertiesAuctionSequence, placeAuctionBid } from '../src/game/engine/auction.js';
import { modalStore } from '../src/svelte/stores/modalStore.js';

describe('AI Hostile Buyout Rebalancing (/bug-hunter)', () => {
  let cairoTile, mumbaiTile, monacoTile, istanbulTile;

  beforeEach(() => {
    resetBuyoutMemory();
    gameState.gameStarted = true;
    gameState.phase = 'ROLL';
    gameState.currentPlayerIdx = 1; // Bot 1
    gameState.netWorthHistory = [];

    gameState.players = [
      { id: 0, name: 'HumanTycoon', cash: 2000000, isAI: false, bankrupt: false, inIsland: false },
      { id: 1, name: 'Baron', cash: 2500000, isAI: true, bankrupt: false, inIsland: false },
      { id: 2, name: 'Atlas', cash: 2500000, isAI: true, bankrupt: false, inIsland: false }
    ];

    gameState.properties = {};
    BOARD_TILES.forEach(t => {
      gameState.properties[t.id] = { owner: null, level: 0, mortgaged: false, festivalBoost: false };
    });

    const brownTiles = BOARD_TILES.filter(t => t.type === 'city' && t.group === 'brown');
    const darkblueTiles = BOARD_TILES.filter(t => t.type === 'city' && t.group === 'darkblue');

    cairoTile = brownTiles[0];     // id 1
    mumbaiTile = brownTiles[1];    // id 3
    monacoTile = darkblueTiles[0];  // id 30
    istanbulTile = darkblueTiles[1];// id 31
  });

  afterEach(() => {
    resetBuyoutMemory();
  });

  describe('AI Hostile Buyout Decision Strategy', () => {
    it('passes buyout on isolated tile with no monopoly synergy', () => {
      // Human owns Cairo, but Mumbai is unowned (so Human does not own the other tile)
      // and Bot owns no tiles in brown group
      gameState.properties[cairoTile.id].owner = 0;
      gameState.properties[cairoTile.id].level = 1;
      gameState.properties[mumbaiTile.id].owner = null;
      const cost = calculateBuyoutCost(cairoTile, gameState.properties[cairoTile.id]);

      const decision = shouldAIBuyoutTile(1, cairoTile, gameState.properties[cairoTile.id], cost);
      assert.equal(decision, false, 'Bot should pass on isolated property without monopoly synergy');
    });

    it('buys out property when it completes a monopoly and bot has healthy cash cushion', () => {
      // Bot owns Cairo, Human owns Mumbai in same group
      gameState.properties[cairoTile.id].owner = 1;
      gameState.properties[mumbaiTile.id].owner = 0;
      gameState.properties[mumbaiTile.id].level = 1;
      const cost = calculateBuyoutCost(mumbaiTile, gameState.properties[mumbaiTile.id]);

      gameState.players[1].cash = cost + 700000; // Above $600k cushion
      const decision = shouldAIBuyoutTile(1, mumbaiTile, gameState.properties[mumbaiTile.id], cost);
      assert.equal(decision, true, 'Bot should buy out to complete monopoly when cushion is met');
    });

    it('refuses buyout when cash cushion is below $600k reserve', () => {
      gameState.properties[cairoTile.id].owner = 1;
      gameState.properties[mumbaiTile.id].owner = 0;
      const cost = calculateBuyoutCost(mumbaiTile, gameState.properties[mumbaiTile.id]);

      gameState.players[1].cash = cost + 300000; // Insufficient cushion (< 600k)
      const decision = shouldAIBuyoutTile(1, mumbaiTile, gameState.properties[mumbaiTile.id], cost);
      assert.equal(decision, false, 'Bot must preserve at least $600k cash reserve');
    });

    it('never buys out level 4 Skyscraper landmark', () => {
      gameState.properties[cairoTile.id].owner = 1;
      gameState.properties[mumbaiTile.id].owner = 0;
      gameState.properties[mumbaiTile.id].level = 4; // Skyscraper
      const cost = calculateBuyoutCost(mumbaiTile, gameState.properties[mumbaiTile.id]);

      assert.equal(cost, 0, 'Skyscraper buyout cost must be 0');
      const decision = shouldAIBuyoutTile(1, mumbaiTile, gameState.properties[mumbaiTile.id], cost);
      assert.equal(decision, false, 'Skyscraper is immune to AI hostile buyout');
    });

    it('makes Resort tiles (BALI / RIVIERA) immune to hostile buyout for both humans and AI', () => {
      const baliTile = BOARD_TILES[7];
      assert.equal(baliTile.name, 'BALI');
      assert.equal(baliTile.type, 'resort');

      gameState.properties[baliTile.id].owner = 0;
      const cost = calculateBuyoutCost(baliTile, gameState.properties[baliTile.id]);
      assert.equal(cost, 0, 'Resort buyout cost must be 0');

      assert.equal(
        shouldAIBuyoutTile(1, baliTile, gameState.properties[baliTile.id], 400000),
        false,
        'AI must never hostile-buyout a Resort'
      );

      let modalState;
      const unsub = modalStore.subscribe(v => { modalState = v.buyout; });
      openBuyoutCityModal(baliTile, false);
      unsub();
      assert.equal(modalState.visible, false, 'Buyout modal must not open on a Resort');
    });

    it('allows another player to acquire an owned Resort only when sold into Public Auction', () => {
      const baliTile = BOARD_TILES[7];
      gameState.properties[baliTile.id].owner = 0;
      gameState.players[0].cash = 500000;
      gameState.players[1].cash = 1000000;

      // Owner 0 sells BALI into auction
      gameState.properties[baliTile.id].owner = null;
      startSoldPropertiesAuctionSequence([baliTile], 0, false);

      assert.equal(gameState.auction.active, true, 'Auction must start for sold Resort');
      assert.equal(gameState.auction.tile.id, baliTile.id);

      const validBid = gameState.auction.currentBid + gameState.auction.increments[0];
      // Seller (0) cannot bid, Rival (1) can bid
      const sellerBid = placeAuctionBid(validBid, 0);
      assert.equal(sellerBid, false, 'Seller cannot bid on their own auctioned Resort');

      const rivalBid = placeAuctionBid(validBid, 1);
      assert.equal(rivalBid, true, 'Other player can bid on the auctioned Resort');
    });
  });
});
