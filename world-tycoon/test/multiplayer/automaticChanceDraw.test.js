import test from 'node:test';
import assert from 'node:assert/strict';
import { setupBrowserMocks } from '../setup.js';
import { BOARD_EDITIONS } from '../../src/game/data.js';
import { gameState, matchSettings } from '../../src/game/state.js';
import { initEngine } from '../../src/game/engine.js';
import { networkCallbacks, networkState } from '../../src/network/p2pState.js';
import { executeIncomingNetworkAction } from '../../src/network/p2pActions.js';
import { clearChanceTimers, openChanceWheelModal, resetChanceDraws, spinChanceWheel } from '../../src/ui/modals/chanceWheel.js';
import { engineCallbacks } from '../../src/ui/modals/common.js';
import { getModalSlice } from '../../src/svelte/stores/modalStore.js';

setupBrowserMocks();

function arrange({ multiplayer = true, host = true, playerIdx = 1, bot = false } = {}) {
  const packets = [];
  resetChanceDraws();
  matchSettings.boardEdition = 'world';
  Object.assign(networkState, {
    isMultiplayer: multiplayer, isHost: host, isReconnecting: false,
    localPlayerIdx: host ? 0 : 1
  });
  networkState.connections.clear();
  networkState.connections.set('guest', { open: true, send: packet => packets.push(packet) });
  Object.assign(gameState, {
    gameStarted: true, currentPlayerIdx: playerIdx, turnNumber: 9, phase: 'MODAL', resolvedChanceDrawId: null,
    players: [
      { id: 0, name: 'Host', cash: 1500000, position: 2, isAI: bot },
      { id: 1, name: 'Guest', cash: 1500000, position: 12, isAI: bot }
    ]
  });
  initEngine();
  return packets;
}

test('solo, host, guest turns and bots use the same 500 ms host-side delay', t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  for (const fixture of [
    { multiplayer: false, host: false, playerIdx: 0 },
    { playerIdx: 0 }, { playerIdx: 1 }, { playerIdx: 1, bot: true }
  ]) {
    const packets = arrange(fixture);
    openChanceWheelModal(false, gameState.currentPlayerIdx);
    t.mock.timers.tick(499);
    assert.equal(getModalSlice('chanceWheel').isSpinning, false);
    t.mock.timers.tick(1);
    assert.equal(getModalSlice('chanceWheel').isSpinning, true);
    if (fixture.multiplayer !== false) {
      const spins = packets.filter(packet => packet.type === 'ACTION_CHANCE_SPIN');
      assert.equal(spins.length, 1);
      assert.equal(spins[0].playerIdx, fixture.playerIdx);
    }
    clearChanceTimers();
  }
  arrange({ host: false });
  openChanceWheelModal(false, 1);
  t.mock.timers.tick(1000);
  assert.equal(getModalSlice('chanceWheel').isSpinning, false);
});

test('each prize bucket is reachable at a different display index in both editions', t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const packets = arrange();
  let randomValues;
  t.mock.method(Math, 'random', () => randomValues?.shift() ?? .5);
  for (const edition of ['world', 'rajasthan']) {
    matchSettings.boardEdition = edition;
    const count = BOARD_EDITIONS[edition].chancePrizes.length;
    for (let prizeIdx = 0; prizeIdx < count; prizeIdx++) {
      const expectedCard = (prizeIdx + 1) % count;
      randomValues = [(prizeIdx + .5) / count, (expectedCard + .5) / count];
      spinChanceWheel();
      const packet = packets.findLast(item => item.type === 'ACTION_CHANCE_SPIN');
      assert.equal(packet.prizeIdx, prizeIdx);
      assert.equal(packet.cardIdx, expectedCard);
      clearChanceTimers();
    }
  }
});

test('a guest recovers a missed spin and applies a payout once before merging early host state', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  arrange({ host: false });
  const prize = BOARD_EDITIONS.world.chancePrizes[0];
  const packet = {
    type: 'ACTION_CHANCE_PRIZE', senderIdx: 0, playerIdx: 1, prize, prizeIdx: 0,
    cardIdx: 5, drawId: 60, turnNumber: 9, isDoubles: false
  };
  let payouts = 0;
  engineCallbacks.applyChancePrize = async (playerIdx, result) => {
    payouts++;
    gameState.players[playerIdx].cash += result.amount;
  };
  executeIncomingNetworkAction({ ...packet, prizeIdx: 7 });
  assert.equal(payouts, 0);
  executeIncomingNetworkAction(packet);
  executeIncomingNetworkAction(packet);
  assert.equal(getModalSlice('chanceWheel').winnerIdx, 5);
  networkCallbacks.onSyncState({
    phase: 'END', turnNumber: 9, currentPlayerIdx: 1, resolvedChanceDrawId: 60,
    players: [gameState.players[0], { ...gameState.players[1], cash: 1900000 }]
  }, 1);
  assert.equal(gameState.players[1].cash, 1500000);
  t.mock.timers.tick(2000);
  for (let i = 0; i < 5; i++) await Promise.resolve();
  executeIncomingNetworkAction(packet);
  assert.equal(payouts, 1);
  assert.equal(gameState.players[1].cash, 1900000);
  assert.equal(gameState.phase, 'END');
});
