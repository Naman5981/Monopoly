import test from 'node:test';
import assert from 'node:assert/strict';
import { get } from 'svelte/store';
import { horizontalDrag, swipedTab } from '../../src/ui/setup/lobbyGestures.js';
import { lobbyStore, initialLobbyState, updateLobbyStore } from '../../src/svelte/stores/lobbyStore.js';

function touch(clientX, clientY = 0) {
  return { pointerId: 1, isPrimary: true, button: 0, clientX, clientY };
}

test('vertical scroll, jitter and secondary touches cannot drive a lobby drag', () => {
  const drag = horizontalDrag();
  drag.begin(touch(90));
  assert.equal(drag.move(touch(94)), 0);
  assert.equal(drag.move(touch(93, 14)), 0);
  assert.equal(drag.move(touch(10, 15)), 0);
  assert.equal(drag.end(touch(10)), 0);
  drag.begin(touch(90));
  const secondary = { ...touch(12), isPrimary: false, pointerId: 2 };
  drag.begin(secondary);
  assert.equal(drag.move(secondary), 0);
  assert.equal(drag.end(secondary), 0);
  assert.equal(drag.move(touch(100)), 10);
  assert.equal(drag.end(touch(100)), 10);
  assert.equal(swipedTab(10, 'settings'), 'settings');
});

for (const isHost of [true, false]) {
  test((isHost ? 'host' : 'guest') + ' swipes change only the local lobby tab', t => {
    t.after(() => lobbyStore.set(initialLobbyState));
    updateLobbyStore({ currentView: 'multiplayer-room', isMultiplayer: true, isHost });
    const before = get(lobbyStore);
    for (const [distance, expected] of [[-64, 'settings'], [60, 'players']]) {
      const drag = horizontalDrag();
      drag.begin(touch(100));
      const end = touch(100 + distance);
      drag.move(end);
      updateLobbyStore({ mobileLobbyTab: swipedTab(drag.end(end), get(lobbyStore).mobileLobbyTab) });
      assert.deepEqual(get(lobbyStore), { ...before, mobileLobbyTab: expected });
    }
  });
}
