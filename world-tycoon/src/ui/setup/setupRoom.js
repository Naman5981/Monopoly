/**
 * ui/setup/setupRoom.js
 * Room creation, P2P joining/leaving, start match CTA, and full setup lobby lifecycle.
 */

import { gameState, matchSettings, lobbyPlayerCount, setupPlayers, getSavedPlayerName, getSavedPlayerPawnStyle } from '../../game/state.js';
import { PLAYER_THEMES } from '../../game/data.js';
import { playSFX } from '../../game/audio.js';
import { fireConfettiBurst, applyLightingMode } from '../../three/effects.js';
import { playIntroCinematicFlyIn, getSceneLighting, initLobbyHeroStage, updateLobbyHeroAvatar } from '../../three/scene.js';
import { startNewMatch } from '../../game/engine.js';
import {
  networkState,
  hostRoom,
  joinRoom,
  leaveMultiplayerRoom,
  broadcastStartOnlineMatch,
  registerNetworkCallbacks,
  updateMultiplayerUI
} from '../../network/p2p.js';
import { closeAllGameModals } from '../modals/common.js';
import { get } from 'svelte/store';
import { animateLobbyEntrance } from '../anim.js';
import { lobbyStore, updateLobbyStore } from '../../svelte/stores/lobbyStore.js';
import { updateModalSlice } from '../../svelte/stores/modalStore.js';

import { setLobbyView, showTitleScreen, showMultiplayerSetup } from './lobbyNavigation.js';
import { renderPlayerCards } from './playerCards.js';
import { renderMatchSettingButtons } from './matchSettingsUI.js';
import { addBotOrSlot, selectedSetupPlayerIdx, FIXED_AI_NAMES, ARCHETYPES, generateRandomBotAppearance } from './playerCustomization.js';
import { showTurnLockToast, revealGameHud, hideGameHud } from '../hud.js';
import { validateTeamModeBalance } from '../../game/rules.js';

export function initLandingSetup() {
  setLobbyView('title', false);

  try {
    const savedName = getSavedPlayerName();
    const savedHatStyle = getSavedPlayerPawnStyle(ARCHETYPES.length);
    const savedHatColor = ARCHETYPES[savedHatStyle]?.hatColor ?? 0xbe123c;
    if (matchSettings.customPlayers[0]) {
      matchSettings.customPlayers[0].name = savedName;
      matchSettings.customPlayers[0].hatStyle = savedHatStyle;
      matchSettings.customPlayers[0].hatColor = savedHatColor;
    }
    if (setupPlayers[0]) {
      setupPlayers[0].name = savedName;
      setupPlayers[0].hatStyle = savedHatStyle;
      setupPlayers[0].hatColor = savedHatColor;
    }
    if (PLAYER_THEMES[0]) {
      PLAYER_THEMES[0].name = savedName;
      PLAYER_THEMES[0].hatColor = savedHatColor;
    }

    // Ensure the 5 AI bots have fixed names and dynamic randomized appearances
    const usedColors = [(matchSettings.customPlayers[0]?.colorHex || '#3b82f6').toLowerCase()];
    matchSettings.customPlayers.forEach((cp, idx) => {
      if (idx > 0 && cp.isAI) {
        cp.name = FIXED_AI_NAMES[(idx - 1) % FIXED_AI_NAMES.length];
        const botLook = generateRandomBotAppearance(usedColors);
        usedColors.push(botLook.colorHex.toLowerCase());

        cp.hatStyle = botLook.hatStyle;
        cp.hatColor = botLook.hatColor;
        cp.colorHex = botLook.colorHex;
        cp.charColor = botLook.charColor;

        if (PLAYER_THEMES[idx]) {
          PLAYER_THEMES[idx].name = cp.name;
          PLAYER_THEMES[idx].hatColor = botLook.hatColor;
          PLAYER_THEMES[idx].colorHex = botLook.colorHex;
          PLAYER_THEMES[idx].charColor = botLook.charColor;
        }
        if (setupPlayers[idx]) {
          setupPlayers[idx].name = cp.name;
          setupPlayers[idx].hatStyle = botLook.hatStyle;
          setupPlayers[idx].hatColor = botLook.hatColor;
          setupPlayers[idx].colorHex = botLook.colorHex;
          setupPlayers[idx].charColor = botLook.charColor;
        }
      }
    });

    renderPlayerCards();
    renderMatchSettingButtons();
  } catch (err) {
    console.error('Error during initLandingSetup:', err);
  }

  // Initialize 3D podium stage in center of lobby immediately
  initLobbyHeroStage();
  const initialP0 = matchSettings.customPlayers[0];
  if (initialP0) {
    updateLobbyHeroAvatar(initialP0.hatStyle || 0, initialP0.colorHex || '#3b82f6', initialP0.charColor || 0x3b82f6);
  }

  // Anime.js arcade staggered lobby entrance orchestration
  setTimeout(() => {
    animateLobbyEntrance();
  }, 50);

  // Backup sync to ensure dimensions and meshes after layout settles
  setTimeout(() => {
    initLobbyHeroStage();
    const p0 = matchSettings.customPlayers[0];
    if (p0) {
      updateLobbyHeroAvatar(p0.hatStyle || 0, p0.colorHex || '#3b82f6', p0.charColor || 0x3b82f6);
    }
  }, 100);

  registerNetworkCallbacks({
    onLobbyUpdate: () => {
      renderPlayerCards();
      renderMatchSettingButtons();
    }
  });

  // Check URL query parameters for auto room join (?room=8492)
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      const code = roomParam.toUpperCase().trim().replace(/[^A-Z0-9]/g, '');
      if (code) {
        showMultiplayerSetup();
        updateLobbyStore({
          portalRoomCode: code,
          portalStatus: `Invite link for Room ${code} detected. Connecting...`,
          portalStatusKind: 'loading'
        });

        const triggerAutoJoin = (attempts = 0) => {
          if (typeof Peer !== 'undefined' || attempts >= 20) {
            joinP2PRoomFromPortal(code);
          } else {
            setTimeout(() => triggerAutoJoin(attempts + 1), 250);
          }
        };
        setTimeout(() => triggerAutoJoin(0), 250);
      }
    }
  }
}

function extractRoomCode(explicitCode) {
  const storeCode = get(lobbyStore)?.portalRoomCode;
  const portalInput = document.getElementById('input-p2p-room-code-portal');
  const legacyInput = document.getElementById('input-p2p-room-code');
  const raw = String(explicitCode ?? storeCode ?? portalInput?.value ?? legacyInput?.value ?? '').trim();
  const urlMatch = raw.match(/[?&]room=([a-z0-9]+)/i);
  return (urlMatch ? urlMatch[1] : raw).toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export async function joinP2PRoomFromPortal(explicitCode) {
  const code = extractRoomCode(explicitCode);

  if (!code) {
    updateLobbyStore({ portalStatus: '⚠️ Enter a 4-letter room code', portalStatusKind: 'error' });
    document.getElementById('input-p2p-room-code-portal')?.focus();
    return;
  }

  updateLobbyStore({
    portalRoomCode: code,
    portalStatus: `Joining Room ${code}...`,
    portalStatusKind: 'loading'
  });

  await joinP2PRoom(code);
}

export async function hostP2PRoom() {
  try {
    updateLobbyStore({ networkStatus: 'Creating room...', portalStatus: 'Creating room...', portalStatusKind: 'loading' });
    await hostRoom();
    setLobbyView('multiplayer-room');
    updateMultiplayerUI();
    renderPlayerCards();
  } catch (err) {
    const message = `❌ Error: ${err.message || 'Room creation failed'}`;
    updateLobbyStore({ networkStatus: message, networkStatusKind: 'error', portalStatus: message, portalStatusKind: 'error' });
  }
}

export async function joinP2PRoom(explicitCode) {
  const code = extractRoomCode(explicitCode);

  if (!code) {
    updateLobbyStore({ networkStatus: '⚠️ Enter a 4-letter room code', networkStatusKind: 'error', portalStatus: '⚠️ Enter a 4-letter room code', portalStatusKind: 'error' });
    return;
  }

  try {
    updateLobbyStore({ networkStatus: `Joining Room ${code}...`, portalStatus: `Joining Room ${code}...`, portalStatusKind: 'loading' });

    const savedName = getSavedPlayerName();
    const myInfo = matchSettings.customPlayers[0] || {};
    const effectiveName = (myInfo.name && myInfo.name !== 'YOU') ? myInfo.name : savedName;
    const selectedHatStyle = myInfo.hatStyle !== undefined ? myInfo.hatStyle : 0;
    await joinRoom(code, {
      name: effectiveName,
      archetype: selectedHatStyle,
      hatStyle: selectedHatStyle,
      hatColor: myInfo.hatColor || ARCHETYPES[selectedHatStyle]?.hatColor || 0x334155,
      charColor: myInfo.charColor || 0x3b82f6,
      colorHex: myInfo.colorHex || '#3b82f6',
      pedestal: myInfo.pedestal
    });

    updateLobbyStore({ portalStatus: `🟢 Joined Room ${code}! Waiting for Host to start match...`, portalStatusKind: 'neutral' });

    setLobbyView('multiplayer-room');
    updateMultiplayerUI();
    renderPlayerCards();
  } catch (err) {
    const message = `❌ Error: ${err.message || 'Failed to connect'}`;
    updateLobbyStore({ networkStatus: message, networkStatusKind: 'error', portalStatus: message, portalStatusKind: 'error' });
  }
}

export function leaveP2PRoom() {
  leaveMultiplayerRoom();
  updateLobbyStore({ portalStatus: 'Enter a 4-letter code or paste an invite link', portalStatusKind: 'neutral' });
  setLobbyView('multiplayer-portal');
  updateMultiplayerUI();
  renderPlayerCards();
}

export function startGameFromLandingPage() {
  if (networkState.isMultiplayer && !networkState.isHost) {
    playSFX('flinch');
    const playBtn = document.getElementById('landing-play-btn');
    if (playBtn) {
      playBtn.classList.add('animate-shake');
      setTimeout(() => playBtn.classList.remove('animate-shake'), 600);
    }
    return;
  }

  // Validate Team Mode team balance before starting
  if (matchSettings.teamMode) {
    const teamCheck = validateTeamModeBalance(lobbyPlayerCount, matchSettings.customPlayers);
    if (!teamCheck.valid) {
      playSFX('flinch');
      showTurnLockToast(teamCheck.error || 'Teams must be balanced to start!');
      const playBtn = document.getElementById('landing-play-btn');
      if (playBtn) {
        playBtn.classList.add('animate-shake');
        setTimeout(() => playBtn.classList.remove('animate-shake'), 600);
      }
      return;
    }
  }

  // Ensure match has at least 2 players
  if (lobbyPlayerCount < 2) {
    addBotOrSlot();
  }

  // Defensive check: ensure host and all connected peers are marked as human (isAI: false)
  if (networkState.isMultiplayer) {
    for (let i = 0; i < lobbyPlayerCount; i++) {
      const sp = setupPlayers[i];
      const cp = matchSettings.customPlayers[i];
      if (i === 0 || sp?.isOnlinePeer || cp?.isOnlinePeer || sp?.peerId) {
        if (cp) {
          cp.isAI = false;
          cp.isOnlinePeer = (i > 0);
        }
        if (sp) {
          sp.isAI = false;
          sp.isOnlinePeer = (i > 0);
        }
        if (PLAYER_THEMES[i]) {
          PLAYER_THEMES[i].isAI = false;
        }
      }
    }
  }

  // Enforce standard 1x speed in multiplayer
  if (networkState.isMultiplayer) {
    matchSettings.gameSpeed = 1;
  }

  // If in P2P multiplayer as host, broadcast match start to all connected clients!
  if (networkState.isMultiplayer && networkState.isHost) {
    broadcastStartOnlineMatch();
  }

  // Play celebratory sound (start audio reduced by 20%) & burst confetti
  playSFX('gameStart');
  fireConfettiBurst(window.innerWidth / 2, window.innerHeight * 0.45, 120);

  // Trigger Theatre.js cinematic camera fly-in swoop
  playIntroCinematicFlyIn();

  // Hide lobby and reveal in-game HUD layers via reactive store/helper
  updateLobbyStore({ visible: false });
  revealGameHud();

  // Initialize and start match with configured players & starting cash
  startNewMatch();
}

/**
 * Re-opens the interactive landing lobby, resets match state,
 * and ensures all victory/in-game modals and overlays are completely cleared.
 */
export function openLandingSetupScreen() {
  if (typeof window.cancelAllGameTimers === 'function') {
    window.cancelAllGameTimers();
  }
  gameState.gameStarted = false;
  gameState.phase = 'SETUP';
  closeAllGameModals();

  updateModalSlice('victory', { visible: false });
  updateLobbyStore({ visible: true });
  if (typeof document !== 'undefined') {
    const landingScreen = document.getElementById('landing-setup-screen');
    if (landingScreen) {
      landingScreen.classList.remove('hidden');
      landingScreen.classList.add('flex');
      landingScreen.style.display = '';
      landingScreen.style.opacity = '';
      landingScreen.style.transform = '';
      landingScreen.style.pointerEvents = '';
      landingScreen.style.transition = '';
    }
  }
  hideGameHud();

  if (networkState.isMultiplayer) {
    showMultiplayerSetup();
    updateMultiplayerUI();
  } else {
    showTitleScreen();
  }

  renderPlayerCards();
  renderMatchSettingButtons();

  const p0 = matchSettings.customPlayers[selectedSetupPlayerIdx || 0] || matchSettings.customPlayers[0];
  if (p0) {
    updateLobbyHeroAvatar(p0.hatStyle || 0, p0.colorHex || '#3b82f6', p0.charColor || 0x3b82f6);
  }

  applyLightingMode(matchSettings.lightingTheme || 'day', getSceneLighting());

  if (typeof window.resetCameraView === 'function') {
    window.resetCameraView();
  }
}
