/**
 * test/aiBalanceAndMultiplayer.test.js
 * Unit tests for rich-bot auction bidding, opponent monopoly blocking,
 * strategic Airport flight targeting, smart Island bail, and Team Mode trade cooperation.
 */

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { setupBrowserMocks } from './setup.js';
setupBrowserMocks();

import { BOARD_TILES } from '../src/game/data.js';
import { gameState, matchSettings } from '../src/game/state.js';
import { evaluateBotAuctionBid } from '../src/game/engine/auction.js';
import { chooseStrategicFlightDestination } from '../src/game/engine/strategies/AirportLandingStrategy.js';
import { shouldAIPayIslandBail } from '../src/game/engine/turnCycle.js';
import { shouldAIBuyoutTile, handleAICityDecision } from '../src/game/engine/strategies/aiPropertyDecisions.js';
import { evaluateTradeDeal, generateProactiveBotTrade, resetTradeMemory } from '../src/game/trading.js';
import { calculateBuyoutCost } from '../src/ui/modals/buyoutCity.js';

describe('AI & Multiplayer Balance Fixes', () => {
  beforeEach(() => {
    matchSettings.teamMode = false;
    matchSettings.monopolySetsToWin = 3;
    gameState.gameStarted = true;
    gameState.phase = 'ROLL';
    gameState.players = [
      { id: 0, name: 'Human', cash: 2000000, isAI: false, bankrupt: false, inIsland: false, teamId: 0 },
      { id: 1, name: 'RichBot', cash: 4500000, isAI: true, bankrupt: false, inIsland: false, teamId: 1 }
    ];
    gameState.properties = {};
    BOARD_TILES.forEach(t => {
      gameState.properties[t.id] = { owner: null, level: 0, mortgaged: false, festivalBoost: false };
    });
  });

  it('rich bot bids above 1.0x base price on auction instead of hoarding millions', () => {
    const city = BOARD_TILES.find(t => t.type === 'city' && t.price <= 200000);
    gameState.auction = {
      active: true,
      tile: city,
      sellerIdx: -1,
      currentBid: city.price, // Already at 1.0x base price
      highBidderIdx: 0,
      hasBids: true,
      increments: [20000, 50000, 100000],
      passedPlayerIndices: new Set()
    };

    const bid = evaluateBotAuctionBid(gameState.players[1], 1);
    assert.ok(bid !== null && bid > city.price, 'Rich bot with $4.5M cash should bid above 1.0x base price');
  });

  it('ultra-wealthy bot ($6M+ cash) continues bidding above 2.5x base price on high-tier city', () => {
    const highTierCity = BOARD_TILES.find(t => t.type === 'city' && t.price >= 350000);
    gameState.players[1].cash = 6500000;
    gameState.auction = {
      active: true,
      tile: highTierCity,
      sellerIdx: -1,
      currentBid: Math.round(highTierCity.price * 2.5),
      highBidderIdx: 0,
      hasBids: true,
      increments: [30000, 75000, 150000],
      passedPlayerIndices: new Set()
    };

    const bid = evaluateBotAuctionBid(gameState.players[1], 1);
    assert.ok(bid !== null && bid > gameState.auction.currentBid, 'Ultra-wealthy bot should bid above 2.5x base price');
  });

  it('bot bids aggressively to block an opponent one city away from a monopoly', () => {
    const brown = BOARD_TILES.filter(t => t.type === 'city' && t.group === 'brown');
    gameState.properties[brown[0].id].owner = 0; // Human owns 1 of 2 brown cities
    gameState.players[1].cash = 1000000; // Moderate cash, no surplus bonus
    gameState.auction = {
      active: true,
      tile: brown[1],
      sellerIdx: -1,
      currentBid: Math.round(brown[1].price * 1.15), // Above 1.0x, below 1.45x block ceiling
      highBidderIdx: 0,
      hasBids: true,
      increments: [10000, 20000, 50000],
      passedPlayerIndices: new Set()
    };

    const bid = evaluateBotAuctionBid(gameState.players[1], 1);
    assert.ok(bid !== null && bid > gameState.auction.currentBid, 'Bot should bid to block opponent monopoly');
  });

  it('chooses monopoly-completing destination on World Tour Airport instead of random tile', () => {
    const brown = BOARD_TILES.filter(t => t.type === 'city' && t.group === 'brown');
    gameState.properties[brown[0].id].owner = 1;
    const dest = chooseStrategicFlightDestination(1, gameState.players[1].cash);
    assert.equal(dest, brown[1].id, 'Bot should fly to complete its Brown monopoly');
  });

  it('pays Island bail automatically when rich and unowned properties remain', () => {
    const bot = gameState.players[1];
    bot.inIsland = true;
    bot.cash = 1200000;
    assert.equal(shouldAIPayIslandBail(bot), true);

    bot.cash = 300000;
    assert.equal(shouldAIPayIslandBail(bot), false);
  });

  it('cooperates on Team Mode trades between AI and human teammates', () => {
    matchSettings.teamMode = true;
    gameState.players[1].teamId = 0; // Same team as Human
    const brown = BOARD_TILES.filter(t => t.type === 'city' && t.group === 'brown');
    const darkblue = BOARD_TILES.filter(t => t.type === 'city' && t.group === 'darkblue');
    gameState.properties[brown[0].id].owner = 0;
    gameState.properties[darkblue[0].id].owner = 1;

    const res = evaluateTradeDeal(1, 0, 0, 0, [brown[0].id], [darkblue[0].id]);
    assert.equal(res.status, 'accept');
  });

  it('ultra-rich bot ($10M+ cash) bids aggressively past 4.0x base price with top increment', () => {
    const city = BOARD_TILES.find(t => t.type === 'city' && t.price >= 200000);
    gameState.players[1].cash = 10500000;
    gameState.auction = {
      active: true,
      tile: city,
      sellerIdx: -1,
      currentBid: Math.round(city.price * 4.0),
      highBidderIdx: 0,
      hasBids: true,
      increments: [20000, 50000, 100000],
      passedPlayerIndices: new Set()
    };

    const bid = evaluateBotAuctionBid(gameState.players[1], 1);
    assert.ok(bid !== null && bid > gameState.auction.currentBid, 'Ultra-rich bot should bid past 4.0x base price');
  });

  it('takes calculated risk to buy a monopoly-completing city with only $25K leftover cash', async () => {
    const brown = BOARD_TILES.filter(t => t.type === 'city' && t.group === 'brown');
    gameState.properties[brown[0].id].owner = 1;
    gameState.players[1].cash = brown[1].price + 25000;

    await handleAICityDecision(1, brown[1], false);
    assert.equal(gameState.properties[brown[1].id].owner, 1, 'Bot should risk buying monopoly-completing city with $25K buffer');
  });

  it('pays Island bail at $350K when unowned properties remain', () => {
    const bot = gameState.players[1];
    bot.inIsland = true;
    bot.cash = 350000;
    assert.equal(shouldAIPayIslandBail(bot), true);
  });

  it('cash-rich bot executes strategic buyout on high-tier or festival-boosted city', () => {
    const highCity = BOARD_TILES.find(t => t.type === 'city' && t.price >= 350000);
    gameState.properties[highCity.id].owner = 0;
    const cost = calculateBuyoutCost(highCity, gameState.properties[highCity.id]);
    gameState.players[1].cash = cost + 2000000;

    assert.equal(shouldAIBuyoutTile(1, highCity, gameState.properties[highCity.id], cost), true);
  });

  it('proactively proposes trades to guest human players in multiplayer, not just slot 0', () => {
    resetTradeMemory();
    const brown = BOARD_TILES.filter(t => t.type === 'city' && t.group === 'brown');
    const darkblue = BOARD_TILES.filter(t => t.type === 'city' && t.group === 'darkblue');
    // Slot 0 is a bot or bankrupt, Slot 2 is a guest human player
    gameState.players = [
      { id: 0, name: 'Host', cash: 2000000, isAI: false, bankrupt: true, inIsland: false, teamId: 0 },
      { id: 1, name: 'Bot', cash: 2000000, isAI: true, bankrupt: false, inIsland: false, teamId: 1 },
      { id: 2, name: 'GuestHuman', cash: 2000000, isAI: false, bankrupt: false, inIsland: false, teamId: 0 }
    ];
    gameState.properties[brown[0].id].owner = 2;
    gameState.properties[brown[1].id].owner = 1;
    gameState.properties[darkblue[0].id].owner = 1;
    gameState.properties[darkblue[1].id].owner = 2;
    gameState.netWorthHistory = new Array(20).fill({});

    const proposal = generateProactiveBotTrade(1);
    assert.notEqual(proposal, null);
    assert.equal(proposal.targetIdx, 2, 'Bot should propose trade to non-host human guest in multiplayer');
  });
});
