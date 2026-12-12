/**
 * game/engine/strategies/AirportLandingStrategy.js
 * Strategy for landing on World Tour Airport tile.
 */

import { updateHudState } from '../../../svelte/stores/hudStore.js';
import { ITileLandingStrategy } from './ITileLandingStrategy.js';
import { quoteCityPrice } from '../../economyBoost.js';
import { BOARD_TILES } from '../../data.js';
import { gameState, matchSettings, isHumanTurnActionable } from '../../state.js';
import { showSpeechBubble, setFlightModeHighlights } from '../../../three/scene.js';
import { updateRollButtonsUI, setStatusPill } from '../../../ui/hud.js';
import { networkState, broadcastFullGameState } from '../../../network/p2p.js';
import { checkNearMonopolyGroup, isTeammate } from '../../rules.js';
import { getAICityPurchaseReserve, getAIOwnedCityUpgradeReserve } from './aiPropertyDecisions.js';
import { executeWorldTourFlight } from '../flight.js';

export function chooseStrategicFlightDestination(playerIdx, playerCash) {
  let destination = 0;
  let bestScore = 0;
  for (const tile of BOARD_TILES) {
    if (tile.type !== 'city' && tile.type !== 'resort') continue;
    const owner = gameState.properties[tile.id]?.owner ?? null;
    let score = 0;
    if (owner === null && playerCash >= quoteCityPrice(tile).price + getAICityPurchaseReserve(playerIdx, tile)) {
      const ownSet = checkNearMonopolyGroup(playerIdx, tile.group);
      const blocksOpponent = gameState.players.some((opponent, idx) =>
        idx !== playerIdx && !opponent.bankrupt && !isTeammate(idx, playerIdx) &&
        checkNearMonopolyGroup(idx, tile.group).missingTile?.id === tile.id);
      const priority = ownSet.missingTile?.id === tile.id ? 3 : blocksOpponent ? 2 : 1;
      score = priority * 1000000 + tile.rent[0] + ownSet.ownedCount * 25000;
    } else if (tile.type === 'city' && tile.houseCost > 0 &&
        (owner === playerIdx || isTeammate(owner, playerIdx))) {
      const level = gameState.properties[tile.id].level || 0;
      const reserve = owner === playerIdx ? getAIOwnedCityUpgradeReserve(playerIdx, tile) : 300000;
      if (level < 4 && playerCash >= quoteCityPrice(tile, 1).price + reserve) {
        score = Math.max(0, (tile.rent[level + 1] || 0) - tile.rent[level]);
      }
    }
    if (score > bestScore) {
      bestScore = score;
      destination = tile.id;
    }
  }
  return destination;
}

export class AirportLandingStrategy extends ITileLandingStrategy {
  constructor(tileLandingEvaluator) {
    super();
    this.tileLandingEvaluator = tileLandingEvaluator;
  }

  async execute(context) {
    const { playerIdx, player } = context;

    if (player.isAI) {
      if (networkState.isMultiplayer && !networkState.isHost) {
        showSpeechBubble(`✈️ ${player.name} landed on World Tour! Planning flight...`, 2500);
        return;
      }
      showSpeechBubble(`✈️ ${player.name} landed on World Tour! Planning flight...`, 2500);
      await new Promise(r => setTimeout(r, Math.max(200, Math.round(900 / (matchSettings.gameSpeed || 1)))));
      const dest = chooseStrategicFlightDestination(playerIdx, player.cash);
      await executeWorldTourFlight(dest, false, playerIdx, this.tileLandingEvaluator);
      return;
    }

    // Dismiss any open deed inspector so it never interferes with destination selection
    if (typeof window !== 'undefined' && typeof window.closeInspectorModal === 'function') {
      window.closeInspectorModal();
    }

    // Synchronize WORLD_TOUR phase globally across Host, active player, and remote spectators
    gameState.phase = 'WORLD_TOUR';

    if (networkState.isMultiplayer && networkState.isHost) {
      broadcastFullGameState();
    }

    const isLocalHumanTurn = !networkState.isMultiplayer || (playerIdx === networkState.localPlayerIdx);

    if (isLocalHumanTurn) {
      setFlightModeHighlights(true);
      updateHudState({ flightBannerVisible: true });
      showSpeechBubble('Click any tile to fly there!', 4000);
      setStatusPill(`✈️ <strong>${player.name}</strong>: Click any tile on the board to fly immediately!`, { isThinking: false, playerIdx });
      updateRollButtonsUI(isHumanTurnActionable());
    } else {
      setFlightModeHighlights(false);
      updateHudState({ flightBannerVisible: false });
      showSpeechBubble(`${player.name} is choosing a flight destination...`, 3500);
      setStatusPill(`✈️ Waiting for <strong>${player.name}</strong> to choose flight destination...`, { isThinking: true, playerIdx });
      updateRollButtonsUI(false);
    }
  }
}
