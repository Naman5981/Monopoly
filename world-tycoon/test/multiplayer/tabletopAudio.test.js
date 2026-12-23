import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import '../setup.js';
import { networkState } from '../../src/network/p2pState.js';
import { playTabletop, preloadTabletop } from '../../src/game/audio/sfx/tabletop.js';

const cues = [
  'dice', 'pawnStep', 'pawnLand', 'build', 'pop', 'payRent', 'receiveRent',
  'cash', 'gavel', 'auctionWon', 'uiTap', 'chanceReward'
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
  if (type === 'auctionBid') assert.equal(source.playbackRate.value, 0.8);
  else if (type === 'auctionJump') assert.equal(source.playbackRate.value, 0.96);
  else assert.ok(source.playbackRate.value >= 0.92 && source.playbackRate.value <= 1.08);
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
  const bids = ['auctionBid', 'auctionJump'].map(captureCue);
  assert.deepEqual(bids, [captureCue('uiTap'), captureCue('uiTap')]);
  networkState.isHost = false;
  assert.deepEqual(['auctionBid', 'auctionJump'].map(captureCue), bids);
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
  assert.deepEqual(captureCue('wheelLock'), captureCue('pop'));
  assert.deepEqual(captureCue('click'), captureCue('uiTap'));
  assert.equal(playTabletop({}, { type: 'festival' }), false);
});
