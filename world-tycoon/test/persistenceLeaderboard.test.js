import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { setupBrowserMocks } from './setup.js';
setupBrowserMocks();

import { gameState, matchSettings, resetGameStateForNewMatch } from '../src/game/state.js';
import { BOARD_TILES } from '../src/game/data.js';
import { saveCurrentMatchToStorage, resumeSavedMatch, clearSavedMatch } from '../src/game/persistence.js';
import { renderLeaderboardModal } from '../src/ui/modals/leaderboard.js';
import { modalStore } from '../src/svelte/stores/modalStore.js';

describe('Leaderboard Persistence Across Match Refresh & Resume', () => {
  beforeEach(() => {
    clearSavedMatch();
    resetGameStateForNewMatch();
    matchSettings.teamMode = false;
    matchSettings.gameMode = 'solo';
    gameState.gameStarted = true;
    gameState.phase = 'ROLL';
    gameState.players = [
      { id: 0, name: 'Tycoon', cash: 2200000, isAI: false, bankrupt: false, teamId: 0 },
      { id: 1, name: 'Atlas', cash: 1800000, isAI: true, bankrupt: false, teamId: 1 }
    ];
    gameState.properties = {};
    BOARD_TILES.forEach(t => {
      gameState.properties[t.id] = { owner: null, level: 0, mortgaged: false, festivalBoost: false };
    });
  });

  it('preserves netWorthHistory, roundCount, velocity, and teamMode strip after save and resume', () => {
    matchSettings.teamMode = true;
    matchSettings.gameMode = 'team';
    gameState.netWorthHistory = [
      { turn: 0, time: '00:00', values: [2000000, 2000000] },
      { turn: 1, time: '00:45', values: [2100000, 1950000] },
      { turn: 2, time: '01:30', values: [2200000, 1800000] }
    ];

    saveCurrentMatchToStorage();

    // Simulate full page refresh wiping in-memory state
    resetGameStateForNewMatch();
    gameState.netWorthHistory = [];
    matchSettings.teamMode = false;
    matchSettings.gameMode = 'solo';
    assert.equal(gameState.netWorthHistory.length, 0);

    const resumed = resumeSavedMatch();
    assert.equal(resumed, true, 'Saved match should resume');
    assert.equal(gameState.netWorthHistory.length, 3, 'netWorthHistory must be restored');
    assert.equal(matchSettings.gameMode, 'team', 'gameMode must be restored for Team Mode');

    renderLeaderboardModal();
    let lb;
    const unsub = modalStore.subscribe(v => { lb = v.leaderboard; });
    unsub();

    assert.equal(lb.roundCount, 2);
    assert.equal(lb.isTeamMode, true);
    assert.ok(lb.teamTotals, 'Team totals strip must be present after resume');
    assert.equal(lb.standings[0].velocity.trend, 'up');
    assert.equal(lb.historyChart.empty, false);
    assert.equal(lb.historyChart.turns.length, 3); // 3 saved turns preserved
  });

  it('records an initial snapshot when resuming a legacy save without netWorthHistory', () => {
    saveCurrentMatchToStorage();
    // Simulate legacy save missing netWorthHistory
    const raw = JSON.parse(localStorage.getItem('WORLD_TYCOON_SAVED_MATCH_V1'));
    delete raw.gameState.netWorthHistory;
    localStorage.setItem('WORLD_TYCOON_SAVED_MATCH_V1', JSON.stringify(raw));

    resetGameStateForNewMatch();
    const resumed = resumeSavedMatch();
    assert.equal(resumed, true);
    assert.equal(gameState.netWorthHistory.length, 1, 'Should seed initial snapshot when history was missing');
  });
});
