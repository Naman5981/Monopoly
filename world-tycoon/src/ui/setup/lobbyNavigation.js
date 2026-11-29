/**
 * ui/setup/lobbyNavigation.js
 * Handles navigation between Title screen, Local Pass & Play lobby, and Multiplayer Portal/Room views.
 */

import { playSFX } from '../../game/audio.js';
import { networkState, leaveMultiplayerRoom } from '../../network/p2p.js';
import { animateLobbyViewTransition } from '../anim.js';
import { updateLobbyStore } from '../../svelte/stores/lobbyStore.js';

export let currentLobbyView = 'title'; // 'title' | 'local' | 'multiplayer-portal' | 'multiplayer-room'

export function setLobbyView(viewName, triggerSound = true) {
  currentLobbyView = viewName;
  let isSeen = false;
  try {
    isSeen = !!localStorage.getItem('WORLD_TYCOON_NAME_HEADS_UP_SEEN');
  } catch (_) {}

  updateLobbyStore({
    currentView: viewName,
    showNameHeadsUp: viewName === 'title' && !isSeen
  });

  animateLobbyViewTransition(viewName);

  if (triggerSound) {
    playSFX('uiTap');
  }
}

export function showTitleScreen(renderPlayerCards, renderMatchSettingButtons) {
  if (networkState.isMultiplayer && (networkState.isHost || networkState.status === 'connected' || networkState.status === 'hosting')) {
    if (!confirm('Leave current multiplayer room and return to Title Menu?')) {
      return;
    }
    leaveMultiplayerRoom();
  }
  setLobbyView('title');
  if (typeof renderPlayerCards === 'function') renderPlayerCards();
  else if (window.renderPlayerCards) window.renderPlayerCards();
  if (typeof renderMatchSettingButtons === 'function') renderMatchSettingButtons();
  else if (window.renderMatchSettingButtons) window.renderMatchSettingButtons();
}

export function showLocalSetup(renderPlayerCards, renderMatchSettingButtons) {
  if (networkState.isMultiplayer) {
    leaveMultiplayerRoom();
  }
  setLobbyView('local');
  if (typeof renderPlayerCards === 'function') renderPlayerCards();
  else if (window.renderPlayerCards) window.renderPlayerCards();
  if (typeof renderMatchSettingButtons === 'function') renderMatchSettingButtons();
  else if (window.renderMatchSettingButtons) window.renderMatchSettingButtons();
}

export function showMultiplayerSetup(renderPlayerCards, renderMatchSettingButtons) {
  if (networkState.isMultiplayer && (networkState.isHost || networkState.status === 'connected' || networkState.status === 'hosting')) {
    setLobbyView('multiplayer-room');
  } else {
    setLobbyView('multiplayer-portal');
  }
  if (typeof renderPlayerCards === 'function') renderPlayerCards();
  else if (window.renderPlayerCards) window.renderPlayerCards();
  if (typeof renderMatchSettingButtons === 'function') renderMatchSettingButtons();
  else if (window.renderMatchSettingButtons) window.renderMatchSettingButtons();
}

export function selectMatchMode(mode, triggerLeave = true) {
  const isOnline = mode === 'online';
  if (isOnline) {
    showMultiplayerSetup();
  } else {
    showLocalSetup();
  }
  if (triggerLeave) {
    playSFX('uiTap');
  }
}
