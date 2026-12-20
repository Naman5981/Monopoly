import test from 'node:test';
import assert from 'node:assert/strict';
import { get } from 'svelte/store';
import { fullscreenMode } from '../../src/svelte/stores/hudStore.js';
import { reserveFullscreenEscape, toggleGameFullscreen, dismissFullscreenHintPermanently } from '../../src/ui/fullscreen.js';

async function createPeer(role) {
  const store = await import(`../../src/svelte/stores/modalStore.js?${role}`);
  const calls = [];
  const locked = await reserveFullscreenEscape({
    async lock(keys) { calls.push(keys); },
    unlock() { calls.push('unlock'); }
  });
  return {
    calls, locked,
    auction: patch => store.updateModalSlice('auction', patch),
    canPass: () => store.canPassAuction(store.getModalSlice('auction')),
    modalOpen: store.isAnyModalOpen
  };
}

test('host and guest keep Escape through independent auction updates', async () => {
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
  assert.equal(host.locked, true);
  assert.equal(guest.locked, true);
  assert.deepEqual(guest.calls, [['Escape']]);
});

test('Windows offers F11 before entering fullscreen when Vivaldi rejects Escape', async t => {
  assert.equal(await reserveFullscreenEscape(undefined), false);
  const keyboard = {
    async lock() { throw new DOMException('lock() request could not be registered.', 'InvalidStateError'); },
    unlock() {}
  };
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const requestFullscreen = t.mock.fn();
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { platform: 'Win32', keyboard } });
  globalThis.document = { documentElement: { requestFullscreen } };
  t.after(() => {
    delete globalThis.document;
    delete globalThis.navigator;
    if (original) Object.defineProperty(globalThis, 'navigator', original);
    fullscreenMode.set('windowed');
  });
  assert.equal(await toggleGameFullscreen(), false);
  assert.equal(get(fullscreenMode), 'offer-f11');
  assert.equal(requestFullscreen.mock.callCount(), 0);
});

test('Windows skips F11 alert after dismissal and enters browser fullscreen directly', async t => {
  const prevNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const prevDoc = globalThis.document;
  const prevStorage = globalThis.localStorage;
  const store = new Map();
  let fsActive = false;

  globalThis.localStorage = {
    getItem: k => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, String(v))
  };
  const requestFullscreen = t.mock.fn(async () => { fsActive = true; });
  globalThis.document = {
    documentElement: { requestFullscreen },
    get fullscreenElement() { return fsActive ? {} : null; }
  };
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { platform: 'Win32', keyboard: { lock: async () => { throw new Error('denied'); }, unlock() {} } }
  });
  t.after(() => {
    if (prevNav) Object.defineProperty(globalThis, 'navigator', prevNav);
    globalThis.document = prevDoc;
    globalThis.localStorage = prevStorage;
  });

  fullscreenMode.set('windowed');
  dismissFullscreenHintPermanently();
  assert.equal(await toggleGameFullscreen(), true);
  assert.equal(get(fullscreenMode), 'browser-escape');
  assert.equal(requestFullscreen.mock.callCount(), 1);
});
