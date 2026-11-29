/**
 * test/teamModeHostRefresh.test.js
 * Verifies Team Mode persistence, setupPlayers reference integrity, and board/HUD color sync on host refresh.
 */

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import './setup.js';

import { gameState, matchSettings, setupPlayers, resetGameStateForNewMatch, setLobbyPlayerCount, lobbyPlayerCount } from '../src/game/state.js';
import { PLAYER_THEMES } from '../src/game/data.js';
import { saveCurrentMatchToStorage, resumeSavedMatch, clearSavedMatch } from '../src/game/persistence.js';
import { resolveOwnerTheme } from '../src/three/board/tiles/cityTileRenderer.js';
import { isTeammate } from '../src/game/rules.js';
import { networkState } from '../src/network/p2pState.js';

describe('Team Mode Host Refresh Persistence & Color Sync', () => {
  beforeEach(() => {
    clearSavedMatch();
    networkState.isMultiplayer = true;
    networkState.isHost = true;
    networkState.roomCode = 'TEAM99';
    networkState.localPlayerIdx = 0;
    document.body.innerHTML = `
      <div id="landing-setup-screen" class="flex"></div>
      <header id="main-game-hud-bar" class="hidden"></header>
      <div id="hud-match-status-capsule" class="hidden"></div>
      <div id="hud-left-players" class="hidden"></div>
      <div id="hud-right-players" class="hidden"></div>
      <div id="hud-bottom-status-wrap" class="hidden"></div>
      <div id="token-speech-bubble" class="hidden"></div>
      <div id="screen-dice-overlay" class="hidden"></div>
    `;
  });

  it('preserves teamMode, teamId, setupPlayers alias, and board/HUD team colors across host refresh', () => {
    setLobbyPlayerCount(4);
    matchSettings.teamMode = true;
    matchSettings.monopolySetsToWin = 4;
    matchSettings.customPlayers[0].teamId = 0;
    matchSettings.customPlayers[1].teamId = 1;
    matchSettings.customPlayers[2].teamId = 0;
    matchSettings.customPlayers[3].teamId = 1;
    matchSettings.customPlayers[1].reconnectToken = 'guest-token-slot-1';

    resetGameStateForNewMatch(4);
    gameState.gameStarted = true;
    gameState.properties = {
      1: { owner: 0, level: 1 },
      3: { owner: 2, level: 2 },
      6: { owner: 1, level: 1 }
    };

    saveCurrentMatchToStorage();

    // Simulate a fresh browser reload on the host before clicking Resume Match
    matchSettings.teamMode = false;
    matchSettings.monopolySetsToWin = 3;
    setLobbyPlayerCount(2);
    PLAYER_THEMES[0].colorHex = '#3b82f6';
    PLAYER_THEMES[1].colorHex = '#f97316';
    PLAYER_THEMES[2].colorHex = '#22c55e';
    PLAYER_THEMES[3].colorHex = '#ec4899';
    gameState.gameStarted = false;
    gameState.players = [];

    const resumed = resumeSavedMatch();
    assert.equal(resumed, true);

    // 1. Team Mode & match settings must be restored
    assert.equal(matchSettings.teamMode, true);
    assert.equal(matchSettings.monopolySetsToWin, 4);
    assert.equal(lobbyPlayerCount, 4);

    // 2. setupPlayers must remain the exact same array reference as matchSettings.customPlayers
    assert.equal(setupPlayers, matchSettings.customPlayers);
    assert.equal(setupPlayers[1].reconnectToken, 'guest-token-slot-1');

    // 3. Teammate rules must still recognize team alliances (0 & 2 are Team Red, 1 & 3 are Team Blue)
    assert.equal(isTeammate(0, 2), true);
    assert.equal(isTeammate(0, 1), false);

    // 4. Board owner theme and PLAYER_THEMES must match Team Red (#ef4444) / Team Blue (#3b82f6)
    assert.equal(resolveOwnerTheme(gameState.properties[1]).colorHex, '#ef4444');
    assert.equal(resolveOwnerTheme(gameState.properties[3]).colorHex, '#ef4444');
    assert.equal(resolveOwnerTheme(gameState.properties[6]).colorHex, '#3b82f6');
    assert.equal(PLAYER_THEMES[0].colorHex, '#ef4444');
    assert.equal(PLAYER_THEMES[2].colorHex, '#ef4444');
    assert.equal(PLAYER_THEMES[1].colorHex, '#3b82f6');
    assert.equal(PLAYER_THEMES[3].colorHex, '#3b82f6');
  });
});
