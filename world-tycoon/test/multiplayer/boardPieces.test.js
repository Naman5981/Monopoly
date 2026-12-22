import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Color, Group } from 'three';
import '../setup.js';
import { gameState } from '../../src/game/state.js';
import { networkState } from '../../src/network/p2pState.js';
import { context } from '../../src/three/core/context.js';
import { getPawnTileOffset, getTileWorldPosition } from '../../src/three/board/coords.js';
import { hopPlayerStepAnimation } from '../../src/three/pawns/movement.js';
import { updatePlayerTokenPositions3D } from '../../src/three/pawns/tokens.js';
import { createDetailedResortMesh } from '../../src/three/assets/buildings.js';
import { createSpecialPiece } from '../../src/three/assets/specialPieces.js';
import { createParkGarden } from '../../src/three/assets/parkGarden.js';
import { createParkFountain } from '../../src/three/assets/parkFountain.js';

test('host and guest place each active seat identically across all four sides', () => {
  networkState.isMultiplayer = true;
  for (const position of [4, 12, 20, 29]) {
    for (let count = 1; count <= 8; count++) {
      gameState.players = Array.from({ length: count }, () => ({ position }));
      const placements = [true, false].map(isHost => {
        networkState.isHost = isHost;
        context.tilesMeshMap = { [position]: new Group() };
        context.playerMeshes = gameState.players.map(() => new Group());
        updatePlayerTokenPositions3D();
        const tile = context.tilesMeshMap[position];
        assert.equal(tile.children.length, count > 4 ? 1 : 0);
        return context.playerMeshes.map(mesh => [...mesh.position.toArray(), mesh.scale.x]);
      });
      assert.deepEqual(...placements);
      const seats = placements[0];
      for (const [index, [x, y, z, scale]] of seats.entries()) {
        for (const [otherX, , otherZ] of seats.slice(index + 1)) {
          assert.ok(Math.hypot(x - otherX, z - otherZ) > 0.824 * scale);
        }
        assert.equal(y, 0.46 + getPawnTileOffset(position, index).lift);
      }
    }
  }
  gameState.players.slice(4).forEach(player => player.bankrupt = true);
  updatePlayerTokenPositions3D();
  assert.equal(context.tilesMeshMap[29].children[0].visible, false);
  assert.equal(context.playerMeshes[0].scale.x, 0.69);
});

test('hop lands in the raised row when joining four other players', async t => {
  t.mock.method(globalThis, 'requestAnimationFrame', callback => callback(performance.now() + 500));
  gameState.players = Array.from({ length: 5 }, () => ({ position: 4 }));
  gameState.players[0].position = 3;
  context.playerMeshes = gameState.players.map(() => new Group());
  updatePlayerTokenPositions3D();
  gameState.players[0].position = 4;
  const pawn = context.playerMeshes[0];
  await hopPlayerStepAnimation(0, getTileWorldPosition(3), getTileWorldPosition(4), 0, 1, 4);
  const landing = pawn.position.clone();
  updatePlayerTokenPositions3D();
  assert.ok(landing.distanceTo(pawn.position) < 0.001);
  assert.ok(landing.y > 0.75);
});

test('Rajasthan resort geometry and owner accents survive edition swaps', () => {
  const resort = id => createDetailedResortMesh(0xab13ec, true, { boardEdition: 'rajasthan', id });
  const lodge = resort(7);
  const camp = resort(27);
  assert.notEqual(lodge.geometry, camp.geometry);
  for (const model of [lodge, camp]) {
    const colors = model.geometry.attributes.color;
    const color = new Color();
    assert.ok(Array.from({ length: colors.count }, (_, i) => color.fromBufferAttribute(colors, i).getHex()).includes(0xab13ec));
    assert.ok(new Box3().setFromObject(model).max.x < 1.48);
  }
  assert.notEqual(createDetailedResortMesh(0xab13ec, true).geometry, lodge.geometry);
  assert.equal(resort(7).geometry, lodge.geometry);
});

test('special models fit behind the pawn lane and park leaves room for dice', () => {
  for (const type of ['chance', 'tax']) {
    const bounds = new Box3().setFromObject(createSpecialPiece(type, true), true);
    assert.ok(bounds.min.z >= -1.8 && bounds.max.z < -0.79, JSON.stringify(bounds));
  }
  assert.ok(createParkGarden().geometry.attributes.color.count > 0);
  assert.ok(new Box3().setFromObject(createParkFountain().root).max.z < 2.2);
});
