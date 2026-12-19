/**
 * network/p2pGuest.js
 * Guest peer connection, room joining, profile synchronization, and incoming host message reception.
 */

import { gameState, setupPlayers, matchSettings, lobbyPlayerCount, setLobbyPlayerCount, setLocalPlayerIdx, getSavedPlayerName } from '../game/state.js';
import { PLAYER_THEMES, applyBoardEdition } from '../game/data.js';
import { resolveBoardStyle } from '../three/board/skins.js';
import { getSceneLighting, applyBoardStyle, refreshAllTileTexturesAndMaterials, updateLobbyHeroAvatar } from '../three/scene.js';
import { applyLightingMode, stopVictoryCelebration } from '../three/effects.js';
import { cancelActiveCutscene } from '../three/theatre.js';
import { logEvent, renderCornerHUDs } from '../ui/hud.js';
import { networkState, networkCallbacks, formatPeerRoomId, ICE_SERVERS } from './p2pState.js';
import { updateMultiplayerUI, leaveMultiplayerRoom, handleMatchDisconnectReturnToLobby } from './p2pUI.js';
import { executeIncomingNetworkAction } from './p2pActions.js';
import { updateLobbyStore } from '../svelte/stores/lobbyStore.js';
import { updateModalSlice } from '../svelte/stores/modalStore.js';

export function getOrCreateReconnectToken(roomCode = networkState.roomCode) {
  try {
    if (typeof sessionStorage !== 'undefined') {
      const key = 'wt_reconnect_token_' + roomCode;
      let token = sessionStorage.getItem(key);
      if (!token) {
        const bytes = crypto.getRandomValues(new Uint8Array(16));
        token = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
        sessionStorage.setItem(key, token);
      }
      return token;
    }
  } catch (_) {}
  return null;
}

export function joinRoom(roomCode, playerProfile = {}) {
  return new Promise((resolve, reject) => {
    if (typeof Peer === 'undefined') {
      reject(new Error('PeerJS library is not loaded. Please check your internet connection.'));
      return;
    }

    networkState.hostConn = null;
    if (networkState.peer) {
      try { networkState.peer.destroy(); } catch (_) {}
    }

    const code = roomCode.toUpperCase().trim();
    const targetPeerId = formatPeerRoomId(code);

    networkState.status = 'connecting';
    networkState.statusText = `Connecting to room ${code}...`;
    networkState.roomCode = code;
    networkState.isHost = false;
    networkState.isMultiplayer = true;

    let isSettled = false;
    let stepTimer1 = null;
    let stepTimer2 = null;

    const cleanupTimers = () => {
      if (joinTimeoutTimer) clearTimeout(joinTimeoutTimer);
      if (stepTimer1) clearTimeout(stepTimer1);
      if (stepTimer2) clearTimeout(stepTimer2);
    };

    const failInitialJoin = (message, rejectErr = new Error(message)) => {
      if (isSettled) return;
      isSettled = true;
      cleanupTimers();
      if (networkState.peer !== peer) return reject(rejectErr);
      networkState.hostConn = null;
      networkState.status = 'error';
      networkState.statusText = message;
      networkState.isMultiplayer = false;
      networkState.roomCode = '';
      try { if (networkState.peer) networkState.peer.destroy(); } catch (_) {}
      updateMultiplayerUI();
      reject(rejectErr);
    };

    // Watchdog timer (14s max before failing gracefully instead of hanging indefinitely)
    const joinTimeoutTimer = setTimeout(() => {
      if (!isSettled) {
        console.warn(`[P2P Guest] Connection to room ${code} timed out.`);
        failInitialJoin(`Could not connect to Room "${code}". Verify the room code and ensure the host is online in the room lobby.`);
      }
    }, 14000);

    stepTimer1 = setTimeout(() => {
      if (!isSettled && networkState.status === 'connecting') {
        networkState.statusText = `Locating host for Room ${code}...`;
        updateMultiplayerUI();
      }
    }, 3000);

    stepTimer2 = setTimeout(() => {
      if (!isSettled && networkState.status === 'connecting') {
        networkState.statusText = `Negotiating P2P connection...`;
        updateMultiplayerUI();
      }
    }, 7000);

    const peer = new Peer(null, {
      debug: 1,
      config: {
        iceServers: ICE_SERVERS,
        sdpSemantics: 'unified-plan'
      }
    });

    networkState.peer = peer;

    peer.on('open', (id) => {
      if (networkState.peer !== peer || isSettled) return;
      networkState.peerId = id;
      const conn = peer.connect(targetPeerId);
      networkState.hostConn = conn;
      const recovering = networkState.isReconnecting;

      conn.on('open', () => {
        if (isSettled || networkState.hostConn !== conn) return;
        isSettled = true;
        cleanupTimers();

        networkState.status = recovering ? 'connecting' : 'connected';
        networkState.statusText = recovering ? 'Waiting for match state…' : `Joined Room: ${code}`;
        const safeProfile = (playerProfile && typeof playerProfile === 'object') ? playerProfile : {};
        const reconnectToken = safeProfile.reconnectToken || getOrCreateReconnectToken(code);
        conn.send({
          type: 'GUEST_JOIN',
          ...safeProfile,
          ...(reconnectToken ? { reconnectToken } : {})
        });
        updateMultiplayerUI();
        resolve(code);
      });

      // Monitor underlying WebRTC ICE connection for fast failure detection
      const monitorIce = () => {
        try {
          const pc = conn.peerConnection;
          if (pc) {
            pc.addEventListener('iceconnectionstatechange', () => {
              if (pc.iceConnectionState === 'failed') {
                failInitialJoin('P2P connection blocked by network NAT/firewall. Try disabling VPN or using mobile hotspot.');
              }
            });
          }
        } catch (_) {}
      };
      setTimeout(monitorIce, 400);

      conn.on('data', (data) => {
        if (networkState.hostConn !== conn || networkState.isHost) return;
        if (recovering && !conn._seatAccepted && data?.type !== 'HEARTBEAT_PING') {
          if (data?.type !== 'JOIN_ACCEPTED' || !isValidPacket(data)) return;
          conn._seatAccepted = true;
        }
        handleGuestReceivedMessage(data);
      });

      conn.on('close', () => {
        if (networkState.hostConn !== conn) return;
        networkState.hostConn = null;
        if (networkState.isReconnecting && isSettled) return;
        if (!isSettled) {
          failInitialJoin(`Connection to Room "${code}" was closed by host.`);
          return;
        }

        networkState.status = 'offline';
        networkState.statusText = 'Disconnected from host.';
        updateMultiplayerUI();
        if (gameState.gameStarted) {
          if (typeof window !== 'undefined' && typeof window.startGuestReconnectGracePeriod === 'function' && code) {
            window.startGuestReconnectGracePeriod(code, 30);
          } else {
            handleMatchDisconnectReturnToLobby('Room host disconnected or refreshed their browser.');
          }
        } else {
          logEvent('⚠️ Disconnected from host room.');
        }
      });

      conn.on('error', (err) => {
        if (networkState.hostConn !== conn) return;
        console.warn('[P2P Guest Conn Error]', err);
        failInitialJoin('Failed to connect to room.', err);
      });
    });

    peer.on('disconnected', () => {
      console.warn(`[P2P Guest] Signaling connection lost, attempting reconnect...`);
      if (networkState.peer && !networkState.peer.destroyed) {
        try {
          networkState.peer.reconnect();
        } catch (e) {
          console.warn('[P2P Guest] Reconnect error:', e);
        }
      }
    });

    peer.on('error', (err) => {
      console.warn('[P2P Guest Peer Error]', err);
      let friendly = err.message || 'Peer network error.';
      if (err.type === 'peer-unavailable') {
        friendly = `Room "${code}" was not found. Verify the code with your friend and make sure they are waiting in the room.`;
      } else if (err.type === 'network' || err.type === 'server-error') {
        friendly = 'Signaling server connection error. Check your internet connection and try again.';
      }
      failInitialJoin(friendly);
    });
  });
}

export function sendClientProfileUpdate(profile) {
  if (networkState.isHost || !networkState.hostConn || !networkState.hostConn.open) return;
  try {
    networkState.hostConn.send({
      type: 'CLIENT_UPDATE_PROFILE',
      playerIdx: networkState.localPlayerIdx,
      ...profile
    });
  } catch (err) {
    console.warn('[P2P sendClientProfileUpdate Error]', err);
  }
}

function applyGameplayMatchSettings(src) {
  if (!src) return;
  if (typeof src.startingCash === 'number') matchSettings.startingCash = src.startingCash;
  if (typeof src.turnDuration === 'number') matchSettings.turnDuration = src.turnDuration;
  if (typeof src.matchDurationMinutes === 'number') matchSettings.matchDurationMinutes = src.matchDurationMinutes;
  if (typeof src.monopolySetsToWin === 'number') matchSettings.monopolySetsToWin = src.monopolySetsToWin;
  matchSettings.economyBoostEnabled = Boolean(src.economyBoostEnabled);
  if (typeof src.lineMonopolyEnabled === 'boolean') matchSettings.lineMonopolyEnabled = src.lineMonopolyEnabled;
  if (typeof src.teamMode === 'boolean') matchSettings.teamMode = src.teamMode;
  if (src.lightingTheme && ['day', 'sunset', 'night'].includes(src.lightingTheme)) {
    matchSettings.lightingTheme = src.lightingTheme;
    applyLightingMode(src.lightingTheme, getSceneLighting());
  }
  const boardStyle = resolveBoardStyle(src.boardStyle);
  if (boardStyle) applyBoardStyle(boardStyle);
  if (src.boardEdition && (src.boardEdition === 'world' || src.boardEdition === 'rajasthan')) {
    matchSettings.boardEdition = src.boardEdition;
    applyBoardEdition(src.boardEdition);
    refreshAllTileTexturesAndMaterials();
  }
  if (window.renderMatchSettingButtons) window.renderMatchSettingButtons();
}

import { isValidPacket } from './protocol.js';

function capturePreJoinLobbySnapshot() {
  if (networkState.isHost || networkState.preJoinLobbySnapshot) return;
  networkState.preJoinLobbySnapshot = {
    lobbyPlayerCount,
    setupPlayers: setupPlayers.map(p => ({ ...p })),
    playerTheme0: PLAYER_THEMES[0] ? { ...PLAYER_THEMES[0] } : null
  };
}

export function handleGuestReceivedMessage(msg) {
  if (!isValidPacket(msg)) {
    console.warn('[P2P Protocol] Guest received invalid packet:', msg);
    return;
  }

  switch (msg.type) {
    case 'HEARTBEAT_PING': {
      if (networkState.hostConn && networkState.hostConn.open) {
        try {
          networkState.hostConn.send({ type: 'HEARTBEAT_PONG', ts: msg.ts || Date.now() });
        } catch (_) {}
      }
      break;
    }

    case 'JOIN_ACCEPTED': {
      capturePreJoinLobbySnapshot();
      networkState.localPlayerIdx = msg.assignedSlot;
      setLocalPlayerIdx(msg.assignedSlot);
      if (msg.lobbyPlayerCount) setLobbyPlayerCount(msg.lobbyPlayerCount);
      if (msg.matchSettings) applyGameplayMatchSettings(msg.matchSettings);
      if (msg.setupPlayers) {
        setupPlayers.splice(0, setupPlayers.length, ...msg.setupPlayers);
        const isTeam = Boolean(matchSettings.teamMode);
        setupPlayers.forEach((sp, idx) => {
          if (isTeam) {
            const teamId = sp.teamId !== undefined ? sp.teamId : (idx % 2);
            sp.teamId = teamId;
            sp.colorHex = teamId === 0 ? '#ef4444' : '#3b82f6';
            sp.charColor = teamId === 0 ? 0xef4444 : 0x3b82f6;
          }
          if (!matchSettings.customPlayers[idx]) {
            matchSettings.customPlayers[idx] = { ...sp };
          } else {
            Object.assign(matchSettings.customPlayers[idx], sp);
          }
          if (isTeam && matchSettings.customPlayers[idx]) {
            const teamId = matchSettings.customPlayers[idx].teamId !== undefined ? matchSettings.customPlayers[idx].teamId : (idx % 2);
            matchSettings.customPlayers[idx].colorHex = teamId === 0 ? '#ef4444' : '#3b82f6';
            matchSettings.customPlayers[idx].charColor = teamId === 0 ? 0xef4444 : 0x3b82f6;
          }
          if (PLAYER_THEMES[idx]) {
            Object.assign(PLAYER_THEMES[idx], sp);
            if (isTeam) {
              const teamId = sp.teamId !== undefined ? sp.teamId : (idx % 2);
              PLAYER_THEMES[idx].colorHex = teamId === 0 ? '#ef4444' : '#3b82f6';
              PLAYER_THEMES[idx].charColor = teamId === 0 ? 0xef4444 : 0x3b82f6;
            }
          }
        });
      }
      const mySavedName = getSavedPlayerName();
      if (matchSettings.customPlayers[msg.assignedSlot]) {
        if (!matchSettings.customPlayers[msg.assignedSlot].name || matchSettings.customPlayers[msg.assignedSlot].name === 'YOU') {
          matchSettings.customPlayers[msg.assignedSlot].name = mySavedName;
        }
        setupPlayers[msg.assignedSlot].name = matchSettings.customPlayers[msg.assignedSlot].name;
        if (PLAYER_THEMES[msg.assignedSlot]) {
          PLAYER_THEMES[msg.assignedSlot].name = matchSettings.customPlayers[msg.assignedSlot].name;
        }
        sendClientProfileUpdate({ name: matchSettings.customPlayers[msg.assignedSlot].name });
      }
      if (window.selectSetupPlayer) {
        window.selectSetupPlayer(msg.assignedSlot);
      }
      if (networkCallbacks.onResetStateSeq) {
        networkCallbacks.onResetStateSeq();
      }
      if (networkState.isReconnecting) break;
      if (msg.gameStarted) {
        if (typeof window !== 'undefined' && typeof window.closeAllGameModals === 'function') {
          window.closeAllGameModals();
        }
        if (!gameState || !gameState.gameStarted) {
          updateLobbyStore({ visible: false });
          if (networkCallbacks.onStartGame) {
            networkCallbacks.onStartGame();
          }
        } else {
          renderCornerHUDs();
        }
      } else if (gameState && gameState.gameStarted) {
        if (typeof window !== 'undefined' && typeof window.closeAllGameModals === 'function') {
          window.closeAllGameModals();
        }
        renderCornerHUDs();
      } else if (window.setLobbyView) {
        window.setLobbyView('multiplayer-room');
      }
      logEvent(`✅ Joined room as <strong>Player ${networkState.localPlayerIdx + 1}</strong>!`);
      updateMultiplayerUI();
      if (networkCallbacks.onLobbyUpdate) networkCallbacks.onLobbyUpdate();
      break;
    }

    case 'JOIN_REJECTED': {
      alert(`Could not join room: ${msg.reason || 'Room is full'}`);
      leaveMultiplayerRoom();
      break;
    }

    case 'LOBBY_STATE': {
      capturePreJoinLobbySnapshot();
      if (msg.lobbyPlayerCount) setLobbyPlayerCount(msg.lobbyPlayerCount);
      if (msg.matchSettings) applyGameplayMatchSettings(msg.matchSettings);
      if (msg.setupPlayers) {
        setupPlayers.splice(0, setupPlayers.length, ...msg.setupPlayers);
        const isTeam = Boolean(matchSettings.teamMode);
        setupPlayers.forEach((sp, idx) => {
          if (isTeam) {
            const teamId = sp.teamId !== undefined ? sp.teamId : (idx % 2);
            sp.teamId = teamId;
            sp.colorHex = teamId === 0 ? '#ef4444' : '#3b82f6';
            sp.charColor = teamId === 0 ? 0xef4444 : 0x3b82f6;
          }
          if (!matchSettings.customPlayers[idx]) {
            matchSettings.customPlayers[idx] = { ...sp };
          } else {
            Object.assign(matchSettings.customPlayers[idx], sp);
          }
          if (PLAYER_THEMES[idx]) {
            Object.assign(PLAYER_THEMES[idx], sp);
          }
          if (gameState && gameState.players && gameState.players[idx] && sp.name) {
            gameState.players[idx].name = sp.name;
          }
        });
      }
      const curSelected = (window.selectedSetupPlayerIdx !== undefined) ? window.selectedSetupPlayerIdx : networkState.localPlayerIdx;
      const curP = matchSettings.customPlayers[curSelected] || matchSettings.customPlayers[networkState.localPlayerIdx];
      if (curP) {
        updateLobbyHeroAvatar(curP.hatStyle || 0, curP.colorHex || '#3b82f6', curP.charColor || 0x3b82f6);
      }
      updateMultiplayerUI();
      if (networkCallbacks.onLobbyUpdate) networkCallbacks.onLobbyUpdate();
      if (gameState && gameState.gameStarted) {
        renderCornerHUDs();
      }
      break;
    }

    case 'PLAYER_DISCONNECTED': {
      if (msg.setupPlayers) {
        setupPlayers.splice(0, setupPlayers.length, ...msg.setupPlayers);
        setupPlayers.forEach((sp, idx) => {
          if (!matchSettings.customPlayers[idx]) {
            matchSettings.customPlayers[idx] = { ...sp };
          } else {
            Object.assign(matchSettings.customPlayers[idx], sp);
          }
          if (PLAYER_THEMES[idx]) {
            Object.assign(PLAYER_THEMES[idx], sp);
          }
        });
      }
      if (msg.lobbyPlayerCount) {
        setLobbyPlayerCount(msg.lobbyPlayerCount);
      }
      if (msg.playerIdx !== undefined && gameState.players && gameState.players[msg.playerIdx]) {
        gameState.players[msg.playerIdx].isAI = true;
      }
      const leavingName = setupPlayers[msg.playerIdx]?.name || `Player ${msg.playerIdx !== undefined ? msg.playerIdx + 1 : ''}`;
      logEvent(`⚠️ <strong>${leavingName}</strong> disconnected (converted to AI).`);
      updateMultiplayerUI();
      if (networkCallbacks.onLobbyUpdate) networkCallbacks.onLobbyUpdate();
      if (gameState && gameState.gameStarted) {
        renderCornerHUDs();
      }
      break;
    }

    case 'RETURN_TO_LOBBY': {
      if (window.terminateMatchAndReturnToLobby) {
        window.terminateMatchAndReturnToLobby(true);
      } else {
        cancelActiveCutscene();
        stopVictoryCelebration();
        updateModalSlice('victory', { visible: false });
        gameState.gameStarted = false;
        gameState.phase = 'SETUP';
        if (window.closeAllGameModals) window.closeAllGameModals();
        if (window.openLandingSetupScreen) {
          window.openLandingSetupScreen();
        } else {
          updateLobbyStore({ visible: true });
        }
      }
      if (msg.lobbyPlayerCount) setLobbyPlayerCount(msg.lobbyPlayerCount);
      if (msg.matchSettings) applyGameplayMatchSettings(msg.matchSettings);
      if (msg.setupPlayers) {
        setupPlayers.splice(0, setupPlayers.length, ...msg.setupPlayers);
        const isTeam = Boolean(matchSettings.teamMode);
        setupPlayers.forEach((sp, idx) => {
          if (isTeam) {
            const teamId = sp.teamId !== undefined ? sp.teamId : (idx % 2);
            sp.teamId = teamId;
            sp.colorHex = teamId === 0 ? '#ef4444' : '#3b82f6';
            sp.charColor = teamId === 0 ? 0xef4444 : 0x3b82f6;
          }
          if (!matchSettings.customPlayers[idx]) {
            matchSettings.customPlayers[idx] = { ...sp };
          } else {
            Object.assign(matchSettings.customPlayers[idx], sp);
          }
          if (isTeam && matchSettings.customPlayers[idx]) {
            const teamId = matchSettings.customPlayers[idx].teamId !== undefined ? matchSettings.customPlayers[idx].teamId : (idx % 2);
            matchSettings.customPlayers[idx].colorHex = teamId === 0 ? '#ef4444' : '#3b82f6';
            matchSettings.customPlayers[idx].charColor = teamId === 0 ? 0xef4444 : 0x3b82f6;
          }
          if (PLAYER_THEMES[idx]) {
            Object.assign(PLAYER_THEMES[idx], sp);
            if (isTeam) {
              const teamId = sp.teamId !== undefined ? sp.teamId : (idx % 2);
              PLAYER_THEMES[idx].colorHex = teamId === 0 ? '#ef4444' : '#3b82f6';
              PLAYER_THEMES[idx].charColor = teamId === 0 ? 0xef4444 : 0x3b82f6;
            }
          }
        });
      }
      logEvent('👑 Table Host brought all room players back to the lobby.');
      break;
    }

    case 'START_MATCH': {
      cancelActiveCutscene();
      stopVictoryCelebration();
      updateModalSlice('victory', {
        visible: false,
        playAgainText: 'PLAY AGAIN',
        playAgainDisabled: false,
        multiplayerStatus: '',
        playAgainHighlight: false
      });
      if (window.closeAllGameModals) window.closeAllGameModals();
      updateLobbyStore({ visible: false });

      if (msg.lobbyPlayerCount) setLobbyPlayerCount(msg.lobbyPlayerCount);
      if (msg.matchSettings) applyGameplayMatchSettings(msg.matchSettings);
      if (msg.setupPlayers) {
        setupPlayers.splice(0, setupPlayers.length, ...msg.setupPlayers);
        const isTeam = Boolean(matchSettings.teamMode);
        setupPlayers.forEach((sp, idx) => {
          if (isTeam) {
            const teamId = sp.teamId !== undefined ? sp.teamId : (idx % 2);
            sp.teamId = teamId;
            sp.colorHex = teamId === 0 ? '#ef4444' : '#3b82f6';
            sp.charColor = teamId === 0 ? 0xef4444 : 0x3b82f6;
          }
          if (!matchSettings.customPlayers[idx]) {
            matchSettings.customPlayers[idx] = { ...sp };
          } else {
            Object.assign(matchSettings.customPlayers[idx], sp);
          }
          if (isTeam && matchSettings.customPlayers[idx]) {
            const teamId = matchSettings.customPlayers[idx].teamId !== undefined ? matchSettings.customPlayers[idx].teamId : (idx % 2);
            matchSettings.customPlayers[idx].colorHex = teamId === 0 ? '#ef4444' : '#3b82f6';
            matchSettings.customPlayers[idx].charColor = teamId === 0 ? 0xef4444 : 0x3b82f6;
          }
          if (PLAYER_THEMES[idx]) {
            Object.assign(PLAYER_THEMES[idx], sp);
            if (isTeam) {
              const teamId = sp.teamId !== undefined ? sp.teamId : (idx % 2);
              PLAYER_THEMES[idx].colorHex = teamId === 0 ? '#ef4444' : '#3b82f6';
              PLAYER_THEMES[idx].charColor = teamId === 0 ? 0xef4444 : 0x3b82f6;
            }
          }
        });
      }
      if (networkCallbacks.onStartGame) {
        networkCallbacks.onStartGame();
      }
      break;
    }

    case 'ACTION_SYNC_BOARD_EDITION': {
      if (msg.boardEdition) {
        matchSettings.boardEdition = msg.boardEdition;
        applyBoardEdition(msg.boardEdition);
        refreshAllTileTexturesAndMaterials();
        if (window.renderMatchSettingButtons) window.renderMatchSettingButtons();
      }
      break;
    }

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
    case 'ACTION_AUCTION_START':
    case 'ACTION_AUCTION_BID':
    case 'ACTION_AUCTION_PASS':
    case 'ACTION_AUCTION_CONCLUDE':
    case 'ACTION_SETTLE_RENT':
    case 'ACTION_BANKRUPTCY':
    case 'ACTION_FESTIVAL_BOOST':
    case 'ACTION_WORLD_TOUR':
    case 'ACTION_CHANCE_PRIZE':
    case 'ACTION_CHANCE_SPIN':
    case 'ACTION_MONOPOLY':
    case 'ACTION_MONOPOLY_THREAT':
    case 'ACTION_END_TURN':
    case 'ACTION_REACTION':
    case 'ACTION_CHAT_EMOTE':
    case 'ACTION_HUD_EMOJI':
    case 'ACTION_REQUEST_PLAY_AGAIN':
    case 'ACTION_TEAM_BAILOUT':
    case 'ACTION_GUEST_LOBBY': {
      executeIncomingNetworkAction(msg);
      break;
    }

    case 'FULL_STATE_SYNC': {
      if (!Number.isSafeInteger(msg.stateSeq) || msg.stateSeq < 1) return;
      if (msg.gameState && networkCallbacks.onSyncState) {
        networkCallbacks.onSyncState(msg.gameState, msg.stateSeq);
      }
      break;
    }

    case 'MATCH_DISCONNECTED_TO_LOBBY': {
      handleMatchDisconnectReturnToLobby(msg.reason || 'A player disconnected from the match.');
      break;
    }

    default:
      break;
  }
}
