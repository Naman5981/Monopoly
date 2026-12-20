/**
 * ui/hud/controls.js
 * Roll dice & bail buttons, turn lock toasts, and game speed controls.
 */

import { audioChannelVolumes, gameState, matchSettings, setAudioChannelVolume, soundEnabled, soundVolume, setSoundVolume, toggleSoundEnabled } from '../../game/state.js';
import { fmtMoney } from '../../game/utils.js';
import { networkState } from '../../network/p2p.js';
import { showSpeechBubble } from '../../three/scene.js';
import { hideDiceSumBadge } from './statusPill.js';
import { adaptiveMusic, updateEffectsVolume, updateMasterVolume, playSFX, startAdaptiveMusic, stopAdaptiveMusic } from '../../game/audio.js';
import { clearHudEffects } from '../../svelte/stores/hudEffectsStore.js';
import { dismissBanner } from '../../svelte/stores/bannerStore.js';
import { updateHudState } from '../../svelte/stores/hudStore.js';
import { updateModalSlice } from '../../svelte/stores/modalStore.js';

let turnLockToastTimer = null;

export function updateGameSpeedUI() {
  const isMulti = Boolean(networkState && networkState.isMultiplayer);
  const speed = isMulti ? 1 : (matchSettings.gameSpeed || 1);
  if (isMulti) matchSettings.gameSpeed = 1;
  updateHudState({ gameSpeed: speed });
}

/** Show the turn-lock warning toast. */
export function showTurnLockToast(msg = 'Wait for your turn to manage cities!') {
  updateHudState({ toast: { visible: true, text: msg } });
  if (typeof document === 'undefined') return;
  showSpeechBubble(msg, 2000);
  if (turnLockToastTimer) clearTimeout(turnLockToastTimer);
  turnLockToastTimer = setTimeout(() => {
    turnLockToastTimer = null;
    updateHudState({ toast: { visible: false, text: '' } });
  }, 2200);
}

/** Update roll and bail controls. */
export function updateRollButtonsUI() {
  const player = gameState.players?.[gameState.currentPlayerIdx];
  const { phase } = gameState;
  const isLocalTurn = !networkState.isMultiplayer || gameState.currentPlayerIdx === networkState.localPlayerIdx;
  const visible = Boolean(gameState.gameStarted && player && !player.isAI && isLocalTurn &&
    phase === 'ROLL');
  const showBail = visible && phase === 'ROLL' && Boolean(player.inIsland);
  const canAfford = showBail && player.cash >= 150000;

  if (!gameState.gameStarted || !player || ['SETUP', 'VICTORY', 'ROLL'].includes(phase)) {
    hideDiceSumBadge();
  }

  updateHudState({
    rollButton: { visible, label: 'Roll', enabled: visible },
    bailButton: {
      visible: showBail,
      label: showBail && !canAfford ? 'Need 150K Bail' : 'Pay 150K Bail',
      canAfford,
      title: showBail && !canAfford
        ? `Need $150K bail to exit Island (You have $${fmtMoney(player.cash)})`
        : 'Pay $150K bail to exit Island immediately'
    }
  });
}

export function updateSoundUI() {
  const percent = soundEnabled ? Math.round(soundVolume * 100) : 0;
  updateHudState({
    soundVolume: percent,
    soundEnabled: Boolean(soundEnabled),
    musicVolume: Math.round(audioChannelVolumes.music * 100),
    effectsVolume: Math.round(audioChannelVolumes.effects * 100)
  });
}

export function handleSetGameVolume(val) {
  setSoundVolume(val);
  updateMasterVolume(soundEnabled ? soundVolume : 0);
  updateSoundUI();
}

export function handleSetAudioChannelVolume(channel, value) {
  setAudioChannelVolume(channel, value);
  if (channel === 'music') adaptiveMusic.updateVolume();
  if (channel === 'effects') updateEffectsVolume();
  updateSoundUI();
}

export function handleToggleSound() {
  toggleSoundEnabled();
  updateMasterVolume(soundEnabled ? soundVolume : 0);
  updateSoundUI();
  if (soundEnabled) {
    playSFX('click', 0.8);
    if (gameState && gameState.gameStarted && gameState.phase !== 'VICTORY') {
      startAdaptiveMusic();
    }
  } else {
    stopAdaptiveMusic();
  }
}

if (typeof window !== 'undefined') {
  window.updateRollButtonsUI = updateRollButtonsUI;
  window.setGameVolume = handleSetGameVolume;
  window.setGameAudioChannelVolume = handleSetAudioChannelVolume;
  window.toggleSound = handleToggleSound;
}


/**
 * Ensures zero-latency, natural desktop click interactions on all HUD buttons.
 * Eliminates unnatural pointerdown hijacking so buttons respond to clean clicks
 * with instant visual tactile feedback and no ghost modal closures.
 */
export function initFastHUDButtonInteractions() {
  if (typeof document === 'undefined') return;
  const hud = document.getElementById('main-game-hud-bar');
  if (!hud) return;

  const buttons = hud.querySelectorAll('button, [onclick]');
  buttons.forEach(btn => {
    btn.style.pointerEvents = 'auto';
  });
}

/**
 * Unhides and reveals all in-game HUD layers (TopBar, PlayerCards, StatusPill, MatchCapsule).
 */
export function revealGameHud() {
  updateHudState({ hudVisible: true });
}

/**
 * Hides all in-game HUD layers and badges when returning to setup/lobby.
 */
export function hideGameHud() {
  hideDiceSumBadge();
  dismissBanner();
  clearHudEffects();
  clearTimeout(turnLockToastTimer);
  turnLockToastTimer = null;
  updateHudState({
    hudVisible: false,
    flightBannerVisible: false,
    floatingCash: [],
    events: [],
    speechBubble: { visible: false },
    botCallout: { visible: false },
    toast: { visible: false, text: '' },
    isEventLogOpen: false,
    isEmotePopoverOpen: false
  });
  updateModalSlice('leaderboard', { visible: false, pinned: false });
}
