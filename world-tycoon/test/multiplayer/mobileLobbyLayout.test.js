import { test } from 'node:test';
import assert from 'node:assert/strict';
import { render } from 'svelte/server';
import { createServer } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

test('compact room presents the synced board and limits start controls to the host', async t => {
  const server = await createServer({
    configFile: false,
    plugins: [svelte({ prebundleSvelteLibraries: false, compilerOptions: { dev: false } })],
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] }
  });
  t.after(() => server.close());
  const { default: PlayArea } = await server.ssrLoadModule('/src/svelte/lobby/LobbyPlayArea.svelte');
  const { updateLobbyStore } = await server.ssrLoadModule('/src/svelte/stores/lobbyStore.js');
  function room(patch) {
    updateLobbyStore(patch);
    return render(PlayArea, { props: { compact: true } }).body;
  }
  const guest = room({ isMultiplayer: true, isRoomActive: true, isHost: false, boardEdition: 'rajasthan' });
  assert.match(guest, /Waiting for host/);
  assert.match(guest, /Rajasthan/);
  assert.doesNotMatch(guest, /landing-play-btn/);
  const host = room({ isHost: true });
  assert.match(host, /landing-play-btn/);
  assert.match(host, /Rajasthan/);
  const blocked = room({ isTeamMode: true, isTeamBalanceValid: false });
  assert.match(blocked, /lobby-start-blocker/);
  assert.match(blocked, /id="landing-play-btn"[^>]*disabled/);
});
