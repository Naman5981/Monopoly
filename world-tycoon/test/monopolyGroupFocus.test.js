import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { setupBrowserMocks } from './setup.js';
setupBrowserMocks();

import * as THREE from 'three';
import { context } from '../src/three/core/context.js';
import { cameraState } from '../src/three/core/camera.js';
import { getTileWorldPosition } from '../src/three/board/coords.js';
import { playMonopolyGroupFocus, theatreState, cancelActiveCutscene } from '../src/three/theatre.js';
import { setMonopolyTileHighlights, clearMonopolyTileHighlights } from '../src/three/board/highlights.js';

describe('Monopoly Completion Tile Focus & Pulsing Halos', () => {
  beforeEach(() => {
    context.camera = new THREE.PerspectiveCamera();
    context.boardGroup = new THREE.Group();
    cameraState.targetCameraTarget.set(0, 0, 0);
    cameraState.targetCameraZoom = 1.0;
  });

  afterEach(() => {
    clearMonopolyTileHighlights();
    cancelActiveCutscene(true);
    context.camera = null;
    context.boardGroup = null;
  });

  it('playMonopolyGroupFocus targets centroid of 2-tile group at 1.85x zoom and restores on finish', async () => {
    const p30 = getTileWorldPosition(30);
    const p31 = getTileWorldPosition(31);
    const expectedCx = (p30.x + p31.x) / 2;
    const expectedCz = (p30.z + p31.z) / 2;

    const promise = playMonopolyGroupFocus([30, 31], 60);

    assert.equal(theatreState.activeCutsceneName, 'MonopolyFocus');
    assert.ok(Math.abs(cameraState.targetCameraTarget.x - expectedCx) < 1e-4);
    assert.ok(Math.abs(cameraState.targetCameraTarget.z - expectedCz) < 1e-4);
    assert.equal(cameraState.targetCameraZoom, 1.85);

    await promise;
    assert.equal(cameraState.targetCameraTarget.x, 0);
    assert.equal(cameraState.targetCameraTarget.z, 0);
    assert.equal(cameraState.targetCameraZoom, 1.0);
  });

  it('playMonopolyGroupFocus uses 1.62x zoom for 3-tile group', async () => {
    const promise = playMonopolyGroupFocus([9, 10, 11], 40);
    assert.equal(cameraState.targetCameraZoom, 1.62);
    await promise;
  });

  it('setMonopolyTileHighlights creates highlight rings for all group tiles and clears cleanly', () => {
    setMonopolyTileHighlights([9, 10, 11], '#f472b6', context.boardGroup);
    const ringsGroup = context.boardGroup.children[0];
    assert.ok(ringsGroup);
    assert.equal(ringsGroup.children.length, 3);

    clearMonopolyTileHighlights();
    assert.equal(ringsGroup.children.length, 0);
  });
});
