import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3 } from 'three';
import '../setup.js';
import { PLAYER_THEMES } from '../../src/game/data.js';
import { createOwnershipFlag } from '../../src/svelte/previews/ownershipFlag.js';
import { createResortModel } from '../../src/svelte/previews/resortModel.js';

function checkFootprint(model) {
  const { min, max } = new Box3().setFromObject(model);
  assert.ok(min.x >= -1.48 && max.x <= 1.48);
  assert.ok(min.z >= -1.8 && max.z < -0.85);
}

test('neutral and owned resorts fit the rim and use the same palette on each peer', () => {
  const neutral = createResortModel({ owned: false, ownerColor: 0 }).geometry.attributes.color.array;
  for (const { charColor, colorHex } of PLAYER_THEMES) {
    const host = createResortModel({ owned: true, ownerColor: charColor });
    const guest = createResortModel({ owned: true, ownerColor: colorHex });
    host.position.z = -1.35;
    checkFootprint(host);
    assert.deepEqual(host.geometry.attributes.color.array, guest.geometry.attributes.color.array);
    assert.deepEqual(
      neutral,
      createResortModel({ owned: false, ownerColor: colorHex }).geometry.attributes.color.array,
    );
  }
});

test('both peers keep the waving banner clear of the city face throughout a cycle', (t) => {
  const original = globalThis.OffscreenCanvas;
  globalThis.OffscreenCanvas = class {
    getContext() {
      return document.createElement('canvas').getContext('2d');
    }
  };
  t.after(() => {
    if (original) globalThis.OffscreenCanvas = original;
    else delete globalThis.OffscreenCanvas;
  });
  const host = createOwnershipFlag(PLAYER_THEMES[0].charColor);
  const guest = createOwnershipFlag(PLAYER_THEMES[0].colorHex);
  host.position.set(-0.48, 0, -1.35);
  host.scale.setScalar(1.05);
  for (let frame = 0; frame < 48; frame++) {
    const time = frame / 16;
    host.updateWind(time);
    guest.updateWind(time);
    const cloth = host.children.at(-1).geometry;
    cloth.computeBoundingBox();
    checkFootprint(host);
    assert.deepEqual(cloth.attributes.position.array, guest.children.at(-1).geometry.attributes.position.array);
  }
});
