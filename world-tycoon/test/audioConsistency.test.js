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

  it('skips expired music steps after the scheduler stalls', () => {
    startAdaptiveMusic();
    clearTimeout(adaptiveMusic.timerId);
    const originalPlayStep = adaptiveMusic.playStep;
    const scheduled = [];
    adaptiveMusic.playStep = (step, time) => scheduled.push({ step, time });
    try {
      adaptiveMusic.nextNoteTime = 1;
      adaptiveMusic.currentStep = 0;
      adaptiveMusic.ctx.currentTime = 4;
      adaptiveMusic.scheduleLoop();
      assert.ok(scheduled.length > 0 && scheduled.length <= 2);
      assert.ok(scheduled.every(({ time }) => time >= 4 && time < 4.18));
      assert.equal(scheduled[0].step, Math.ceil(3 / adaptiveMusic.stepDuration));
    } finally {
      adaptiveMusic.playStep = originalPlayStep;
      adaptiveMusic.ctx.currentTime = 0;
    }
  });
});
