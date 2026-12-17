import test from 'node:test';
import assert from 'node:assert/strict';
import { OrthographicCamera, Vector3 } from 'three';
import { setupBrowserMocks } from '../setup.js';
import { context } from '../../src/three/core/context.js';
import { BASE_TILE_Y } from '../../src/three/board/coords.js';
import { cameraState, updateIsometricCamera } from '../../src/three/core/camera.js';
import { initInputHandlers } from '../../src/three/core/input.js';
import { networkState } from '../../src/network/p2pState.js';

setupBrowserMocks();

for (const isHost of [true, false]) {
  test((isHost ? 'host' : 'guest') + ' pans and scales around the moving touch midpoint locally', t => {
    const events = {};
    const listen = (type, handler) => { events[type] = handler; };
    const previous = window.addEventListener;
    t.after(() => {
      window.addEventListener = previous;
      networkState.isMultiplayer = networkState.isHost = false;
      networkState.connections.clear();
      context.reset();
    });
    window.addEventListener = listen;
    window.innerWidth = 800;
    window.innerHeight = 400;
    networkState.isMultiplayer = true;
    networkState.isHost = isHost;
    networkState.connections.set('peer', { open: true, send: () => assert.fail('camera packet') });
    context.camera = new OrthographicCamera(-20, 20, 10, -10, 0.1, 1000);
    cameraState.cameraTarget.set(0, 0, 0);
    cameraState.cameraZoom = cameraState.targetCameraZoom = 1;
    updateIsometricCamera();
    context.camera.updateMatrixWorld();
    initInputHandlers({ style: {}, addEventListener: listen }, () => assert.fail('tile click'));
    const anchor = new Vector3(2, BASE_TILE_Y, -1);
    function screen() {
      const point = anchor.clone().project(context.camera);
      return [(point.x + 1) * 400, (1 - point.y) * 200];
    }
    const [x, y] = screen();
    const touch = (pointerId, clientX) => ({ pointerId, clientX, clientY: y, pointerType: 'touch', button: 0 });
    events.pointerdown(touch(1, x - 50));
    events.pointerdown(touch(2, x + 50));
    for (const [dx, dy, spread, zoom] of [[40, 12, 100, 1], [60, -20, 160, 1.6], [10, 20, 80, 0.8],
      [20, 0, 300, 2.8], [50, 0, 300, 2.8], [30, 5, 60, 0.7]]) {
      events.pointermove({ ...touch(1, x + dx - spread / 2), clientY: y + dy });
      events.pointermove({ ...touch(2, x + dx + spread / 2), clientY: y + dy });
      const [actualX, actualY] = screen();
      assert.ok(Math.hypot(actualX - x - dx, actualY - y - dy) < 0.001);
      assert.ok(Math.abs(cameraState.cameraZoom - zoom) < 0.0001);
      assert.ok(cameraState.cameraTarget.equals(cameraState.targetCameraTarget));
    }
    events.pointercancel({ pointerId: 1 });
    events.pointerup({ pointerId: 2, type: 'pointerup' });
  });
}
