import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { setupBrowserMocks } from './setup.js';
setupBrowserMocks();

import { gameState, setupPlayers } from '../src/game/state.js';
import { networkState, networkCallbacks } from '../src/network/p2pState.js';
import { isValidPacket } from '../src/network/protocol.js';
import { handleHostReceivedMessage, isAuthorizedSender } from '../src/network/p2pHost.js';
import { handleGuestReceivedMessage } from '../src/network/p2pGuest.js';
import { initEngine } from '../src/game/engine.js';

describe('Multiplayer Authority, Validation & Reconnect (/multiplayer)', () => {
  beforeEach(() => {
    initEngine();
    gameState.gameStarted = true;
    gameState.phase = 'ROLL';
    gameState.currentPlayerIdx = 1;
    gameState.players = [
      { id: 0, name: 'Host', cash: 2000000, isAI: false, position: 0, bankrupt: false, inIsland: false },
      { id: 1, name: 'Guest1', cash: 2000000, isAI: false, position: 0, bankrupt: false, inIsland: false },
      { id: 2, name: 'Guest2', cash: 2000000, isAI: false, position: 0, bankrupt: false, inIsland: false }
    ];
    setupPlayers[0].peerId = 'host-peer';
    setupPlayers[0].isAI = false;
    setupPlayers[0].isOnlinePeer = false;

    setupPlayers[1].peerId = 'guest-1-peer';
    setupPlayers[1].isAI = false;
    setupPlayers[1].isOnlinePeer = true;

    setupPlayers[2].peerId = 'guest-2-peer';
    setupPlayers[2].isAI = false;
    setupPlayers[2].isOnlinePeer = true;

    networkState.isMultiplayer = true;
    networkState.isHost = true;
    networkState.localPlayerIdx = 0;
    networkState.connections.clear();
  });

  afterEach(() => {
    networkState.isMultiplayer = false;
    networkState.isHost = false;
    networkState.connections.clear();
  });

  it('protocol.isValidPacket rejects out-of-bounds dice, negative rent, and invalid tileId', () => {
    assert.equal(isValidPacket({ type: 'ACTION_ROLL', playerIdx: 1, d1: 7, d2: 2, total: 9 }), false);
    assert.equal(isValidPacket({ type: 'ACTION_ROLL', playerIdx: 1, d1: 3, d2: 4, total: 8 }), false);
    assert.equal(isValidPacket({ type: 'ACTION_PAY_RENT', playerIdx: 1, rent: -500 }), false);
    assert.equal(isValidPacket({ type: 'ACTION_BUY_CITY', playerIdx: 1, tileId: 99 }), false);
    assert.equal(isValidPacket({ type: 'ACTION_AUCTION_BID', bidderIdx: 1, bidAmount: 0 }), false);

    assert.equal(isValidPacket({ type: 'ACTION_ROLL', playerIdx: 1, d1: 3, d2: 4, total: 7 }), true);
    assert.equal(isValidPacket({ type: 'ACTION_BUY_CITY', playerIdx: 1, tileId: 5 }), true);
    assert.equal(isValidPacket({ type: 'ACTION_AUCTION_BID', bidderIdx: 1, bidAmount: 150000 }), true);
  });

  it('Host rejects spoofed senderIdx and out-of-turn actions before relaying', () => {
    const connGuest2 = { peer: 'guest-2-peer', open: true, sent: [], send(m) { this.sent.push(m); } };
    const connGuest1 = { peer: 'guest-1-peer', open: true, sent: [], send(m) { this.sent.push(m); } };
    networkState.connections.set('guest-1-peer', connGuest1);
    networkState.connections.set('guest-2-peer', connGuest2);

    // Guest 2 tries to spoof Guest 1's roll
    const spoofedRoll = { type: 'ACTION_ROLL', senderIdx: 1, playerIdx: 1, d1: 6, d2: 6, total: 12 };
    assert.equal(isAuthorizedSender(connGuest2, spoofedRoll), false);
    handleHostReceivedMessage(connGuest2, spoofedRoll);
    assert.equal(connGuest1.sent.length, 0, 'Spoofed action must NOT be relayed');

    // Guest 2 tries to roll on Guest 1's turn
    const outOfTurnRoll = { type: 'ACTION_ROLL', senderIdx: 2, playerIdx: 2, d1: 2, d2: 3, total: 5 };
    assert.equal(isAuthorizedSender(connGuest2, outOfTurnRoll), false);

    // Guest 1 rolls on Guest 1's turn -> authorized
    const validRoll = { type: 'ACTION_ROLL', senderIdx: 1, playerIdx: 1, d1: 2, d2: 3, total: 5 };
    assert.equal(isAuthorizedSender(connGuest1, validRoll), true);
  });

  it('GUEST_JOIN restores returning player to their exact original slot via reconnectToken', () => {
    handleHostReceivedMessage({ peer: 'guest-2-peer', send() {} }, {
      type: 'GUEST_JOIN', name: 'Guest2', reconnectToken: 'tok_guest_2'
    });
    // Suppose Guest 2 (slot 2) disconnected and became AI, while slot 1 was also AI
    setupPlayers[1].isAI = true;
    setupPlayers[1].isOnlinePeer = false;
    setupPlayers[1].peerId = null;

    setupPlayers[2].isAI = true;
    setupPlayers[2].isOnlinePeer = false;
    setupPlayers[2].peerId = null;

    const returningConn = { peer: 'new-peer-id-999', open: true, sent: [], send(m) { this.sent.push(m); } };
    handleHostReceivedMessage(returningConn, {
      type: 'GUEST_JOIN',
      name: 'Guest2',
      reconnectToken: 'tok_guest_2'
    });

    const accepted = returningConn.sent.find(m => m.type === 'JOIN_ACCEPTED');
    assert.ok(accepted, 'Should send JOIN_ACCEPTED');
    assert.equal(accepted.assignedSlot, 2, 'Should restore Guest 2 to slot 2, not slot 1');
    assert.equal(setupPlayers[2].peerId, 'new-peer-id-999');
  });

  it('JOIN_ACCEPTED with gameStarted=true initializes mid-game guest and resets stateSeq', () => {
    networkState.isHost = false;
    gameState.gameStarted = false;

    // Simulate stale sequence from a previous match
    networkCallbacks.onSyncState({ currentPlayerIdx: 0, phase: 'ROLL', players: gameState.players, properties: {} }, 50);

    let startCalled = false;
    const origStart = networkCallbacks.onStartGame;
    networkCallbacks.onStartGame = () => {
      startCalled = true;
      gameState.gameStarted = true;
    };

    handleGuestReceivedMessage({
      type: 'JOIN_ACCEPTED',
      assignedSlot: 1,
      gameStarted: true,
      lobbyPlayerCount: 3,
      setupPlayers: setupPlayers.slice(0, 3)
    });

    assert.equal(startCalled, true, 'Should initialize match UI/3D board when joining active match');

    // Now a fresh host sends stateSeq = 1; it must NOT be dropped
    networkCallbacks.onSyncState({
      currentPlayerIdx: 2,
      phase: 'ROLL',
      players: gameState.players,
      properties: {}
    }, 1);
    assert.equal(gameState.currentPlayerIdx, 2, 'State sync with seq=1 should be accepted after reset');

    networkCallbacks.onStartGame = origStart;
  });
});
