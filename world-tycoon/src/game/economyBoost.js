import { gameState } from './state.js';

export const ECONOMY_GRANT = 100_000;

export function createEconomyBoost(durationMinutes, random = Math.random) {
  const draw = random();
  return {
    round: 1,
    triggerSecond: durationMinutes > 0 ? Math.ceil(durationMinutes * 60 * (0.35 + draw * 0.2)) : null,
    triggerRound: durationMinutes > 0 ? null : 4 + Math.floor(draw * 3),
    startedRound: null,
    roundsLeft: 0,
    paidRounds: {}
  };
}

export function advanceEconomyBoost(boost, wrapped, elapsedSeconds, playerIdx, player) {
  if (!boost) return { started: false, ended: false, granted: false };
  const previousRemaining = boost.roundsLeft;
  if (wrapped) {
    boost.round++;
    if (boost.startedRound === null && (boost.triggerSecond === null
      ? boost.round >= boost.triggerRound
      : elapsedSeconds >= boost.triggerSecond)) {
      boost.startedRound = boost.round;
    }
    if (boost.startedRound !== null) {
      boost.roundsLeft = Math.max(0, 2 - (boost.round - boost.startedRound));
    }
  }
  const granted = Boolean(boost.roundsLeft && player && !player.bankrupt && boost.paidRounds[playerIdx] !== boost.round);
  if (granted) {
    boost.paidRounds[playerIdx] = boost.round;
    player.cash += ECONOMY_GRANT;
  }
  return {
    started: !previousRemaining && boost.roundsLeft > 0,
    ended: previousRemaining > 0 && !boost.roundsLeft,
    granted
  };
}

export function quoteCityPrice(tile, levels = 0) {
  const original = levels ? (tile?.houseCost || 0) * levels : tile?.price || 0;
  const active = gameState.gameStarted && gameState.phase !== 'VICTORY' && gameState.economyBoost?.roundsLeft > 0;
  const price = active && tile?.type === 'city' ? Math.round(original * 0.8) : original;
  return { original, price, savings: original - price };
}
