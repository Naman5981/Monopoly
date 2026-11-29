/**
 * test/globalChanceUpgrade.test.js
 * Verifies Global (World) board Free Upgrade Chance card (7 cards total)
 * and fallback +250K grant when no upgradeable cities are owned.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { setupBrowserMocks } from './setup.js';

setupBrowserMocks();

import {
  applyBoardEdition,
  BOARD_TILES,
  CHANCE_WHEEL_PRIZES
} from '../src/game/data.js';
import { gameState } from '../src/game/state.js';
import { applyChancePrize } from '../src/game/engine/chance.js';

test('Global (World) board Chance wheel has 7 cards including Free Upgrade', async (t) => {
  applyBoardEdition('world');

  await t.test('keeps Chance card count at 7 and replaces +250K Bonus with Free Upgrade', () => {
    assert.equal(CHANCE_WHEEL_PRIZES.length, 7);
    const upgradeCard = CHANCE_WHEEL_PRIZES.find(p => p.type === 'upgrade');
    assert.ok(upgradeCard, 'Global board must have a type: "upgrade" Chance card');
    assert.equal(upgradeCard.label, 'Free Upgrade');
    assert.equal(upgradeCard.amount, 250000);
    assert.equal(CHANCE_WHEEL_PRIZES.some(p => p.label === '+250K Bonus'), false);
  });

  await t.test('upgrades lowest-level owned city by 1 level for free without deducting cash', async () => {
    const upgradeCard = CHANCE_WHEEL_PRIZES.find(p => p.type === 'upgrade');
    const cities = BOARD_TILES.filter(tile => tile.type === 'city');
    const cityA = cities[0];
    const cityB = cities[1];

    gameState.players = [
      { id: 0, name: 'ALEX', cash: 1500000, position: 12, isAI: false, bankrupt: false, colorHex: '#3b82f6' }
    ];
    gameState.properties = {
      [cityA.id]: { owner: 0, level: 2 },
      [cityB.id]: { owner: 0, level: 0 }
    };

    const initialCash = gameState.players[0].cash;
    await applyChancePrize(0, upgradeCard, false, false, false);

    assert.equal(gameState.properties[cityB.id].level, 1, 'Lowest-level city should upgrade from 0 to 1');
    assert.equal(gameState.properties[cityA.id].level, 2, 'Higher-level city should remain unchanged');
    assert.equal(gameState.players[0].cash, initialCash, 'Free upgrade must not deduct cash');
  });

  await t.test('awards +250K Urban Renewal Grant fallback when player owns no upgradeable cities', async () => {
    const upgradeCard = CHANCE_WHEEL_PRIZES.find(p => p.type === 'upgrade');
    gameState.players = [
      { id: 0, name: 'ALEX', cash: 1500000, position: 12, isAI: false, bankrupt: false, colorHex: '#3b82f6' }
    ];
    gameState.properties = {};

    await applyChancePrize(0, upgradeCard, false, false, false);
    assert.equal(gameState.players[0].cash, 1750000, 'Must award 250K fallback grant');
  });
});
