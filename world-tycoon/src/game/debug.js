/**
 * game/debug.js
 * Developer & QA Testing Suite Facade for World Tycoon: Global Edition.
 * Deconstructed into modular sub-modules:
 * - game/debug/actions.js: Core debug operations (dice, cash, ownership, teleportation, turns)
 * - game/debug/scenarios.js: 1-click test scenarios for QA validation
 */

import { gameState, debugState, matchSettings } from './state.js';
import { BUILD_CONFIG, isLocalDevEnvironment } from './buildConfig.js';
import {
  ensureGameStarted,
  debugRoll,
  debugTeleport,
  debugSetPropertyOwner,
  debugSetPropertyLevel,
  debugToggleFestivalBoost,
  debugGrantMonopoly,
  debugClearGroup,
  debugAdjustCash,
  debugSetCash,
  debugToggleIsland,
  debugForceTurn,
  debugAdvanceTurn,
  debugToggleFreezeAI,
  debugStepAI,
  debugTriggerChancePrize,
  debugAdjustFestivalPot,
  debugTriggerFestivalJackpot,
  debugTriggerVictory
} from './debug/actions.js';

import { debugRunScenario } from './debug/scenarios.js';

import { toggleDebugStoreVisible } from '../svelte/stores/debugStore.js';

export * from './debug/actions.js';
export * from './debug/scenarios.js';

export function printDebugHelp() {
  console.log(`
%c================ WORLD TYCOON DEBUG COMMANDS ================%c
  debug.roll(d1, d2, [playerIdx])      - Roll specific dice (e.g. debug.roll(6, 6))
  debug.teleport(tileId, [trigger])     - Teleport active player to tile 0..31
  debug.hop(tileId, [playerIdx])        - Hop step-by-step to tile
  debug.buy(tileId, [playerIdx], [lvl]) - Buy property & set building level (0..4)
  debug.level(tileId, level)            - Set city level (0=vacant, 1=1house, 2=2houses, 3=hotel, 4=landmark)
  debug.monopoly('brown', [pIdx], [lvl])- Grant full color group monopoly
  debug.cash(playerIdx, amount)         - Set exact cash (e.g. debug.cash(0, 5000000))
  debug.addCash(playerIdx, delta)       - Add/subtract cash (+500000, -200000)
  debug.jail([playerIdx])               - Put player in Island detention
  debug.freeJail([playerIdx])           - Release player from Island
  debug.forceTurn(playerIdx)            - Give active turn to player
  debug.nextTurn()                      - Skip to next turn
  debug.freezeAI(true|false)            - Pause AI autoplay to inspect state
  debug.stepAI()                        - Step AI turn once
  debug.chance([prizeIdx])              - Trigger chance card or open wheel
  debug.festivalWin([playerIdx])        - Win festival jackpot + boost city
  debug.victory([playerIdx])            - Trigger victory celebration
  debug.scenario('rent-squeeze')        - Load preset scenario ('rent-squeeze' | 'island-bail' | 'monopoly-ready' | 'world-tour' | 'festival-jackpot' | 'pass-start')
  debug.toggleUI()                      - Toggle floating debug panel UI
  debug.state()                         - Inspect raw reactive game state
%c=============================================================%c
`, 'color:#f59e0b; font-weight:bold;', '', 'color:#f59e0b; font-weight:bold;', '');
}

/**
 * Initialize Developer & QA Testing Suite
 */
export function initDebugSuite() {
  const isDebugAllowed = isLocalDevEnvironment() &&
    BUILD_CONFIG?.DEBUG_ENABLED !== false &&
    (typeof __DEBUG_ALLOWED__ === 'undefined' || __DEBUG_ALLOWED__ !== false);

  if (!isDebugAllowed) {
    // Production / Vercel / CI Release Build: completely disable debug suite
    window.toggleDebugPanel = () => {};
    if (window.debug) delete window.debug;
    if (window.WorldTycoonDebug) delete window.WorldTycoonDebug;

    return;
  }

  // Expose handy console API
  window.debug = {
    help: printDebugHelp,
    roll: (d1, d2, pIdx = null) => debugRoll(d1, d2, pIdx),
    teleport: (tileId, triggerLanding = true, pIdx = null) => debugTeleport(pIdx ?? gameState.currentPlayerIdx, tileId, triggerLanding),
    hop: (tileId, pIdx = null) => debugTeleport(pIdx ?? gameState.currentPlayerIdx, tileId, true, true),
    buy: (tileId, pIdx = null, level = 0, charge = false) => {
      debugSetPropertyOwner(tileId, pIdx ?? gameState.currentPlayerIdx, charge);
      if (level > 0) debugSetPropertyLevel(tileId, level);
    },
    level: (tileId, level) => debugSetPropertyLevel(tileId, level),
    monopoly: (groupKey, pIdx = null, level = 0) => debugGrantMonopoly(groupKey, pIdx ?? gameState.currentPlayerIdx, level),
    cash: (pIdx, amt) => debugSetCash(pIdx, amt),
    addCash: (pIdx, delta) => debugAdjustCash(pIdx, delta),
    jail: (pIdx = null) => debugToggleIsland(pIdx ?? gameState.currentPlayerIdx, true),
    freeJail: (pIdx = null) => debugToggleIsland(pIdx ?? gameState.currentPlayerIdx, false),
    forceTurn: (pIdx) => debugForceTurn(pIdx),
    nextTurn: () => debugAdvanceTurn(),
    freezeAI: (val) => debugToggleFreezeAI(val),
    stepAI: () => debugStepAI(),
    chance: (prizeIdx = null, pIdx = null) => debugTriggerChancePrize(prizeIdx, pIdx ?? gameState.currentPlayerIdx),
    festivalWin: (pIdx = null) => debugTriggerFestivalJackpot(pIdx ?? gameState.currentPlayerIdx),
    victory: (pIdx = null) => debugTriggerVictory(pIdx ?? gameState.currentPlayerIdx),
    leaderboard: () => window.toggleLeaderboardModal?.(),
    scenario: (key) => debugRunScenario(key),
    toggleUI: () => toggleDebugStoreVisible(),
    state: () => ({ gameState, debugState, matchSettings })
  };

  window.WorldTycoonDebug = window.debug;
  window.toggleDebugPanel = toggleDebugStoreVisible;

  console.log(
    '%c🛠️ WORLD TYCOON DEBUG SUITE READY!%c Press %c` (backtick)%c or %cF2%c or click %c[DEBUG]%c, or type %cdebug.help()%c in console.',
    'background:#f59e0b; color:#0f172a; font-weight:bold; padding:4px 8px; border-radius:4px;',
    'color:#94a3b8;',
    'background:#1e293b; color:#38bdf8; font-weight:bold; padding:2px 4px; border-radius:3px;',
    'color:#94a3b8;',
    'background:#1e293b; color:#38bdf8; font-weight:bold; padding:2px 4px; border-radius:3px;',
    'color:#94a3b8;',
    'background:#f59e0b; color:#0f172a; font-weight:bold; padding:2px 4px; border-radius:3px;',
    'color:#94a3b8;',
    'background:#1e293b; color:#4ade80; font-weight:bold; padding:2px 4px; border-radius:3px;',
    'color:#94a3b8;'
  );
}
