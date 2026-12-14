import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { setupBrowserMocks } from '../setup.js';
import { BOARD_TILES, CHANCE_WHEEL_PRIZES } from '../../src/game/data.js';
import { gameState, matchSettings } from '../../src/game/state.js';
import { initEngine } from '../../src/game/engine.js';
import { executeWorldTourFlight } from '../../src/game/engine/flight.js';
import { applyChancePrize } from '../../src/game/engine/chance.js';
import { getChanceAirportArrival } from '../../src/game/engine/chanceAirport.js';
import { executeIncomingNetworkAction } from '../../src/network/p2pActions.js';
import { networkCallbacks, networkState, registerNetworkCallbacks } from '../../src/network/p2pState.js';
import { routePoints } from '../../src/three/board/forwardRoute.js';
import { getPawnTileOffset } from '../../src/three/board/coords.js';
import { sampleAirportJet } from '../../src/three/pawns/airportJet.js';
import { flightStepDuration } from '../../src/three/pawns/movement.js';
import { context } from '../../src/three/core/context.js';

setupBrowserMocks();
const prize = CHANCE_WHEEL_PRIZES.find(card => card.type === 'move' && card.target === 24);
const originalFrame = globalThis.requestAnimationFrame;
let landings;

beforeEach(() => {
  matchSettings.boardEdition = 'world';
  matchSettings.gameSpeed = 1;
  Object.assign(gameState, {
    gameStarted: true, phase: 'MODAL', currentPlayerIdx: 0, turnNumber: 11,
    players: [{ id: 0, name: 'Tourist', position: 28, cash: 1500000, isAI: false }]
  });
  Object.assign(networkState, { isMultiplayer: true, isHost: false, localPlayerIdx: 1 });
  context.playerMeshes = [];
  landings = [];
  initEngine();
  window.evaluateTileLanding = (playerIdx, doubles) => {
    landings.push({ playerIdx, doubles, position: gameState.players[playerIdx].position });
    gameState.phase = 'WORLD_TOUR';
  };
});

afterEach(() => {
  globalThis.requestAnimationFrame = originalFrame;
  globalThis.__WT_TEST__ = true;
  context.playerMeshes = [];
});

test('the jet visits every forward tile center and wraps through START', () => {
  const route = routePoints({
    origin: 28, destination: 24, tileCount: BOARD_TILES.length,
    getOffset: tile => getPawnTileOffset(tile, 0)
  });
  assert.equal(route[4].tile, 0);
  assert.equal(route.at(-1).tile, 24);
  for (const [step, point] of route.entries()) {
    const pose = sampleAirportJet(route, step);
    assert.equal(point.tile, (28 + step) % BOARD_TILES.length);
    assert.ok(Math.hypot(pose.x - point.x, pose.z - point.z) < 1e-6);
  }
});

for (const isHost of [true, false]) {
  test('the Chance packet lands once without START salary on the ' + (isHost ? 'host' : 'guest'), async () => {
    networkState.isHost = isHost;
    let applied;
    registerNetworkCallbacks({
      onChancePrize: (idx, card, doubles) => { applied = applyChancePrize(idx, card, doubles, true); }
    });
    executeIncomingNetworkAction({
      type: 'ACTION_CHANCE_PRIZE', senderIdx: 0, playerIdx: 0, prize, isDoubles: true
    });
    await applied;
    assert.deepEqual(landings, [{ playerIdx: 0, doubles: true, position: 24 }]);
    assert.equal(gameState.players[0].cash, 1500000);
    assert.equal(gameState.phase, 'WORLD_TOUR');
  });
}

test('state sync keeps the arrival in motion and an early destination waits for it', async () => {
  const board = new Group();
  const pawn = new Group();
  board.add(pawn);
  context.playerMeshes = [pawn];
  globalThis.__WT_TEST__ = false;
  let nextFrame;
  globalThis.requestAnimationFrame = callback => { nextFrame = callback; };

  const flight = applyChancePrize(0, prize, false, true);
  const start = performance.now();
  assert.ok(getChanceAirportArrival(0));
  assert.equal(board.children.length, 1);

  const drawStart = nextFrame;
  let destinationHandled = false;
  const earlyFlight = networkCallbacks.onWorldTour(0, -1).then(() => { destinationHandled = true; });
  networkCallbacks.onSyncState({ phase: 'WORLD_TOUR', currentPlayerIdx: 0, turnNumber: 11 });
  assert.equal(gameState.phase, 'MOVING');
  assert.equal(gameState.players[0].position, 28);
  assert.deepEqual(landings, []);

  drawStart(start + 2 * flightStepDuration(28));
  await Promise.resolve();
  for (let step = 1; step < 4; step++) {
    nextFrame(performance.now() + 2 * flightStepDuration(28));
    await Promise.resolve();
  }
  assert.equal(destinationHandled, false);
  const startPoint = routePoints({
    origin: 28, destination: 24, tileCount: BOARD_TILES.length,
    getOffset: tile => getPawnTileOffset(tile, 0)
  })[4];
  assert.ok(Math.hypot(pawn.position.x - startPoint.x, pawn.position.z - startPoint.z) < .5);
  globalThis.__WT_TEST__ = true;
  nextFrame(performance.now() + 2 * flightStepDuration(28));
  await flight;
  await earlyFlight;
  assert.equal(destinationHandled, true);
  assert.deepEqual(landings, [{ playerIdx: 0, doubles: false, position: 24 }]);
  assert.equal(gameState.phase, 'WORLD_TOUR');
  assert.equal(board.children.length, 1);
});

test('the onward destination uses the jet and grants the START salary once', async () => {
  const board = new Group();
  const pawn = new Group();
  board.add(pawn);
  context.playerMeshes = [pawn];
  gameState.players[0].position = 24;
  gameState.phase = 'WORLD_TOUR';
  globalThis.__WT_TEST__ = false;
  let nextFrame;
  globalThis.requestAnimationFrame = callback => { nextFrame = callback; };

  const flight = executeWorldTourFlight(4, true, 0, window.evaluateTileLanding);
  const start = performance.now();
  assert.equal(board.children.length, 2);
  assert.equal(gameState.players[0].cash, 1500000);
  nextFrame(start + 7 * flightStepDuration(12));
  await Promise.resolve();
  assert.equal(gameState.players[0].cash, 1500000);
  nextFrame(start + 13 * flightStepDuration(12));
  globalThis.__WT_TEST__ = true;
  await flight;

  assert.equal(gameState.players[0].cash, 1750000);
  assert.deepEqual(landings, [{ playerIdx: 0, doubles: false, position: 4 }]);
  assert.equal(board.children.length, 1);
});

test('landing on START applies no intermediate salary even when motion is skipped', async () => {
  await executeWorldTourFlight(0, true, 0, window.evaluateTileLanding);
  assert.equal(gameState.players[0].cash, 1500000);
  assert.deepEqual(landings, [{ playerIdx: 0, doubles: false, position: 0 }]);
});
