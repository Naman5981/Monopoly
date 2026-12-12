import { gameState } from '../../game/state.js';
import { playSFX } from '../../game/audio.js';
import { updateHudState } from '../../svelte/stores/hudStore.js';
import { logEvent } from './statusPill.js';

let noticeTimer;

export function syncEconomyBoostHUD({ started = false, ended = false } = {}) {
  const roundsLeft = gameState.gameStarted && gameState.phase !== 'VICTORY'
    ? gameState.economyBoost?.roundsLeft || 0 : 0;
  updateHudState({ economyBoostRounds: roundsLeft });
  if (!started && !ended) {
    if (!gameState.economyBoost || !gameState.gameStarted || gameState.phase === 'VICTORY') {
      clearTimeout(noticeTimer);
      updateHudState({ economyBoostNotice: '' });
    }
    return;
  }
  const notice = started ? 'Economy Boost' : 'Economy Boost ended';
  updateHudState({ economyBoostNotice: notice });
  logEvent(started ? 'Economy Boost began. City purchases and upgrades are 20% off for two rounds.' : notice);
  if (started) playSFX('economyBoost');
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => updateHudState({ economyBoostNotice: '' }), 3600);
}
