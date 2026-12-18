import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3, Box3 } from 'three';
import { buildSakuraCourt } from '../src/three/board/sakuraCourt.js';
import { HALF_SPAN, TILE_DEPTH, BASE_TILE_Y } from '../src/three/board/coords.js';

const court = buildSakuraCourt();
court.updateMatrixWorld();

test('Sakura leaves the dice landing area clear through the roll', () => {
  const runway = new Box3(new Vector3(-3.7, 0.37, 1.9), new Vector3(2.9, 6.8, 5.3));
  court.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const bounds = new Box3().setFromObject(mesh, true);
    assert.ok(!bounds.intersectsBox(runway), JSON.stringify(bounds));
  });
});

test('Sakura stays inside the tile ring at every standard camera rotation', () => {
  const cameraSlope = 34 / 30;
  const vertex = new Vector3();
  let extent = 0;
  court.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const positions = mesh.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      vertex.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
      const radius = Math.max(Math.abs(vertex.x), Math.abs(vertex.z));
      extent = Math.max(extent, radius + Math.abs(vertex.y - BASE_TILE_Y) * cameraSlope);
    }
  });
  assert.ok(extent < HALF_SPAN - TILE_DEPTH / 2, String(extent));
});
