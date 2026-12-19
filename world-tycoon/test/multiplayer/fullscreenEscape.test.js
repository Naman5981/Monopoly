import test from 'node:test';
import assert from 'node:assert/strict';

async function createPeer(role) {
  const store = await import(`../../src/svelte/stores/modalStore.js?${role}`);
  const calls = [];
  const leaveFullscreen = store.reserveModalEscape({
    async lock(keys) { calls.push(keys); },
    unlock() { calls.push('unlock'); }
  });
  return { calls, leaveFullscreen, update: store.updateModalSlice };
}

test('fullscreen Escape follows each peer’s local dialogs independently', async () => {
  const host = await createPeer('host');
  const guest = await createPeer('guest');
  host.update('buyCity', { visible: true });
  host.update('buyCity', { canAfford: true });
  assert.deepEqual(host.calls, [['Escape']]);
  assert.deepEqual(guest.calls, []);

  guest.update('festivalBoost', { noPropertiesVisible: true });
  guest.update('rules', { visible: true });
  guest.update('rules', { visible: false });
  host.update('buyCity', { visible: false });
  assert.deepEqual(host.calls, [['Escape'], 'unlock']);
  assert.deepEqual(guest.calls, [['Escape']]);

  guest.leaveFullscreen();
  guest.update('leaderboard', { visible: true });
  assert.deepEqual(guest.calls, [['Escape'], 'unlock']);
  host.leaveFullscreen();
});

test('unsupported or denied keyboard lock leaves the dialog open', async () => {
  const store = await import('../../src/svelte/stores/modalStore.js?denied');
  store.updateModalSlice('rules', { visible: true });
  assert.equal(store.reserveModalEscape(undefined), undefined);
  const leaveFullscreen = store.reserveModalEscape({
    async lock() { throw new Error('Permission denied'); },
    unlock() {}
  });
  await Promise.resolve();
  assert.equal(store.isAnyModalOpen(), true);
  leaveFullscreen();
});
