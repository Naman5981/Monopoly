/**
 * test/multiplayerForceQuitAndRent.test.js
 * Verifies Host-authoritative rent mutation when a guest force-quits,
 * immediate AI conversion via forceConvertDisconnectedSlotToAI,
 * isSlotPeerConnected liveness checks, and HEARTBEAT_PING/PONG protocol validation.
 */

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { setupBrowserMocks } from './setup.js';

setupBrowserMocks();

import { BOARD_TILES } from '../src/game/data.js';
import { gameState, setupPlayers, displayedCash } from '../src/game/state.js';
import { networkState, networkCallbacks, isResponsibleForLandingMutation } from '../src/network/p2pState.js';
import { forceConvertDisconnectedSlotToAI, isSlotPeerConnected } from '../src/network/p2pHost.js';
import { isValidPacket } from '../src/network/protocol.js';
import { PropertyLandingStrategy } from '../src/game/engine/strategies/PropertyLandingStrategy.js';

describe('Multiplayer Force-Quit AI Conversion & Rent Transfer', () => {
  beforeEach(() => {
    networkState.isMultiplayer = true;
    networkState.isHost = true;
    networkState.localPlayerIdx = 0;
    networkState.connections.clear();
    gameState.gameStarted = true;
    gameState.phase = 'MOVING';
    gameState.currentPlayerIdx = 1;
    gameState.players = [
      { id: 0, name: 'Host', cash: 2000000, isAI: false, isOnlinePeer: false, bankrupt: false, position: 0 },
      { id: 1, name: 'Guest', cash: 2000000, isAI: false, isOnlinePeer: true, peerId: 'peer-guest-1', bankrupt: false, position: 1 }
    ];
    setupPlayers[0].isAI = false;
    setupPlayers[1].isAI = false;
    setupPlayers[1].isOnlinePeer = true;
    setupPlayers[1].peerId = 'peer-guest-1';
    displayedCash[0] = 2000000;
    displayedCash[1] = 2000000;
    gameState.properties = {};
    BOARD_TILES.forEach(t => {
      gameState.properties[t.id] = { owner: null, level: 0, mortgaged: false, festivalBoost: false };
    });
  });

  it('accepts HEARTBEAT_PING and HEARTBEAT_PONG in protocol validator', () => {
    assert.equal(isValidPacket({ type: 'HEARTBEAT_PING', ts: 12345 }), true);
    assert.equal(isValidPacket({ type: 'HEARTBEAT_PONG', ts: 12345 }), true);
  });

  it('treats disconnected guest slots as Host-responsible for landing mutations even before isAI flips', () => {
    // No open connection in networkState.connections for peer-guest-1
    assert.equal(isSlotPeerConnected(1), false);
    assert.equal(isResponsibleForLandingMutation(1, gameState.players[1]), true);

    // When an open connection exists, Host defers to the connected guest
    networkState.connections.set('peer-guest-1', {
      peer: 'peer-guest-1',
      open: true,
      _assignedSlot: 1,
      peerConnection: { iceConnectionState: 'connected' },
      send: () => {}
    });
    assert.equal(isSlotPeerConnected(1), true);
    assert.equal(isResponsibleForLandingMutation(1, gameState.players[1]), false);
  });

  it('deducts rent from disconnected player and credits city owner on Host', async () => {
    const city = BOARD_TILES.find(t => t.type === 'city');
    gameState.properties[city.id].owner = 0; // Owned by Host
    gameState.properties[city.id].level = 0;

    // Guest has no live connection (force-quit)
    const strategy = new PropertyLandingStrategy();
    const initialHostCash = gameState.players[0].cash;
    const initialGuestCash = gameState.players[1].cash;

    await strategy.handleOpponentProperty(1, gameState.players[1], city, gameState.properties[city.id], false);

    assert.ok(gameState.players[1].cash < initialGuestCash, 'Rent must be deducted from disconnected player');
    assert.ok(gameState.players[0].cash > initialHostCash, 'Rent must be credited to city owner');
    assert.equal(
      gameState.players[0].cash - initialHostCash,
      initialGuestCash - gameState.players[1].cash,
      'Credited amount must equal deducted rent'
    );
  });

  it('converts disconnected player to AI across gameState and setupPlayers and triggers callback', () => {
    let convertedIdx = null;
    networkCallbacks.onPlayerConvertedToAI = (idx) => {
      convertedIdx = idx;
    };

    const ok = forceConvertDisconnectedSlotToAI(1);
    assert.equal(ok, true);
    assert.equal(convertedIdx, 1);
    assert.equal(gameState.players[1].isAI, true);
    assert.equal(gameState.players[1].isOnlinePeer, false);
    assert.equal(setupPlayers[1].isAI, true);
    assert.equal(setupPlayers[1].isOnlinePeer, false);
  });
});
