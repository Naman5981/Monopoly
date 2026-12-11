import test from 'node:test';
import assert from 'node:assert/strict';
import { get } from 'svelte/store';
import { hudStore } from '../src/svelte/stores/hudStore.js';
import { setupBrowserMocks } from './setup.js';

setupBrowserMocks();

const { gameState, displayedCash } = await import('../src/game/state.js');
const { renderCornerHUDs } = await import('../src/ui/hud/cards.js');

test('Jail UI Readability & Island Detention Card Optimization (/better-ui)', async (t) => {
  // Setup 2 players
  gameState.players = [
    { id: 0, name: 'ALEX', cash: 2000000, position: 8, bankrupt: false, inIsland: false, islandTurns: 0, isAI: false },
    { id: 1, name: 'BARON', cash: 1500000, position: 0, bankrupt: false, inIsland: false, islandTurns: 0, isAI: true }
  ];
  displayedCash[0] = 2000000;
  displayedCash[1] = 1500000;
  gameState.currentPlayerIdx = 0;
  gameState.gameStarted = true;

  await t.test('publishes detention, turn count and cash to the Svelte cards', () => {
    gameState.players[1].inIsland = true;
    gameState.players[1].islandTurns = 1;
    renderCornerHUDs();

    let player = get(hudStore).rightPlayers.find(entry => entry.id === 1);
    assert.equal(player.inIsland, true);
    assert.equal(player.islandTurns, 1);
    assert.equal(player.name, 'BARON');
    assert.equal(player.cashFormatted, '1.5M');

    gameState.players[1].inIsland = false;
    gameState.players[1].islandTurns = 0;
    renderCornerHUDs();
    player = get(hudStore).rightPlayers.find(entry => entry.id === 1);
    assert.equal(player.inIsland, false);
    assert.equal(player.islandTurns, 0);
  });

  await t.test('after 3 chances, player is forced to pay 150K fine; if sufficient money, deducts 150K and clears HUD detention', async () => {
    const prevRAF = globalThis.requestAnimationFrame;
    globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now() + 10000), 0);

    const { executePlayerRoll } = await import('../src/game/engine/turnCycle.js');
    const { updateRollButtonsUI } = await import('../src/ui/hud/controls.js');

    // Player 0 detained on island with $500K cash
    gameState.currentPlayerIdx = 0;
    gameState.players[0].inIsland = true;
    gameState.players[0].islandTurns = 2; // Already served 2 chances
    gameState.players[0].cash = 500000;
    gameState.players[0].position = 8;
    gameState.phase = 'ROLL';
    gameState.festivalPot = 0;

    updateRollButtonsUI(true);
    assert.equal(get(hudStore).bailButton.visible, true);

    try {
      // 3rd chance roll: non-doubles (1, 2)
      await executePlayerRoll(1, 2);

      // Player should now be released from island
      assert.equal(gameState.players[0].inIsland, false, 'Player should be freed from Island after 3 turns');
      assert.equal(gameState.players[0].islandTurns, 0, 'Island turns count should be reset to 0');
      // Cash must be deducted by 150K fine
      assert.equal(gameState.players[0].cash, 350000, 'Player cash should be deducted by 150K fine');
      assert.equal(gameState.festivalPot, 150000, '150K fine should be added to festival pot');

      renderCornerHUDs();
      assert.equal(get(hudStore).leftPlayers.find(player => player.id === 0).inIsland, false);
    } finally {
      globalThis.requestAnimationFrame = prevRAF;
    }
  });

  await t.test('after 3 chances with insufficient money (< 150K), opens sell property modal if player owns properties', async () => {
    const prevRAF = globalThis.requestAnimationFrame;
    globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now() + 10000), 0);

    const { executePlayerRoll } = await import('../src/game/engine/turnCycle.js');
    const { updateRollButtonsUI } = await import('../src/ui/hud/controls.js');

    // Player 0 detained with only $40K (< $150K) but owns Cairo (Tile 1)
    gameState.currentPlayerIdx = 0;
    gameState.players[0].inIsland = true;
    gameState.players[0].islandTurns = 2;
    gameState.players[0].cash = 40000;
    gameState.properties = gameState.properties || {};
    const cairoProp = { owner: 0, level: 0, mortgaged: false };
    gameState.properties[1] = cairoProp;
    const { BOARD_TILES } = await import('../src/game/data.js');
    if (BOARD_TILES[1]) gameState.properties[BOARD_TILES[1].id] = cairoProp;
    gameState.players[0].position = 8;
    gameState.phase = 'ROLL';

    try {
      await executePlayerRoll(1, 2);

      // Freed from island state, debt modal opened
      assert.equal(gameState.players[0].inIsland, false);
      assert.equal(gameState.players[0].islandTurns, 0);
      assert.ok(gameState.pendingRentDebt, 'Pending rent debt should be created for 150K fine');
      assert.equal(gameState.pendingRentDebt.rentOwed, 150000);
      assert.equal(gameState.pendingRentDebt.isTax, true);

      renderCornerHUDs();
      assert.equal(get(hudStore).leftPlayers.find(player => player.id === 0).inIsland, false);
    } finally {
      globalThis.requestAnimationFrame = prevRAF;
    }
  });

  await t.test('after 3 chances with insufficient money and 0 properties, triggers total bankruptcy', async () => {
    const prevRAF = globalThis.requestAnimationFrame;
    globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now() + 10000), 0);

    const { executePlayerRoll } = await import('../src/game/engine/turnCycle.js');

    // Player 0 detained with $20K and 0 properties
    gameState.currentPlayerIdx = 0;
    gameState.players[0].inIsland = true;
    gameState.players[0].islandTurns = 2;
    gameState.players[0].cash = 20000;
    gameState.players[0].position = 8;
    gameState.phase = 'ROLL';
    gameState.properties = gameState.properties || {};
    Object.keys(gameState.properties).forEach(id => {
      if (gameState.properties[id]) gameState.properties[id].owner = null;
    });

    try {
      await executePlayerRoll(1, 2);

      assert.equal(gameState.players[0].inIsland, false);
      assert.equal(gameState.players[0].bankrupt, true, 'Player should be marked bankrupt when unable to pay fine');
    } finally {
      globalThis.requestAnimationFrame = prevRAF;
    }
  });
});
