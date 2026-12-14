import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { setupBrowserMocks } from '../setup.js';
import { gameState, matchSettings } from '../../src/game/state.js';
import { networkState, registerNetworkCallbacks } from '../../src/network/p2pState.js';
import { executeIncomingNetworkAction } from '../../src/network/p2pActions.js';
import { applyChancePrize } from '../../src/game/engine/chance.js';
import { detainPlayer, finishDetention, isDetentionPending } from '../../src/game/engine/detention.js';
import { detentionRoute, sampleStorm } from '../../src/three/pawns/stormCapture.js';
import { context } from '../../src/three/core/context.js';
import { flightStepDuration } from '../../src/three/pawns/movement.js';

setupBrowserMocks();

beforeEach(() => {
  Object.assign(gameState, {
    gameStarted: true, phase: 'MODAL', currentPlayerIdx: 0,
    players: [{ id: 0, name: 'Alice', position: 12, cash: 1500000, inIsland: false, islandTurns: 2 }]
  });
  matchSettings.gameSpeed = 1;
  context.playerMeshes = [];
  networkState.isMultiplayer = true;
});

test('every origin follows adjacent tiles through START only when needed', () => {
  for (let origin = 0; origin < 32; origin++) {
    const route = detentionRoute(origin, 1);
    assert.equal(route.at(-1).tile, 8);
    assert.equal(route.slice(1).filter(point => point.tile === 0).length, Number(origin > 8));
    route.forEach(({ x, z, tile }, index) => {
      assert.equal(tile, (origin + index) % 32);
      const pose = sampleStorm(route, index / Math.max(1, route.length - 1));
      assert.ok(Math.hypot(pose.x - x, pose.z - z) < 1e-6);
    });
  }
});

for (const isHost of [true, false]) {
  test('Chance relay detains without salary on ' + (isHost ? 'host' : 'guest'), async () => {
    Object.assign(networkState, { isHost, localPlayerIdx: 1 });
    let resolution;
    registerNetworkCallbacks({
      onChancePrize: (id, prize, doubles) => { resolution = applyChancePrize(id, prize, doubles, true); }
    });
    executeIncomingNetworkAction({
      type: 'ACTION_CHANCE_PRIZE', playerIdx: 0, senderIdx: 0, prize: { type: 'island', desc: 'Storm' }, isDoubles: true
    });
    await resolution;
    const { cash, position, inIsland, islandTurns } = gameState.players[0];
    assert.deepEqual([cash, position, inIsland, islandTurns], [1500000, 8, true, 0]);
  });
}

test('rendered storm crosses START and disposes its geometry on early turn change', async t => {
  const board = new Group();
  const pawn = new Group();
  board.add(pawn);
  context.playerMeshes = [pawn];
  const savedFrame = globalThis.requestAnimationFrame;
  let frame;
  globalThis.requestAnimationFrame = callback => { frame = callback; };
  globalThis.__WT_TEST__ = false;
  t.after(() => {
    globalThis.requestAnimationFrame = savedFrame;
    globalThis.__WT_TEST__ = true;
    context.playerMeshes = [];
  });
  const result = detainPlayer(0, 'Chance');
  assert.equal(board.children.length, 2);
  assert.equal(isDetentionPending(0), true);
  const start = performance.now();
  frame(start + 20 * flightStepDuration(28));
  await Promise.resolve();
  const startTile = detentionRoute(12, 0)[20];
  assert.ok(Math.hypot(pawn.position.x - startTile.x, pawn.position.z - startTile.z) < .2);
  const resume = frame;
  globalThis.__WT_TEST__ = true;
  finishDetention(0);
  gameState.phase = 'ROLL';
  resume(start + 4000);
  assert.equal(await result, false);
  assert.equal(gameState.players[0].position, 8);
  assert.equal(gameState.phase, 'ROLL');
  assert.equal(board.children.length, 1);
});
