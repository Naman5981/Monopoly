/**
 * three/pawns/speech.js
 * Speech and reaction emote bubbles floating dynamically above player pawns with screen projection.
 */

import * as THREE from 'three';
import { context } from '../core/context.js';
import { gameState } from '../../game/state.js';
import { PLAYER_THEMES } from '../../game/data.js';
import { updateHudState } from '../../svelte/stores/hudStore.js';

let hideBubbleTimer = null;
let hideBotCalloutTimer = null;
let activeBubblePlayerIdx = null;
let activeBotCalloutPlayerIdx = null;
let bubbleKeySeq = 0;
let botCalloutKeySeq = 0;
const projectedWorldPos = new THREE.Vector3();

function projectPawnBubble(elementId, targetIdx) {
  const bubble = document.getElementById(elementId);
  if (!bubble || bubble.classList.contains('hidden')) return;

  const activeMesh = context.playerMeshes[targetIdx];
  if (!activeMesh || !context.camera) return;

  activeMesh.getWorldPosition(projectedWorldPos);
  projectedWorldPos.y += 1.95;
  projectedWorldPos.project(context.camera);

  if (projectedWorldPos.z > 1) return;

  const rawX = (projectedWorldPos.x * 0.5 + 0.5) * window.innerWidth;
  const rawY = (-projectedWorldPos.y * 0.5 + 0.5) * window.innerHeight;
  const isCompactLandscape = window.innerHeight <= 560 && window.innerWidth > window.innerHeight;
  const edgePadX = isCompactLandscape ? Math.min(200, Math.round(window.innerWidth * 0.30)) : 130;
  const screenX = Math.round(Math.max(edgePadX, Math.min(window.innerWidth - edgePadX, rawX)));
  const screenY = Math.round(Math.max(76, Math.min(window.innerHeight - 36, rawY)));

  bubble.style.transform = `translate3d(${screenX}px, ${screenY}px, 0) translate(-50%, -100%)`;
}

/**
 * Projects 3D world position of the speaking/active player token and active bot callout
 * onto 2D screen coordinates with viewport edge clamping.
 */
export function updateSpeechBubbleScreenPosition() {
  if (typeof document === 'undefined') return;
  const speechTarget = (activeBubblePlayerIdx !== null && activeBubblePlayerIdx !== undefined)
    ? activeBubblePlayerIdx
    : gameState.currentPlayerIdx;
  projectPawnBubble('token-speech-bubble', speechTarget);

  if (activeBotCalloutPlayerIdx !== null && activeBotCalloutPlayerIdx !== undefined) {
    projectPawnBubble('bot-callout-bubble', activeBotCalloutPlayerIdx);
  }
}

/**
 * Displays a dedicated bot trash-talk callout anchored to the bot's 3D token,
 * independent of routine turn/chance speech bubbles.
 * @param {string} text
 * @param {number} playerIdx
 * @param {string} colorHex
 * @param {number} duration
 */
export function showBotCalloutBubble(text, playerIdx, colorHex = '#f97316', duration = 3500) {
  activeBotCalloutPlayerIdx = playerIdx;
  botCalloutKeySeq++;

  updateHudState({
    botCallout: {
      visible: true,
      text,
      colorHex,
      playerIdx,
      key: botCalloutKeySeq
    }
  });

  if (typeof document !== 'undefined') {
    const bubble = document.getElementById('bot-callout-bubble');
    if (bubble) {
      bubble.classList.remove('hidden');
      projectPawnBubble('bot-callout-bubble', playerIdx);
    }
  }

  if (hideBotCalloutTimer) clearTimeout(hideBotCalloutTimer);
  hideBotCalloutTimer = setTimeout(() => {
    activeBotCalloutPlayerIdx = null;
    updateHudState({
      botCallout: {
        visible: false,
        text: '',
        colorHex,
        playerIdx: null,
        key: botCalloutKeySeq
      }
    });
    if (typeof document !== 'undefined') {
      const bubble = document.getElementById('bot-callout-bubble');
      if (bubble) bubble.classList.add('hidden');
    }
  }, duration);
}

/**
 * Displays speech text / emote reaction anchored to a player's 3D token.
 * Skips overwriting if a bot callout is currently active on the exact same pawn.
 * @param {string} text
 * @param {number} duration - Time in milliseconds before auto-hide
 * @param {{ playerIdx?: number|null, colorHex?: string, isBotCallout?: boolean }} [options]
 */
export function showSpeechBubble(text, duration = 2600, options = {}) {
  const pIdx = (options.playerIdx !== undefined && options.playerIdx !== null)
    ? options.playerIdx
    : gameState.currentPlayerIdx;

  if (activeBotCalloutPlayerIdx !== null && activeBotCalloutPlayerIdx === pIdx && !options.isBotCallout) {
    return;
  }

  const player = gameState.players?.[pIdx];
  const colorHex = options.colorHex || player?.colorHex || PLAYER_THEMES[pIdx]?.colorHex || '#f97316';
  const isBotCallout = Boolean(options.isBotCallout ?? player?.isAI);

  activeBubblePlayerIdx = pIdx;
  bubbleKeySeq++;

  updateHudState({
    speechBubble: {
      visible: true,
      text,
      colorHex,
      playerIdx: pIdx,
      isBotCallout,
      key: bubbleKeySeq
    }
  });

  if (typeof document !== 'undefined') {
    const bubble = document.getElementById('token-speech-bubble');
    if (bubble) {
      bubble.classList.remove('hidden');
      updateSpeechBubbleScreenPosition();
    }
  }

  if (hideBubbleTimer) clearTimeout(hideBubbleTimer);
  hideBubbleTimer = setTimeout(() => {
    activeBubblePlayerIdx = null;
    updateHudState({
      speechBubble: {
        visible: false,
        text: '',
        colorHex,
        playerIdx: null,
        isBotCallout: false,
        key: bubbleKeySeq
      }
    });
    if (typeof document !== 'undefined') {
      const bubble = document.getElementById('token-speech-bubble');
      if (bubble) bubble.classList.add('hidden');
    }
  }, duration);
}
