/**
 * game/engine/flight.js
 * World Tour airline flight mode, intermediate START bonuses, and 3D flight animations.
 */

import { updateHudState } from '../../svelte/stores/hudStore.js';
import { BOARD_TILES } from '../data.js';
import { gameState, matchSettings } from '../state.js';
import { playSFX } from '../audio.js';
import { animateWorldTourJet } from '../../three/pawns/airportJet.js';
import {
  resetTokenAfterHop,
  updatePlayerTokenPositions3D,
  showSpeechBubble,
  getTileWorldPosition,
  setTileHighlightRing,
  setFlightModeHighlights
} from '../../three/scene.js';
import { renderCornerHUDs, spawnFloatingCashOnHUD, logEvent } from '../../ui/hud.js';
import { spawnAnimatedReaction } from '../../three/effects.js';
import { networkState, broadcastAction } from '../../network/p2p.js';
import { animateBoardingPassZoom, animateGoSalaryStream } from '../../ui/anim.js';

function awardWorldTourStartSalary(player, playerIdx) {
  player.cash += 250000;
  playSFX('cash', 1.0, getTileWorldPosition(0));
  spawnAnimatedReaction('cash');
  spawnFloatingCashOnHUD(playerIdx, '+250K Passed START', true);
  animateGoSalaryStream(playerIdx, '+250K');
  logEvent(`🚩 <strong>${player.name}</strong> passed START on World Tour and collected <strong>250K</strong> salary!`);
  renderCornerHUDs();
}

export async function executeWorldTourFlight(destTileId, isRemote = false, explicitPlayerIdx = null, evaluateLandingFn = null) {
  if (!Number.isInteger(destTileId) || destTileId < 0 || destTileId >= BOARD_TILES.length) {
    console.warn('[WorldTour] Invalid destination tile:', destTileId);
    return;
  }
  if (BOARD_TILES[destTileId]?.type === 'festival') {
    console.warn('[WorldTour] Festival tile is blocked as a World Tour destination:', destTileId);
    return;
  }

  setFlightModeHighlights(false);
  updateHudState({ flightBannerVisible: false });
  if (typeof window !== 'undefined' && typeof window.closeInspectorModal === 'function') {
    window.closeInspectorModal();
  }

  const pIdx = explicitPlayerIdx !== null ? explicitPlayerIdx : gameState.currentPlayerIdx;
  const p = gameState.players[pIdx];
  if (!p) return;

  // IMPORTANT: Lock phase to MOVING so background loops and tile depression resets never override flight position
  gameState.phase = 'MOVING';

  if (networkState.isMultiplayer && !isRemote) {
    broadcastAction('ACTION_WORLD_TOUR', { playerIdx: pIdx, destTileId });
  }

  showSpeechBubble(`✈️ Flying to ${BOARD_TILES[destTileId].name}...`, 3500);
  logEvent(`✈️ <strong>${p.name}</strong> took off on flight toward <strong>${BOARD_TILES[destTileId].name}</strong>!`);
  animateBoardingPassZoom(BOARD_TILES[destTileId].name);

  const startPos = p.position;
  playSFX('flight', 1.0, getTileWorldPosition(startPos));
  setTileHighlightRing(destTileId, true);

  const turnNumber = gameState.turnNumber;
  const active = () => gameState.gameStarted && gameState.phase !== 'SETUP' && gameState.phase !== 'VICTORY'
    && gameState.turnNumber === turnNumber && gameState.players[pIdx] === p;
  let salaryAwarded = false;
  function onPassStart() {
    if (salaryAwarded) return;
    salaryAwarded = true;
    awardWorldTourStartSalary(p, pIdx);
  }
  try {
    await animateWorldTourJet({ playerIdx: pIdx, origin: startPos, destination: destTileId, active, onPassStart });
  } catch (error) {
    console.error('[WorldTour] Flight animation error, recovering token position:', error);
  }
  if (!active()) return;
  if (destTileId > 0 && destTileId < startPos) onPassStart();

  p.position = destTileId;
  resetTokenAfterHop(pIdx);
  updatePlayerTokenPositions3D();
  playSFX('hop', 1.0, getTileWorldPosition(destTileId));
  showSpeechBubble(`🛬 Landed in ${BOARD_TILES[destTileId].name}!`, 2200);
  setTileHighlightRing(destTileId, false);
  renderCornerHUDs();

  gameState.upgradesThisVisit = 0;
  await new Promise(r => setTimeout(r, Math.max(120, Math.round(350 / (matchSettings.gameSpeed || 1)))));

  if (!active()) return;
  if (typeof evaluateLandingFn === 'function') {
    await evaluateLandingFn(pIdx, false);
  } else if (window.evaluateTileLanding) {
    await window.evaluateTileLanding(pIdx, false);
  }
}
