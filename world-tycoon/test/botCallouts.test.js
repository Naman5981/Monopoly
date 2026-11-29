/**
 * test/botCallouts.test.js
 * Verifies dynamic Hinglish/English bot callouts across all board editions, tiles, and hudStore sync.
 */

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import './setup.js';

import { get } from 'svelte/store';
import { gameState, matchSettings, resetGameStateForNewMatch } from '../src/game/state.js';
import { BOARD_TILES, applyBoardEdition } from '../src/game/data.js';
import { showBotCallout, pickBotCallout } from '../src/game/botCallouts.js';
import { showSpeechBubble } from '../src/three/pawns/speech.js';
import { hudStore } from '../src/svelte/stores/hudStore.js';

describe('Dynamic Bot Trash-Talk Callouts', () => {
  beforeEach(() => {
    resetGameStateForNewMatch(2);
    gameState.gameStarted = true;
    gameState.players[0].isAI = false;
    gameState.players[1].isAI = true;
    gameState.players[1].colorHex = '#f97316';
    document.getElementById('token-speech-bubble').classList.add('hidden');
    document.getElementById('bot-callout-bubble').classList.add('hidden');
  });

  it('interpolates real city names across both World and Rajasthan editions', () => {
    applyBoardEdition('world');
    const tokyo = BOARD_TILES.find(t => t.type === 'city');
    const worldLine = pickBotCallout('buyout', { tile: tokyo });
    assert.ok(worldLine && worldLine.includes(tokyo.name));

    applyBoardEdition('rajasthan');
    const rajCity = BOARD_TILES.find(t => t.type === 'city');
    const rajLine = pickBotCallout('festival', { tile: rajCity });
    assert.ok(rajLine && rajLine.includes(rajCity.name));
  });

  it('updates hudStore.botCallout and persists across turn/chance speech bubbles', () => {
    const humanRes = showBotCallout('buy', 0, { tile: BOARD_TILES[1] });
    assert.equal(humanRes, null);

    const botRes = showBotCallout('rent', 1, { tile: BOARD_TILES[1], amount: 250000 });
    assert.ok(typeof botRes === 'string' && botRes.length > 0);

    // Simulate turn change immediately triggering showSpeechBubble for human player
    showSpeechBubble('Your Turn! Roll or press Space!', 2200, { playerIdx: 0 });

    const hud = get(hudStore);
    assert.equal(hud.botCallout.visible, true);
    assert.equal(hud.botCallout.text, botRes);
    assert.equal(hud.botCallout.playerIdx, 1);
    assert.equal(hud.botCallout.colorHex, '#f97316');
    assert.equal(document.getElementById('bot-callout-bubble').classList.contains('hidden'), false);
  });
});
