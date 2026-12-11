/**
 * test/islandBailUI.test.js
 * Unit tests verifying Island Detention bail controls, visibility on center board
 * and bottom dock, affordability checks, and post-bail state transitions.
 */

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { setupBrowserMocks } from './setup.js';
setupBrowserMocks();

import { gameState, isHumanTurnActionable, setLocalPlayerIdx } from '../src/game/state.js';
import { networkState } from '../src/network/p2pState.js';
import { get } from 'svelte/store';
import { hudStore } from '../src/svelte/stores/hudStore.js';
import { updateRollButtonsUI, refreshActivePlayerTurnStatus } from '../src/ui/hud.js';
import { handlePayIslandBail } from '../src/game/engine/turnCycle.js';

describe('Island Detention Bail UI & Lifecycle (/bug-hunter)', () => {
  beforeEach(() => {
    networkState.isMultiplayer = false;
    networkState.isHost = true;
    networkState.localPlayerIdx = 0;
    setLocalPlayerIdx(0);

    gameState.gameStarted = true;
    gameState.currentPlayerIdx = 0;
    gameState.phase = 'ROLL';
    gameState.festivalPot = 20000;
    gameState.players = [
      { id: 0, name: 'Alice', cash: 500000, position: 8, inIsland: true, islandTurns: 0, isAI: false, bankrupt: false },
      { id: 1, name: 'Bob', cash: 500000, position: 0, inIsland: false, islandTurns: 0, isAI: false, bankrupt: false }
    ];

  });

  it('enables bail controls when player has >= $150K cash', () => {
    gameState.players[0].inIsland = true;
    gameState.players[0].cash = 350000;
    gameState.phase = 'ROLL';

    updateRollButtonsUI(true);

    const bail = get(hudStore).bailButton;
    assert.equal(bail.visible, true);
    assert.equal(bail.canAfford, true);
    assert.equal(bail.label, 'Pay 150K Bail');
  });

  it('disables bail controls when player is stuck on island but has < $150K cash', () => {
    gameState.players[0].inIsland = true;
    gameState.players[0].cash = 95000;
    gameState.phase = 'ROLL';

    updateRollButtonsUI(true);

    const bail = get(hudStore).bailButton;
    assert.equal(bail.visible, true);
    assert.equal(bail.canAfford, false);
    assert.equal(bail.label, 'Need 150K Bail');
    assert.match(bail.title, /Need \$150K bail/);
  });

  it('hides bail controls when the player is not on island', () => {
    gameState.players[0].inIsland = false;
    gameState.phase = 'ROLL';

    updateRollButtonsUI(true);

    assert.equal(get(hudStore).bailButton.visible, false);
  });

  it('hides bail controls during non-actionable turn (e.g. AI turn or multiplayer observer)', () => {
    gameState.players[0].inIsland = true;
    gameState.players[0].cash = 300000;
    gameState.players[0].isAI = true;

    updateRollButtonsUI(false);

    assert.equal(get(hudStore).bailButton.visible, false);
  });

  it('handlePayIslandBail deducts $150K, frees player, updates pot, and hides bail buttons immediately', () => {
    gameState.players[0].inIsland = true;
    gameState.players[0].islandTurns = 2;
    gameState.players[0].cash = 400000;
    gameState.festivalPot = 50000;

    handlePayIslandBail();

    assert.equal(gameState.players[0].cash, 250000, 'Cash should be deducted by $150K');
    assert.equal(gameState.festivalPot, 200000, 'Festival pot should increase by $150K');
    assert.equal(gameState.players[0].inIsland, false, 'Player should be freed from Island');
    assert.equal(gameState.players[0].islandTurns, 0, 'Island turns count should be reset to 0');

    // UI should immediately hide bail buttons once freed
    assert.equal(get(hudStore).bailButton.visible, false);
    assert.equal(get(hudStore).rollButton.enabled, true);
  });

  it('handlePayIslandBail aborts without side effects if player lacks $150K cash or is not on island', () => {
    gameState.players[0].inIsland = true;
    gameState.players[0].cash = 80000;
    gameState.festivalPot = 10000;

    handlePayIslandBail();

    assert.equal(gameState.players[0].cash, 80000, 'Cash should remain unchanged');
    assert.equal(gameState.festivalPot, 10000, 'Pot should remain unchanged');
    assert.equal(gameState.players[0].inIsland, true, 'Player should remain on island');

    gameState.players[0].inIsland = false;
    gameState.players[0].cash = 500000;
    handlePayIslandBail();
    assert.equal(gameState.players[0].cash, 500000, 'Non-island player should not pay bail');
  });

  it('refreshActivePlayerTurnStatus provides clear guidance on bail vs rolling doubles', () => {
    gameState.players[0].inIsland = true;
    gameState.players[0].islandTurns = 1;
    gameState.players[0].cash = 250000;
    gameState.phase = 'ROLL';

    refreshActivePlayerTurnStatus();
    assert.ok(get(hudStore).statusPill.text.includes('Island Detention (1/3)'));
    assert.ok(get(hudStore).statusPill.text.includes('Pay $150K bail or roll doubles'));

    gameState.players[0].cash = 50000;
    refreshActivePlayerTurnStatus();
    assert.ok(get(hudStore).statusPill.text.includes('Need $150K for bail'));
  });

  it('does NOT display bail or doubles prompts when player is in island during END phase', () => {
    gameState.players[0].inIsland = true;
    gameState.players[0].cash = 300000;
    gameState.phase = 'END';

    refreshActivePlayerTurnStatus();
    const statusText = get(hudStore).statusPill.text;
    assert.equal(statusText.includes('Pay $150K bail'), false, 'Must not prompt to pay bail on arrival during END phase');
    assert.equal(statusText.includes('roll doubles to escape'), false, 'Must not prompt to roll doubles during END phase');
    assert.ok(statusText.includes('Turn ending'), 'Must cleanly state that turn is ending');
  });
});
