import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import '../setup.js';
import { networkState } from '../../src/network/p2pState.js';
import { playTabletop, preloadTabletop } from '../../src/game/audio/sfx/tabletop.js';

const cues = [
  'diceShuffle', 'diceBounce', 'pawnStep', 'pawnLand', 'flight',
  'cash', 'payRent', 'receiveRent', 'build', 'auctionBid', 'auctionJump',
  'gavel', 'auctionWon', 'uiTap', 'pop', 'flinch', 'wheelTick', 'wheelLock',
  'jackpot', 'jailRattle', 'monopolyThreat', 'economyBoost'
];

function captureCue(type) {
  const output = {};
  const gain = { gain: {}, connect: destination => assert.equal(destination, output) };
  const source = {
    playbackRate: { value: 1 },
    connect: node => assert.equal(node, gain),
    start(now, offset, duration) {
      assert.equal(now, 5);
      this.clip = [offset, duration].map(seconds => Math.round(seconds * 32000));
    }
  };
  const ctx = { currentTime: 5, createBufferSource: () => source, createGain: () => gain };
  assert.equal(playTabletop(ctx, { type, volume: 0.6, output }), true);
  assert.equal(gain.gain.value, 0.6);
  assert.equal(source.playbackRate.value, 1);
  return source.clip;
}

test('host and guest share one recording and identical cue boundaries after a failed preload', async t => {
  const originalDecoder = globalThis.OfflineAudioContext;
  const originalRole = networkState.isHost;
  t.after(() => {
    globalThis.OfflineAudioContext = originalDecoder;
    networkState.isHost = originalRole;
  });
  let requests = 0;
  let wav;
  t.mock.method(globalThis, 'fetch', async url => {
    if (++requests === 1) return new Response(null, { status: 503 });
    wav = await readFile(url);
    return new Response(wav);
  });
  globalThis.OfflineAudioContext = class {
    async decodeAudioData(bytes) { return bytes; }
  };
  await preloadTabletop();
  assert.equal(playTabletop({}, { type: 'dice' }), false);
  await Promise.all([preloadTabletop(), preloadTabletop()]);
  assert.equal(requests, 2);
  assert.equal(wav.toString('ascii', 8, 12), 'WAVE');
  assert.equal(wav.readUInt32LE(24), 32000);
  assert.equal(wav.readUInt16LE(22), 1);
  assert.equal(wav.readUInt16LE(34), 16);

  networkState.isHost = true;
  const hostClips = cues.map(captureCue);
  networkState.isHost = false;
  assert.deepEqual(cues.map(captureCue), hostClips);
  let end = 0;
  for (const [start, frames] of hostClips) {
    assert.ok(start >= end);
    end = start + frames;
    assert.ok(44 + end * 2 <= wav.length);
    assert.ok(wav.subarray(44 + start * 2, 44 + end * 2).some(byte => byte !== 0));
  }
  assert.deepEqual(captureCue('diceShuffle'), captureCue('dice'));
  assert.deepEqual(captureCue('jackpot'), captureCue('chanceReward'));
  assert.deepEqual(captureCue('click'), captureCue('uiTap'));
  const [start, length] = captureCue('build');
  const build = wav.subarray(44 + start * 2, 44 + (start + length) * 2);
  assert.equal(createHash('sha256').update(build).digest('hex'),
    '3c2ed83237c1ff7910047f82ea25b896cc2d761c365e950103f6e88a26318686');
  for (const type of ['doubles', 'takeover', 'bankrupt', 'hop', 'island', 'jailbreak', 'monopoly', 'festivalBoost']) {
    assert.equal(playTabletop({}, { type }), false, type);
  }
});
