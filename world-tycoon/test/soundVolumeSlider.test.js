import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { get } from 'svelte/store';
import { hudStore } from '../src/svelte/stores/hudStore.js';
import { setupBrowserMocks } from './setup.js';

setupBrowserMocks();

const {
  handleSetAudioChannelVolume,
  handleSetGameVolume,
  handleToggleSound
} = await import('../src/ui/hud/controls.js');

describe('Audio Volume Slider & Sound Controls (/clean-code /bug-hunter)', () => {
  it('updates sound volume to high level (> 50%) and publishes the shared slider value', () => {
    handleSetGameVolume(0.8);

    assert.equal(get(hudStore).soundVolume, 80);
    assert.equal(get(hudStore).soundEnabled, true);
  });

  it('updates sound volume to low level (< 50%)', () => {
    handleSetGameVolume(0.3);

    assert.equal(get(hudStore).soundVolume, 30);
    assert.equal(get(hudStore).soundEnabled, true);
  });

  it('toggles mute to 0%', () => {
    handleSetGameVolume(0.7);
    handleToggleSound(); // Mute

    assert.equal(get(hudStore).soundVolume, 0);
    assert.equal(get(hudStore).soundEnabled, false);
  });

  it('unmutes and restores previous volume level', () => {
    handleToggleSound(); // Unmute

    assert.equal(get(hudStore).soundVolume, 70);
    assert.equal(get(hudStore).soundEnabled, true);
  });

  it('persists independent channel levels through master mute and unmute', () => {
    handleSetGameVolume(0.7);
    handleSetAudioChannelVolume('music', 0.25);
    handleSetAudioChannelVolume('effects', 0);
    handleToggleSound();
    handleToggleSound();

    assert.equal(get(hudStore).soundVolume, 70);
    assert.equal(get(hudStore).musicVolume, 25);
    assert.equal(get(hudStore).effectsVolume, 0);
    assert.equal(localStorage.getItem('WORLD_TYCOON_MUSIC_VOLUME'), '0.25');
    assert.equal(localStorage.getItem('WORLD_TYCOON_EFFECTS_VOLUME'), '0');
  });
});
