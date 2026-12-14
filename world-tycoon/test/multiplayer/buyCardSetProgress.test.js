import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { setupBrowserMocks } from '../setup.js';
import { BOARD_TILES } from '../../src/game/data.js';
import { gameState, matchSettings } from '../../src/game/state.js';
import { calculateBaseTileRent } from '../../src/game/rules.js';
import { fmtMoney } from '../../src/game/utils.js';
import { PropertyLandingStrategy } from '../../src/game/engine/strategies/PropertyLandingStrategy.js';
import { networkState } from '../../src/network/p2pState.js';
import { getModalSlice, updateModalSlice } from '../../src/svelte/stores/modalStore.js';

setupBrowserMocks();

const green = BOARD_TILES.filter(tile => tile.group === 'green');
const resorts = BOARD_TILES.filter(tile => tile.type === 'resort');
const strategy = new PropertyLandingStrategy();
const offer = tile => strategy.execute({
  tile, playerIdx: 1, player: gameState.players[1], isDoubles: false
});

beforeEach(() => {
  Object.assign(networkState, { isMultiplayer: true, isHost: false, localPlayerIdx: 1 });
  matchSettings.teamMode = false;
  Object.assign(gameState, {
    gameStarted: true, phase: 'TURN_ACTION', currentPlayerIdx: 1,
    players: [
      { name: 'Host', cash: 2000000, isAI: false, teamId: 0 },
      { name: 'Guest', cash: 2000000, isAI: false, teamId: 0 },
      { name: 'Rival', cash: 2000000, isAI: false, teamId: 1 }
    ],
    properties: Object.fromEntries(BOARD_TILES.map(tile => [tile.id, { owner: null, level: 0 }]))
  });
  updateModalSlice('buyCity', { visible: false, setProgress: null });
});

test('only the active buyer sees progress, including zero owned and a rival-held property', async () => {
  const [rivalTile, , target] = green;
  gameState.properties[rivalTile.id].owner = 2;
  await offer(target);
  assert.deepEqual(getModalSlice('buyCity').setProgress, {
    name: 'Green Set', ownedCount: 0, afterPurchase: 1, totalCount: 3,
    isTeam: false, completesSet: false, completedRentFormatted: ''
  });
  assert.equal(gameState.properties[target.id].owner, null);

  updateModalSlice('buyCity', { visible: false, setProgress: null });
  Object.assign(networkState, { isHost: true, localPlayerIdx: 0 });
  await offer(target);
  assert.equal(getModalSlice('buyCity').visible, false);
});

test('a team completion counts an ally and previews the exact new base rent', async () => {
  const [allyTile, ownedTile, target] = green;
  gameState.properties[allyTile.id].owner = 0;
  gameState.properties[ownedTile.id].owner = 1;
  matchSettings.teamMode = true;
  await offer(target);
  const { setProgress, rentFormatted } = getModalSlice('buyCity');
  assert.equal(setProgress.isTeam, true);
  assert.equal(setProgress.completesSet, true);
  assert.deepEqual([setProgress.ownedCount, setProgress.afterPurchase, setProgress.totalCount], [2, 3, 3]);
  assert.equal(rentFormatted, fmtMoney(target.rent[0]));
  assert.equal(gameState.properties[target.id].owner, null);

  gameState.properties[target.id].owner = 1;
  assert.equal(setProgress.completedRentFormatted, fmtMoney(calculateBaseTileRent(target.id)));
});

test('a resort completion previews its defined second rent tier', async () => {
  const [owned, target] = resorts;
  gameState.properties[owned.id].owner = 1;
  await offer(target);
  const { setProgress } = getModalSlice('buyCity');
  assert.equal(setProgress.completesSet, true);
  assert.equal(setProgress.ownedCount, 1);
  assert.equal(setProgress.completedRentFormatted, fmtMoney(target.rent[1]));
});
