/**
 * test/multiplayer/p2pHostGuestSync.test.js
 * Unit tests for Host-Guest synchronization, connection lifecycle, and state consistency.
 */

import { describe, it, beforeEach } from 'node:test';
import { EventEmitter } from 'node:events';
import assert from 'node:assert/strict';
import { setupBrowserMocks } from '../setup.js';
setupBrowserMocks();

import {
  handleHostReceivedMessage,
  initHostPeerConnection,
  hostRoom,
  stopGuestLivenessMonitor,
  isAuthorizedSender,
  forceConvertDisconnectedSlotToAI,
  broadcastFullGameState,
  broadcastLobbySettings,
  broadcastReturnToLobby
} from '../../src/network/p2pHost.js';
import { handleGuestReceivedMessage, joinRoom } from '../../src/network/p2pGuest.js';
import { networkState, networkCallbacks, registerNetworkCallbacks, stopHostHeartbeat } from '../../src/network/p2pState.js';
import { gameState, setupPlayers, matchSettings, lobbyPlayerCount, setLobbyPlayerCount, setLocalPlayerIdx } from '../../src/game/state.js';
import { PLAYER_THEMES } from '../../src/game/data.js';

describe('P2P Host-Guest Lifecycle & State Sync', () => {
  beforeEach(() => {
    networkState.isMultiplayer = true;
    networkState.isHost = true;
    networkState.localPlayerIdx = 0;
    networkState.connections.clear();
    networkState.hostConn = null;
    networkState.roomCode = 'TEST';

    setLobbyPlayerCount(4);
    setLocalPlayerIdx(0);

    // Reset setupPlayers
    setupPlayers.splice(0, setupPlayers.length,
      { name: 'HOST', isAI: false, isOnlinePeer: false, peerId: null, charColor: 0x3b82f6, colorHex: '#3b82f6', hatStyle: 0 },
      { name: 'BOT 1', isAI: true, isOnlinePeer: false, peerId: null, charColor: 0xef4444, colorHex: '#ef4444', hatStyle: 1 },
      { name: 'BOT 2', isAI: true, isOnlinePeer: false, peerId: null, charColor: 0x10b981, colorHex: '#10b981', hatStyle: 2 },
      { name: 'BOT 3', isAI: true, isOnlinePeer: false, peerId: null, charColor: 0xf59e0b, colorHex: '#f59e0b', hatStyle: 3 }
    );

    matchSettings.customPlayers = setupPlayers.map(p => ({ ...p }));

    gameState.gameStarted = true;
    gameState.phase = 'TURN_START';
    gameState.currentPlayerIdx = 0;
    gameState.festivalPot = 500000;
    gameState.players = [
      { id: 0, name: 'HOST', cash: 2000000, position: 0, bankrupt: false, inIsland: false, islandTurns: 0, isAI: false },
      { id: 1, name: 'BOT 1', cash: 2000000, position: 0, bankrupt: false, inIsland: false, islandTurns: 0, isAI: true },
      { id: 2, name: 'BOT 2', cash: 2000000, position: 0, bankrupt: false, inIsland: false, islandTurns: 0, isAI: true },
      { id: 3, name: 'BOT 3', cash: 2000000, position: 0, bankrupt: false, inIsland: false, islandTurns: 0, isAI: true }
    ];
    gameState.properties = {
      1: { owner: 0, level: 2, festivalBoost: true, festivalMultiplier: 2 },
      2: { owner: null, level: 0, festivalBoost: false, festivalMultiplier: 1 }
    };
  });

  describe('Host GUEST_JOIN handling', () => {
    it('accepts incoming guest, assigns slot 1, parses color and theme', () => {
      let sentToGuest = null;
      const mockConn = {
        peer: 'guest-peer-123',
        send: (msg) => { sentToGuest = msg; }
      };

      handleHostReceivedMessage(mockConn, {
        type: 'GUEST_JOIN',
        name: 'GuestRacer',
        charColor: '#8b5cf6',
        archetype: 4
      });

      assert.notEqual(sentToGuest, null);
      assert.equal(sentToGuest.type, 'JOIN_ACCEPTED');
      assert.equal(sentToGuest.assignedSlot, 1);
      assert.equal(sentToGuest.roomCode, 'TEST');

      // Verify slot 1 in setupPlayers was claimed
      assert.equal(setupPlayers[1].name, 'GUESTRACER');
      assert.equal(setupPlayers[1].isAI, false);
      assert.equal(setupPlayers[1].isOnlinePeer, true);
      assert.equal(setupPlayers[1].peerId, 'guest-peer-123');
      assert.equal(setupPlayers[1].colorHex, '#8b5cf6');
      assert.equal(setupPlayers[1].charColor, 0x8b5cf6);
      assert.equal(setupPlayers[1].hatStyle, 4);

      // Verify customPlayers and PLAYER_THEMES sync
      assert.equal(matchSettings.customPlayers[1].name, 'GUESTRACER');
      assert.equal(matchSettings.customPlayers[1].isAI, false);
      assert.equal(matchSettings.customPlayers[1].colorHex, '#8b5cf6');
      assert.equal(PLAYER_THEMES[1].name, 'GUESTRACER');
      assert.equal(PLAYER_THEMES[1].isAI, false);
      assert.equal(PLAYER_THEMES[1].color, 0x8b5cf6);
    });

    it('keeps one slot for a repeated join and a subsequent reconnect', () => {
      const slots = [];
      const conn = { peer: 'guest', send: msg => slots.push(msg.assignedSlot) };
      const join = { type: 'GUEST_JOIN', name: 'Guest' };
      handleHostReceivedMessage(conn, join);
      handleHostReceivedMessage(conn, { ...join, reconnectToken: 'returning' });
      handleHostReceivedMessage({ ...conn, peer: 'new-peer' }, { ...join, reconnectToken: 'returning' });

      assert.deepEqual(slots, [1, 1, 1]);
      assert.equal(setupPlayers[1].peerId, 'new-peer');
      assert.equal(gameState.players[1].peerId, 'new-peer');
      assert.equal(setupPlayers[2].isAI, true);
    });

    it('rejects guest when all slots are occupied by online peers', () => {
      // Fill all slots
      setupPlayers.forEach((p, idx) => {
        p.isAI = false;
        p.isOnlinePeer = true;
      });
      setLobbyPlayerCount(4);

      let sentToGuest = null;
      const mockConn = {
        peer: 'late-guest-999',
        send: (msg) => { sentToGuest = msg; }
      };

      // Simulate a room with only six configured slots
      while (setupPlayers.length < 6) {
        setupPlayers.push({
          name: `P${setupPlayers.length}`,
          isAI: false,
          isOnlinePeer: true,
          peerId: 'peer-' + setupPlayers.length
        });
      }
      setLobbyPlayerCount(6);

      handleHostReceivedMessage(mockConn, {
        type: 'GUEST_JOIN',
        name: 'LatePlayer'
      });

      assert.notEqual(sentToGuest, null);
      assert.equal(sentToGuest.type, 'JOIN_REJECTED');
      assert.equal(lobbyPlayerCount, 6);
      assert.equal(sentToGuest.reason, 'Room is already full (maximum players reached).');
    });
  });

  for (const room of ['TEST', 'NEXT']) {
    it(`restores a saved TEST seat only in its original room when hosting ${room}`, async t => {
      const originalPeer = globalThis.Peer;
      globalThis.Peer = EventEmitter;
      t.after(() => {
        stopHostHeartbeat();
        stopGuestLivenessMonitor();
        globalThis.Peer = originalPeer;
        networkState.peer = null;
      });
      const join = { type: 'GUEST_JOIN', name: 'Returning', reconnectToken: 'saved-seat' };
      setupPlayers[1].isAI = false;
      handleHostReceivedMessage({ peer: 'first', send() {} }, join);
      assert.equal(setupPlayers[2].peerId, 'first');
      forceConvertDisconnectedSlotToAI(2);
      setupPlayers[1].isAI = true;
      setupPlayers.splice(0, setupPlayers.length, ...structuredClone(setupPlayers));
      const hosting = hostRoom(room);
      networkState.peer.emit('open', 'host');
      await hosting;
      handleHostReceivedMessage({ peer: 'returning', send() {} }, join);
      const expectedSeat = room === 'TEST' ? 2 : 1;
      assert.equal(setupPlayers[expectedSeat].peerId, 'returning');
      assert.equal(gameState.players[expectedSeat].peerId, 'returning');
      assert.equal(JSON.stringify(setupPlayers).includes('saved-seat'), false);
    });
  }

  it('keeps reconnect credentials private and reserves the disconnected seat', () => {
    const replies = [];
    const send = packet => replies.push(structuredClone(packet));
    const join = { type: 'GUEST_JOIN', name: 'Guest', reconnectToken: 'returning' };
    handleHostReceivedMessage({ peer: 'first', send }, join);
    assert.equal(JSON.stringify(replies).includes('returning'), false);
    forceConvertDisconnectedSlotToAI(1);
    handleHostReceivedMessage({ peer: 'other', send }, { ...join, reconnectToken: 'different' });
    handleHostReceivedMessage({ peer: 'back', send }, join);
    assert.deepEqual(replies.map(packet => packet.assignedSlot), [1, 2, 1]);
    assert.equal(gameState.players[1].peerId, 'back');
    assert.equal(gameState.players[1].isAI, false);
  });

  it('ignores late data and close events after a connection replacement', () => {
    const connect = () => {
      const conn = Object.assign(new EventEmitter(), { peer: 'guest', open: true, send() {} });
      initHostPeerConnection(conn);
      conn.emit('data', { type: 'GUEST_JOIN', name: 'Guest' });
      return conn;
    };
    const old = connect();
    const current = connect();
    old.emit('data', { type: 'CLIENT_UPDATE_PROFILE', playerIdx: 1, name: 'Old' });
    old.emit('close');
    assert.equal(networkState.connections.get('guest'), current);
    assert.equal(setupPlayers[1].name, 'GUEST');
    assert.equal(gameState.players[1].isAI, false);
  });

  describe('Host CLIENT_UPDATE_PROFILE', () => {
    it('requires a guest seat and matching identity for edits and bids', () => {
      setupPlayers[1].peerId = 'guest';
      const guest = { peer: 'guest' };
      const update = { type: 'CLIENT_UPDATE_PROFILE', playerIdx: 1, name: 'Changed' };
      handleHostReceivedMessage({ peer: 'unknown' }, update);
      handleHostReceivedMessage(guest, { ...update, playerIdx: 0 });
      assert.equal(setupPlayers[0].name, 'HOST');
      assert.equal(setupPlayers[1].name, 'BOT 1');
      const bid = { type: 'ACTION_AUCTION_BID', bidderIdx: 1 };
      assert.equal(isAuthorizedSender(guest, bid), true);
      assert.equal(isAuthorizedSender(guest, { ...bid, bidderIdx: 0 }), false);
    });
    it('sanitizes profile update and syncs customPlayers and PLAYER_THEMES', () => {
      setupPlayers[1].isOnlinePeer = true;
      setupPlayers[1].peerId = 'guest-1';

      const mockConn = { peer: 'guest-1', send: () => {} };

      handleHostReceivedMessage(mockConn, {
        type: 'CLIENT_UPDATE_PROFILE',
        senderIdx: 1,
        name: 'super star tycoon',
        colorHex: '#10B981',
        hatStyle: 3
      });

      assert.equal(setupPlayers[1].name, 'SUPER STAR TYC'); // clamped to 14
      assert.equal(setupPlayers[1].colorHex, '#10b981');
      assert.equal(setupPlayers[1].charColor, 0x10b981);
      assert.equal(setupPlayers[1].hatStyle, 3);
      assert.equal(matchSettings.customPlayers[1].name, 'SUPER STAR TYC');
      assert.equal(PLAYER_THEMES[1].name, 'SUPER STAR TYC');
    });
  });

  describe('broadcastFullGameState & Guest FULL_STATE_SYNC', () => {
    it('accepts ordered snapshots only from the current host and scopes tokens to rooms', async t => {
      const originalPeer = globalThis.Peer;
      const originalSync = networkCallbacks.onSyncState;
      t.after(() => {
        globalThis.Peer = originalPeer;
        networkState.peer = null;
        networkCallbacks.onSyncState = originalSync;
      });
      const tokens = [];
      globalThis.Peer = class extends EventEmitter {
        destroy() {}
        connect() {
          return Object.assign(new EventEmitter(), { send: packet => tokens.push(packet.reconnectToken) });
        }
      };
      async function connect(code) {
        const joining = joinRoom(code);
        networkState.peer.emit('open', 'guest');
        networkState.hostConn.emit('open');
        await joining;
        return networkState.hostConn;
      }
      const old = await connect('TEST');
      const current = await connect('TEST');
      const received = [];
      networkCallbacks.onSyncState = (_, seq) => received.push(seq);
      const packet = { type: 'FULL_STATE_SYNC', gameState: {}, stateSeq: 1 };
      old.emit('data', packet);
      old.emit('close');
      assert.equal(networkState.hostConn, current);
      for (const stateSeq of [undefined, -1, 0, 1.5, 1]) current.emit('data', { ...packet, stateSeq });
      assert.deepEqual(received, [1]);
      await connect('NEXT');
      assert.match(tokens[0], /^[a-f0-9]{32}$/);
      assert.equal(tokens[0], tokens[1]);
      assert.notEqual(tokens[0], tokens[2]);
    });
    it('preserves festivalBoost and player states during broadcast and guest sync', () => {
      networkState.isHost = true;
      let broadcastedPayload = null;
      networkState.connections.set('guest-conn', {
        open: true,
        send: (msg) => { broadcastedPayload = msg; }
      });

      // Property 1 has festivalBoost = true
      gameState.properties[1].festivalBoost = true;
      gameState.doublesCount = 1;
      gameState.turnTimeLeft = 14;
      broadcastFullGameState();

      assert.notEqual(broadcastedPayload, null);
      assert.equal(broadcastedPayload.type, 'FULL_STATE_SYNC');
      assert.equal(broadcastedPayload.gameState.properties['1'].festivalBoost, true);
      assert.equal(broadcastedPayload.gameState.properties['1'].festival, true);
      assert.equal(broadcastedPayload.gameState.doublesCount, 1);
      assert.equal(broadcastedPayload.gameState.turnTimeLeft, 14);

      // Now test Guest receiving this FULL_STATE_SYNC
      networkState.isHost = false;
      networkState.localPlayerIdx = 1;

      // Guest starts with festivalBoost = false and different cash/phase
      const guestGameState = {
        currentPlayerIdx: 0,
        phase: 'DICE_ROLLING',
        festivalPot: 0,
        players: [
          { id: 0, name: 'HOST', cash: 1000000, position: 0, bankrupt: false, inIsland: false, islandTurns: 0, isAI: false },
          { id: 1, name: 'GUEST', cash: 1000000, position: 0, bankrupt: false, inIsland: false, islandTurns: 0, isAI: false }
        ],
        properties: {
          1: { owner: 0, level: 2, festivalBoost: false },
          2: { owner: null, level: 0, festivalBoost: false }
        }
      };

      let syncedState = null;
      registerNetworkCallbacks({
        onSyncState: (incoming) => {
          syncedState = incoming;
          // Mimic engine.js onSyncState behavior
          if (incoming.phase && guestGameState.phase !== 'SETUP' && guestGameState.phase !== 'VICTORY') {
            guestGameState.phase = incoming.phase;
          }
          if (incoming.properties) {
            Object.keys(incoming.properties).forEach(id => {
              const src = incoming.properties[id];
              guestGameState.properties[id].festivalBoost = Boolean(src.festivalBoost || src.festival);
            });
          }
          if (incoming.players) {
            incoming.players.forEach((srcP, idx) => {
              if (guestGameState.players[idx]) {
                guestGameState.players[idx].cash = srcP.cash;
              }
            });
          }
        }
      });

      handleGuestReceivedMessage(broadcastedPayload);

      assert.notEqual(syncedState, null);
      assert.equal(guestGameState.properties['1'].festivalBoost, true);
      assert.equal(guestGameState.phase, 'TURN_START');
      assert.equal(guestGameState.players[0].cash, 2000000);
    });
  });

  describe('RETURN_TO_LOBBY remote guard', () => {
    it('calls terminateMatchAndReturnToLobby with remote=true without echoing ACTION_GUEST_LOBBY', () => {
      networkState.isHost = false;
      networkState.localPlayerIdx = 1;

      let guestLobbyEchoed = false;
      networkState.hostConn = {
        open: true,
        send: (msg) => {
          if (msg.type === 'ACTION_GUEST_LOBBY') guestLobbyEchoed = true;
        }
      };

      let terminateArgs = [];
      globalThis.window.terminateMatchAndReturnToLobby = (isRemote) => {
        terminateArgs.push(isRemote);
      };

      handleGuestReceivedMessage({
        type: 'RETURN_TO_LOBBY',
        lobbyPlayerCount: 4,
        matchSettings,
        setupPlayers
      });

      assert.equal(terminateArgs.length, 1);
      assert.equal(terminateArgs[0], true, 'Expected isRemote=true to prevent echo loop');
      assert.equal(guestLobbyEchoed, false, 'Guest should NOT echo ACTION_GUEST_LOBBY back to Host');
    });
  });

  describe('World Tour & Chance Multiplayer Relay (/bug-hunter)', () => {
    beforeEach(() => {
      Object.assign(setupPlayers[1], { peerId: 'guest-1', isAI: false, isOnlinePeer: true });
      gameState.players[1].isAI = false;
      gameState.currentPlayerIdx = 1;
    });
    it('relays ACTION_WORLD_TOUR from guest to other peers and updates player position on host', () => {
      let relayedMsg = null;
      let executedWorldTour = null;

      const mockGuest1 = {
        peer: 'guest-1',
        open: true,
        send: () => {}
      };
      const mockGuest2 = {
        peer: 'guest-2',
        open: true,
        send: (msg) => { relayedMsg = msg; }
      };

      networkState.connections.set('guest-1', mockGuest1);
      networkState.connections.set('guest-2', mockGuest2);

      // Player 1 (guest) is on World Tour (Tile 24)
      gameState.players[1].position = 24;

      registerNetworkCallbacks({
        onWorldTour: (playerIdx, destTileId) => {
          executedWorldTour = { playerIdx, destTileId };
          gameState.players[playerIdx].position = destTileId;
        }
      });

      // Guest 1 sends ACTION_WORLD_TOUR flying to Mumbai (Tile 3)
      handleHostReceivedMessage(mockGuest1, {
        type: 'ACTION_WORLD_TOUR',
        senderIdx: 1,
        playerIdx: 1,
        destTileId: 3
      });

      // 1. Must be relayed to Guest 2
      assert.notEqual(relayedMsg, null, 'Host must relay ACTION_WORLD_TOUR to other connected peers');
      assert.equal(relayedMsg.type, 'ACTION_WORLD_TOUR');
      assert.equal(relayedMsg.destTileId, 3);

      // 2. Must be executed locally on Host
      assert.deepEqual(executedWorldTour, { playerIdx: 1, destTileId: 3 });
      assert.equal(gameState.players[1].position, 3, 'Host must update player position to destination tile');

      // 3. Full state broadcast from Host must contain destination position (3), not World Tour (24)
      let broadcastSnapshot = null;
      mockGuest1.send = (msg) => {
        if (msg.type === 'FULL_STATE_SYNC') broadcastSnapshot = msg;
      };
      broadcastFullGameState();

      assert.notEqual(broadcastSnapshot, null);
      assert.equal(broadcastSnapshot.gameState.players[1].position, 3, 'Guest position must remain at destination tile, not reset to World Tour');
    });

    it('relays ACTION_RENT_DEBT across peers and invokes onRentDebt on Host and Guest', () => {
      let hostExecutedDebt = null;
      networkCallbacks.onRentDebt = (msg) => {
        hostExecutedDebt = msg;
      };

      const mockGuest1 = { peer: 'guest-1', open: true, send: () => {} };
      let relayedMsg = null;
      const mockGuest2 = {
        peer: 'guest-2',
        open: true,
        send: (msg) => { relayedMsg = msg; }
      };

      networkState.connections.set('guest-1', mockGuest1);
      networkState.connections.set('guest-2', mockGuest2);

      const debtPacket = {
        type: 'ACTION_RENT_DEBT',
        debtorIdx: 1,
        creditorIdx: 0,
        rentOwed: 250000,
        tileId: 5,
        isDoubles: false
      };

      // 1. Host receives ACTION_RENT_DEBT from Guest 1
      handleHostReceivedMessage(mockGuest1, debtPacket);

      // Must be relayed to Guest 2
      assert.notEqual(relayedMsg, null, 'Host must relay ACTION_RENT_DEBT to other connected peers');
      assert.equal(relayedMsg.type, 'ACTION_RENT_DEBT');
      assert.equal(relayedMsg.debtorIdx, 1);
      assert.equal(relayedMsg.rentOwed, 250000);

      // Must execute locally on Host
      assert.notEqual(hostExecutedDebt, null, 'Host must execute onRentDebt');
      assert.equal(hostExecutedDebt.debtorIdx, 1);
      assert.equal(hostExecutedDebt.rentOwed, 250000);

      // 2. Guest receives ACTION_RENT_DEBT
      let guestExecutedDebt = null;
      networkCallbacks.onRentDebt = (msg) => {
        guestExecutedDebt = msg;
      };

      handleGuestReceivedMessage(debtPacket);
      assert.notEqual(guestExecutedDebt, null, 'Guest must execute onRentDebt');
      assert.equal(guestExecutedDebt.debtorIdx, 1);
      assert.equal(guestExecutedDebt.rentOwed, 250000);
    });

    it('keeps Chance spin selection on the host', () => {
      let relayedMsg = null;
      let executedChanceSpin = null;

      const mockGuest1 = { peer: 'guest-1', open: true, send: () => {} };
      const mockGuest2 = { peer: 'guest-2', open: true, send: (msg) => { relayedMsg = msg; } };

      networkState.connections.set('guest-1', mockGuest1);
      networkState.connections.set('guest-2', mockGuest2);

      networkCallbacks.onChanceSpin = (playerIdx, prizeIdx, fullSpins, isDoubles) => {
        executedChanceSpin = { playerIdx, prizeIdx, fullSpins, isDoubles };
      };

      const spinPacket = {
        type: 'ACTION_CHANCE_SPIN',
        senderIdx: 1,
        playerIdx: 1,
        prizeIdx: 3,
        fullSpins: 6,
        isDoubles: false
      };

      handleHostReceivedMessage(mockGuest1, spinPacket);

      assert.equal(relayedMsg, null);
      assert.equal(executedChanceSpin, null);
    });

    it('keeps Chance prize settlement on the host', () => {
      let relayedMsg = null;
      let executedChancePrize = null;

      const mockGuest1 = { peer: 'guest-1', open: true, send: () => {} };
      const mockGuest2 = { peer: 'guest-2', open: true, send: (msg) => { relayedMsg = msg; } };

      networkState.connections.set('guest-1', mockGuest1);
      networkState.connections.set('guest-2', mockGuest2);

      const cashPrize = {
        label: '+250K Bonus',
        type: 'cash',
        amount: 250000,
        desc: 'Bonus cash'
      };

      networkCallbacks.onChancePrize = (playerIdx, prize, isDoubles) => {
        executedChancePrize = { playerIdx, prize, isDoubles };
      };

      const prizePacket = {
        type: 'ACTION_CHANCE_PRIZE',
        senderIdx: 1,
        playerIdx: 1,
        prize: cashPrize,
        isDoubles: false
      };

      handleHostReceivedMessage(mockGuest1, prizePacket);

      assert.equal(relayedMsg, null);
      assert.equal(executedChancePrize, null);
    });
  });
});
