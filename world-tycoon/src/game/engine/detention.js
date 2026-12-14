import { gameState, matchSettings } from '../state.js';
import { playSFX } from '../audio.js';
import { showBotCallout } from '../botCallouts.js';
import { animateStormCapture, ISLAND_TILE } from '../../three/pawns/stormCapture.js';
import { triggerTileButtonPress } from '../../three/board/tilePress.js';
import { resetTokenAfterHop, setTileHighlightRing, showSpeechBubble, updatePlayerTokenPositions3D } from '../../three/scene.js';
import { logEvent, renderCornerHUDs, setPlayerPortraitMood, setStatusPill } from '../../ui/hud.js';
import { animateIslandDetentionBars } from '../../ui/anim.js';

let pending;

export function isDetentionPending(playerIdx) {
  return pending !== undefined && pending.playerIdx === playerIdx && pending.player === gameState.players[playerIdx];
}

export function finishDetention(playerIdx) {
  if (!isDetentionPending(playerIdx)) return;
  const { player, destination, icon, reason } = pending;
  pending = undefined;
  Object.assign(player, { position: ISLAND_TILE, inIsland: true, islandTurns: 0 });
  setTileHighlightRing(ISLAND_TILE, false);
  resetTokenAfterHop(playerIdx);
  triggerTileButtonPress(ISLAND_TILE);
  updatePlayerTokenPositions3D();
  playSFX('island');
  renderCornerHUDs();
  setPlayerPortraitMood(playerIdx, 'shocked', 3500);
  animateIslandDetentionBars(playerIdx);
  if (player.isAI) showBotCallout('jail', playerIdx);
  else showSpeechBubble(`${icon} Detained at ${destination}!`, 2200);
  logEvent(`${icon} <strong>${player.name}</strong> detained at <strong>${destination}</strong> (${reason}).`);
  setStatusPill(`${icon} <strong>${player.name}</strong> detained at ${destination}!`, { isThinking: false, playerIdx });
}

export async function detainPlayer(playerIdx, reason) {
  const player = gameState.players[playerIdx];
  if (!gameState.gameStarted || ['SETUP', 'VICTORY'].includes(gameState.phase)) return false;
  if (!player || playerIdx !== gameState.currentPlayerIdx || isDetentionPending(playerIdx)) return false;
  const desert = matchSettings.boardEdition === 'rajasthan';
  const destination = desert ? 'Desert Jail' : 'Tropical Island';
  const capture = { playerIdx, player, reason, destination, icon: desert ? '🏜️' : '🏝️' };
  pending = capture;
  gameState.phase = 'MOVING';
  const active = () => pending === capture && gameState.gameStarted && gameState.phase === 'MOVING'
    && gameState.currentPlayerIdx === playerIdx && gameState.players[playerIdx] === player;
  try {
    if (player.position !== ISLAND_TILE) {
      setTileHighlightRing(ISLAND_TILE, true);
      showSpeechBubble(desert ? 'Sandstorm! To Desert Jail!' : 'Storm! To Tropical Island!', 3000);
      await animateStormCapture({ playerIdx, origin: player.position, desert, active });
    }
  } catch (error) {
    console.warn('Storm animation interrupted', error);
  }
  if (pending !== capture) return false;
  if (!active()) {
    pending = undefined;
    setTileHighlightRing(ISLAND_TILE, false);
    return false;
  }
  finishDetention(playerIdx);
  return true;
}
