import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Group, Vector3 } from 'three';
import '../setup.js';
import { matchSettings } from '../../src/game/state.js';
import { networkState } from '../../src/network/p2pState.js';
import { context } from '../../src/three/core/context.js';
import { dioramaMeshes, updateDioramaCenterForEdition } from '../../src/three/board/diorama.js';
import { TRAY_Z, diceSeat, reboundAtTray } from '../../src/three/board/diceLayout.js';
import { simulateDicePhysicsToss } from '../../src/three/physics/physicsEngine.js';

function checkCourt(edition, style) {
  matchSettings.boardStyle = style;
  updateDioramaCenterForEdition(edition);
  const visible = [...dioramaMeshes.courts.values()].filter(court => court.visible);
  if (style === 'sakura') {
    assert.equal(visible.length, 0);
    assert.equal(context.diceMeshes[0].position.z, 3.6);
    assert.equal(context.diceMeshes[0].scale.x, 1);
    return;
  }
  assert.equal(visible.length, 1);
  const court = visible[0];
  const worldName = style === 'wood' ? 'alpine-club' : 'palazzo';
  assert.equal(court.name, edition === 'rajasthan' ? 'rajasthan-court' : worldName);
  const bounds = new Box3().setFromObject(court);
  assert.ok(bounds.max.x < 10.4 && bounds.min.z > -10.4);
  assert.ok(context.diceMeshes.every(die => die.scale.x === 0.84 && Math.abs(die.position.z - TRAY_Z) < 0.2));
}

test('World and Rajasthan switch courts and restore dice trays on both peers', () => {
  const board = new Group();
  dioramaMeshes.innerMesh = new Group();
  dioramaMeshes.worldCenterGroup = new Group();
  board.add(dioramaMeshes.innerMesh, dioramaMeshes.worldCenterGroup);
  context.diceMeshes = [new Group(), new Group()];
  networkState.isMultiplayer = true;
  for (const isHost of [true, false]) {
    networkState.isHost = isHost;
    for (const edition of ['world', 'rajasthan']) {
      for (const style of ['wood', 'elegant', 'sakura']) checkCourt(edition, style);
    }
  }
  assert.equal(dioramaMeshes.courts.size, 4);
});

test('dice rebound inside the tray and settle at assigned seats at normal and turbo speeds', async t => {
  matchSettings.boardStyle = 'elegant';
  const die = { pos: new Vector3(0, 2, TRAY_Z + 2), vel: new Vector3(0, 0, 4) };
  reboundAtTray(die);
  assert.ok(die.vel.z < 0 && die.pos.z < TRAY_Z + 1.25);
  let time;
  t.mock.method(globalThis, 'requestAnimationFrame', callback => callback(time += 16));
  for (const duration of [1150, 288]) {
    const pair = [new Group(), new Group()];
    time = performance.now();
    await simulateDicePhysicsToss(...pair, 3, 6, duration);
    pair.forEach((mesh, index) => assert.deepEqual({ ...mesh.position }, diceSeat(index)));
  }
});
