import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { setupBrowserMocks } from './setup.js';
setupBrowserMocks();

import { context } from '../src/three/core/context.js';
import {
  cameraState,
  MOBILE_DEFAULT_BOARD_ZOOM,
  getDefaultBoardZoom,
  applyZoomAtPoint,
  handleCameraWindowResize,
  resetCameraView
} from '../src/three/core/camera.js';
import { initInputHandlers } from '../src/three/core/input.js';

describe('Mobile Landscape Touch & Orientation Support', () => {
  beforeEach(() => {
    resetCameraView();
    cameraState.cameraZoom = 1.0;
    cameraState.targetCameraZoom = 1.0;
    context.frustumSize = 31.5;
    context.camera = new THREE.OrthographicCamera(-15, 15, 15, -15, 0.1, 1000);
    context.mouseVec = new THREE.Vector2();
    context.raycaster = new THREE.Raycaster();
    context.renderer = {
      sizes: null,
      setSize(w, h) { this.sizes = { w, h }; },
      domElement: { style: {} }
    };
  });

  it('clamps zoom between 0.70 and 2.80 via applyZoomAtPoint', () => {
    applyZoomAtPoint(10, 400, 200);
    assert.equal(cameraState.targetCameraZoom, 2.8);

    applyZoomAtPoint(0.01, 400, 200);
    assert.equal(cameraState.targetCameraZoom, 0.70);
  });

  it('limits zoom-out after a desktop window switches to mobile landscape', t => {
    const previous = window.visualViewport;
    t.after(() => Object.defineProperty(window, 'visualViewport', { configurable: true, value: previous }));
    for (const [width, height] of [[667, 375], [960, 600]]) {
      Object.defineProperty(window, 'visualViewport', { configurable: true, value: { width, height } });
      cameraState.targetCameraZoom = 0.7;
      handleCameraWindowResize();
      assert.equal(cameraState.targetCameraZoom, 1);
      applyZoomAtPoint(0.1, 240, 160);
      assert.equal(cameraState.targetCameraZoom, 1);
    }
  });

  it('updates orthographic frustum and renderer size on mobile landscape resize', () => {
    const prevInnerW = window.innerWidth;
    const prevInnerH = window.innerHeight;
    const prevVV = window.visualViewport;

    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: { width: 844, height: 390 }
    });

    handleCameraWindowResize();
    const expectedAspect = 844 / 390;
    assert.ok(Math.abs(context.camera.right - (31.5 * expectedAspect) / 2) < 0.001);
    assert.equal(context.camera.top, 31.5 / 2);
    assert.deepEqual(context.renderer.sizes, { w: 844, h: 390 });

    Object.defineProperty(window, 'visualViewport', { configurable: true, value: prevVV });
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: prevInnerW });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: prevInnerH });
  });

  it('supports proportional 2-finger pinch-to-zoom with touchAction=none and zero click leak', () => {
    const domListeners = {};
    const winListeners = {};
    const mockDom = {
      style: {},
      addEventListener(type, fn) { domListeners[type] = fn; }
    };
    const origAddWin = window.addEventListener;
    window.addEventListener = (type, fn) => { winListeners[type] = fn; };

    let clickFired = false;
    initInputHandlers(mockDom, () => { clickFired = true; });
    assert.equal(mockDom.style.touchAction, 'none');

    // 2 fingers touch down 100px apart
    domListeners.pointerdown({ pointerId: 1, clientX: 350, clientY: 200, button: 0, pointerType: 'touch' });
    domListeners.pointerdown({ pointerId: 2, clientX: 450, clientY: 200, button: 0, pointerType: 'touch' });

    winListeners.pointermove({ pointerId: 2, clientX: 500, clientY: 200, pointerType: 'touch' });
    assert.equal(cameraState.targetCameraZoom, 1.5);
    assert.equal(cameraState.cameraZoom, cameraState.targetCameraZoom);

    // Release both fingers -> must NOT fire a click
    winListeners.pointerup({ pointerId: 1, clientX: 350, clientY: 200, button: 0, pointerType: 'touch', type: 'pointerup' });
    winListeners.pointerup({ pointerId: 2, clientX: 500, clientY: 200, button: 0, pointerType: 'touch', type: 'pointerup' });
    assert.equal(clickFired, false);

    window.addEventListener = origAddWin;
  });

  it('uses closer default board zoom on mobile landscape and 1.0 on desktop', () => {
    const prevVV = window.visualViewport;
    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: { width: 667, height: 375 }
    });
    assert.equal(getDefaultBoardZoom(), MOBILE_DEFAULT_BOARD_ZOOM);
    resetCameraView();
    assert.equal(cameraState.targetCameraZoom, MOBILE_DEFAULT_BOARD_ZOOM);

    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: { width: 1280, height: 800 }
    });
    assert.equal(getDefaultBoardZoom(), 1.0);
    resetCameraView();
    assert.equal(cameraState.targetCameraZoom, 1.0);

    Object.defineProperty(window, 'visualViewport', { configurable: true, value: prevVV });
  });
});
