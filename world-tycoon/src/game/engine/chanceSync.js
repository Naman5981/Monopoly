import { gameState } from '../state.js';
import { networkState } from '../../network/p2pState.js';

let pending;

export function trackRemoteChanceDraw(drawId) {
  pending = { drawId, turn: gameState.turnNumber, finished: false };
}

export function deferChanceSync(state, seq) {
  if (!pending || networkState.isHost) return false;
  if (networkState.isReconnecting || pending.turn !== gameState.turnNumber ||
      state.turnNumber > pending.turn || ['VICTORY', 'SETUP'].includes(state.phase)) {
    pending = undefined;
    return false;
  }
  if (state.resolvedChanceDrawId < pending.drawId || !state.resolvedChanceDrawId) return true;
  if (pending.finished) {
    pending = undefined;
    return false;
  }
  if (!pending.snapshot || seq == null || pending.snapshot.seq == null || seq >= pending.snapshot.seq) {
    pending.snapshot = { state, seq };
  }
  return true;
}

export function finishRemoteChanceDraw(drawId) {
  if (pending?.drawId !== drawId) return undefined;
  if (!pending.snapshot) {
    pending.finished = true;
    return undefined;
  }
  const snapshot = pending.snapshot;
  pending = undefined;
  return snapshot;
}

export function resetChanceSync() {
  pending = undefined;
}
