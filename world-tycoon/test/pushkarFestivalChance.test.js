/**
 * test/pushkarFestivalChance.test.js
 * Verifies Pushkar Fair / World Festival (Tile 16) after a Chance card jump in multiplayer:
 * - Remote player landing sets FESTIVAL_SELECT on Host/observers
 * - FULL_STATE_SYNC does not clobber active local player's FESTIVAL_SELECT phase
 * - Clicking an owned city tile (including via banner failsafe) applies 2x boost & concludes action
 */

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import './setup.js';

import { gameState, resetGameStateForNewMatch } from '../src/game/state.js';
import { FestivalLandingStrategy } from '../src/game/engine/strategies/FestivalLandingStrategy.js';
import { handleTileClick } from '../src/game/engine/tileClick.js';
import { chooseFestivalBoostCity } from '../src/ui/modals/festivalBoost.js';
import { initEngine } from '../src/game/engine.js';
import { networkState, networkCallbacks } from '../src/network/p2pState.js';

describe('Pushkar Fair / World Festival Chance Jump & Tile Click (/multiplayer)', () => {
  beforeEach(() => {
    resetGameStateForNewMatch(2);
    gameState.gameStarted = true;
    gameState.currentPlayerIdx = 1;
    gameState.phase = 'MOVING';
    gameState.players[1].isAI = false;
    gameState.players[1].position = 16;
    gameState.properties = {
      1: { owner: 1, level: 1, festivalBoost: false },
      3: { owner: 0, level: 1, festivalBoost: false }
    };
    document.getElementById('landing-setup-screen').classList.add('hidden');
    document.getElementById('festival-select-banner').classList.add('hidden');
    document.getElementById('world-tour-banner').classList.add('hidden');
    document.getElementById('modal-tile-inspector').classList.add('hidden');
  });

  it('sets gameState.phase to FESTIVAL_SELECT on Host when remote guest lands on Pushkar Fair', async () => {
    networkState.isMultiplayer = true;
    networkState.isHost = true;
    networkState.localPlayerIdx = 0;

    const strategy = new FestivalLandingStrategy();
    await strategy.execute({
      playerIdx: 1,
      player: gameState.players[1],
      isDoubles: false
    });

    assert.equal(gameState.phase, 'FESTIVAL_SELECT');
  });

  it('preserves local guest FESTIVAL_SELECT phase when FULL_STATE_SYNC arrives', () => {
    networkState.isMultiplayer = true;
    networkState.isHost = false;
    networkState.localPlayerIdx = 1;
    initEngine();

    gameState.phase = 'FESTIVAL_SELECT';
    gameState.currentPlayerIdx = 1;

    networkCallbacks.onSyncState({
      currentPlayerIdx: 1,
      turnNumber: gameState.turnNumber,
      phase: 'MOVING',
      players: gameState.players.map(p => ({ ...p })),
      properties: gameState.properties
    }, 10);

    assert.equal(gameState.phase, 'FESTIVAL_SELECT');
  });

  it('applies 2x festivalBoost and concludes turn when clicking owned city via banner failsafe', () => {
    networkState.isMultiplayer = true;
    networkState.isHost = false;
    networkState.localPlayerIdx = 1;
    gameState.currentPlayerIdx = 1;
    // Simulate phase clobber while banner is visible
    gameState.phase = 'MOVING';
    const banner = document.getElementById('festival-select-banner');
    banner.classList.remove('hidden');

    let concluded = false;
    window.chooseFestivalBoostCity = chooseFestivalBoostCity;
    window.concludeActionPhase = () => { concluded = true; };

    handleTileClick(1);

    assert.equal(gameState.properties[1].festivalBoost, true);
    assert.equal(concluded, true);
  });
});
