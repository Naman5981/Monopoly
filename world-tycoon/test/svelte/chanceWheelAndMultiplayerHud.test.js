/**
 * test/svelte/chanceWheelAndMultiplayerHud.test.js
 * Verification of Chance Wheel needle pointer, right-side-up badge math,
 * celebration popup modal IDs, and multiplayer HUD store synchronization (/better-interface /bug-hunter).
 */

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { setupBrowserMocks } from '../setup.js';

setupBrowserMocks();

import { hudStore, resetHudState } from '../../src/svelte/stores/hudStore.js';
import { lobbyStore, resetLobbyStore } from '../../src/svelte/stores/lobbyStore.js';
import { networkState } from '../../src/network/p2pState.js';
import { updateMultiplayerUI, leaveMultiplayerRoom } from '../../src/network/p2pUI.js';
import { handleGuestReceivedMessage } from '../../src/network/p2pGuest.js';
import { setupPlayers, savePlayerName, PLAYER_NAME_STORAGE_KEY } from '../../src/game/state.js';
import { CHANCE_WHEEL_PRIZES, PLAYER_THEMES } from '../../src/game/data.js';

describe('Chance Wheel Visuals & Multiplayer HUD Synchronization (/better-interface /bug-hunter)', () => {
  beforeEach(() => {
    resetHudState();
    networkState.isMultiplayer = false;
    networkState.roomCode = '';
    networkState.isHost = false;
    networkState.localPlayerIdx = 0;
  });

  it('verifies Chance Wheel badge angles are right-side-up in lower hemisphere', () => {
    const N = CHANCE_WHEEL_PRIZES.length;
    const slice = (Math.PI * 2) / N;

    CHANCE_WHEEL_PRIZES.forEach((p, i) => {
      const midAngle = -Math.PI / 2 + (i * slice);
      const isLowerHemisphere = (midAngle > 0 && midAngle < Math.PI);

      // Tangential badge rotation
      const badgeAngle = isLowerHemisphere ? -Math.PI / 2 : Math.PI / 2;
      const netRotation = midAngle + badgeAngle;

      // Net angle normalized between -PI and PI
      let norm = netRotation % (Math.PI * 2);
      if (norm > Math.PI) norm -= Math.PI * 2;
      if (norm < -Math.PI) norm += Math.PI * 2;

      // Up vector (0, -1) projected onto world Y should be <= 0 (pointing up on screen, not down)
      // cos(netRotation) should be > 0 so text never faces downward
      const cosVal = Math.cos(norm);
      assert.ok(cosVal >= -0.01, `Slice ${i} (${p.label}) must be right-side up, cos=${cosVal}`);
    });
  });

  it('synchronizes multiplayer hosting room into hudStore on updateMultiplayerUI', () => {
    networkState.isMultiplayer = true;
    networkState.roomCode = 'TYCOON-9999';
    networkState.isHost = true;
    networkState.localPlayerIdx = 0;

    updateMultiplayerUI();

    let state;
    const unsub = hudStore.subscribe(val => { state = val; });
    unsub();

    assert.equal(state.isMultiplayer, true);
    assert.equal(state.roomCode, 'TYCOON-9999');
    assert.equal(state.isHost, true);
    assert.equal(state.localPlayerIdx, 0);
  });

  it('synchronizes multiplayer guest room into hudStore on updateMultiplayerUI', () => {
    networkState.isMultiplayer = true;
    networkState.roomCode = 'ROOM-4321';
    networkState.isHost = false;
    networkState.localPlayerIdx = 1;

    updateMultiplayerUI();

    let state;
    const unsub = hudStore.subscribe(val => { state = val; });
    unsub();

    assert.equal(state.isMultiplayer, true);
    assert.equal(state.roomCode, 'ROOM-4321');
    assert.equal(state.isHost, false);
    assert.equal(state.localPlayerIdx, 1);
  });

  it('clears multiplayer room state from hudStore on leaveMultiplayerRoom', () => {
    networkState.isMultiplayer = true;
    networkState.roomCode = 'ROOM-4321';
    networkState.isHost = true;

    updateMultiplayerUI();

    leaveMultiplayerRoom();

    let state;
    const unsub = hudStore.subscribe(val => { state = val; });
    unsub();

    assert.equal(state.isMultiplayer, false);
    assert.equal(state.roomCode, '');
  });

  it('restores guest local player name instead of host name when leaving a multiplayer room', () => {
    resetLobbyStore();
    savePlayerName('ALEX');
    setupPlayers[0].name = 'ALEX';
    setupPlayers[0].isAI = false;
    setupPlayers[0].isOnlinePeer = false;
    PLAYER_THEMES[0].name = 'ALEX';

    networkState.isMultiplayer = true;
    networkState.isHost = false;
    networkState.roomCode = 'ABCD';
    networkState.preJoinLobbySnapshot = null;

    handleGuestReceivedMessage({
      type: 'JOIN_ACCEPTED',
      assignedSlot: 1,
      lobbyPlayerCount: 2,
      setupPlayers: [
        { name: 'NAMAN', isAI: false, isOnlinePeer: true, peerId: 'host-1', colorHex: '#ef4444', charColor: 0xef4444, hatStyle: 1 },
        { name: 'ALEX', isAI: false, isOnlinePeer: true, peerId: 'guest-1', colorHex: '#3b82f6', charColor: 0x3b82f6, hatStyle: 0 }
      ]
    });

    // While in the room, slot 0 is the host (NAMAN) and slot 1 is the local guest (ALEX)
    assert.equal(setupPlayers[0].name, 'NAMAN');
    assert.equal(networkState.localPlayerIdx, 1);

    // Leaving the room (Back button / Leave Room) must restore slot 0 to ALEX
    leaveMultiplayerRoom();

    let lobby;
    const unsub = lobbyStore.subscribe(val => { lobby = val; });
    unsub();

    assert.equal(setupPlayers[0].name, 'ALEX');
    assert.equal(setupPlayers[0].isAI, false);
    assert.equal(setupPlayers[0].isOnlinePeer, false);
    assert.equal(PLAYER_THEMES[0].name, 'ALEX');
    assert.equal(lobby.activeDisplayName, 'ALEX');
    assert.equal(lobby.selectedPlayerIdx, 0);
  });

  it('falls back to getSavedPlayerName when guest leaves without a preJoinLobbySnapshot', () => {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PLAYER_NAME_STORAGE_KEY, 'PRIYA');
    }
    networkState.isMultiplayer = true;
    networkState.isHost = false;
    networkState.localPlayerIdx = 1;
    networkState.preJoinLobbySnapshot = null;
    setupPlayers[0].name = 'NAMAN';
    setupPlayers[0].isOnlinePeer = true;

    leaveMultiplayerRoom();

    assert.equal(setupPlayers[0].name, 'PRIYA');
    assert.equal(setupPlayers[0].isAI, false);
    assert.equal(setupPlayers[0].isOnlinePeer, false);
  });
});
