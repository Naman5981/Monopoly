import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { setupBrowserMocks } from './setup.js';
setupBrowserMocks();

import { cameraState, rotateBoardLeft, rotateBoardRight, resetCameraView } from '../src/three/core/camera.js';
import { initInputHandlers } from '../src/three/core/input.js';
import { context } from '../src/three/core/context.js';

describe('HUD Camera Controls Pill & Mouse Rotation Removal (/anti-ui-slop /game-art)', () => {
  beforeEach(() => {
    resetCameraView();
  });

  it('resetCameraView resets camera target to (0,0,0), zoom to 1.0, and azimuth to 45°', () => {
    cameraState.targetCameraAzimuth = Math.PI;
    cameraState.targetCameraZoom = 2.4;
    cameraState.targetCameraTarget.set(5, 2, -4);

    resetCameraView();

    assert.equal(cameraState.targetCameraAzimuth, Math.PI / 4);
    assert.equal(cameraState.targetCameraZoom, 1.0);
    assert.equal(cameraState.targetCameraTarget.x, 0);
    assert.equal(cameraState.targetCameraTarget.y, 0);
    assert.equal(cameraState.targetCameraTarget.z, 0);
  });

  it('rotateBoardLeft rotates camera azimuth counter-clockwise by 90 degrees', () => {
    resetCameraView();
    const initialAzimuth = cameraState.targetCameraAzimuth; // Math.PI / 4

    rotateBoardLeft();
    assert.equal(cameraState.targetCameraAzimuth, initialAzimuth - Math.PI / 2);

    rotateBoardLeft();
    assert.equal(cameraState.targetCameraAzimuth, initialAzimuth - Math.PI);
  });

  it('rotateBoardRight rotates camera azimuth clockwise by 90 degrees', () => {
    resetCameraView();
    const initialAzimuth = cameraState.targetCameraAzimuth; // Math.PI / 4

    rotateBoardRight();
    assert.equal(cameraState.targetCameraAzimuth, initialAzimuth + Math.PI / 2);

    rotateBoardRight();
    assert.equal(cameraState.targetCameraAzimuth, initialAzimuth + Math.PI);
  });

  it('mouse pointer dragging does NOT rotate board azimuth', () => {
    resetCameraView();
    const initialAzimuth = cameraState.targetCameraAzimuth;

    const mockCanvas = document.createElement('canvas');
    initInputHandlers(mockCanvas, () => {});

    // Simulate drag start on canvas
    mockCanvas.dispatchEvent({ type: 'pointerdown', clientX: 200, clientY: 200, button: 0 });

    // Simulate dragging mouse horizontally by 120 pixels
    window.dispatchEvent({ type: 'pointermove', clientX: 320, clientY: 200 });

    // Simulate pointer release
    window.dispatchEvent({ type: 'pointerup', clientX: 320, clientY: 200, button: 0 });

    // Camera azimuth must remain untouched
    assert.equal(cameraState.targetCameraAzimuth, initialAzimuth, 'Dragging mouse must not rotate camera azimuth');
  });
});
