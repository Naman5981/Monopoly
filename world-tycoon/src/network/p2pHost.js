/**
 * network/p2pHost.js
 * Room hosting, connection acceptance, host message routing, and state broadcasting.
 */

import { gameState, setupPlayers, matchSettings, lobbyPlayerCount, setLobbyPlayerCount, setLocalPlayerIdx, getSavedPlayerName, matchSeconds } from '../game/state.js';
import { logEvent, renderCornerHUDs } from '../ui/hud.js';
import { playSFX } from '../game/audio.js';
import { quoteCityPrice } from '../game/economyBoost.js';
import { isTeammate } from '../game/rules.js';
import { BOARD_TILES, PLAYER_THEMES } from '../game/data.js';
import { networkState, networkCallbacks, generateRoomCode, formatPeerRoomId, ICE_SERVERS, startHostHeartbeat } from './p2pState.js';
import { updateMultiplayerUI } from './p2pUI.js';
import { executeIncomingNetworkAction } from './p2pActions.js';
import { isValidPacket, sanitizeProfileUpdate, createSafeLobbyStatePacket } from './protocol.js';
import { CANDY_PALETTE, ensureBotsHaveUniqueColors } from '../ui/setup/playerCustomization.js';

let fullStateSeq = 0;
const hostSeatsKey = 'wt_host_reconnect_seats';
const reconnectTokens = new WeakMap();

function saveHostSeats() {
  try {
    const tokens = setupPlayers.map(seat => reconnectTokens.get(seat));
    sessionStorage.setItem(hostSeatsKey, JSON.stringify({ room: networkState.roomCode, tokens }));
  } catch {
    console.warn('[P2P] Host seat recovery unavailable after refresh.');
  }
}

function initializeHostSeats(resuming) {
  for (const seat of setupPlayers) reconnectTokens.delete(seat);
  if (!resuming) return saveHostSeats();
  try {
    const saved = JSON.parse(sessionStorage.getItem(hostSeatsKey));
    if (saved?.room !== networkState.roomCode || !Array.isArray(saved.tokens)) return;
    setupPlayers.forEach((seat, index) => {
      const token = saved.tokens[index];
      if (index > 0 && typeof token === 'string' && token.length >= 4 && token.length <= 64) {
        reconnectTokens.set(seat, token);
      }
    });
  } catch {
    console.warn('[P2P] Could not restore host seats.');
  }
}
let guestLivenessTimer = null;

export function resetHostStateSeq() {
  fullStateSeq = 0;
}

export function stopGuestLivenessMonitor() {
  if (guestLivenessTimer) {
    clearInterval(guestLivenessTimer);
    guestLivenessTimer = null;
  }
}

function validateBoostTransaction(msg) {
  const player = gameState.players[msg.playerIdx];
  const tile = BOARD_TILES[msg.tileId];
  const property = gameState.properties[msg.tileId];
  if (!player || player.bankrupt || !tile || !property || player.position !== tile.id || msg.turnNumber !== gameState.turnNumber) return false;

  if (msg.type === 'ACTION_BUY_CITY') {
    const { price } = quoteCityPrice(tile);
    return property.owner === null && msg.quotedPrice === price && player.cash >= price;
  }

  const count = msg.count;
  if (tile.type !== 'city' || ![1, 2].includes(count) || msg.previousLevel !== property.level) return false;
  const { price } = quoteCityPrice(tile, count);
  return property.owner !== null && (property.owner === msg.playerIdx || isTeammate(msg.playerIdx, property.owner)) &&
    property.level + count <= 4 && (gameState.upgradesThisVisit || 0) + count <= 2 &&
    msg.quotedPrice === price && player.cash >= price;
}

export function isSlotPeerConnected(playerIdx) {
  if (!networkState.isMultiplayer) return true;
  if (playerIdx === networkState.localPlayerIdx) return true;
  const p = gameState.players?.[playerIdx];
  if (p?.isAI) return true;

  const targetPeerId = p?.peerId || setupPlayers[playerIdx]?.peerId;
  for (const conn of networkState.connections.values()) {
    if (conn._assignedSlot === playerIdx || (targetPeerId && conn.peer === targetPeerId)) {
      const iceState = conn.peerConnection?.iceConnectionState;
      if (conn.open !== false && iceState !== 'failed' && iceState !== 'closed') {
        return true;
      }
    }
  }
  return false;
}

export function forceConvertDisconnectedSlotToAI(targetIdx) {
  if (targetIdx === null || targetIdx === undefined || targetIdx < 0) return false;
  const gp = gameState.players?.[targetIdx];
  if (!gp) return false;

  const wasAlreadyAI = Boolean(gp.isAI) && gp.isOnlinePeer === false;
  gp.isAI = true;
  gp.isOnlinePeer = false;
  gp.peerId = null;

  if (setupPlayers[targetIdx]) {
    setupPlayers[targetIdx].isAI = true;
    setupPlayers[targetIdx].isOnlinePeer = false;
    setupPlayers[targetIdx].peerId = null;
  }
  if (matchSettings.customPlayers?.[targetIdx]) {
    matchSettings.customPlayers[targetIdx].isAI = true;
    matchSettings.customPlayers[targetIdx].isOnlinePeer = false;
  }

  if (networkCallbacks.onPlayerConvertedToAI) {
    networkCallbacks.onPlayerConvertedToAI(targetIdx);
  }

  if (!wasAlreadyAI) {
    broadcastToAll({
      type: 'PLAYER_DISCONNECTED',
      playerIdx: targetIdx,
      setupPlayers,
      lobbyPlayerCount
    });
    broadcastFullGameState();
    logEvent(`⚠️ <strong>${gp.name || 'A player'}</strong> disconnected. Converted to AI bot.`);
    updateMultiplayerUI();
    if (networkCallbacks.onLobbyUpdate) networkCallbacks.onLobbyUpdate();
  }
  return true;
}

function startGuestLivenessMonitor() {
  stopGuestLivenessMonitor();
  guestLivenessTimer = setInterval(() => {
    if (!networkState.isHost || !networkState.peer || networkState.peer.destroyed) {
      stopGuestLivenessMonitor();
      return;
    }
    const now = Date.now();
    for (const conn of Array.from(networkState.connections.values())) {
      const iceState = conn.peerConnection?.iceConnectionState;
      const lastSeen = conn._lastPongAt || now;
      const isDead = conn.open === false || iceState === 'failed' || iceState === 'closed' || (now - lastSeen > 7500);
      if (isDead) {
        try { conn.close?.(); } catch (_) {}
        handleGuestDisconnect(conn);
      } else {
        try {
          conn.send({ type: 'HEARTBEAT_PING', ts: now });
        } catch (_) {
          handleGuestDisconnect(conn);
        }
      }
    }
  }, 2500);
}

export function hostRoom(customCode = null) {
  return new Promise((resolve, reject) => {
    if (typeof Peer === 'undefined') {
      reject(new Error('PeerJS library is not loaded. Please check your internet connection.'));
      return;
    }

    if (networkState.peer) {
      try { networkState.peer.destroy(); } catch (_) {}
    }

    const code = customCode ? customCode.toUpperCase().trim() : generateRoomCode();
    const peerId = formatPeerRoomId(code);

    networkState.status = 'connecting';
    networkState.statusText = 'Creating room...';
    networkState.roomCode = code;
    networkState.isHost = true;
    networkState.isMultiplayer = true;
    networkState.localPlayerIdx = 0;
    setLocalPlayerIdx(0);
    networkState.connections.clear();
    initializeHostSeats(Boolean(customCode && gameState.gameStarted));
    fullStateSeq = 0;

    const peer = new Peer(peerId, {
      debug: 1,
      config: {
        iceServers: ICE_SERVERS,
        sdpSemantics: 'unified-plan'
      }
    });

    networkState.peer = peer;

    peer.on('open', (id) => {
      networkState.peerId = id;
      networkState.status = 'hosting';
      networkState.statusText = `Hosting Room: ${code}`;
      const hostSavedName = getSavedPlayerName();
      setupPlayers[0].name = hostSavedName;
      if (matchSettings.customPlayers[0]) matchSettings.customPlayers[0].name = hostSavedName;
      if (PLAYER_THEMES[0]) PLAYER_THEMES[0].name = hostSavedName;
      setupPlayers[0].isAI = false;
      setupPlayers[0].isOnlinePeer = false;
      setupPlayers[0].peerId = id;

      startHostHeartbeat();
      startGuestLivenessMonitor();
      updateMultiplayerUI();
      logEvent(`👑 Room <strong>${code}</strong> created! Share this code with friends.`);
      resolve(code);
    });

    peer.on('disconnected', () => {
      console.warn(`[P2P Host] Signaling connection disconnected for room ${code}. Reconnecting...`);
      if (networkState.isHost && networkState.peer && !networkState.peer.destroyed) {
        try {
          networkState.peer.reconnect();
        } catch (err) {
          console.warn('[P2P Host] Reconnect error:', err);
        }
      }
    });

    peer.on('connection', (conn) => {
      initHostPeerConnection(conn);
    });

    peer.on('error', (err) => {
      console.warn('[P2P Host Error]', err);
      if (err.type === 'unavailable-id' && !customCode) {
        console.warn(`[P2P Host] Room code ${code} was already occupied. Retrying with a new code...`);
        hostRoom(null).then(resolve).catch(reject);
        return;
      }
      networkState.status = 'error';
      networkState.statusText = err.type === 'unavailable-id'
        ? `Room code ${code} is currently in use. Please try again.`
        : 'Room creation failed.';
      updateMultiplayerUI();
      reject(err);
    });
  });
}

function handleGuestDisconnect(conn) {
  if (!conn || conn._disconnectHandled || networkState.connections.get(conn.peer) !== conn) return;
  conn._disconnectHandled = true;

  networkState.connections.delete(conn.peer);
  networkState.connectedPeersCount = networkState.connections.size;

  if (conn._assignedSlot !== undefined && setupPlayers[conn._assignedSlot]?.peerId !== conn.peer) return;

  // If game has already started, convert the disconnected player to an autonomous AI bot!
  if (gameState.gameStarted) {
    let targetIdx = (typeof conn._assignedSlot === 'number' && conn._assignedSlot >= 0)
      ? conn._assignedSlot
      : null;
    if (targetIdx === null) {
      const idx = gameState.players.findIndex(p => p.peerId === conn.peer || (setupPlayers[p.id] && setupPlayers[p.id].peerId === conn.peer));
      targetIdx = idx !== -1 ? idx : null;
    }
    if (targetIdx === null) {
      const spIdx = setupPlayers.findIndex(p => p.peerId === conn.peer);
      targetIdx = spIdx !== -1 ? spIdx : null;
    }

    if (targetIdx !== null && gameState.players[targetIdx]) {
      forceConvertDisconnectedSlotToAI(targetIdx);
    } else {
      logEvent('⚠️ <strong>A player</strong> disconnected.');
      updateMultiplayerUI();
      if (networkCallbacks.onLobbyUpdate) networkCallbacks.onLobbyUpdate();
    }
    return;
  }

  // If still in lobby, convert slot to AI
  const leavingIdx = (typeof conn._assignedSlot === 'number' && conn._assignedSlot >= 0)
    ? conn._assignedSlot
    : setupPlayers.findIndex(p => p.peerId === conn.peer);
  if (leavingIdx !== -1 && setupPlayers[leavingIdx]) {
    reconnectTokens.delete(setupPlayers[leavingIdx]);
    saveHostSeats();
    setupPlayers[leavingIdx].isAI = true;
    setupPlayers[leavingIdx].isOnlinePeer = false;
    setupPlayers[leavingIdx].peerId = null;
    const baseName = (setupPlayers[leavingIdx].name || `PLAYER ${leavingIdx + 1}`).replace(/\s*\(AI\)$/i, '');
    setupPlayers[leavingIdx].name = `${baseName} (AI)`;
    if (matchSettings.customPlayers[leavingIdx]) {
      matchSettings.customPlayers[leavingIdx].isAI = true;
      matchSettings.customPlayers[leavingIdx].isOnlinePeer = false;
      matchSettings.customPlayers[leavingIdx].name = setupPlayers[leavingIdx].name;
    }
    if (PLAYER_THEMES[leavingIdx]) {
      PLAYER_THEMES[leavingIdx].isAI = true;
      PLAYER_THEMES[leavingIdx].name = setupPlayers[leavingIdx].name;
    }
    broadcastToAll({
      type: 'PLAYER_DISCONNECTED',
      playerIdx: leavingIdx,
      setupPlayers,
      lobbyPlayerCount
    });
    logEvent(`⚠️ <strong>${setupPlayers[leavingIdx].name}</strong> disconnected.`);
  }

  updateMultiplayerUI();
  if (networkCallbacks.onLobbyUpdate) networkCallbacks.onLobbyUpdate();
}

export function initHostPeerConnection(conn) {
  const registerGuest = () => {
    conn._disconnectHandled = false;
    conn._lastPongAt = Date.now();
    networkState.connections.set(conn.peer, conn);
    networkState.connectedPeersCount = networkState.connections.size;
    updateMultiplayerUI();
    try {
      const pc = conn.peerConnection;
      if (pc && typeof pc.addEventListener === 'function') {
        pc.addEventListener('iceconnectionstatechange', () => {
          if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'closed') {
            handleGuestDisconnect(conn);
          }
        });
      }
    } catch (_) {}
  };

  if (conn.open) {
    registerGuest();
  } else {
    conn.on('open', registerGuest);
  }

  conn.on('data', (data) => {
    if (!networkState.isHost || networkState.connections.get(conn.peer) !== conn) return;
    conn._lastPongAt = Date.now();
    if (data && data.type === 'HEARTBEAT_PONG') {
      return;
    }
    handleHostReceivedMessage(conn, data);
  });

  conn.on('close', () => handleGuestDisconnect(conn));
  conn.on('error', () => handleGuestDisconnect(conn));
}

const TURN_GATED_ACTIONS = new Set([
  'ACTION_ROLL',
  'ACTION_DOUBLES_ROLL',
  'ACTION_BUY_CITY',
  'ACTION_PASS_BUY_CITY',
  'ACTION_BUYOUT_CITY',
  'ACTION_PASS_BUYOUT',
  'ACTION_UPGRADE_CITY',
  'ACTION_END_UPGRADE',
  'ACTION_WORLD_TOUR',
  'ACTION_CHANCE_SPIN',
  'ACTION_CHANCE_PRIZE',
  'ACTION_FESTIVAL_BOOST',
  'ACTION_END_TURN'
]);

/**
 * Verifies that the sending connection owns the claimed player slot and is authorized for the action.
 * @param {object} conn
 * @param {object} msg
 * @returns {boolean}
 */
export function isAuthorizedSender(conn, msg) {
  if (!conn?.peer || !msg) return false;
  const ownerIdx = setupPlayers.findIndex(p => p.peerId === conn.peer);
  if (ownerIdx <= 0) return false;

  if (typeof msg.senderIdx === 'number' && msg.senderIdx !== ownerIdx) {
    return false;
  }

  if (TURN_GATED_ACTIONS.has(msg.type)) {
    if (typeof msg.playerIdx === 'number' && msg.playerIdx !== ownerIdx) return false;
    if (gameState.gameStarted && gameState.currentPlayerIdx !== ownerIdx) return false;
    return true;
  }

  switch (msg.type) {
    case 'ACTION_PAY_BAIL':
    case 'ACTION_PAY_RENT':
    case 'ACTION_SELL_CITY_FOR_RENT':
    case 'ACTION_DOWNGRADE_CITY':
    case 'ACTION_AUCTION_PASS':
    case 'ACTION_GUEST_TEAM_SELECT':
      return typeof msg.playerIdx !== 'number' || msg.playerIdx === ownerIdx;
    case 'ACTION_AUCTION_BID':
      return msg.bidderIdx === ownerIdx;
    case 'ACTION_SETTLE_RENT':
      return msg.debtorIdx === ownerIdx;
    case 'ACTION_BANKRUPTCY':
      return msg.bankruptIdx === ownerIdx;
    default:
      return true;
  }
}

export function handleHostReceivedMessage(conn, msg) {
  if (!isValidPacket(msg)) {
    console.warn('[P2P Protocol] Host received invalid packet:', msg);
    return;
  }

  switch (msg.type) {
    case 'CLIENT_UPDATE_PROFILE': {
      if (!isAuthorizedSender(conn, msg)) return;
      const idx = setupPlayers.findIndex(p => p.peerId === conn.peer);
      if (msg.playerIdx !== undefined && msg.playerIdx !== idx) return;
      if (typeof idx === 'number' && idx >= 0 && idx < 8 && setupPlayers[idx]) {
        if (idx >= lobbyPlayerCount) {
          setLobbyPlayerCount(idx + 1);
        }
        const clean = sanitizeProfileUpdate(msg);
        if (clean.name) {
          setupPlayers[idx].name = clean.name;
          if (matchSettings.customPlayers[idx]) matchSettings.customPlayers[idx].name = clean.name;
          if (PLAYER_THEMES[idx]) PLAYER_THEMES[idx].name = clean.name;
          if (gameState && gameState.players && gameState.players[idx]) {
            gameState.players[idx].name = clean.name;
          }
        }
        if (clean.colorHex) {
          setupPlayers[idx].colorHex = clean.colorHex;
          if (clean.charColor) setupPlayers[idx].charColor = clean.charColor;
          if (matchSettings.customPlayers[idx]) {
            matchSettings.customPlayers[idx].colorHex = clean.colorHex;
            if (clean.charColor) matchSettings.customPlayers[idx].charColor = clean.charColor;
          }
          if (PLAYER_THEMES[idx]) {
            PLAYER_THEMES[idx].colorHex = clean.colorHex;
            if (clean.charColor) PLAYER_THEMES[idx].charColor = clean.charColor;
          }
          ensureBotsHaveUniqueColors();
        }
        if (typeof clean.hatStyle === 'number') {
          setupPlayers[idx].hatStyle = clean.hatStyle;
          if (clean.hatColor) setupPlayers[idx].hatColor = clean.hatColor;
          if (matchSettings.customPlayers[idx]) {
            matchSettings.customPlayers[idx].hatStyle = clean.hatStyle;
            if (clean.hatColor) matchSettings.customPlayers[idx].hatColor = clean.hatColor;
          }
          if (PLAYER_THEMES[idx]) {
            PLAYER_THEMES[idx].hatColor = clean.hatColor;
          }
        }
        if (clean.pedestal) {
          setupPlayers[idx].pedestal = clean.pedestal;
          if (matchSettings.customPlayers[idx]) matchSettings.customPlayers[idx].pedestal = clean.pedestal;
        }
        if (clean.buildingSkin) {
          setupPlayers[idx].buildingSkin = clean.buildingSkin;
          if (matchSettings.customPlayers[idx]) matchSettings.customPlayers[idx].buildingSkin = clean.buildingSkin;
        }
        if (clean.diceTrail) {
          setupPlayers[idx].diceTrail = clean.diceTrail;
          if (matchSettings.customPlayers[idx]) matchSettings.customPlayers[idx].diceTrail = clean.diceTrail;
        }
        broadcastLobbySettings();
        if (networkCallbacks.onLobbyUpdate) networkCallbacks.onLobbyUpdate();
        if (gameState && gameState.gameStarted) {
          renderCornerHUDs();
          broadcastFullGameState();
        }
      }
      break;
    }

    case 'GUEST_JOIN': {
      // A retry on the same peer must not consume a second slot.
      const incomingToken = typeof msg.reconnectToken === 'string' && msg.reconnectToken.length >= 4
        ? msg.reconnectToken.slice(0, 64)
        : null;
      let slotIdx = setupPlayers.findIndex((p, idx) => idx > 0 && p.peerId && p.peerId === conn.peer);
      if (slotIdx === -1 && incomingToken) {
        slotIdx = setupPlayers.findIndex((p, idx) => idx > 0 && reconnectTokens.get(p) === incomingToken);
      }

      // Otherwise find an available AI slot (slots 1 to 7)
      if (slotIdx === -1) {
        slotIdx = setupPlayers.findIndex((p, idx) => idx > 0 && p.isAI && !p.isOnlinePeer &&
          (!gameState.gameStarted || (gameState.players[idx] && !reconnectTokens.has(p))));
      }
      if (slotIdx === -1 && lobbyPlayerCount < 8 && setupPlayers[lobbyPlayerCount] &&
          !setupPlayers[lobbyPlayerCount].isOnlinePeer && !gameState.gameStarted) {
        slotIdx = lobbyPlayerCount;
      }

      if (slotIdx !== -1) {
        const seat = setupPlayers[slotIdx];
        const previous = networkState.connections.get(seat.peerId);
        if (previous && previous !== conn) {
          networkState.connections.delete(previous.peer);
          networkState.connectedPeersCount = networkState.connections.size;
          previous.close?.();
        }
        if (!seat.peerId && !gameState.gameStarted) reconnectTokens.delete(seat);
        if (incomingToken && !reconnectTokens.has(seat)) reconnectTokens.set(seat, incomingToken);
        saveHostSeats();
        conn._assignedSlot = slotIdx;
        conn._lastPongAt = Date.now();
        if (slotIdx >= lobbyPlayerCount) {
          setLobbyPlayerCount(slotIdx + 1);
        }
        setupPlayers[slotIdx].isAI = false;
        setupPlayers[slotIdx].isOnlinePeer = true;
        setupPlayers[slotIdx].peerId = conn.peer;
        const incomingName = (msg.name || '').trim().toUpperCase().slice(0, 14);
        const guestName = (incomingName && incomingName !== 'YOU') ? incomingName : `PLAYER ${slotIdx + 1}`;
        setupPlayers[slotIdx].name = guestName;
        
        // Preserve guest's pre-selected appearance from their side
        const guestHatStyle = msg.hatStyle !== undefined ? msg.hatStyle : (msg.archetype !== undefined ? msg.archetype : 0);
        setupPlayers[slotIdx].hatStyle = guestHatStyle;
        setupPlayers[slotIdx].archetype = guestHatStyle;
        if (msg.hatColor) setupPlayers[slotIdx].hatColor = msg.hatColor;
        if (msg.pedestal) setupPlayers[slotIdx].pedestal = msg.pedestal;

        const isTeam = Boolean(matchSettings.teamMode);
        const slotTeamId = typeof setupPlayers[slotIdx].teamId === 'number'
          ? setupPlayers[slotIdx].teamId
          : (typeof matchSettings.customPlayers[slotIdx]?.teamId === 'number'
            ? matchSettings.customPlayers[slotIdx].teamId
            : (slotIdx % 2));

        let guestColorHex = msg.colorHex || (typeof msg.charColor === 'string' ? msg.charColor : null);
        let guestCharColor = typeof msg.charColor === 'number' ? msg.charColor : null;
        if (isTeam) {
          guestColorHex = slotTeamId === 0 ? '#ef4444' : '#3b82f6';
          guestCharColor = slotTeamId === 0 ? 0xef4444 : 0x3b82f6;
        } else {
          if (guestColorHex && !guestCharColor) {
            guestCharColor = parseInt(guestColorHex.replace('#', ''), 16);
          }
          if (!guestColorHex && guestCharColor) {
            guestCharColor = guestCharColor;
            guestColorHex = `#${guestCharColor.toString(16).padStart(6, '0')}`;
          }
          if (!guestColorHex) {
            guestColorHex = '#3b82f6';
            guestCharColor = 0x3b82f6;
          }

          // Avoid color conflicts with already taken slots (e.g. host slot 0)
          const usedColors = setupPlayers
            .slice(0, slotIdx)
            .map(p => (p.colorHex || '').toLowerCase());
          if (usedColors.includes(guestColorHex.toLowerCase())) {
            const free = CANDY_PALETTE.find(c => !usedColors.includes(c.hex.toLowerCase()));
            if (free) {
              guestColorHex = free.hex;
              guestCharColor = free.charColor;
            }
          }
        }

        setupPlayers[slotIdx].teamId = slotTeamId;
        setupPlayers[slotIdx].colorHex = guestColorHex;
        setupPlayers[slotIdx].charColor = guestCharColor;

        // Also sync matchSettings.customPlayers and PLAYER_THEMES
        if (matchSettings.customPlayers[slotIdx]) {
          matchSettings.customPlayers[slotIdx].isAI = false;
          matchSettings.customPlayers[slotIdx].isOnlinePeer = true;
          matchSettings.customPlayers[slotIdx].name = setupPlayers[slotIdx].name;
          matchSettings.customPlayers[slotIdx].hatStyle = guestHatStyle;
          if (msg.hatColor) matchSettings.customPlayers[slotIdx].hatColor = msg.hatColor;
          matchSettings.customPlayers[slotIdx].teamId = slotTeamId;
          matchSettings.customPlayers[slotIdx].colorHex = guestColorHex;
          matchSettings.customPlayers[slotIdx].charColor = guestCharColor;
          if (msg.pedestal) matchSettings.customPlayers[slotIdx].pedestal = msg.pedestal;
        }
        if (PLAYER_THEMES[slotIdx]) {
          PLAYER_THEMES[slotIdx].name = setupPlayers[slotIdx].name;
          PLAYER_THEMES[slotIdx].isAI = false;
          if (msg.hatColor) PLAYER_THEMES[slotIdx].hatColor = msg.hatColor;
          PLAYER_THEMES[slotIdx].teamId = slotTeamId;
          PLAYER_THEMES[slotIdx].colorHex = guestColorHex;
          PLAYER_THEMES[slotIdx].charColor = guestCharColor;
          PLAYER_THEMES[slotIdx].color = guestCharColor;
        }

        // Reassign any remaining bots with conflicting colors to random unused colors
        ensureBotsHaveUniqueColors();

        const isMatchActive = Boolean(gameState && gameState.gameStarted);
        if (isMatchActive && gameState.players && gameState.players[slotIdx]) {
          gameState.players[slotIdx].isAI = false;
          gameState.players[slotIdx].peerId = conn.peer;
          gameState.players[slotIdx].isOnlinePeer = true;
          gameState.players[slotIdx].name = setupPlayers[slotIdx].name;
          gameState.players[slotIdx].teamId = slotTeamId;
          if (isTeam) {
            gameState.players[slotIdx].colorHex = guestColorHex;
            gameState.players[slotIdx].charColor = guestCharColor;
          }
        }

        conn.send({
          type: 'JOIN_ACCEPTED',
          assignedSlot: slotIdx,
          roomCode: networkState.roomCode,
          matchSettings,
          setupPlayers,
          lobbyPlayerCount,
          gameStarted: isMatchActive
        });

        if (isMatchActive) {
          setTimeout(() => {
            broadcastFullGameState();
            renderCornerHUDs();
          }, 80);
        }

        broadcastToAll({
          type: 'LOBBY_STATE',
          matchSettings,
          setupPlayers,
          lobbyPlayerCount
        });

        playSFX('hop');
        logEvent(`👋 <strong>${setupPlayers[slotIdx].name}</strong> joined the room!`);
        if (networkCallbacks.onLobbyUpdate) networkCallbacks.onLobbyUpdate();
      } else {
        conn.send({
          type: 'JOIN_REJECTED',
          reason: 'Room is already full (maximum players reached).'
        });
      }
      break;
    }

    case 'ACTION_END_TURN':
      // The host advances after the shared end-of-turn pause.
      break;
    case 'ACTION_CHANCE_PRIZE':
    case 'ACTION_CHANCE_SPIN':
      // The host schedules Chance draws for every player.
      break;
    case 'ACTION_ROLL':
    case 'ACTION_DOUBLES_ROLL':
    case 'ACTION_BUY_CITY':
    case 'ACTION_PASS_BUY_CITY':
    case 'ACTION_BUYOUT_CITY':
    case 'ACTION_PASS_BUYOUT':
    case 'ACTION_UPGRADE_CITY':
    case 'ACTION_DOWNGRADE_CITY':
    case 'ACTION_END_UPGRADE':
    case 'ACTION_PAY_BAIL':
    case 'ACTION_PAY_RENT':
    case 'ACTION_RENT_DEBT':
    case 'ACTION_SELL_CITY_FOR_RENT':
    case 'ACTION_SETTLE_RENT':
    case 'ACTION_BANKRUPTCY':
    case 'ACTION_FESTIVAL_BOOST':
    case 'ACTION_AUCTION_START':
    case 'ACTION_AUCTION_BID':
    case 'ACTION_AUCTION_PASS':
    case 'ACTION_AUCTION_CONCLUDE':
    case 'ACTION_WORLD_TOUR':
    case 'ACTION_MONOPOLY':
    case 'ACTION_MONOPOLY_THREAT':
    case 'ACTION_SYNC_BOARD_EDITION':
    case 'ACTION_REACTION':
    case 'ACTION_CHAT_EMOTE':
    case 'ACTION_HUD_EMOJI':
    case 'ACTION_REQUEST_PLAY_AGAIN':
    case 'ACTION_TEAM_BAILOUT':
    case 'ACTION_GUEST_LOBBY': {
      if (!isAuthorizedSender(conn, msg)) {
        console.warn(`[P2P Authority] Rejected unauthorized/out-of-turn action ${msg.type} from ${conn.peer}`);
        break;
      }
      if (gameState.economyBoost && ['ACTION_BUY_CITY', 'ACTION_UPGRADE_CITY'].includes(msg.type) && !validateBoostTransaction(msg)) {
        broadcastFullGameState();
        break;
      }
      networkState.connections.forEach((c) => {
        if (c.peer !== conn.peer && c.open) {
          try { c.send(msg); } catch (e) { console.warn('[P2P Relay Error]', e); }
        }
      });
      executeIncomingNetworkAction(msg);
      break;
    }
    case 'ACTION_GUEST_TEAM_SELECT': {
      if (!isAuthorizedSender(conn, msg)) {
        console.warn(`[P2P Authority] Rejected unauthorized team select from ${conn.peer}`);
        break;
      }
      if (typeof msg.playerIdx === 'number' && typeof msg.teamId === 'number') {
        const teamHex = msg.teamId === 0 ? '#ef4444' : '#3b82f6';
        const teamChar = msg.teamId === 0 ? 0xef4444 : 0x3b82f6;
        if (setupPlayers[msg.playerIdx]) {
          setupPlayers[msg.playerIdx].teamId = msg.teamId;
          setupPlayers[msg.playerIdx].colorHex = teamHex;
          setupPlayers[msg.playerIdx].charColor = teamChar;
        }
        if (matchSettings.customPlayers[msg.playerIdx]) {
          matchSettings.customPlayers[msg.playerIdx].teamId = msg.teamId;
          matchSettings.customPlayers[msg.playerIdx].colorHex = teamHex;
          matchSettings.customPlayers[msg.playerIdx].charColor = teamChar;
        }
        if (PLAYER_THEMES[msg.playerIdx]) {
          PLAYER_THEMES[msg.playerIdx].colorHex = teamHex;
          PLAYER_THEMES[msg.playerIdx].charColor = teamChar;
        }
        if (typeof window !== 'undefined' && typeof window.renderPlayerCards === 'function') {
          window.renderPlayerCards();
        }
        broadcastLobbySettings();
      }
      break;
    }

    default:
      break;
  }
}

export function broadcastToAll(msg) {
  if (!networkState.isHost) return;
  networkState.connections.forEach(conn => {
    if (conn.open) {
      try { conn.send(msg); } catch (e) { console.warn('[P2P Send Error]', e); }
    }
  });
}

export function broadcastLobbySettings() {
  if (!networkState.isHost) return;
  broadcastToAll(createSafeLobbyStatePacket(matchSettings, setupPlayers, lobbyPlayerCount));
}

export function broadcastStartOnlineMatch() {
  if (!networkState.isHost) return;
  fullStateSeq = 0;
  broadcastToAll({
    type: 'START_MATCH',
    matchSettings,
    setupPlayers,
    lobbyPlayerCount
  });
}

export function broadcastReturnToLobby() {
  if (!networkState.isHost) return;
  broadcastToAll({
    type: 'RETURN_TO_LOBBY',
    matchSettings,
    setupPlayers,
    lobbyPlayerCount
  });
}

export function broadcastFullGameState() {
  if (!networkState.isHost) return;
  broadcastToAll({
    type: 'FULL_STATE_SYNC',
    stateSeq: ++fullStateSeq,
    timestamp: Date.now(),
    gameState: {
      currentPlayerIdx: gameState.currentPlayerIdx,
      turnOrder: Array.isArray(gameState.turnOrder) ? [...gameState.turnOrder] : undefined,
      turnNumber: gameState.turnNumber || 1,
      resolvedChanceDrawId: gameState.resolvedChanceDrawId ?? null,
      economyBoost: gameState.economyBoost ? {
        roundsLeft: gameState.phase === 'VICTORY' ? 0 : gameState.economyBoost.roundsLeft,
        started: gameState.economyBoost.startedRound !== null,
        lastGrant: gameState.economyBoost.lastGrant || null
      } : null,
      phase: gameState.phase,
      victoryResult: gameState.phase === 'VICTORY' ? gameState.victoryResult : undefined,
      doublesCount: gameState.doublesCount || 0,
      turnTimeLeft: gameState.turnTimeLeft || 15,
      matchSeconds: typeof matchSeconds === 'number' ? matchSeconds : (gameState.matchSeconds || 0),
      festivalPot: gameState.festivalPot,
      teamMode: Boolean(matchSettings.teamMode),
      auction: (gameState.auction && gameState.auction.active && gameState.auction.tile) ? {
        active: true,
        tileId: gameState.auction.tile.id,
        sellerIdx: gameState.auction.sellerIdx,
        currentBid: gameState.auction.currentBid,
        hasBids: gameState.auction.hasBids,
        highBidderIdx: gameState.auction.highBidderIdx,
        isDoubles: Boolean(gameState.auction.isDoubles),
        increments: gameState.auction.increments,
        secondsLeft: gameState.auction.secondsLeft,
        passedPlayerIndices: Array.from(gameState.auction.passedPlayerIndices || [])
      } : null,
      auctionQueueMeta: gameState.auctionQueueMeta ? {
        sellerIdx: gameState.auctionQueueMeta.sellerIdx,
        isDoubles: Boolean(gameState.auctionQueueMeta.isDoubles),
        totalCount: gameState.auctionQueueMeta.totalCount
      } : null,
      pendingAuctionsCount: gameState.pendingAuctions ? gameState.pendingAuctions.length : 0,
      netWorthHistory: Array.isArray(gameState.netWorthHistory)
        ? gameState.netWorthHistory.map(pt => ({ turn: pt.turn, time: pt.time, values: [...(pt.values || [])] }))
        : [],
      players: gameState.players.map((p, idx) => ({
        id: p.id,
        name: p.name,
        cash: p.cash,
        position: p.position,
        bankrupt: Boolean(p.bankrupt),
        bankruptOrder: p.bankruptOrder ?? null,
        inIsland: Boolean(p.inIsland),
        islandTurns: p.islandTurns || 0,
        isAI: Boolean(p.isAI),
        teamId: typeof p.teamId === 'number' ? p.teamId : (idx % 2),
        colorHex: p.colorHex,
        charColor: p.charColor
      })),
      properties: Object.keys(gameState.properties).reduce((acc, k) => {
        const prop = gameState.properties[k];
        if (prop) {
          acc[k] = {
            owner: prop.owner,
            level: prop.level,
            festival: Boolean(prop.festivalBoost || prop.festival),
            festivalBoost: Boolean(prop.festivalBoost || prop.festival),
            festivalMultiplier: prop.festivalMultiplier || 1,
            takeoverCount: Number(prop.takeoverCount || 0)
          };
        }
        return acc;
      }, {})
    }
  });
}
