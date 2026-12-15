/**
 * ui/modals/chanceWheel.js
 * Chance wheel canvas rendering, rotation physics, audio ticks, and award popups.
 */

import { BOARD_TILES } from '../../game/data.js';
import { getActiveChancePrizes } from '../../game/engine/chance.js';
import { gameState } from '../../game/state.js';
import { fmtMoney } from '../../game/utils.js';
import { playSFX } from '../../game/audio.js';
import { setStatusPill } from '../hud.js';
import { engineCallbacks, isLobbyScreenActive } from './common.js';
import { animateModalSpringOpen, animateModalSpringClose } from '../anim.js';
import { updateModalSlice, getModalSlice } from '../../svelte/stores/modalStore.js';
import { setPlayerPortraitMood } from '../portraitRenderer.js';
import { finishRemoteChanceDraw, resetChanceSync, trackRemoteChanceDraw } from '../../game/engine/chanceSync.js';
import { networkState, networkCallbacks, broadcastAction, broadcastFullGameState } from '../../network/p2p.js';

import { drawChanceWheelCanvas } from './chanceCanvas.js';
export { drawChanceWheelCanvas };

/* ─────────────────────────────────────────────────────────────────────────────
   CHANCE WHEEL MODAL
───────────────────────────────────────────────────────────────────────────── */
let wheelAngle = 0;
let drawTimer;
let generation = 0;
let isWheelSpinning = false;
let nextDrawId = 0;
let lastRemoteDrawId = 0;

function cancelScheduledDraw() {
  clearTimeout(drawTimer);
  drawTimer = undefined;
}

export function clearChanceTimers() {
  cancelScheduledDraw();
  generation++;
  isWheelSpinning = false;
}

export function resetChanceDraws() {
  clearChanceTimers();
  lastRemoteDrawId = 0;
  resetChanceSync();
}

function isValidIndex(index, length) {
  return Number.isInteger(index) && index >= 0 && index < length;
}

function acceptRemoteDraw(playerIdx, metadata) {
  if (metadata?.drawId === undefined) return !isWheelSpinning;
  return Number.isSafeInteger(metadata.drawId) && metadata.drawId > lastRemoteDrawId &&
    metadata.turnNumber === gameState.turnNumber && playerIdx === gameState.currentPlayerIdx;
}

export function openChanceWheelModal(isDoubles, targetPlayerIdx = null, scheduleDraw = true) {
  if (isLobbyScreenActive()) return;
  clearChanceTimers();
  const pIdx = (targetPlayerIdx !== null && targetPlayerIdx !== undefined)
    ? targetPlayerIdx
    : (gameState.currentPlayerIdx ?? 0);

  gameState.phase = 'MODAL';
  gameState.pendingDoubles = isDoubles;
  if (engineCallbacks.updateUI) engineCallbacks.updateUI();

  // Reset wheel canvas rotation and button
  wheelAngle = 0;
  const canvas = document.getElementById('chance-wheel-canvas') || document.getElementById('canvas-chance-wheel');
  if (canvas) {
    canvas.style.transition = 'none';
    canvas.style.transform = 'rotate(0deg)';
  }

  try {
    drawChanceWheelCanvas();
  } catch (err) {
    console.error('[ChanceWheel] Error drawing canvas:', err);
  }

  const player = (gameState.players && gameState.players[pIdx]) || null;
  const playerName = player ? player.name : `Player ${pIdx + 1}`;
  const isAI = Boolean(player && player.isAI);
  const isLocalUser = !networkState.isMultiplayer || (pIdx === networkState.localPlayerIdx);

  updateModalSlice('chanceWheel', {
    visible: true,
    isSpinning: false,
    isSpectator: !isLocalUser,
    isAI,
    hasWon: false,
    wonPrize: null,
    drawingIdx: -1,
    winnerIdx: -1,
    playerName,
    cardText: 'Drawing a Chance card…'
  });

  setStatusPill(`🃏 Drawing a Chance card for <strong>${playerName}</strong>…`, { isThinking: true, playerIdx: pIdx });
  if (scheduleDraw && (!networkState.isMultiplayer || networkState.isHost)) {
    const turn = gameState.turnNumber;
    drawTimer = setTimeout(() => {
      if (gameState.gameStarted && gameState.phase === 'MODAL' && gameState.turnNumber === turn &&
          gameState.currentPlayerIdx === pIdx && getModalSlice('chanceWheel')?.visible) {
        spinChanceWheel(null, null, pIdx, isDoubles);
      }
    }, 500);
  }

  animateModalSpringOpen('#modal-chance-wheel', '#modal-chance-wheel-card');
  requestAnimationFrame(() => {
    try {
      drawChanceWheelCanvas();
    } catch (e) {
      console.warn('[ChanceWheel] Draw canvas error:', e);
    }
  });
  setTimeout(() => {
    try {
      drawChanceWheelCanvas();
    } catch (e) {}
  }, 60);
}

export function showChanceAwardPopup(prize, onDone, playerIdx = null) {
  clearChanceTimers();
  handleRemoteChancePrize(playerIdx, prize, false);
  if (onDone) onDone();
}

/**
 * Handles incoming ACTION_CHANCE_PRIZE on remote multiplayer peers.
 * If wheel is already spinning or card is already revealed, lets the in-flight
 * animation complete gracefully without killing the modal.
 * If peer missed ACTION_CHANCE_SPIN, displays the revealed won card for 2s.
 */
export function handleRemoteChancePrize(playerIdx, prize, isDoubles = false, forcedPrizeIdx = null, metadata = {}) {
  if (!prize) return;
  const pIdx = playerIdx ?? gameState.currentPlayerIdx;
  if (!acceptRemoteDraw(pIdx, metadata)) return;
  const modal = getModalSlice('chanceWheel');
  if (!metadata.drawId && modal?.visible && (modal.isSpinning || modal.hasWon)) return;
  const prizes = getActiveChancePrizes();
  const prizeIdx = forcedPrizeIdx ?? prizes.findIndex(card => card.label === prize.label && card.type === prize.type);
  const cardIdx = metadata.cardIdx ?? prizeIdx;
  if (!isValidIndex(prizeIdx, prizes.length) || !isValidIndex(cardIdx, prizes.length)) return;
  const base = prizes[prizeIdx];
  if (base.type === 'random_move' && !isValidIndex(prize.target, BOARD_TILES.length)) return;

  openChanceWheelModal(isDoubles, pIdx, false);
  if (metadata.drawId) {
    lastRemoteDrawId = metadata.drawId;
    trackRemoteChanceDraw(metadata.drawId);
  }
  const result = resolveChancePrize(base, pIdx, prize.target).prize;
  return revealChanceWinnerCard(prizeIdx, result, pIdx, isDoubles, true, { ...metadata, cardIdx });
}

/**
 * Resolves a dynamic destination tile for `random_move` Chance cards so both
 * the revealed card UI and all P2P peers show the exact same destination.
 */
function resolveChancePrize(basePrize, playerIdx, forcedTargetTileId = null) {
  if (!basePrize || basePrize.type !== 'random_move') {
    return { prize: basePrize, targetTileId: null };
  }
  const currentPos = gameState.players?.[playerIdx]?.position ?? -1;
  let targetTileId = forcedTargetTileId;
  if (!Number.isInteger(targetTileId) || targetTileId < 0 || targetTileId >= BOARD_TILES.length) {
    const candidates = BOARD_TILES.map((_, idx) => idx).filter(idx => idx !== currentPos);
    targetTileId = candidates[Math.floor(Math.random() * candidates.length)] ?? 0;
  }
  const destTile = BOARD_TILES[targetTileId] || { name: `Tile ${targetTileId + 1}` };
  return {
    targetTileId,
    prize: {
      ...basePrize,
      target: targetTileId,
      label: `Go to ${destTile.name}`,
      title: `Warp to ${destTile.name}!`,
      desc: `Teleport to ${destTile.name} (Tile ${targetTileId + 1})!`
    }
  };
}

export function spinChanceWheel(forcedPrizeIdx = null, forcedSpins = null, pIdx = null, isDoubles = null, isRemote = false, forcedTargetTileId = null, metadata = {}) {
  if (isWheelSpinning || (networkState.isMultiplayer && !networkState.isHost && !isRemote)) return;

  const activePIdx = (pIdx !== null && pIdx !== undefined)
    ? pIdx
    : ((gameState.currentPlayerIdx !== undefined && gameState.currentPlayerIdx !== null) ? gameState.currentPlayerIdx : 0);
  const isDoub = isDoubles !== null ? isDoubles : Boolean(gameState.pendingDoubles);

  const prizes = getActiveChancePrizes();
  const prizeIdx = forcedPrizeIdx !== null ? forcedPrizeIdx : Math.floor(Math.random() * prizes.length);
  const cardIdx = metadata.cardIdx ?? (forcedPrizeIdx === null ? Math.floor(Math.random() * prizes.length) : prizeIdx);
  if (!isValidIndex(prizeIdx, prizes.length) || !isValidIndex(cardIdx, prizes.length)) return;
  if (isRemote && prizes[prizeIdx].type === 'random_move' && metadata.drawId &&
      !isValidIndex(forcedTargetTileId, BOARD_TILES.length)) return;

  const draw = isRemote ? { ...metadata, cardIdx } : {
    drawId: ++nextDrawId, turnNumber: gameState.turnNumber, cardIdx
  };
  cancelScheduledDraw();
  isWheelSpinning = true;
  const token = generation;
  updateModalSlice('chanceWheel', { isSpinning: true, drawingIdx: 0, winnerIdx: -1, wonPrize: null, hasWon: false });
  const rawPrize = prizes[prizeIdx];
  const { prize, targetTileId } = resolveChancePrize(rawPrize, activePIdx, forcedTargetTileId);

  // N slices for angle calculations (if canvas is inspected)
  const N = prizes.length;
  const sliceDeg = 360 / N;
  const targetOffset = (360 - (cardIdx * sliceDeg)) % 360;
  const fullSpins = forcedSpins !== null ? forcedSpins : (5 + Math.floor(Math.random() * 2));
  const currentMod = wheelAngle % 360;
  let forwardDelta = targetOffset - currentMod;
  if (forwardDelta <= 0) forwardDelta += 360;
  wheelAngle += (fullSpins * 360) + forwardDelta;

  // Broadcast draw initiation in multiplayer if this is the active local player's action
  if (networkState.isMultiplayer && !isRemote) {
    broadcastAction('ACTION_CHANCE_SPIN', {
      playerIdx: activePIdx,
      prizeIdx,
      fullSpins,
      ...draw,
      isDoubles: isDoub,
      ...(targetTileId !== null ? { targetTileId } : {})
    });
  }

  const canvas = document.getElementById('chance-wheel-canvas') || document.getElementById('canvas-chance-wheel');
  if (canvas) {
    canvas.style.transition = 'transform 2000ms cubic-bezier(0.12, 0.9, 0.25, 1)';
    canvas.style.transform = `rotate(${wheelAngle}deg)`;
  }

  // Animate spotlight sweep across cards in fan deck
  const totalSweepMs = 2000;
  const startTime = Date.now();
  let sweepStep = 0;

  function scheduleNextSweep() {
    if (token !== generation) return;
    const elapsed = Date.now() - startTime;
    if (elapsed >= totalSweepMs - 100) return;

    sweepStep++;
    const curIdx = sweepStep % N;
    updateModalSlice('chanceWheel', { drawingIdx: curIdx });
    playSFX('wheelTick', 0.6);

    const progress = elapsed / totalSweepMs;
    const interval = 65 + Math.pow(progress, 2.2) * 200;
    setTimeout(scheduleNextSweep, interval);
  }
  scheduleNextSweep();

  setTimeout(async () => {
    if (token === generation && gameState.phase !== 'VICTORY') await revealChanceWinnerCard(prizeIdx, prize, activePIdx, isDoub, isRemote, draw);
  }, 2050);
}

/**
 * Reveals the won Chance card with 3D flip, outcome audio, and status pill.
 * Synchronized across active player and remote multiplayer spectators.
 */
export async function revealChanceWinnerCard(prizeIdx, prize, activePIdx, isDoubles, isRemote = false, draw = {}) {
  if (isLobbyScreenActive() || !isValidIndex(prizeIdx, getActiveChancePrizes().length)) return;
  cancelScheduledDraw();
  isWheelSpinning = true;
  const token = generation;

  const player = (gameState.players && gameState.players[activePIdx]) || null;
  const playerName = player ? player.name : `Player ${activePIdx + 1}`;

  // Lock in the winner card and trigger 3D Flip in Svelte
  updateModalSlice('chanceWheel', {
    isSpinning: false,
    drawingIdx: -1,
    winnerIdx: draw.cardIdx ?? prizeIdx
  });

  playSFX('wheelLock');

  // Trigger outcome sound
  if (prize.type === 'island') {
    playSFX('island');
  } else if (prize.type === 'tax') {
    playSFX('payRent');
  } else if (prize.type === 'cash') {
    playSFX('jackpot');
  } else {
    playSFX('jackpot', 0.8);
  }

  // Trigger emotional reaction on active player's portrait
  if (prize.type === 'tax') {
    setPlayerPortraitMood(activePIdx, 'crying', 3500);
  } else if (prize.type === 'island') {
    setPlayerPortraitMood(activePIdx, 'shocked', 3500);
  } else if (prize.type === 'cash' && prize.amount >= 300000) {
    setPlayerPortraitMood(activePIdx, 'smug', 3500);
  } else {
    setPlayerPortraitMood(activePIdx, 'cheering', 3500);
  }

  // Format prize details clearly for the outcome banner
  let icon = prize.icon || '🎁';
  let title = prize.label.toUpperCase();
  let tag = prize.sub || 'CHANCE';
  if (prize.type === 'cash') {
    icon = prize.amount >= 300000 ? '💰' : '💎';
    title = `+${fmtMoney(prize.amount)} CASH!`;
    tag = 'CASH GRANT';
  } else if (prize.type === 'tax') {
    icon = '⚠️';
    title = `TAX AUDIT: -${fmtMoney(prize.amount)}`;
    tag = 'LUXURY TAX AUDIT';
  } else if (prize.type === 'island') {
    icon = '🏝️';
    title = 'DETAINED ON ISLAND!';
    tag = 'DETENTION SURPRISE';
  } else if (prize.type === 'move') {
    icon = prize.target === 0 ? '🚀' : '✈️';
    title = prize.target === 0 ? 'EXPRESS JET TO START!' : 'WORLD TOUR FLIGHT!';
    tag = 'BOARD WARP';
  } else if (prize.type === 'random_move') {
    const destName = BOARD_TILES[prize.target]?.name || 'RANDOM TILE';
    icon = prize.icon || '🌀';
    title = `GO TO ${destName.toUpperCase()}!`;
    tag = 'MYSTERY WARP';
  } else if (prize.type === 'upgrade') {
    icon = prize.icon || '🏗️';
    title = (prize.title || prize.label || 'FREE UPGRADE').toUpperCase();
    tag = prize.sub || 'FREE UPGRADE';
  }

  // Highlight the result in modalStore
  updateModalSlice('chanceWheel', {
    hasWon: true,
    playerName,
    wonPrize: {
      icon,
      tag,
      label: prize.label,
      title,
      desc: prize.desc || prize.label,
      themeColor: prize.themeColor || prize.color || '#f59e0b'
    }
  });

  setStatusPill(`🌈 <strong>${playerName}</strong> drew Chance: <strong>${prize.label}</strong>!`, { isThinking: false, playerIdx: activePIdx });

  // Broadcast outcome in multiplayer if this is the active local player's action
  if (networkState.isMultiplayer && !isRemote) {
    broadcastAction('ACTION_CHANCE_PRIZE', {
      playerIdx: activePIdx,
      prize,
      prizeIdx,
      ...draw,
      ...(prize.type === 'random_move' ? { targetTileId: prize.target } : {}),
      isDoubles
    });
  }

  // Wait 2.0s so all players can comfortably read and appreciate the revealed card
  await new Promise(r => setTimeout(r, 2000));
  if (token !== generation || gameState.phase === 'VICTORY' || isLobbyScreenActive()) return;

  await new Promise(resolve => {
    animateModalSpringClose('#modal-chance-wheel', '#modal-chance-wheel-card', resolve);
  });
  if (token !== generation || isLobbyScreenActive()) return;
  updateModalSlice('chanceWheel', { visible: false, isSpinning: false, hasWon: false, wonPrize: null, drawingIdx: -1, winnerIdx: -1 });
  try {
    await engineCallbacks.applyChancePrize?.(activePIdx, prize, isDoubles, isRemote, false);
  } finally {
    if (token === generation) isWheelSpinning = false;
    if (draw.drawId && isRemote) {
      const snapshot = finishRemoteChanceDraw(draw.drawId);
      if (snapshot) networkCallbacks.onSyncState?.(snapshot.state, snapshot.seq);
    } else if (draw.drawId && networkState.isMultiplayer && networkState.isHost && gameState.gameStarted) {
      gameState.resolvedChanceDrawId = Math.max(gameState.resolvedChanceDrawId ?? 0, draw.drawId);
      broadcastFullGameState();
    }
  }
}

export function executeRemoteChanceSpin(playerIdx, prizeIdx, fullSpins, isDoubles, targetTileId = null, metadata = {}) {
  const prizes = getActiveChancePrizes();
  if (!acceptRemoteDraw(playerIdx, metadata) || !isValidIndex(prizeIdx, prizes.length) ||
      !isValidIndex(metadata.cardIdx ?? prizeIdx, prizes.length)) return;
  if (metadata.drawId && prizes[prizeIdx].type === 'random_move' && !isValidIndex(targetTileId, BOARD_TILES.length)) return;
  openChanceWheelModal(isDoubles, playerIdx, false);
  if (metadata.drawId) {
    lastRemoteDrawId = metadata.drawId;
    trackRemoteChanceDraw(metadata.drawId);
  }
  spinChanceWheel(prizeIdx, fullSpins, playerIdx, isDoubles, true, targetTileId, metadata);
}

if (typeof window !== 'undefined') {
  window.openChanceWheelModal = openChanceWheelModal;
  window.spinChanceWheel = spinChanceWheel;
  window.showChanceAwardPopup = showChanceAwardPopup;
  window.handleRemoteChancePrize = handleRemoteChancePrize;
  window.revealChanceWinnerCard = revealChanceWinnerCard;
  window.drawChanceWheelCanvas = drawChanceWheelCanvas;
  window.executeRemoteChanceSpin = executeRemoteChanceSpin;
  window.clearChanceTimers = clearChanceTimers;
}
