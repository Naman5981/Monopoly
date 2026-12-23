import test from 'node:test';
import assert from 'node:assert/strict';
import '../setup.js';
import { BOARD_TILES } from '../../src/game/data.js';
import { gameState, matchSettings } from '../../src/game/state.js';
import { networkState } from '../../src/network/p2pState.js';
import { PropertyLandingStrategy } from '../../src/game/engine/strategies/PropertyLandingStrategy.js';
import { getModalSlice, closeAllModalsInStore } from '../../src/svelte/stores/modalStore.js';
import { quoteCityPrice } from '../../src/game/economyBoost.js';

const city = BOARD_TILES.find(tile => tile.type === 'city');
const resort = BOARD_TILES.find(tile => tile.type === 'resort');
const strategy = new PropertyLandingStrategy();

async function land({ tile = city, owner = null, cash, level = 0 }) {
  closeAllModalsInStore();
  gameState.phase = 'MOVING';
  const player = gameState.players[1];
  player.cash = cash;
  gameState.properties[tile.id] = { owner, level };
  const conclusions = [];
  window.concludeActionPhase = doubles => conclusions.push(doubles);
  await strategy.execute({ playerIdx: 1, player, tile, isDoubles: true });
  assert.equal(player.cash, cash);
  return conclusions;
}

for (const isHost of [true, false]) {
  test((isHost ? 'Host observer' : 'Guest buyer') + ' skips unaffordable offers and honors exact discounted prices', async () => {
    Object.assign(networkState, { isMultiplayer: true, localPlayerIdx: isHost ? 0 : 1, isHost });
    matchSettings.teamMode = true;
    Object.assign(gameState, {
      gameStarted: true, currentPlayerIdx: 1, phase: 'MOVING', economyBoost: { roundsLeft: 2 },
      players: ['Host', 'Guest'].map(name => ({ name, teamId: 0, isAI: false })),
      properties: Object.fromEntries(BOARD_TILES.map(tile => [tile.id, { owner: null, level: 0 }]))
    });
    for (const tile of [city, resort]) {
      const { price } = quoteCityPrice(tile);
      assert.deepEqual(await land({ tile, cash: price - 1 }), [true]);
      assert.equal(getModalSlice('buyCity').visible, false);
      assert.deepEqual(await land({ tile, cash: price }), []);
      assert.equal(getModalSlice('buyCity').visible, !isHost);
    }
    for (const owner of [0, 1]) {
      const one = quoteCityPrice(city, 1).price;
      const two = quoteCityPrice(city, 2).price;
      assert.deepEqual(await land({ owner, cash: one - 1 }), [true]);
      assert.equal(getModalSlice('upgradeCity').visible, false);
      for (const [cash, level] of [[one, 0], [two, 2], [two, 3]]) {
        assert.deepEqual(await land({ owner, cash, level }), []);
        const modal = getModalSlice('upgradeCity');
        assert.equal(modal.visible, !isHost);
        if (isHost) continue;
        assert.equal(modal.canUpgrade, true);
        assert.equal(modal.showUpgradeTwo, level <= 2);
        assert.equal(modal.canUpgradeTwo, cash >= two && level <= 2);
      }
    }
  });
}
