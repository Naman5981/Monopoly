import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { setupBrowserMocks } from '../setup.js';
import { gameState } from '../../src/game/state.js';
import { initEngine } from '../../src/game/engine.js';
import { networkState } from '../../src/network/p2pState.js';
import { handleGuestReceivedMessage } from '../../src/network/p2pGuest.js';
import { getModalSlice, updateModalSlice } from '../../src/svelte/stores/modalStore.js';
import { showVictoryModal } from '../../src/ui/modals/victory.js';
import { renderMatchFrame, setIntroTime } from '../../src/three/board/matchIntro.js';
import { effectsBus, playMatchSound, resetMatchSounds, suppressEffect } from '../../src/game/audio/sfx/matchSounds.js';

setupBrowserMocks();

test('intro renders staged pieces without changing authoritative poses', () => {
  const pawn = new Group(), die = new Group(), tile = new Group(), boardGroup = new Group();
  pawn.position.y = 1;
  const scene = {
    boardGroup, playerMeshes: [pawn], diceMeshes: [die], tilesMeshMap: { 0: tile },
    tileBuildingGroups: {}, cornerLandmarkGroups: {},
    renderer: { render() {
      assert.ok(boardGroup.position.y < 0);
      assert.ok(pawn.position.y > 1 && die.rotation.x > 0 && tile.scale.x < 1);
    } }
  };
  setIntroTime(550);
  try { renderMatchFrame(scene); } finally { setIntroTime(null); }
  assert.equal(pawn.position.y, 1);
  assert.equal(boardGroup.position.y, 0);
  assert.equal(tile.scale.x, 1);
  assert.deepEqual(die.quaternion.toArray(), [0, 0, 0, 1]);
});

test('victory fades gameplay, blocks late effects and releases the bus on rematch', async t => {
  const fades = [];
  const ctx = {
    currentTime: 2,
    createGain: () => ({ context: ctx, gain: { setTargetAtTime: value => fades.push(value) }, connect() {}, disconnect() {} }),
    createBufferSource: () => ({ connect() {}, start() {} })
  };
  t.mock.method(globalThis, 'fetch', async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) }));
  const decoder = globalThis.OfflineAudioContext;
  globalThis.OfflineAudioContext = class { decodeAudioData() { return { duration: 3 }; } };
  t.after(() => { globalThis.OfflineAudioContext = decoder; resetMatchSounds(); });
  effectsBus(ctx, {});
  playMatchSound(ctx, 'matchVictory', {});
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(fades, [0]);
  assert.equal(suppressEffect('bankrupt'), true);
  playMatchSound(ctx, 'gameStart', {});
  assert.deepEqual(fades, [0, 0]);
  assert.equal(suppressEffect('dice'), false);
  assert.equal(playMatchSound(ctx, 'diceShuffle', {}), false);
  assert.deepEqual(fades, [0, 0, 0]);
});

test('host winner snapshot opens the existing standings once on the guest', () => {
  const packets = [];
  Object.assign(networkState, { isHost: true, isMultiplayer: true, localPlayerIdx: 0 });
  networkState.connections.set('guest', { open: true, send: packet => packets.push(packet) });
  Object.assign(gameState, {
    gameStarted: true, phase: 'ROLL', turnNumber: 4, currentPlayerIdx: 0, properties: {},
    players: ['Host', 'Guest'].map((name, id) => ({ id, name, cash: 1000 + id, position: 0, isAI: false }))
  });
  initEngine();
  showVictoryModal(gameState.players[1], { type: 'net_worth_time', title: 'Time up' });
  const packet = packets.find(p => p.type === 'FULL_STATE_SYNC');
  assert.equal(packet.gameState.victoryResult.winnerIndex, 1);
  updateModalSlice('victory', { visible: false });
  Object.assign(networkState, { isHost: false, localPlayerIdx: 1 });
  gameState.phase = 'ROLL';
  handleGuestReceivedMessage(packet);
  assert.equal(gameState.phase, 'VICTORY');
  const result = getModalSlice('victory');
  assert.equal(result.visible, true);
  assert.equal(result.standings.length, 2);
  assert.equal(result.title, 'RICHEST TYCOON!');
  handleGuestReceivedMessage({ ...packet, stateSeq: packet.stateSeq + 1 });
  assert.equal(getModalSlice('victory').standings, result.standings);
});
