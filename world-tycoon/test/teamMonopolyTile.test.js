import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { setupBrowserMocks } from './setup.js';
setupBrowserMocks();

import { gameState, resetGameStateForNewMatch, matchSettings } from '../src/game/state.js';
import { BOARD_TILES } from '../src/game/data.js';
import { calculateTileRent } from '../src/game/rules.js';
import { getTileVisualKey } from '../src/three/board/tiles.js';
import { buildInspectorSliceData } from '../src/ui/modals/inspector.js';
import { executeWorldTourFlight } from '../src/game/engine/flight.js';

describe('Team Monopoly Visual Refresh, Hover (2x) & World Tour Festival Guard', () => {
  beforeEach(() => {
    resetGameStateForNewMatch();
    matchSettings.teamMode = true;
    gameState.gameStarted = true;
    gameState.phase = 'ROLL';
    gameState.players = [
      { id: 0, name: 'Alpha', cash: 2000000, position: 0, teamId: 0, isAI: false, bankrupt: false, colorHex: '#ef4444' },
      { id: 1, name: 'Rival1', cash: 2000000, position: 0, teamId: 1, isAI: false, bankrupt: false, colorHex: '#3b82f6' },
      { id: 2, name: 'Bravo', cash: 2000000, position: 0, teamId: 0, isAI: false, bankrupt: false, colorHex: '#f59e0b' },
      { id: 3, name: 'Rival2', cash: 2000000, position: 0, teamId: 1, isAI: false, bankrupt: false, colorHex: '#10b981' }
    ];
  });

  it('updates 2x rent, getTileVisualKey, and isMonopolySet across all 3 tiles when split across teammates', () => {
    // Find a 3-city color group dynamically
    const groups = new Map();
    for (const t of BOARD_TILES) {
      if (t.type === 'city' && t.group) {
        if (!groups.has(t.group)) groups.set(t.group, []);
        groups.get(t.group).push(t);
      }
    }
    const threeSet = [...groups.values()].find(list => list.length === 3);
    assert.ok(threeSet, 'Expected at least one 3-city color group');

    const [t1, t2, t3] = threeSet;
    // Player 0 buys tile 1, teammate (Player 2) buys tile 2
    gameState.properties[t1.id].owner = 0;
    gameState.properties[t2.id].owner = 2;

    assert.equal(calculateTileRent(t1.id, 1), t1.rent[0]);
    assert.ok(getTileVisualKey(t1, gameState.properties[t1.id]).endsWith('|0'));
    assert.equal(buildInspectorSliceData(t1.id).isMonopolySet, false);

    // Player 0 buys tile 3 -> completes Team Monopoly
    gameState.properties[t3.id].owner = 0;

    for (const t of [t1, t2, t3]) {
      assert.equal(calculateTileRent(t.id, 1), t.rent[0] * 2, `${t.name} should charge 2x rent to rival`);
      assert.ok(getTileVisualKey(t, gameState.properties[t.id]).endsWith('|1'), `${t.name} visualKey must flip isMonopoly=1`);
      assert.equal(buildInspectorSliceData(t.id).isMonopolySet, true, `${t.name} hover/inspector card must show (2x)`);
    }
  });

  it('blocks Festival tile as a World Tour destination', async () => {
    const festivalTile = BOARD_TILES.find(t => t.type === 'festival');
    assert.ok(festivalTile, 'Expected festival tile in BOARD_TILES');

    gameState.phase = 'WORLD_TOUR';
    gameState.players[0].position = 24;

    await executeWorldTourFlight(festivalTile.id, false, 0);

    assert.equal(gameState.players[0].position, 24);
    assert.equal(gameState.phase, 'WORLD_TOUR');
  });
});
