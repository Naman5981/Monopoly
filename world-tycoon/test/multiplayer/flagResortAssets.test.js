import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Group } from 'three';
import '../setup.js';
import { PLAYER_THEMES } from '../../src/game/data.js';
import { BOARD_FLAG_SCALE, createOwnershipFlag } from '../../src/three/assets/ownershipFlag.js';
import { createResortModel } from '../../src/three/assets/resortModel.js';
import { gameState, matchSettings } from '../../src/game/state.js';
import { networkState } from '../../src/network/p2pState.js';
import { context } from '../../src/three/core/context.js';
import { refreshTileTextureAndBuildings } from '../../src/three/board/tiles.js';
import { animatedFlags, updateBuildingAnimations } from '../../src/three/assets/buildings.js';

function refreshProperty(id, owner) {
  gameState.properties[id] = { owner, level: 0 };
  refreshTileTextureAndBuildings(id);
  updateBuildingAnimations(performance.now() + 1000, 1);
  return context.tileBuildingGroups[id].children[0];
}

for (const isHost of [true, false]) {
  test((isHost ? 'host' : 'guest') + ' refreshes flags and resort accents after ownership changes', () => {
    networkState.isMultiplayer = true;
    networkState.isHost = isHost;
    gameState.players = [{ ...PLAYER_THEMES[2], teamId: 1 }, { ...PLAYER_THEMES[1], teamId: 0 }];
    gameState.properties = {};
    matchSettings.teamMode = false;
    for (const id of [1, 7]) {
      context.tilesMeshMap[id] = new Group();
      context.tileBuildingGroups[id] = new Group();
    }
    const neutral = refreshProperty(7, null);
    const flag = refreshProperty(1, 0);
    const resort = refreshProperty(7, 0);
    checkFootprint(flag);
    assert.deepEqual(flag.scale.toArray(), [0.89, 0.89, 0.89]);
    checkFootprint(resort);
    assert.notEqual(neutral.geometry, resort.geometry);
    const cloth = flag.children.at(-1);
    const before = cloth.geometry.attributes.position.version;
    updateBuildingAnimations(performance.now() + 2000, 2);
    assert.ok(cloth.geometry.attributes.position.version > before);
    matchSettings.teamMode = true;
    const transferred = refreshProperty(1, 1);
    assert.equal(flagBaseColor(transferred), 0xef4444);
    assert.ok(!animatedFlags.includes(flag));
    const expected = createResortModel({ ownerColor: 0xef4444, owned: true });
    assert.deepEqual(refreshProperty(7, 1).geometry.attributes.color.array, expected.geometry.attributes.color.array);
    assert.equal(refreshProperty(7, null).geometry, neutral.geometry);
    assert.equal(refreshProperty(1, null), undefined);
    assert.equal(animatedFlags.length, 0);
  });
}

function flagBaseColor(flag) {
  return flag.children[2].material.color.getHex();
}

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
  host.scale.setScalar(BOARD_FLAG_SCALE);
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
