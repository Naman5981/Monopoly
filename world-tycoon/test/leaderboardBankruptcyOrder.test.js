/**
 * test/leaderboardBankruptcyOrder.test.js
 * Regression tests for consistent bankruptcy ordering on Victory & Live Leaderboards.
 */

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { setupBrowserMocks } from './setup.js';
setupBrowserMocks();

import { gameState } from '../src/game/state.js';
import { markPlayerBankrupt, comparePlayerStandings } from '../src/game/rules.js';
import { BOARD_TILES } from '../src/game/data.js';
import { showVictoryModal } from '../src/ui/modals/victory.js';
import { renderLeaderboardModal } from '../src/ui/modals/leaderboard.js';
import { modalStore } from '../src/svelte/stores/modalStore.js';
import { get } from 'svelte/store';

describe('Leaderboard Bankruptcy Ordering Regression Suite', () => {
  beforeEach(() => {
    gameState.gameStarted = true;
    gameState.phase = 'ROLL';
    gameState.turnNumber = 22;
    gameState.properties = {};
    BOARD_TILES.forEach(t => {
      gameState.properties[t.id] = { owner: null, level: 0, festivalBoost: false };
    });
    gameState.players = [
      { id: 0, name: 'FirstOut', cash: 0, bankrupt: false, bankruptOrder: null, colorHex: '#3b82f6' },
      { id: 1, name: 'LastOut', cash: 0, bankrupt: false, bankruptOrder: null, colorHex: '#f97316' },
      { id: 2, name: 'MidOut', cash: 0, bankrupt: false, bankruptOrder: null, colorHex: '#22c55e' },
      { id: 3, name: 'Winner', cash: 2500000, bankrupt: false, bankruptOrder: null, colorHex: '#ec4899' }
    ];
  });

  it('assigns monotonic bankruptOrder once and never overwrites it on repeated calls', () => {
    markPlayerBankrupt(gameState.players[0]);
    markPlayerBankrupt(gameState.players[2]);
    markPlayerBankrupt(gameState.players[1]);

    assert.equal(gameState.players[0].bankruptOrder, 1);
    assert.equal(gameState.players[2].bankruptOrder, 2);
    assert.equal(gameState.players[1].bankruptOrder, 3);

    // Re-marking player 0 must preserve its original elimination order (1)
    markPlayerBankrupt(gameState.players[0]);
    assert.equal(gameState.players[0].bankruptOrder, 1);
  });

  it('ranks Victory end-game leaderboard with first eliminated dead last', () => {
    markPlayerBankrupt(gameState.players[0]); // 1st out -> rank #4
    markPlayerBankrupt(gameState.players[2]); // 2nd out -> rank #3
    markPlayerBankrupt(gameState.players[1]); // 3rd out -> rank #2

    showVictoryModal(gameState.players[3], { type: 'bankruptcy', title: 'BANKRUPTCY SUPREMACY!' });
    const standings = get(modalStore).victory.standings;

    assert.deepEqual(standings.map(s => s.name), ['Winner', 'LastOut', 'MidOut', 'FirstOut']);
    assert.deepEqual(standings.map(s => s.rank), [1, 2, 3, 4]);
  });

  it('ranks in-game Leaderboard with active players first and first eliminated dead last', () => {
    gameState.players[0].cash = 50000;
    markPlayerBankrupt(gameState.players[0]); // 1st out
    markPlayerBankrupt(gameState.players[2]); // 2nd out
    gameState.players[1].cash = 1200000; // still active

    renderLeaderboardModal();
    const standings = get(modalStore).leaderboard.standings;

    assert.deepEqual(standings.map(s => s.name), ['Winner', 'LastOut', 'MidOut', 'FirstOut']);
  });

  it('comparePlayerStandings always places active players above bankrupt players', () => {
    const entries = [
      { id: 0, bankrupt: true, bankruptOrder: 2, netWorth: 0, isWinner: false },
      { id: 1, bankrupt: false, bankruptOrder: null, netWorth: 100, isWinner: false },
      { id: 2, bankrupt: true, bankruptOrder: 1, netWorth: 0, isWinner: false }
    ];
    entries.sort(comparePlayerStandings);
    assert.deepEqual(entries.map(e => e.id), [1, 0, 2]);
  });
});
