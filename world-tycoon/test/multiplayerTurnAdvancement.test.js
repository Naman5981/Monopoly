import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { setupBrowserMocks } from './setup.js';
setupBrowserMocks();

import { gameState, matchSettings } from '../src/game/state.js';
import { networkState, networkCallbacks } from '../src/network/p2pState.js';
import { concludeActionPhase, advanceTurn, cancelAllGameTimers, handleRollButtonClick } from '../src/game/engine/turnCycle.js';
import { initEngine } from '../src/game/engine.js';
import { updateModalSlice } from '../src/svelte/stores/modalStore.js';

describe('Multiplayer Turn Advancement & Observer Freeze Prevention (/bug-hunter)', () => {
  beforeEach(() => {
    initEngine();
    gameState.gameStarted = true;
    gameState.phase = 'ROLL';
    gameState.currentPlayerIdx = 0;
    gameState.turnTimeLeft = 15;
    gameState.turnNumber = 1;
    matchSettings.gameSpeed = 1;
    networkState.connections.clear();
    gameState.players = [
      { id: 0, name: 'Laptop', cash: 2000000, isAI: false, position: 10, bankrupt: false, inIsland: false },
      { id: 1, name: 'Guest', cash: 2000000, isAI: false, position: 6, bankrupt: false, inIsland: false }
    ];
    networkState.isMultiplayer = true;
    networkState.localPlayerIdx = 1; // Machine is Guest (P2)
    networkState.isHost = false;
  });

  afterEach(() => {
    cancelAllGameTimers();
    networkState.isMultiplayer = false;
    networkState.connections.clear();
    updateModalSlice('monopolyCelebration', { visible: false });
  });

  it('concludeActionPhase puts an observer into END', () => {
    // Player 0 (Laptop) finishes an action while Guest (localPlayerIdx = 1) observes
    gameState.currentPlayerIdx = 0;
    gameState.phase = 'MODAL';

    concludeActionPhase(false);

    assert.equal(gameState.phase, 'END', 'Observer phase should transition to END');
    assert.equal(gameState.currentPlayerIdx, 0, 'Current player should remain Laptop until advance');
  });

  it('guest applies the authoritative handoff', async () => {
    gameState.currentPlayerIdx = 0;
    gameState.phase = 'MODAL';

    concludeActionPhase(false);
    assert.equal(gameState.phase, 'END');

    networkCallbacks.onEndTurn(1, 2);

    assert.equal(gameState.currentPlayerIdx, 1, 'The authoritative handoff advances to Player 1 (Guest)');
    assert.equal(gameState.phase, 'ROLL', 'Phase should transition from END to ROLL');
    assert.equal(gameState.turnTimeLeft, 15, 'Turn time should reset to full duration');
  });

  for (const scenario of ['solo human', 'solo bot', 'host for a guest']) {
    it(`waits exactly 500 ms for ${scenario}`, async t => {
      t.mock.timers.enable({ apis: ['setTimeout'] });
      networkState.isMultiplayer = scenario === 'host for a guest';
      networkState.isHost = networkState.isMultiplayer;
      networkState.localPlayerIdx = 1;
      gameState.players[0].isAI = scenario === 'solo bot';
      const packets = [];
      networkState.connections.set('guest', { open: true, send: packet => packets.push(packet) });
      gameState.phase = 'MODAL';

      concludeActionPhase(false);
      await handleRollButtonClick();
      t.mock.timers.tick(499);
      assert.equal(gameState.currentPlayerIdx, 0);
      assert.equal(gameState.phase, 'END');
      t.mock.timers.tick(1);
      assert.equal(gameState.currentPlayerIdx, 1);
      assert.equal(gameState.turnNumber, 2);
      assert.equal(packets.filter(packet => packet.type === 'ACTION_END_TURN').length, networkState.isHost ? 1 : 0);
    });
  }

  it('the active guest waits for the host and cannot skip the pause', async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    gameState.currentPlayerIdx = 1;
    gameState.phase = 'MODAL';
    concludeActionPhase(false);
    await handleRollButtonClick();
    t.mock.timers.tick(5000);
    assert.equal(gameState.currentPlayerIdx, 1);
    assert.equal(gameState.phase, 'END');
    networkCallbacks.onEndTurn(0, 2);
    assert.equal(gameState.currentPlayerIdx, 0);
  });

  it('a longer celebration keeps its pause and doubles still reroll immediately', t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    networkState.isMultiplayer = false;
    gameState.phase = 'MODAL';
    concludeActionPhase(true);
    assert.equal(gameState.phase, 'ROLL');
    t.mock.timers.tick(500);
    assert.equal(gameState.currentPlayerIdx, 0);
    updateModalSlice('monopolyCelebration', { visible: true });
    gameState.phase = 'MODAL';
    concludeActionPhase(false);
    t.mock.timers.tick(500);
    assert.equal(gameState.currentPlayerIdx, 0);
    t.mock.timers.tick(3000);
    assert.equal(gameState.currentPlayerIdx, 1);
  });

  it('onSyncState detects player transition and properly initializes turn for next player', () => {
    // Guest was stuck on Player 0 in END phase
    gameState.currentPlayerIdx = 0;
    gameState.phase = 'END';

    // Host sends FULL_STATE_SYNC with currentPlayerIdx = 1, phase = ROLL
    networkCallbacks.onSyncState({
      currentPlayerIdx: 1,
      phase: 'ROLL',
      turnTimeLeft: 15,
      doublesCount: 0,
      players: gameState.players,
      properties: {}
    }, 10);

    assert.equal(gameState.currentPlayerIdx, 1, 'Current player should advance to 1 via state sync');
    assert.equal(gameState.phase, 'ROLL', 'Phase should be active ROLL');
  });

  it('onSyncState rejects stale sequence packets from earlier phases', () => {
    gameState.currentPlayerIdx = 1;
    gameState.phase = 'ROLL';

    // Newer packet received with seq 20
    networkCallbacks.onSyncState({
      currentPlayerIdx: 1,
      phase: 'ROLL',
      turnTimeLeft: 14,
      players: gameState.players,
      properties: {}
    }, 20);

    // Stale delayed packet arrives with seq 15 (e.g. from during buyout modal)
    networkCallbacks.onSyncState({
      currentPlayerIdx: 0,
      phase: 'MODAL',
      turnTimeLeft: 15,
      players: gameState.players,
      properties: {}
    }, 15);

    assert.equal(gameState.currentPlayerIdx, 1, 'Should NOT revert to player 0 from stale packet');
    assert.equal(gameState.phase, 'ROLL', 'Should remain in ROLL phase');
  });
});
