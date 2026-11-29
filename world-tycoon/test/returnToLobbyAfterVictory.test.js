/**
 * test/returnToLobbyAfterVictory.test.js
 * Verifies Return to Lobby after game end restores lobbyStore.visible and clears inline display/opacity locks.
 */

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import './setup.js';

import { get } from 'svelte/store';
import { gameState, resetGameStateForNewMatch } from '../src/game/state.js';
import { showVictoryModal, handleReturnToLobbyFromVictory } from '../src/ui/modals/victory.js';
import { openLandingSetupScreen } from '../src/ui/setup/setupRoom.js';
import { lobbyStore } from '../src/svelte/stores/lobbyStore.js';
import { modalStore } from '../src/svelte/stores/modalStore.js';

describe('Return to Lobby after Victory', () => {
  beforeEach(() => {
    resetGameStateForNewMatch(2);
    gameState.gameStarted = true;
    gameState.phase = 'ROLL';
    window.openLandingSetupScreen = openLandingSetupScreen;
    const landing = document.getElementById('landing-setup-screen');
    landing.classList.add('hidden');
    landing.style.setProperty('display', 'none', 'important');
    landing.style.opacity = '0';
  });

  it('closes victory modal, sets lobbyStore.visible = true, and clears inline display/opacity styles', () => {
    showVictoryModal(gameState.players[0], { reason: 'monopoly' });
    assert.equal(get(modalStore).victory.visible, true);
    assert.equal(get(lobbyStore).visible, false);

    handleReturnToLobbyFromVictory();

    assert.equal(get(modalStore).victory.visible, false);
    assert.equal(get(lobbyStore).visible, true);
    assert.equal(gameState.gameStarted, false);
    assert.equal(gameState.phase, 'SETUP');

    const landing = document.getElementById('landing-setup-screen');
    assert.equal(landing.classList.contains('hidden'), false);
    assert.equal(landing.style.display, '');
    assert.equal(landing.style.opacity, '');
  });
});
