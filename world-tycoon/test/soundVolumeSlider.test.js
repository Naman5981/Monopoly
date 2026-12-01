import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { setupBrowserMocks } from './setup.js';

setupBrowserMocks();

const {
  updateSoundUI,
  handleSetGameVolume,
  handleToggleSound
} = await import('../src/ui/hud/controls.js');

describe('Audio Volume Slider & Sound Controls (/clean-code /bug-hunter)', () => {
  before(() => {
    // Inject sound DOM elements if not already present
    if (!document.getElementById('sound-volume-slider')) {
      const slider = document.createElement('input');
      slider.id = 'sound-volume-slider';
      slider.type = 'range';
      document.body.appendChild(slider);
    }
    if (!document.getElementById('sound-volume-val')) {
      const val = document.createElement('span');
      val.id = 'sound-volume-val';
      document.body.appendChild(val);
    }
    if (!document.getElementById('btn-sound-icon')) {
      const icon = document.createElement('i');
      icon.id = 'btn-sound-icon';
      document.body.appendChild(icon);
    }
    if (!document.getElementById('setup-sound-slider')) {
      const slider = document.createElement('input');
      slider.id = 'setup-sound-slider';
      slider.type = 'range';
      document.body.appendChild(slider);
    }
    if (!document.getElementById('setup-sound-volume-val')) {
      const val = document.createElement('span');
      val.id = 'setup-sound-volume-val';
      document.body.appendChild(val);
    }
    if (!document.getElementById('setup-btn-sound-icon')) {
      const icon = document.createElement('i');
      icon.id = 'setup-btn-sound-icon';
      document.body.appendChild(icon);
    }
  });

  it('updates sound volume to high level (> 50%) and synchronizes sliders and percentage labels', () => {
    handleSetGameVolume(0.8);

    const slider = document.getElementById('sound-volume-slider');
    const valText = document.getElementById('sound-volume-val');
    const btnIcon = document.getElementById('btn-sound-icon');

    assert.equal(Number(slider.value), 80);
    assert.equal(valText.textContent, '80%');
    assert.ok(btnIcon.className.includes('fa-volume-high'));
  });

  it('updates sound volume to low level (< 50%) with low volume icon', () => {
    handleSetGameVolume(0.3);

    const slider = document.getElementById('sound-volume-slider');
    const valText = document.getElementById('sound-volume-val');
    const btnIcon = document.getElementById('btn-sound-icon');

    assert.equal(Number(slider.value), 30);
    assert.equal(valText.textContent, '30%');
    assert.ok(btnIcon.className.includes('fa-volume-low'));
  });

  it('toggles mute to 0% and displays volume-xmark icon', () => {
    handleSetGameVolume(0.7);
    handleToggleSound(); // Mute

    const slider = document.getElementById('sound-volume-slider');
    const valText = document.getElementById('sound-volume-val');
    const btnIcon = document.getElementById('btn-sound-icon');

    assert.equal(Number(slider.value), 0);
    assert.equal(valText.textContent, '0%');
    assert.ok(btnIcon.className.includes('fa-volume-xmark'));
  });

  it('unmutes and restores previous volume level', () => {
    handleToggleSound(); // Unmute

    const slider = document.getElementById('sound-volume-slider');
    const valText = document.getElementById('sound-volume-val');
    const btnIcon = document.getElementById('btn-sound-icon');

    assert.equal(Number(slider.value), 70);
    assert.equal(valText.textContent, '70%');
    assert.ok(btnIcon.className.includes('fa-volume-high'));
  });
});
