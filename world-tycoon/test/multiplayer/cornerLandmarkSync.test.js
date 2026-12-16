import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Group } from 'three';
import { setupBrowserMocks } from '../setup.js';
import { applyBoardEdition, BOARD_TILES } from '../../src/game/data.js';
import { matchSettings } from '../../src/game/state.js';
import { handleGuestReceivedMessage } from '../../src/network/p2pGuest.js';
import { networkState } from '../../src/network/p2pState.js';
import { setBoardEdition } from '../../src/ui/setup/matchSettingsUI.js';
import { buildFourCornerLandmarks3D } from '../../src/three/assets/landmarks.js';
import { BASE_BUILDING_Y, getPawnTileOffset, getTileFootprint, getTileWorldPosition } from '../../src/three/board/coords.js';
import { drawTileToCanvas } from '../../src/three/board/tileCanvas.js';
import { context } from '../../src/three/core/context.js';
import { getIntersectedTileId } from '../../src/three/core/input.js';
import { buildStreetLampsAndBulbs3D } from '../../src/three/core/lighting/lamps.js';
import { streetLampsGroup } from '../../src/three/core/lighting/state.js';

setupBrowserMocks();
const cornerIds = [0, 8, 16, 24];

afterEach(() => {
  context.reset();
  networkState.connections.clear();
  networkState.isMultiplayer = false;
  networkState.isHost = false;
  matchSettings.boardEdition = 'world';
  applyBoardEdition('world');
});

test('the host relays the board edition and guests build the same corners', () => {
  matchSettings.boardEdition = 'world';
  const packets = [];
  networkState.isMultiplayer = true;
  networkState.isHost = true;
  networkState.connections.set('guest', { open: true, send: packet => packets.push(packet) });
  buildFourCornerLandmarks3D(new Group());
  const worldHost = { ...context.cornerLandmarkGroups };
  const modelCounts = groups => Object.values(groups).map(group => group.getObjectsByProperty('isMesh', true).length);

  const worldHostCounts = modelCounts(worldHost);
  setBoardEdition('rajasthan');
  const rajasthanHostCounts = modelCounts(context.cornerLandmarkGroups);
  assert.notDeepEqual(worldHostCounts, rajasthanHostCounts);
  assert.deepEqual(context.cornerLandmarkGroups, worldHost, 'raycast roots remain stable during an edition change');
  setBoardEdition('world');
  assert.deepEqual(modelCounts(context.cornerLandmarkGroups), worldHostCounts);

  const editionPackets = packets.filter(packet => packet.type === 'ACTION_SYNC_BOARD_EDITION');
  assert.deepEqual(editionPackets.map(packet => packet.boardEdition), ['rajasthan', 'world']);
  networkState.isHost = false;
  buildFourCornerLandmarks3D(new Group());
  handleGuestReceivedMessage(editionPackets[0]);
  assert.deepEqual(modelCounts(context.cornerLandmarkGroups), rajasthanHostCounts);
  handleGuestReceivedMessage(editionPackets[1]);
  assert.deepEqual(modelCounts(context.cornerLandmarkGroups), worldHostCounts);
});

for (const edition of ['world', 'rajasthan']) test(edition + ' corners fit, clear pawns and retain hit targets and rules', () => {
  matchSettings.boardEdition = edition;
  applyBoardEdition(edition);
  const rajasthanRules = ['Pass +250K / Land +350K', 'Roll doubles to leave', '2× rent boost', 'Choose a destination'];
  const board = new Group();
  buildFourCornerLandmarks3D(board);
  for (const tileId of cornerIds) {
    const corner = context.cornerLandmarkGroups[tileId];
    const { x, z } = getTileWorldPosition(tileId);
    const { width, depth } = getTileFootprint(tileId);
    const bounds = new Box3().setFromObject(corner, true);
    assert.ok(bounds.min.x >= x - width / 2 && bounds.max.x <= x + width / 2, `tile ${tileId} width`);
    assert.ok(bounds.min.z >= z - depth / 2 && bounds.max.z <= z + depth / 2, `tile ${tileId} depth`);

    for (const mesh of corner.getObjectsByProperty('isMesh', true)) {
      assert.equal(getIntersectedTileId([{ object: mesh }]), tileId);
      const meshBounds = new Box3().setFromObject(mesh, true);
      if (meshBounds.max.y < BASE_BUILDING_Y + 0.2) continue;
      for (let playerIdx = 0; playerIdx < 8; playerIdx++) {
        const pawn = getPawnTileOffset(tileId, playerIdx);
        const overlapsPawn = meshBounds.min.x <= x + pawn.x && meshBounds.max.x >= x + pawn.x
          && meshBounds.min.z <= z + pawn.z && meshBounds.max.z >= z + pawn.z;
        assert.equal(overlapsPawn, false, `tile ${tileId}, pawn ${playerIdx}`);
      }
    }

    const tile = BOARD_TILES[tileId];
    const canvas = document.createElement('canvas');
    const drawing = canvas.getContext('2d');
    const labels = [];
    const fillText = drawing.fillText;
    drawing.fillText = text => labels.push({ text, font: drawing.font });
    try {
      drawTileToCanvas(canvas, tile);
    } finally {
      drawing.fillText = fillText;
    }
    const [title, ...ruleLabels] = labels;
    assert.equal(title.text, tile.name);
    if (edition === 'rajasthan') {
      assert.deepEqual(ruleLabels.map(label => label.text), [rajasthanRules[tileId / 8]]);
      continue;
    }
    assert.equal(ruleLabels.map(label => label.text).join(''), tile.subtitle);
    if (tile.type === 'festival') {
      assert.equal(ruleLabels[0].text, '2x');
      assert.match(ruleLabels[0].font, /^900 35px /);
      assert.match(ruleLabels[1].font, /^800 24px /);
    }
  }
});

test('every perimeter gap is even and each corner has more surface area than its neighbors', () => {
  const footprints = Array.from({ length: 32 }, (_, id) => ({
    ...getTileWorldPosition(id),
    ...getTileFootprint(id)
  }));

  for (const [id, tile] of footprints.entries()) {
    const next = footprints[(id + 1) % footprints.length];
    const gap = tile.x === next.x
      ? Math.abs(tile.z - next.z) - (tile.depth + next.depth) / 2
      : Math.abs(tile.x - next.x) - (tile.width + next.width) / 2;
    assert.ok(Math.abs(gap - 0.1225) < 1e-9, `gap after tile ${id}: ${gap}`);
  }
  for (const id of cornerIds) {
    const corner = footprints[id];
    const side = footprints[id + 1];
    assert.ok(corner.width * corner.depth > side.width * side.depth);
  }
});

test('the shared board scene keeps ten street and garden lamps clear of the tile approaches', () => {
  const board = new Group();
  buildStreetLampsAndBulbs3D(board);

  assert.equal(streetLampsGroup.parent, board);
  assert.equal(streetLampsGroup.children.length, 10);
  assert.equal(streetLampsGroup.getObjectsByProperty('isPointLight', true).length, 4);
  for (const lamp of streetLampsGroup.children) {
    const { x, z } = lamp.position;
    assert.ok(x === 0 || z === 0 || (Math.abs(x) === 8.5 && Math.abs(z) === 8.5));
  }
});
