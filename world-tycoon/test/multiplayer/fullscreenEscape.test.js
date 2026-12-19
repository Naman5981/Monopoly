import test from 'node:test';
import assert from 'node:assert/strict';
import { reserveFullscreenEscape } from '../../src/ui/fullscreen.js';

async function createPeer(role) {
  const store = await import(`../../src/svelte/stores/modalStore.js?${role}`);
  const calls = [];
  const leaveFullscreen = reserveFullscreenEscape({
    async lock(keys) { calls.push(keys); },
    unlock() { calls.push('unlock'); }
  });
  return {
    calls, leaveFullscreen,
    auction: patch => store.updateModalSlice('auction', patch),
    canPass: () => store.canPassAuction(store.getModalSlice('auction')),
    modalOpen: store.isAnyModalOpen
  };
}

test('host and guest keep Escape through auction updates until leaving fullscreen', async () => {
  const host = await createPeer('host');
  const guest = await createPeer('guest');
  host.auction({ visible: true, isSeller: true });
  guest.auction({ visible: true, isLeading: true });
  assert.equal(host.canPass(), true);
  assert.equal(guest.canPass(), false);
  host.auction({ hasPassed: true });
  guest.auction({ isLeading: false });
  assert.equal(host.canPass(), false);
  assert.equal(guest.canPass(), true);
  assert.equal(host.modalOpen(), true);
  host.auction({ visible: false });
  assert.equal(host.modalOpen(), false);
  assert.deepEqual(host.calls, [['Escape']]);
  host.leaveFullscreen();
  assert.deepEqual(host.calls, [['Escape'], 'unlock']);
  assert.deepEqual(guest.calls, [['Escape']]);
  guest.leaveFullscreen();
});

test('unsupported or denied keyboard lock does not interrupt fullscreen', async () => {
  assert.equal(reserveFullscreenEscape(undefined), undefined);
  const leaveFullscreen = reserveFullscreenEscape({
    async lock() { throw new Error('Permission denied'); },
    unlock() {}
  });
  await Promise.resolve();
  leaveFullscreen();
});
