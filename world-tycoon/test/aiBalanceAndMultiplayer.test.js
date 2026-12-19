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
import { chooseAIFestivalProperty } from '../src/game/engine/strategies/FestivalLandingStrategy.js';
import { shouldAIPayIslandBail } from '../src/game/engine/turnCycle.js';
import { shouldAIBuyoutTile, handleAICityDecision } from '../src/game/engine/strategies/aiPropertyDecisions.js';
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

    const minimumIncrementRoll = () => 0.99;
    const bid = evaluateBotAuctionBid(gameState.players[1], 1, minimumIncrementRoll);
    assert.equal(bid, city.price + 20000);
  });

  it('wealth alone does not justify bidding 2.5x for an ordinary city', () => {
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
    assert.equal(bid, null);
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

  it('flies to START when no purchase or upgrade is actionable', () => {
    const resort = BOARD_TILES.find(tile => tile.type === 'resort');
    gameState.properties[resort.id].owner = 1;
    assert.equal(chooseStrategicFlightDestination(1, 1), 0);
  });

  it('spends the buyout reserve when a teammate’s holding makes the takeover win the game', () => {
    matchSettings.teamMode = true;
    matchSettings.monopolySetsToWin = 1;
    gameState.players.push({ id: 2, teamId: 1, bankrupt: false });
    const [allyCity, target] = BOARD_TILES.filter(tile => tile.type === 'city' && tile.group === 'brown');
    gameState.properties[allyCity.id].owner = 2;
    const state = gameState.properties[target.id];
    state.owner = 0;
    const cost = calculateBuyoutCost(target, state);
    gameState.players[1].cash = cost;
    assert.equal(shouldAIBuyoutTile(1, target, state, cost), true);
  });

  it('boosts the Festival city reachable on the opponent’s next roll', () => {
    const candidate = BOARD_TILES.find(tile => tile.id === 1 && tile.type === 'city');
    const other = BOARD_TILES.find(tile => tile.id > 13 && tile.id < 26 && tile.type === 'city');
    gameState.properties[candidate.id].owner = 1;
    gameState.properties[other.id].owner = 1;
    gameState.players[0].position = BOARD_TILES.length - 6;
    assert.equal(chooseAIFestivalProperty([other, candidate], 1), candidate);
  });

  it('pays Island bail automatically when rich and unowned properties remain', () => {
    const bot = gameState.players[1];
    bot.inIsland = true;
    bot.cash = 1200000;
    assert.equal(shouldAIPayIslandBail(bot), true);

    bot.cash = 300000;
    assert.equal(shouldAIPayIslandBail(bot), false);
  });

  it('even a very rich bot passes on an ordinary property at 4x list price', () => {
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
    assert.equal(bid, null);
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
});
