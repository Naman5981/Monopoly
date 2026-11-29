import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { setupBrowserMocks } from './setup.js';
setupBrowserMocks();

globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 4);

import * as THREE from 'three';
import { gameState, matchSettings } from '../src/game/state.js';
import { initEngine } from '../src/game/engine.js';
import { rollFairDicePair, executePlayerRoll, cancelAllGameTimers } from '../src/game/engine/turnCycle.js';
import { nearestAngleTarget, resolveDicePairCollision } from '../src/three/physics/physicsEngine.js';

describe('Dice Balance, Anti-Drought, 3-Doubles & Settle Physics', () => {
  beforeEach(() => {
    initEngine();
    matchSettings.gameSpeed = 20;
    gameState.gameStarted = true;
    gameState.phase = 'ROLL';
    gameState.currentPlayerIdx = 0;
    gameState.doublesCount = 0;
    gameState.players = [
      { id: 0, name: 'Tester', cash: 2000000, isAI: false, position: 3, bankrupt: false, inIsland: false, islandTurns: 0 }
    ];
  });

  afterEach(() => {
    cancelAllGameTimers();
    matchSettings.gameSpeed = 1;
  });

  it('rollFairDicePair maintains balanced 2d6 mean (~7.0) over 10,000 rolls', () => {
    const p = { inIsland: false };
    let sum = 0;
    const N = 10000;
    for (let i = 0; i < N; i++) {
      const { d1, d2 } = rollFairDicePair(p);
      assert.ok(d1 >= 1 && d1 <= 6);
      assert.ok(d2 >= 1 && d2 <= 6);
      sum += d1 + d2;
    }
    const mean = sum / N;
    assert.ok(mean > 6.7 && mean < 7.4, `Expected 2d6 mean near 7.0, got ${mean}`);
  });

  it('anti-drought guard prevents 4th consecutive low roll (<= 4)', () => {
    const p = { inIsland: false, lowRollStreak: 3, doublesDrought: 0 };
    // Mock rng returning 0.0 -> would roll 1 + 1 = 2 without guard
    const { d1, d2 } = rollFairDicePair(p, () => 0.0);
    assert.ok(d1 + d2 >= 4, 'Should boost d2 to prevent 4th consecutive <=4 roll');
    assert.equal(d2, 3);
  });

  it('3rd consecutive doubles sends player straight to Island (position 8)', async () => {
    gameState.doublesCount = 2;
    await executePlayerRoll(4, 4);

    const p = gameState.players[0];
    assert.equal(p.inIsland, true, 'Player should be sent to Island on 3rd doubles');
    assert.equal(p.position, 8, 'Player position should be Island tile 8');
    assert.equal(p.islandTurns, 0);
  });

  it('nearestAngleTarget respects spin direction (zero anti-roll)', () => {
    const current = 9.0;
    const target = 0.0;
    // Positive spin must settle forward (>= 9.0), never backwards
    const forward = nearestAngleTarget(current, target, 1);
    assert.ok(forward >= current && forward - current <= Math.PI * 2, `Expected forward settle >= ${current}, got ${forward}`);
    // Negative spin must settle backward (<= 9.0), never reversing forward
    const backward = nearestAngleTarget(current, target, -1);
    assert.ok(backward <= current && current - backward <= Math.PI * 2, `Expected backward settle <= ${current}, got ${backward}`);
  });

  it('resolveDicePairCollision separates overlapping dice to >= 1.55 units', () => {
    const dA = { pos: new THREE.Vector3(-0.2, 1.5, 3.6), vel: new THREE.Vector3(1, 0, 0) };
    const dB = { pos: new THREE.Vector3(0.2, 1.5, 3.6), vel: new THREE.Vector3(-1, 0, 0) };

    resolveDicePairCollision(dA, dB, 1.55);

    const dist = dA.pos.distanceTo(dB.pos);
    assert.ok(dist >= 1.549, `Expected separation >= 1.55, got ${dist}`);
  });
});
