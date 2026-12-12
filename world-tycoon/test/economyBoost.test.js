import test from 'node:test';
import assert from 'node:assert/strict';
import { setupBrowserMocks } from './setup.js';

setupBrowserMocks();
const { gameState } = await import('../src/game/state.js');
const { advanceEconomyBoost, createEconomyBoost, quoteCityPrice } = await import('../src/game/economyBoost.js');

test('timed matches draw one trigger in the 35%–55% window', () => {
  for (const duration of [15, 30, 45, 60, 75]) {
    const earliest = createEconomyBoost(duration, () => 0);
    const latest = createEconomyBoost(duration, () => 0.999999);
    assert.equal(earliest.triggerSecond, duration * 60 * 35 / 100);
    assert.equal(latest.triggerSecond, duration * 60 * 55 / 100);
    const player = { cash: 0 };
    assert.equal(advanceEconomyBoost(earliest, false, earliest.triggerSecond, 0, player).started, false);
    assert.equal(advanceEconomyBoost(earliest, true, earliest.triggerSecond, 0, player).started, true);
    assert.equal(player.cash, 100_000);
  }
});

test('untimed trigger and grants survive reload, pay once per player and expire after two rounds', () => {
  assert.equal(createEconomyBoost(0, () => 0.99).triggerRound, 6);
  assert.equal(createEconomyBoost(0, () => 0.5).triggerRound, 5);
  let boost = createEconomyBoost(0, () => 0);
  const player = { cash: 0, inIsland: true };
  const bot = { cash: 0, isAI: true };
  const eliminated = { cash: 0, bankrupt: true };
  for (let i = 0; i < 2; i++) {
    assert.equal(advanceEconomyBoost(boost, true, 0, 0, player).started, false);
  }
  assert.deepEqual(advanceEconomyBoost(boost, true, 0, 0, player), { started: true, ended: false, granted: true });
  boost = JSON.parse(JSON.stringify(boost));
  assert.equal(advanceEconomyBoost(boost, false, 0, 0, player).granted, false);
  assert.equal(advanceEconomyBoost(boost, false, 0, 1, bot).granted, true);
  assert.equal(advanceEconomyBoost(boost, false, 0, 2, eliminated).granted, false);
  assert.equal(boost.roundsLeft, 2);
  assert.equal(advanceEconomyBoost(boost, true, 0, 0, player).granted, true);
  assert.equal(boost.roundsLeft, 1);
  assert.equal(advanceEconomyBoost(boost, true, 0, 0, player).ended, true);
  assert.equal(advanceEconomyBoost(boost, true, 0, 0, player).started, false);
  assert.equal(player.cash, 200_000);
  assert.equal(bot.cash, 100_000);
  assert.equal(eliminated.cash, 0);
});

test('quotes repeat discounts for purchases and all upgrade levels without changing tile values', () => {
  const city = Object.freeze({ type: 'city', price: 250_000, houseCost: 150_000 });
  const resort = { type: 'resort', price: 250_000 };
  const originalState = { gameStarted: gameState.gameStarted, phase: gameState.phase, economyBoost: gameState.economyBoost };
  Object.assign(gameState, { gameStarted: true, phase: 'MODAL', economyBoost: { roundsLeft: 2 } });
  try {
    assert.deepEqual(quoteCityPrice(city), { original: 250_000, price: 200_000, savings: 50_000 });
    assert.equal(quoteCityPrice(city).price, 200_000);
    assert.equal(quoteCityPrice(city, 1).price, 120_000);
    assert.equal(quoteCityPrice(city, 2).price, 240_000);
    assert.equal(quoteCityPrice(resort).price, 250_000);
    gameState.phase = 'VICTORY';
    assert.equal(quoteCityPrice(city).price, 250_000);
    gameState.phase = 'MODAL';
    gameState.economyBoost.roundsLeft = 0;
    assert.equal(quoteCityPrice(city, 2).price, 300_000);
  } finally {
    Object.assign(gameState, originalState);
  }
});
