import test from 'node:test';
import assert from 'node:assert/strict';
import { Color, Group } from 'three';
import { gameState, matchSettings } from '../../src/game/state.js';
import { networkState } from '../../src/network/p2pState.js';
import { context } from '../../src/three/core/context.js';
import { refreshTileTextureAndBuildings } from '../../src/three/board/tiles.js';
import { updateBuildingAnimations } from '../../src/three/assets/buildings.js';
import { PLAYER_THEMES } from '../../src/game/data.js';
import { createPropertyModel } from '../../src/three/assets/propertyModels.js';

test('board refresh renders the approved levels for the same owner on host and guest', () => {
  const slot = new Group();
  context.tileBuildingGroups[1] = slot;
  context.tilesMeshMap[1] = new Group();
  gameState.players = [{ ...PLAYER_THEMES[2], teamId: 1 }];
  gameState.properties = { 1: { owner: 0, level: 1 } };
  networkState.isMultiplayer = true;
  for (const level of [1, 2, 3, 4]) {
    gameState.properties[1].level = level;
    matchSettings.teamMode = level % 2 === 0;
    const ownerColor = matchSettings.teamMode ? 0x3b82f6 : PLAYER_THEMES[2].charColor;
    const expected = modelAttributes({ level, ownerColor });
    for (const isHost of [true, false]) {
      networkState.isHost = isHost;
      refreshTileTextureAndBuildings(1);
      updateBuildingAnimations(performance.now() + 1000, 0);
      assert.equal(slot.children.length, 1);
      const [building] = slot.children;
      assert.equal(building.position.z, -1.35);
      assert.equal(building.scale.x, level === 4 ? 0.85 : 0.92);
      const { position, color } = building.children[0].geometry.attributes;
      assert.deepEqual(position.array, expected.positions);
      assert.deepEqual(color.array, expected.colors);
    }
  }
  gameState.properties[1].owner = null;
  refreshTileTextureAndBuildings(1);
  assert.equal(slot.children.length, 0);
});

function modelAttributes(params) {
  const model = createPropertyModel(params);
  const { geometry, material } = model;
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const scale = params.level === 4 ? 0.85 : 0.92;
  assert.ok(Math.max(-min.x, max.x) * scale < 2.96 / 2);
  assert.ok(min.z * scale - 1.35 >= -3.6 / 2);
  assert.ok(max.z * scale - 1.35 < -0.85);
  assert.ok(Math.abs(min.y) < 0.0001);
  assert.ok(material.vertexColors);
  const { position, color } = geometry.attributes;
  assert.equal(position.count, color.count);
  material.dispose();
  geometry.dispose();
  return { positions: position.array, colors: color.array, height: max.y * scale };
}

test('the manor stands distinctly above the villa and below the skyscraper on the board', () => {
  const [villa, manor, tower] = [2, 3, 4].map(
    level => modelAttributes({ level, ownerColor: PLAYER_THEMES[0].charColor }).height
  );
  assert.ok(manor > villa * 1.5);
  assert.ok(manor < tower);
});

for (const level of [1, 2, 3, 4]) {
  test('level ' + level + ' fits the tile and matches host and guest owner colors', () => {
    const reference = modelAttributes({ level, ownerColor: PLAYER_THEMES[0].charColor });
    for (const { colorHex, charColor } of PLAYER_THEMES) {
      const host = modelAttributes({ level, ownerColor: charColor });
      const guest = modelAttributes({ level, ownerColor: colorHex });
      assert.deepEqual(host.positions, guest.positions);
      assert.deepEqual(host.positions, reference.positions);
      assert.deepEqual(host.colors, guest.colors);
      const owner = new Color(colorHex).toArray().map(Math.fround);
      assert.ok(
        host.colors.some((_, i) => i % 3 === 0 && owner.every((value, j) => host.colors[i + j] === value)),
      );
    }
  });
}
