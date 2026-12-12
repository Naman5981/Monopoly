import test from 'node:test';
import assert from 'node:assert/strict';
import { get } from 'svelte/store';
import { bannerStore, dismissBanner } from '../src/svelte/stores/bannerStore.js';
import { countCompletedColorGroups, calculateTileRent } from '../src/game/rules.js';
import { modalStore } from '../src/svelte/stores/modalStore.js';
import { checkAndTriggerMonopoly, openMonopolyCelebrationModal, closeMonopolyModal } from '../src/ui/modals/victory.js';
import { gameState, matchSettings } from '../src/game/state.js';
import { BOARD_TILES, GROUP_META, applyBoardEdition } from '../src/game/data.js';

test('Monopoly Celebration (Option C - Bottom Action Dock)', async (t) => {
  // Setup baseline game state
  applyBoardEdition('world');
  gameState.gameStarted = true;
  gameState.phase = 'ROLL';
  gameState.players = [
    { id: 0, name: 'Alice', colorHex: '#3b82f6', hatStyle: 0 },
    { id: 1, name: 'Bob', colorHex: '#ef4444', hatStyle: 1 }
  ];

  await t.test('opens monopoly celebration with rich deed data and visible=true', () => {
    openMonopolyCelebrationModal(0, 'lightblue');

    let currentSlice = null;
    const unsub = modalStore.subscribe(val => {
      currentSlice = val.monopolyCelebration;
    });
    unsub();

    assert.ok(currentSlice, 'monopolyCelebration slice exists');
    assert.equal(currentSlice.visible, true);
    assert.equal(currentSlice.winnerName, 'Alice');
    assert.equal(currentSlice.groupName, 'Sky Blue Set');
    assert.equal(currentSlice.groupColor, GROUP_META.lightblue.hex);
    assert.equal(currentSlice.playerColor, '#3b82f6');

    // Sky blue has 3 cities (Bengaluru, Bangkok, Athens)
    assert.equal(currentSlice.deedCards.length, 3);
    assert.equal(currentSlice.deedCards[0].name, 'BENGALURU');
    assert.ok(currentSlice.deedCards[0].rentFormatted.length > 0);
    assert.equal(currentSlice.deedCards[0].rentFormatted.includes('/ visit'), false, 'no duplicate / visit microcopy');
  });

  await t.test('closes monopoly celebration cleanly', () => {
    closeMonopolyModal();

    let currentSlice = null;
    const unsub = modalStore.subscribe(val => {
      currentSlice = val.monopolyCelebration;
    });
    unsub();

    assert.equal(currentSlice.visible, false);
  });

  await t.test('works for Rajasthan edition monopolies as well', () => {
    applyBoardEdition('rajasthan');
    openMonopolyCelebrationModal(1, 'brown');

    let currentSlice = null;
    const unsub = modalStore.subscribe(val => {
      currentSlice = val.monopolyCelebration;
    });
    unsub();

    assert.equal(currentSlice.visible, true);
    assert.equal(currentSlice.winnerName, 'Bob');
    assert.equal(currentSlice.groupName, 'Brown Set');
    // Brown set in Rajasthan has 2 cities: Bharatpur and Alwar
    assert.equal(currentSlice.deedCards.length, 2);
    assert.equal(currentSlice.deedCards[0].name, 'BHARATPUR');
    assert.equal(currentSlice.deedCards[1].name, 'ALWAR');

    closeMonopolyModal();
    applyBoardEdition('world');
  });
});

test('both editions count the resorts as one set and use the resort rents in alerts', () => {
  const previous = { properties: gameState.properties, teamMode: matchSettings.teamMode };
  try {
    for (const edition of ['world', 'rajasthan']) {
      applyBoardEdition(edition);
      const [first, second] = BOARD_TILES.filter(tile => tile.group === 'resorts');
      assert.equal(first.type, 'resort');
      assert.equal(second.type, 'resort');
      gameState.properties = { [first.id]: { owner: 0 }, [second.id]: { owner: null } };
      gameState.achievedMonopolies = {};
      gameState.triggeredMonopolyThreats = {};
      matchSettings.teamMode = false;

      assert.equal(calculateTileRent(first.id), first.rent[0]);
      assert.equal(countCompletedColorGroups(0), 0);
      assert.equal(checkAndTriggerMonopoly(0, 'resorts').missingTileId, second.id);
      assert.equal(get(bannerStore).data.isResortSet, true);

      gameState.properties[second.id].owner = 0;
      assert.equal(countCompletedColorGroups(0), 1);
      assert.equal(checkAndTriggerMonopoly(0, 'resorts').monopoly, true);
      assert.deepEqual(get(modalStore).monopolyCelebration.deedCards.map(card => card.name), [first.name, second.name]);
      assert.equal(calculateTileRent(first.id), first.rent[1]);
      assert.equal(calculateTileRent(second.id), second.rent[1]);

      matchSettings.teamMode = true;
      gameState.players[0].teamId = gameState.players[1].teamId = 0;
      gameState.properties[second.id].owner = 1;
      assert.equal(countCompletedColorGroups(0), 1);
      assert.equal(calculateTileRent(second.id), second.rent[1]);
      closeMonopolyModal();
      dismissBanner();
    }
  } finally {
    gameState.properties = previous.properties;
    matchSettings.teamMode = previous.teamMode;
    applyBoardEdition('world');
    closeMonopolyModal();
    dismissBanner();
  }
});
