import { gameState } from '../state.js';
import { resetTokenAfterHop, flyPlayerStepAnimation, setTileHighlightRing, showSpeechBubble, updatePlayerTokenPositions3D } from '../../three/scene.js';
import { BOARD_TILES } from '../data.js';
import { getTileWorldPosition } from '../../three/board/coords.js';
import { forwardTileRoute } from '../../three/board/forwardRoute.js';
import { isReducedMotion } from '../../ui/anim/common.js';
import { playSFX } from '../audio.js';
import { renderCornerHUDs } from '../../ui/hud.js';

let pendingArrival;

async function animateApproach({ playerIdx, origin, destination, active }) {
  if (isReducedMotion()) return;
  const route = forwardTileRoute(origin, destination, BOARD_TILES.length);
  const steps = route.length - 1;
  for (let step = 0; step < steps && active(); step++) {
    const from = getTileWorldPosition(route[step]);
    const to = getTileWorldPosition(route[step + 1]);
    await flyPlayerStepAnimation(playerIdx, from, to, step, steps, route[step + 1]);
  }
}

export function getChanceAirportArrival(playerIdx) {
  return pendingArrival && pendingArrival.playerIdx === playerIdx && pendingArrival.active() ? pendingArrival.promise : undefined;
}

export async function flyChanceCardToAirport({ playerIdx, destination, evaluateLanding }) {
  const player = gameState.players[playerIdx];
  if (!player || playerIdx !== gameState.currentPlayerIdx || getChanceAirportArrival(playerIdx)) return false;
  const turnNumber = gameState.turnNumber;
  const active = () => gameState.gameStarted && gameState.phase === 'MOVING'
    && gameState.currentPlayerIdx === playerIdx && gameState.turnNumber === turnNumber
    && gameState.players[playerIdx] === player;
  let resolveArrival;
  const promise = new Promise(resolve => { resolveArrival = resolve; });
  const arrival = { playerIdx, active, promise };
  pendingArrival = arrival;
  let landed = false;
  try {
    showSpeechBubble('✈️ Flying to World Tour Airport!', 3500);
    try {
      await animateApproach({ playerIdx, origin: player.position, destination, active });
    } catch (error) {
      console.warn('Chance airport animation failed', error);
    }
    if (!active()) return false;
    player.position = destination;
    resetTokenAfterHop(playerIdx);
    updatePlayerTokenPositions3D();
    playSFX('hop');
    renderCornerHUDs();
    setTileHighlightRing(destination, false);
    await evaluateLanding();
    landed = true;
    return true;
  } finally {
    if (pendingArrival === arrival) {
      pendingArrival = undefined;
      if (active()) setTileHighlightRing(destination, false);
    }
    resolveArrival(landed);
  }
}
