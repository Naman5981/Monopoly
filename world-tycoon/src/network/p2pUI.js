/**
 * network/p2pUI.js
 * Multiplayer UI state indicators, badges, invite link copying, and disconnect handlers.
 */

import { gameState, setupPlayers, setLocalPlayerIdx, matchSettings, getSavedPlayerName, getSavedPlayerPawnStyle, setLobbyPlayerCount } from '../game/state.js';
import { PLAYER_THEMES } from '../game/data.js';
import { logEvent } from '../ui/hud.js';
import { playSFX } from '../game/audio.js';
import { networkState, networkCallbacks, stopHostHeartbeat } from './p2pState.js';
import { updateHudState } from '../svelte/stores/hudStore.js';
import { updateModalSlice } from '../svelte/stores/modalStore.js';
import { updateLobbyStore } from '../svelte/stores/lobbyStore.js';

export function leaveMultiplayerRoom() {
  const wasHost = Boolean(networkState.isHost);
  const snapshot = networkState.preJoinLobbySnapshot;
  networkState.preJoinLobbySnapshot = null;

  stopHostHeartbeat();
  if (networkState.hostConn) {
    try { networkState.hostConn.close(); } catch (_) {}
  }
  if (networkState.connections && networkState.connections.size > 0) {
    networkState.connections.forEach(conn => {
      try { conn.close(); } catch (_) {}
    });
  }
  if (networkState.peer) {
    try { networkState.peer.destroy(); } catch (_) {}
  }
  networkState.isMultiplayer = false;
  networkState.isHost = false;
  networkState.localPlayerIdx = 0;
  setLocalPlayerIdx(0);
  networkState.roomCode = '';
  networkState.peer = null;
  networkState.hostConn = null;
  networkState.connections.clear();
  networkState.status = 'offline';
  networkState.statusText = '';

  if (!wasHost) {
    if (snapshot && Array.isArray(snapshot.setupPlayers) && snapshot.setupPlayers.length > 0) {
      setupPlayers.splice(0, setupPlayers.length, ...snapshot.setupPlayers.map(p => ({ ...p })));
      if (typeof snapshot.lobbyPlayerCount === 'number') {
        setLobbyPlayerCount(snapshot.lobbyPlayerCount);
      }
      if (snapshot.playerTheme0 && PLAYER_THEMES[0]) {
        Object.assign(PLAYER_THEMES[0], snapshot.playerTheme0);
      }
    }
    if (setupPlayers[0]) {
      const restoredName = (snapshot && setupPlayers[0].name && setupPlayers[0].name !== 'YOU')
        ? setupPlayers[0].name
        : getSavedPlayerName();
      setupPlayers[0].name = restoredName;
      if (!snapshot) {
        setupPlayers[0].hatStyle = getSavedPlayerPawnStyle();
      }
      setupPlayers[0].isAI = false;
      setupPlayers[0].isOnlinePeer = false;
      setupPlayers[0].peerId = null;
      if (PLAYER_THEMES[0]) {
        PLAYER_THEMES[0].name = restoredName;
      }
    }
  }

  setupPlayers.forEach((p, idx) => {
    if (idx > 0) {
      p.isOnlinePeer = false;
      p.peerId = null;
      p.isAI = true;
    }
  });

  if (typeof window !== 'undefined' && typeof window.selectSetupPlayer === 'function') {
    window.selectSetupPlayer(0);
  }

  const localDisplayName = setupPlayers[0]?.name || getSavedPlayerName();
  updateLobbyStore({
    selectedPlayerIdx: 0,
    activeDisplayName: localDisplayName
  });

  updateHudState({
    isMultiplayer: false,
    roomCode: '',
    isHost: false,
    localPlayerIdx: 0
  });
  updateMultiplayerUI();
  if (networkCallbacks.onLobbyUpdate) networkCallbacks.onLobbyUpdate();
}

export function handleMatchDisconnectReturnToLobby(reason = 'A player disconnected from the match.') {
  gameState.gameStarted = false;
  const fullMsg = `${reason} The current match has been terminated and all participants have been returned to the lobby.`;

  updateModalSlice('disconnectNotice', {
    visible: true,
    message: fullMsg
  });

  playSFX('hop');
  logEvent(`⚠️ Match ended: ${reason}`);
}

export function returnToLobbyFromDisconnect() {
  updateModalSlice('disconnectNotice', { visible: false });

  if (window.openLandingSetupScreen) {
    window.openLandingSetupScreen();
  } else {
    updateModalSlice('inspector', { visible: false });
    updateModalSlice('buyCity', { visible: false });
    updateModalSlice('trade', { visible: false });
    updateModalSlice('monopolyCelebration', { visible: false });
    updateModalSlice('rules', { visible: false });
    updateLobbyStore({ visible: true });
  }
}

function showCopyFeedback(message) {
  playSFX('hop');
  logEvent(message);
  updateLobbyStore({ networkStatus: 'Copied!', networkStatusKind: 'neutral' });
  setTimeout(updateMultiplayerUI, 2000);
}

export function copyRoomInviteLink() {
  const url = `${window.location.origin}${window.location.pathname}?room=${networkState.roomCode}`;
  navigator.clipboard.writeText(url).then(() => {
    showCopyFeedback(`🔗 Room invite link copied to clipboard! (${url})`);
  }).catch(() => {
    showCopyFeedback(`📋 Room code copied: ${networkState.roomCode}`);
  });
}

export function copyRoomCodeOnly() {
  navigator.clipboard.writeText(networkState.roomCode).then(() => {
    showCopyFeedback(`📋 Room code "${networkState.roomCode}" copied to clipboard!`);
  }).catch(() => {
    showCopyFeedback(`📋 Room code: ${networkState.roomCode}`);
  });
}

export function updateMultiplayerUI() {
  if (networkState.isMultiplayer) {
    matchSettings.gameSpeed = 1;
  }

  // Sync multiplayer status to reactive Svelte HUD
  updateHudState({
    isMultiplayer: Boolean(networkState.isMultiplayer),
    roomCode: networkState.roomCode || '',
    isHost: Boolean(networkState.isHost),
    localPlayerIdx: networkState.localPlayerIdx ?? 0,
    gameSpeed: networkState.isMultiplayer ? 1 : (matchSettings.gameSpeed || 1)
  });

  const isRoomActive = networkState.isMultiplayer && Boolean(
    networkState.roomCode || networkState.isHost || networkState.status === 'hosting' || networkState.status === 'connected'
  );
  updateLobbyStore({
    isMultiplayer: Boolean(networkState.isMultiplayer),
    isHost: Boolean(networkState.isHost),
    isRoomActive,
    roomCode: networkState.roomCode || '',
    localPlayerIdx: networkState.localPlayerIdx ?? 0,
    networkStatus: isRoomActive
      ? `${networkState.isHost ? 'Hosting Room' : 'Joined Room'}: ${networkState.roomCode || '----'}`
      : (networkState.statusText || 'Ready'),
    networkStatusKind: networkState.status === 'error' ? 'error' : 'neutral'
  });
}
