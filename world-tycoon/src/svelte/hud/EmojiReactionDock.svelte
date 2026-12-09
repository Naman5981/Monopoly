<script>
  /**
   * svelte/hud/EmojiReactionDock.svelte
   * Compact 4-option bottom emoji reaction capsule with 1-second anti-spam cooldown.
   * Desktop: fixed bottom-right corner; Mobile landscape: flex-aligned beside Leaderboard pill.
   */
  import { hudStore } from '../stores/hudStore.js';
  import { sendPlayerEmojiReaction } from '../../ui/modals/system.js';

  const EMOJIS = [
    { emoji: '😂', label: 'Laugh' },
    { emoji: '🔥', label: 'Fire' },
    { emoji: '😭', label: 'Cry' },
    { emoji: '🤑', label: 'Rich' }
  ];

  let hud = $state({});
  let onCooldown = $state(false);
  let cdTimer = null;

  hudStore.subscribe(val => { hud = val || {}; });
  const isDarkTheme = $derived(hud.lightingMode === 'Night' || hud.boardStyle === 'cyberpunk');

  function react(emoji) {
    if (onCooldown) return;
    const ok = (typeof window !== 'undefined' && typeof window.sendPlayerEmojiReaction === 'function')
      ? window.sendPlayerEmojiReaction(emoji)
      : sendPlayerEmojiReaction(emoji);
    if (!ok) return;

    onCooldown = true;
    clearTimeout(cdTimer);
    cdTimer = setTimeout(() => {
      onCooldown = false;
    }, 1000);
  }
</script>

<div id="hud-emoji-reaction-dock" class="hud-emoji-dock-wrap {isDarkTheme ? 'is-dark' : ''}">
  {#if onCooldown}
    <span class="hud-emoji-cd-tag" aria-hidden="true">1s</span>
  {/if}
  <div class="hud-emoji-capsule" role="group" aria-label="Player Emoji Reactions">
    {#each EMOJIS as item}
      <button
        type="button"
        class="hud-emoji-btn"
        onclick={() => react(item.emoji)}
        disabled={onCooldown}
        title="{item.label} reaction (1 per sec)"
        aria-label="React with {item.label}"
      >
        {item.emoji}
      </button>
    {/each}
  </div>
</div>
