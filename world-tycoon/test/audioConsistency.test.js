import { gameState } from '../src/game/state.js';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { setupBrowserMocks } from './setup.js';
setupBrowserMocks();

function createMockGain() {
  const node = {
    gain: {
      value: 1,
      setValueAtTime(v) { this.value = v; },
      setTargetAtTime(v) { this.value = v; },
      linearRampToValueAtTime(v) { this.value = v; },
      exponentialRampToValueAtTime(v) { this.value = v; },
      cancelScheduledValues() {}
    },
    connect() {},
    disconnect() {}
  };
  return node;
}

globalThis.window.AudioContext = class MockAudioContext {
  constructor() {
    this.currentTime = 0;
    this.state = 'running';
    this.destination = {};
    this.listener = {};
  }
  resume() {}
  suspend() {}
  createGain() { return createMockGain(); }
  createDynamicsCompressor() {
    return {
      threshold: { setValueAtTime() {} },
      knee: { setValueAtTime() {} },
      ratio: { setValueAtTime() {} },
      attack: { setValueAtTime() {} },
      release: { setValueAtTime() {} },
      connect() {}
    };
  }
  createOscillator() {
    return { type: 'sine', frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, start() {}, stop() {} };
  }
  createBiquadFilter() {
    return { type: 'lowpass', frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, Q: { setValueAtTime() {} }, connect() {} };
  }
  createBuffer() { return { getChannelData: () => new Float32Array(128) }; }
  createBufferSource() { return { buffer: null, connect() {}, start() {}, stop() {} }; }
};

import {
  adaptiveMusic,
  startAdaptiveMusic,
  stopAdaptiveMusic,
  updateMasterVolume,
  playSFX,
  resetSfxCooldowns
} from '../src/game/audio.js';

describe('Audio Engine Consistency & Lifecycle Fixes', () => {
  beforeEach(() => {
    resetSfxCooldowns();
  });

  afterEach(() => {
    stopAdaptiveMusic();
    resetSfxCooldowns();
  });

  it('startAdaptiveMusic -> stopAdaptiveMusic -> startAdaptiveMusic restarts cleanly for Match 2', () => {
    assert.doesNotThrow(() => {
      startAdaptiveMusic();
      stopAdaptiveMusic();
      startAdaptiveMusic();
    });
  });

  it('updateMasterVolume ramps smoothly without throwing', () => {
    assert.doesNotThrow(() => {
      updateMasterVolume(0.5);
      updateMasterVolume(0.0);
      updateMasterVolume(0.8);
    });
  });

  it('playSFX handles rapid 4x Turbo bursts safely with cooldown guard', () => {
    assert.doesNotThrow(() => {
      for (let i = 0; i < 10; i++) {
        playSFX('hop', 1.0);
        playSFX('wheelTick', 0.8);
      }
    });
  });

  it('loops on one audio clock and follows tension and synced boost on rematch', async t => {
    const ctx = adaptiveMusic.ctx || (await import('../src/game/audio/context.js')).getCtx();
    ctx.decodeAudioData = async bytes => bytes;
    t.mock.method(globalThis, 'fetch', async url => new Response(url.pathname));
    const starts = [], stops = [];
    t.mock.method(ctx, 'createBufferSource', () => ({
      connect() {}, start(time) { starts.push(time); }, stop(time) { stops.push(time); }
    }));
    gameState.gameStarted = true;
    gameState.phase = 'ROLL';
    await startAdaptiveMusic();
    assert.deepEqual(starts, [0.05, 0.05, 0.05]);
    assert.ok(adaptiveMusic.layers.every(layer => layer.source.loop));
    const levels = () => adaptiveMusic.layers.map(layer => layer.gain.gain.value);
    adaptiveMusic.setTension(0);
    assert.deepEqual(levels(), [1, 0, 0]);
    adaptiveMusic.setTension(0.7);
    adaptiveMusic.setTension(0.45);
    assert.deepEqual(levels(), [0, 1, 0]);
    gameState.economyBoost = { roundsLeft: 2 };
    adaptiveMusic.setTension(0.8);
    assert.deepEqual(levels(), [0, 0, 1]);
    stopAdaptiveMusic();
    assert.equal(stops.length, 3);
    await startAdaptiveMusic();
    assert.deepEqual(levels(), [0, 0, 1]);
    gameState.economyBoost = null;
    adaptiveMusic.setTension(0);
    assert.deepEqual(levels(), [1, 0, 0]);
    assert.equal(starts.length, 6);
  });
});
