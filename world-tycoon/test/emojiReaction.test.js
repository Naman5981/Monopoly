import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { setupBrowserMocks } from './setup.js';
setupBrowserMocks();

import { get } from 'svelte/store';
import { gameState, resetGameStateForNewMatch } from '../src/game/state.js';
import { hudStore, resetHudState } from '../src/svelte/stores/hudStore.js';
import { sendPlayerEmojiReaction, resetEmojiReactionCooldown } from '../src/ui/modals/system.js';
import { isValidPacket } from '../src/network/protocol.js';

describe('HUD Emoji Reaction Dock & 1s Anti-Spam Cooldown', () => {
  beforeEach(() => {
    resetGameStateForNewMatch();
    resetHudState();
    resetEmojiReactionCooldown();
    gameState.gameStarted = true;
    gameState.currentPlayerIdx = 1;
    gameState.players = [
      { id: 0, name: 'P1', cash: 1500000, position: 0, bankrupt: false },
      { id: 1, name: 'P2', cash: 1500000, position: 0, bankrupt: false }
    ];
  });

  it('triggers hudStore.playerReactions for active player and enforces 1000ms cooldown', () => {
    const t0 = 10000;
    assert.equal(sendPlayerEmojiReaction('😂', t0), true);
    assert.equal(get(hudStore).playerReactions[1]?.emoji, '😂');

    // Within 1 second -> blocked
    assert.equal(sendPlayerEmojiReaction('🔥', t0 + 400), false);
    assert.equal(get(hudStore).playerReactions[1]?.emoji, '😂');

    // After 1 second -> allowed
    assert.equal(sendPlayerEmojiReaction('🔥', t0 + 1000), true);
    assert.equal(get(hudStore).playerReactions[1]?.emoji, '🔥');
  });

  it('validates ACTION_HUD_EMOJI packets in protocol.js', () => {
    assert.equal(isValidPacket({ type: 'ACTION_HUD_EMOJI', playerIdx: 0, emoji: '🤑' }), true);
    assert.equal(isValidPacket({ type: 'ACTION_HUD_EMOJI', playerIdx: -1, emoji: '🤑' }), false);
    assert.equal(isValidPacket({ type: 'ACTION_HUD_EMOJI', playerIdx: 0, emoji: '' }), false);
  });
});
