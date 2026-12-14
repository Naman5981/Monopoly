<script>
  import { isReducedMotion } from '../../ui/anim/common.js';

  function animateEliminationStamp(node) {
    if (typeof anime === 'undefined' || isReducedMotion()) return;
    anime({
      targets: node,
      scale: [2.8, 1],
      opacity: [0, 1],
      rotate: [-24, -12],
      duration: 500,
      easing: 'spring(1, 95, 8, 0)'
    });
    return { destroy: () => anime.remove(node) };
  }

  import { onMount } from 'svelte';
  import { hudStore } from '../stores/hudStore.js';
  import { setEmpireSpotlight } from '../../three/scene.js';

  let state = $state({});
  let activeSpotlightPlayerId = $state(null);
  hudStore.subscribe(val => { state = val; });

  const isDarkTheme = $derived(state?.lightingMode === 'Night' || state?.boardStyle === 'cyberpunk');
  const leftHasTurn = $derived((state.leftPlayers || []).some(p => p.isCurrent && !p.bankrupt));
  const rightHasTurn = $derived((state.rightPlayers || []).some(p => p.isCurrent && !p.bankrupt));
  const leftTeamColor = $derived.by(() => {
    const isRed = (state.leftPlayers && state.leftPlayers[0]?.teamId !== undefined)
      ? state.leftPlayers[0].teamId === 0
      : true;
    if (isDarkTheme) return isRed ? '#f87171' : '#60a5fa';
    return isRed ? '#ef4444' : '#3b82f6';
  });
  const rightTeamColor = $derived.by(() => {
    const isRed = (state.rightPlayers && state.rightPlayers[0]?.teamId !== undefined)
      ? state.rightPlayers[0].teamId === 0
      : false;
    if (isDarkTheme) return isRed ? '#f87171' : '#60a5fa';
    return isRed ? '#ef4444' : '#3b82f6';
  });

  function onEmpireHover(playerId) {
    if (activeSpotlightPlayerId !== null) return;
    if (typeof setEmpireSpotlight === 'function') {
      setEmpireSpotlight(playerId);
    } else if (typeof window !== 'undefined' && window.setEmpireSpotlight) {
      window.setEmpireSpotlight(playerId);
    }
  }

  function onEmpireLeave() {
    if (activeSpotlightPlayerId !== null) return;
    if (typeof setEmpireSpotlight === 'function') {
      setEmpireSpotlight(null);
    } else if (typeof window !== 'undefined' && window.setEmpireSpotlight) {
      window.setEmpireSpotlight(null);
    }
  }

  function toggleEmpireSpotlight(playerId) {
    if (activeSpotlightPlayerId === playerId) {
      activeSpotlightPlayerId = null;
      if (typeof setEmpireSpotlight === 'function') {
        setEmpireSpotlight(null);
      } else if (typeof window !== 'undefined' && window.setEmpireSpotlight) {
        window.setEmpireSpotlight(null);
      }
    } else {
      activeSpotlightPlayerId = playerId;
      if (typeof setEmpireSpotlight === 'function') {
        setEmpireSpotlight(playerId);
      } else if (typeof window !== 'undefined' && window.setEmpireSpotlight) {
        window.setEmpireSpotlight(playerId);
      }
    }
  }

  onMount(() => {
    function onDocClick(e) {
      if (activeSpotlightPlayerId !== null && !e.target.closest?.('.player-hud-card')) {
        activeSpotlightPlayerId = null;
        if (typeof setEmpireSpotlight === 'function') {
          setEmpireSpotlight(null);
        } else if (typeof window !== 'undefined' && window.setEmpireSpotlight) {
          window.setEmpireSpotlight(null);
        }
      }
    }
    window.addEventListener('click', onDocClick);
    return () => {
      window.removeEventListener('click', onDocClick);
    };
  });
</script>

{#snippet playerOverlays(player)}
  {#if player.inIsland}
    <div class="island-iron-bars" aria-hidden="true">
      {#each [1, 2, 3, 4] as rod (rod)}
        <div class="island-bar-rod"></div>
      {/each}
    </div>
  {/if}
  {#if player.bankrupt}
    <div class="bankruptcy-eliminated-stamp absolute inset-0 flex items-center justify-center pointer-events-none z-30">
      <div use:animateEliminationStamp class="px-4 py-1.5 rounded-xl border-4 border-rose-600 bg-rose-600/90 text-white font-display font-black text-sm tracking-widest uppercase shadow-2xl transform -rotate-12">
        ELIMINATED
      </div>
    </div>
  {/if}
{/snippet}


<!-- Left Players Column -->
<div id="hud-left-players" data-dense-hud={(state.leftPlayers?.length > 3 || state.rightPlayers?.length > 3) ? 'true' : 'false'} class="fixed left-3 sm:left-5 z-30 {state.hudVisible ? 'flex' : 'hidden'} flex-col gap-4 sm:gap-4.5 pointer-events-auto">
  {#if state.isTeamMode && (state.leftPlayers || []).length > 0}
    <div
      class="team-hud-dock {leftHasTurn ? 'has-active-turn' : ''} {isDarkTheme ? 'theme-dark' : 'theme-light'}"
      style="--team-color: {leftTeamColor};"
    >
      <div class="team-dock-header">
        <div class="team-title-wrap">
          <span class="team-dot"></span>
          <span class="team-name">{state.leftTeamLabel || 'TEAM RED'}</span>
        </div>
        <span class="team-worth">{state.leftTeamNetWorth || '$0'}</span>
      </div>

      <div class="team-players-list">
        {#each state.leftPlayers || [] as player (player.id)}
          {@const isActiveTurn = Boolean(player.isCurrent && !player.bankrupt)}
          <div
            id="hud-card-{player.id}"
            class="player-hud-card relative team-player-row {isActiveTurn ? 'is-active' : 'is-waiting'} {player.inIsland ? 'in-island-detention is-jail' : ''} {player.bankrupt ? 'is-bankrupt' : ''} {activeSpotlightPlayerId === player.id ? 'is-spotlight' : ''}"
            style="--player-accent: {player.colorHex || leftTeamColor}; --player-color: {player.colorHex || leftTeamColor};"
            onmouseenter={() => onEmpireHover(player.id)}
            onmouseleave={onEmpireLeave}
            onfocus={() => onEmpireHover(player.id)}
            onblur={onEmpireLeave}
            onclick={() => toggleEmpireSpotlight(player.id)}
            onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleEmpireSpotlight(player.id); } }}
            role="button"
            tabindex="0"
            aria-pressed={activeSpotlightPlayerId === player.id}
            aria-label="Highlight {player.name}'s properties on the board"
            title="Click or hover to highlight {player.name}'s empire on the board"
          >
            <div class="hud-avatar-anchor relative shrink-0">
              <div class="team-avatar-circle relative">
                <canvas id="hud-avatar-canvas-{player.id}" width="104" height="104" class="w-full h-full block rounded-full"></canvas>
              </div>
              {#if state.playerReactions?.[player.id]}
                {#key state.playerReactions[player.id].key}
                  <span class="hud-emoji-pop is-compact" aria-hidden="true">{state.playerReactions[player.id].emoji}</span>
                {/key}
              {/if}
            </div>
            <div class="team-player-meta">
              <div class="team-player-top">
                <span class="hud-player-name team-player-name" title={player.name}>{player.name}</span>
                <div class="team-badges-row">
                  {#if player.bankrupt}
                    <span class="team-bankrupt-pill">OUT</span>
                  {:else}
                    {#if player.inIsland}
                      <span class="team-jail-pill" title="Island Detention (Turn {player.islandTurns || 0}/3)">
                        <i class="fa-solid fa-lock text-[8px]"></i>{player.islandTurns || 0}/3
                      </span>
                    {/if}
                    {#if isActiveTurn}
                      <span class="team-turn-pill"><span class="team-turn-dot"></span>TURN</span>
                    {:else if !player.inIsland}
                      {#if player.isPartner}
                        <span class="team-role-pill">ALLY</span>
                      {:else if player.isSelf}
                        <span class="team-role-pill">YOU</span>
                      {:else if player.isHost}
                        <span class="team-role-pill is-host">HOST</span>
                      {:else if player.isAI}
                        <span class="team-role-pill">BOT</span>
                      {:else}
                        <span class="team-role-pill">P{player.id + 1}</span>
                      {/if}
                    {/if}
                  {/if}
                </div>
              </div>
              <div class="team-player-cash-row">
                <span id="hud-cash-val-{player.id}" class="hud-cash-amount team-player-cash">${player.cashFormatted ?? '0'}</span>
              </div>
            </div>
            {@render playerOverlays(player)}
          </div>
        {/each}
      </div>
    </div>
  {:else}
    {#each state.leftPlayers || [] as player (player.id)}
      <div class="player-hud-wrapper flex items-center {player.bankrupt ? 'opacity-35 grayscale' : (player.isCurrent ? 'opacity-100' : 'opacity-90 hover:opacity-100')} transition-opacity duration-150">
        <div
          id="hud-card-{player.id}"
          class="player-hud-card relative hud-ticket-c cursor-pointer transition-[transform,box-shadow,opacity] duration-200 {player.isCurrent ? 'active-turn-hud is-turn' : ''} {player.inIsland ? 'in-island-detention is-jail' : ''} {activeSpotlightPlayerId === player.id ? 'is-spotlight scale-105' : 'hover:scale-[1.02]'}"
          style="--player-accent: {player.colorHex || '#3b82f6'}; --player-color: {player.colorHex || '#3b82f6'};"
          onmouseenter={() => onEmpireHover(player.id)}
          onmouseleave={onEmpireLeave}
          onfocus={() => onEmpireHover(player.id)}
          onblur={onEmpireLeave}
          onclick={() => toggleEmpireSpotlight(player.id)}
          onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleEmpireSpotlight(player.id); } }}
          role="button"
          tabindex="0"
          aria-pressed={activeSpotlightPlayerId === player.id}
          aria-label="Highlight {player.name}'s properties on the board"
          title="Click or hover to highlight {player.name}'s empire on the board"
        >
          <!-- Protruding 3D Avatar Coin Medallion -->
          <div class="hud-avatar-anchor relative shrink-0">
            <div class="avatar-frame relative z-40">
              <div class="avatar-inner clay-avatar">
                <canvas id="hud-avatar-canvas-{player.id}" width="104" height="104" class="w-full h-full block rounded-full"></canvas>
              </div>
            </div>
            {#if state.playerReactions?.[player.id]}
              {#key state.playerReactions[player.id].key}
                <span class="hud-emoji-pop" aria-hidden="true">{state.playerReactions[player.id].emoji}</span>
              {/key}
            {/if}
          </div>

          <!-- Split-Deck Ticket Body -->
          <div class="body-shell relative z-10">
            <!-- Top Identity Deck (100% Flooded with Player Color) -->
            <div class="deck-top hud-header-row">
              <div class="name-col flex items-center gap-1.5 min-w-0 flex-shrink-0">
                <span class="hud-player-name name-text font-black text-white text-xs sm:text-sm uppercase tracking-wide whitespace-nowrap">
                  {player.name}
                </span>
              </div>
              <div class="hud-turn-badge flex items-center gap-1 flex-shrink-0">
                {#if player.isCurrent}
                  <span class="turn-badge-live">TURN</span>
                {:else if player.inIsland}
                  <span class="role-badge jail-badge" style="background: rgba(0,0,0,0.32);" title="Island Detention (Turn {player.islandTurns || 0}/3)">
                    <i class="fa-solid fa-lock text-[10px] mr-0.5"></i>JAIL {player.islandTurns || 0}/3
                  </span>
                {:else if player.isPartner}
                  <span class="role-badge" style="background: rgba(16, 185, 129, 0.85);">ALLY</span>
                {:else if player.isSelf}
                  <span class="role-badge">YOU</span>
                {:else if player.isHost}
                  <span class="role-badge" style="background: #fbbf24; color: #451a03;">HOST</span>
                {:else if player.isAI}
                  <span class="role-badge role-badge-bot" style="background: rgba(0, 0, 0, 0.28);">BOT</span>
                {:else}
                  <span class="role-badge role-badge-seat">P{player.id + 1}</span>
                {/if}
              </div>
            </div>

            <!-- Bottom Economy Deck (High-Contrast Solid White Shelf) -->
            <div class="deck-bottom hud-cash-row">
              <div class="cash-block flex items-baseline gap-1">
                <span id="hud-cash-val-{player.id}" class="hud-cash-amount cash-amount font-black font-brand tabular-nums text-slate-900 tracking-tight text-sm sm:text-base">
                  ${player.cashFormatted ?? '0'}
                </span>
              </div>
              <span class="hud-cash-icon cash-bundle-icon flex items-center" title="Cash">💵</span>
            </div>
          </div>
          {@render playerOverlays(player)}
        </div>
      </div>
    {/each}
  {/if}
</div>

<!-- Right Players Column -->
<div id="hud-right-players" data-dense-hud={(state.leftPlayers?.length > 3 || state.rightPlayers?.length > 3) ? 'true' : 'false'} class="fixed right-3 sm:right-5 z-30 {state.hudVisible ? 'flex' : 'hidden'} flex-col gap-4 sm:gap-4.5 items-end pointer-events-auto">
  {#if state.isTeamMode && (state.rightPlayers || []).length > 0}
    <div
      class="team-hud-dock mirrored {rightHasTurn ? 'has-active-turn' : ''} {isDarkTheme ? 'theme-dark' : 'theme-light'}"
      style="--team-color: {rightTeamColor};"
    >
      <div class="team-dock-header">
        <div class="team-title-wrap">
          <span class="team-dot"></span>
          <span class="team-name">{state.rightTeamLabel || 'TEAM BLUE'}</span>
        </div>
        <span class="team-worth">{state.rightTeamNetWorth || '$0'}</span>
      </div>

      <div class="team-players-list">
        {#each state.rightPlayers || [] as player (player.id)}
          {@const isActiveTurn = Boolean(player.isCurrent && !player.bankrupt)}
          <div
            id="hud-card-{player.id}"
            class="player-hud-card relative team-player-row {isActiveTurn ? 'is-active' : 'is-waiting'} {player.inIsland ? 'in-island-detention is-jail' : ''} {player.bankrupt ? 'is-bankrupt' : ''} {activeSpotlightPlayerId === player.id ? 'is-spotlight' : ''}"
            style="--player-accent: {player.colorHex || rightTeamColor}; --player-color: {player.colorHex || rightTeamColor};"
            onmouseenter={() => onEmpireHover(player.id)}
            onmouseleave={onEmpireLeave}
            onfocus={() => onEmpireHover(player.id)}
            onblur={onEmpireLeave}
            onclick={() => toggleEmpireSpotlight(player.id)}
            onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleEmpireSpotlight(player.id); } }}
            role="button"
            tabindex="0"
            aria-pressed={activeSpotlightPlayerId === player.id}
            aria-label="Highlight {player.name}'s properties on the board"
            title="Click or hover to highlight {player.name}'s empire on the board"
          >
            <div class="hud-avatar-anchor relative shrink-0">
              <div class="team-avatar-circle relative">
                <canvas id="hud-avatar-canvas-{player.id}" width="104" height="104" class="w-full h-full block rounded-full"></canvas>
              </div>
              {#if state.playerReactions?.[player.id]}
                {#key state.playerReactions[player.id].key}
                  <span class="hud-emoji-pop is-compact" aria-hidden="true">{state.playerReactions[player.id].emoji}</span>
                {/key}
              {/if}
            </div>
            <div class="team-player-meta">
              <div class="team-player-top">
                <span class="hud-player-name team-player-name" title={player.name}>{player.name}</span>
                <div class="team-badges-row">
                  {#if player.bankrupt}
                    <span class="team-bankrupt-pill">OUT</span>
                  {:else}
                    {#if player.inIsland}
                      <span class="team-jail-pill" title="Island Detention (Turn {player.islandTurns || 0}/3)">
                        <i class="fa-solid fa-lock text-[8px]"></i>{player.islandTurns || 0}/3
                      </span>
                    {/if}
                    {#if isActiveTurn}
                      <span class="team-turn-pill"><span class="team-turn-dot"></span>TURN</span>
                    {:else if !player.inIsland}
                      {#if player.isPartner}
                        <span class="team-role-pill">ALLY</span>
                      {:else if player.isSelf}
                        <span class="team-role-pill">YOU</span>
                      {:else if player.isHost}
                        <span class="team-role-pill is-host">HOST</span>
                      {:else if player.isAI}
                        <span class="team-role-pill">BOT</span>
                      {:else}
                        <span class="team-role-pill">P{player.id + 1}</span>
                      {/if}
                    {/if}
                  {/if}
                </div>
              </div>
              <div class="team-player-cash-row">
                <span id="hud-cash-val-{player.id}" class="hud-cash-amount team-player-cash">${player.cashFormatted ?? '0'}</span>
              </div>
            </div>
            {@render playerOverlays(player)}
          </div>
        {/each}
      </div>
    </div>
  {:else}
    {#each state.rightPlayers || [] as player (player.id)}
      <div class="player-hud-wrapper flex items-center {player.bankrupt ? 'opacity-35 grayscale' : (player.isCurrent ? 'opacity-100' : 'opacity-90 hover:opacity-100')} transition-opacity duration-150">
        <div
          id="hud-card-{player.id}"
          class="player-hud-card relative hud-ticket-c mirrored cursor-pointer transition-[transform,box-shadow,opacity] duration-200 {player.isCurrent ? 'active-turn-hud is-turn' : ''} {player.inIsland ? 'in-island-detention is-jail' : ''} {activeSpotlightPlayerId === player.id ? 'is-spotlight scale-105' : 'hover:scale-[1.02]'}"
          style="--player-accent: {player.colorHex || '#3b82f6'}; --player-color: {player.colorHex || '#3b82f6'};"
          onmouseenter={() => onEmpireHover(player.id)}
          onmouseleave={onEmpireLeave}
          onfocus={() => onEmpireHover(player.id)}
          onblur={onEmpireLeave}
          onclick={() => toggleEmpireSpotlight(player.id)}
          onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleEmpireSpotlight(player.id); } }}
          role="button"
          tabindex="0"
          aria-pressed={activeSpotlightPlayerId === player.id}
          aria-label="Highlight {player.name}'s properties on the board"
          title="Click or hover to highlight {player.name}'s empire on the board"
        >
          <!-- Protruding 3D Avatar Coin Medallion -->
          <div class="hud-avatar-anchor relative shrink-0">
            <div class="avatar-frame relative z-40">
              <div class="avatar-inner clay-avatar">
                <canvas id="hud-avatar-canvas-{player.id}" width="104" height="104" class="w-full h-full block rounded-full"></canvas>
              </div>
            </div>
            {#if state.playerReactions?.[player.id]}
              {#key state.playerReactions[player.id].key}
                <span class="hud-emoji-pop" aria-hidden="true">{state.playerReactions[player.id].emoji}</span>
              {/key}
            {/if}
          </div>

          <!-- Split-Deck Ticket Body (Mirrored on Right Column) -->
          <div class="body-shell relative z-10">
            <!-- Top Identity Deck (100% Flooded with Player Color) -->
            <div class="deck-top hud-header-row">
              <div class="name-col flex items-center gap-1.5 min-w-0 flex-shrink-0">
                <span class="hud-player-name name-text font-black text-white text-xs sm:text-sm uppercase tracking-wide whitespace-nowrap">
                  {player.name}
                </span>
              </div>
              <div class="hud-turn-badge flex items-center gap-1 flex-shrink-0">
                {#if player.isCurrent}
                  <span class="turn-badge-live">TURN</span>
                {:else if player.inIsland}
                  <span class="role-badge jail-badge" style="background: rgba(0,0,0,0.32);" title="Island Detention (Turn {player.islandTurns || 0}/3)">
                    <i class="fa-solid fa-lock text-[10px] mr-0.5"></i>JAIL {player.islandTurns || 0}/3
                  </span>
                {:else if player.isPartner}
                  <span class="role-badge" style="background: rgba(16, 185, 129, 0.85);">ALLY</span>
                {:else if player.isSelf}
                  <span class="role-badge">YOU</span>
                {:else if player.isHost}
                  <span class="role-badge" style="background: #fbbf24; color: #451a03;">HOST</span>
                {:else if player.isAI}
                  <span class="role-badge role-badge-bot" style="background: rgba(0, 0, 0, 0.28);">BOT</span>
                {:else}
                  <span class="role-badge role-badge-seat">P{player.id + 1}</span>
                {/if}
              </div>
            </div>

            <!-- Bottom Economy Deck (High-Contrast Solid White Shelf) -->
            <div class="deck-bottom hud-cash-row">
              <div class="cash-block flex items-baseline gap-1">
                <span id="hud-cash-val-{player.id}" class="hud-cash-amount cash-amount font-black font-brand tabular-nums text-slate-900 tracking-tight text-sm sm:text-base">
                  ${player.cashFormatted ?? '0'}
                </span>
              </div>
              <span class="hud-cash-icon cash-bundle-icon flex items-center" title="Cash">💵</span>
            </div>
          </div>
          {@render playerOverlays(player)}
        </div>
      </div>
    {/each}
  {/if}
</div>

<style>
  .team-hud-dock {
    --dock-bg: rgba(255, 255, 255, 0.9);
    --dock-border: rgba(148, 163, 184, 0.42);
    --dock-shadow: 0 18px 40px -14px rgba(15, 23, 42, 0.22);
    --header-bg: rgba(241, 245, 249, 0.92);
    --row-waiting-bg: rgba(241, 245, 249, 0.82);
    --row-waiting-border: rgba(203, 213, 225, 0.85);
    --row-active-bg: #ffffff;
    --text-main: #0f172a;
    --text-muted: #334155;
    --badge-bg: rgba(15, 23, 42, 0.08);
    --badge-text: #334155;

    width: 236px;
    min-width: 236px;
    max-width: 236px;
    flex-shrink: 0;
    border-radius: 18px;
    padding: 8px;
    background: var(--dock-bg);
    backdrop-filter: blur(14px);
    border: 1.5px solid color-mix(in srgb, var(--team-color) 30%, var(--dock-border));
    box-shadow: var(--dock-shadow);
    display: flex;
    flex-direction: column;
    gap: 7px;
    transition: border-color 220ms ease, box-shadow 220ms ease;
  }

  .team-hud-dock.theme-dark,
  :global(body.theme-dark-ui) .team-hud-dock {
    --dock-bg: rgba(15, 23, 42, 0.88);
    --dock-border: rgba(148, 163, 184, 0.25);
    --dock-shadow: 0 22px 48px -14px rgba(0, 0, 0, 0.74);
    --header-bg: rgba(30, 41, 59, 0.8);
    --row-waiting-bg: rgba(30, 41, 59, 0.48);
    --row-waiting-border: rgba(148, 163, 184, 0.16);
    --row-active-bg: #1e293b;
    --text-main: #f8fafc;
    --text-muted: #cbd5e1;
    --badge-bg: rgba(255, 255, 255, 0.14);
    --badge-text: #e2e8f0;
  }

  .team-hud-dock.has-active-turn {
    border-color: color-mix(in srgb, var(--team-color) 48%, var(--dock-border));
    box-shadow: var(--dock-shadow);
  }

  .team-dock-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 5px 9px;
    border-radius: 11px;
    background: var(--header-bg);
    border: 1px solid color-mix(in srgb, var(--team-color) 18%, transparent);
  }

  .team-hud-dock.mirrored .team-dock-header {
    flex-direction: row-reverse;
  }

  .team-title-wrap {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .team-dot {
    width: 8px;
    height: 8px;
    border-radius: 999px;
    background: var(--team-color);
    opacity: 0.55;
  }

  .team-hud-dock.has-active-turn .team-dot {
    opacity: 1;
    box-shadow: 0 0 10px var(--team-color);
    animation: teamDotPulse 1.6s ease-in-out infinite;
  }

  @keyframes teamDotPulse {
    0%, 100% { transform: scale(1); }
    50% { transform: scale(1.28); }
  }

  .team-name {
    font-size: 10px;
    font-weight: 900;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--team-color);
  }

  .team-worth {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 16.5px;
    font-weight: 900;
    letter-spacing: -0.02em;
    color: var(--text-main);
    font-variant-numeric: tabular-nums;
  }

  .team-players-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .team-player-row {
    position: relative;
    overflow: visible;
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 7px 9px;
    border-radius: 13px;
    cursor: pointer;
    user-select: none;
    transition:
      transform 220ms cubic-bezier(0.22, 1, 0.36, 1),
      opacity 200ms ease,
      background-color 200ms ease,
      border-color 200ms ease,
      box-shadow 220ms ease;
  }

  .team-hud-dock.mirrored .team-player-row {
    flex-direction: row-reverse;
    text-align: right;
  }

  .team-player-row.is-waiting {
    background: var(--row-waiting-bg);
    border: 1px solid var(--row-waiting-border);
    opacity: 0.86;
  }

  .team-player-row.is-waiting:hover {
    opacity: 1;
    transform: translateY(-1px);
  }

  .team-player-row.is-jail:not(.is-active) {
    border-color: rgba(245, 158, 11, 0.48);
  }

  .team-player-row.is-bankrupt {
    opacity: 0.36;
    filter: grayscale(1);
  }

  .team-player-row.is-active {
    background: var(--row-active-bg);
    border: 1.5px solid color-mix(in srgb, var(--team-color) 68%, transparent);
    opacity: 1;
    box-shadow:
      inset 3px 0 0 var(--team-color),
      0 4px 12px -4px rgba(15, 23, 42, 0.12);
  }

  .team-hud-dock.mirrored .team-player-row.is-active {
    box-shadow:
      inset -3px 0 0 var(--team-color),
      0 4px 12px -4px rgba(15, 23, 42, 0.12);
  }

  .team-player-row.is-spotlight {
    outline: 2px solid #38bdf8;
    outline-offset: 1px;
  }

  .team-avatar-circle {
    position: relative;
    width: 38px;
    height: 38px;
    border-radius: 999px;
    flex-shrink: 0;
    overflow: hidden;
    background: rgba(148, 163, 184, 0.16);
    border: 1.5px solid transparent;
    transition: border-color 200ms ease;
  }

  .team-player-row.is-jail .team-avatar-circle::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: repeating-linear-gradient(
      90deg,
      transparent 0px,
      transparent 7px,
      rgba(51, 65, 85, 0.95) 7px,
      rgba(226, 232, 240, 0.98) 9px,
      rgba(30, 41, 59, 0.95) 10.5px
    );
    box-shadow: inset 0 0 8px rgba(0, 0, 0, 0.45);
    pointer-events: none;
  }

  .team-player-row.is-active .team-avatar-circle {
    border-color: color-mix(in srgb, var(--team-color) 65%, transparent);
  }

  .team-player-meta {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .team-player-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }

  .team-hud-dock.mirrored .team-player-top {
    flex-direction: row-reverse;
  }

  .team-player-name {
    font-size: 11.5px;
    font-weight: 800;
    letter-spacing: 0.03em;
    text-transform: uppercase;
    color: var(--text-main) !important;
    text-shadow: none !important;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
  }

  .team-player-row.is-waiting .team-player-name {
    color: var(--text-muted) !important;
    font-weight: 800;
  }

  .team-badges-row {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }

  .team-turn-pill {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 6px;
    border-radius: 999px;
    font-size: 9px;
    font-weight: 900;
    letter-spacing: 0.06em;
    background: var(--team-color);
    color: #ffffff;
  }

  .team-hud-dock.theme-dark .team-turn-pill,
  :global(body.theme-dark-ui) .team-turn-pill {
    color: #0f172a;
  }

  .team-turn-dot {
    width: 5px;
    height: 5px;
    border-radius: 999px;
    background: currentColor;
    animation: teamDotPulse 1.2s ease-in-out infinite;
  }

  .team-role-pill {
    padding: 2px 6px;
    border-radius: 999px;
    font-size: 9px;
    font-weight: 800;
    background: var(--badge-bg);
    color: var(--badge-text);
  }

  .team-role-pill.is-host {
    background: #fbbf24;
    color: #451a03;
  }

  .team-jail-pill {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    padding: 2px 5px;
    border-radius: 999px;
    font-size: 8.5px;
    font-weight: 900;
    background: rgba(245, 158, 11, 0.18);
    color: #b45309;
    border: 1px solid rgba(245, 158, 11, 0.42);
  }

  .team-hud-dock.theme-dark .team-jail-pill,
  :global(body.theme-dark-ui) .team-jail-pill {
    color: #fcd34d;
    background: rgba(245, 158, 11, 0.22);
  }

  .team-bankrupt-pill {
    padding: 2px 6px;
    border-radius: 999px;
    font-size: 9px;
    font-weight: 900;
    background: rgba(239, 68, 68, 0.14);
    color: #b91c1c;
  }

  .team-hud-dock.theme-dark .team-bankrupt-pill,
  :global(body.theme-dark-ui) .team-bankrupt-pill {
    color: #fca5a5;
  }

  .team-player-cash {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 18px;
    font-weight: 900;
    line-height: 1.08;
    letter-spacing: -0.02em;
    color: var(--text-main) !important;
    font-variant-numeric: tabular-nums;
  }

  .team-player-row.is-waiting .team-player-cash {
    font-size: 16px;
    color: var(--text-muted) !important;
    font-weight: 900;
  }

  @media (max-width: 1024px), (max-height: 620px) {
    .team-hud-dock {
      width: 164px;
      min-width: 164px;
      max-width: 164px;
      padding: 5px;
      border-radius: 14px;
      gap: 4px;
    }

    .team-dock-header {
      padding: 3px 6px;
      border-radius: 8px;
    }

    .team-name {
      font-size: 9px;
      letter-spacing: 0.05em;
    }

    .team-worth {
      font-size: 13.5px;
    }

    .team-players-list {
      gap: 4px;
    }

    .team-hud-dock .team-player-row {
      padding: 4px 6px !important;
      gap: 6px !important;
      border-radius: 10px !important;
    }

    .team-avatar-circle {
      width: 26px;
      height: 26px;
    }

    .team-player-row.is-jail .team-avatar-circle::after {
      background: repeating-linear-gradient(
        90deg,
        transparent 0px,
        transparent 5px,
        rgba(51, 65, 85, 0.95) 5px,
        rgba(226, 232, 240, 0.98) 6.5px,
        rgba(30, 41, 59, 0.95) 7.5px
      );
    }

    .team-player-name {
      font-size: 10px;
    }

    .team-player-cash {
      font-size: 14.5px;
    }

    .team-player-row.is-waiting .team-player-cash {
      font-size: 13.5px;
    }

    .team-turn-pill,
    .team-role-pill,
    .team-jail-pill,
    .team-bankrupt-pill {
      font-size: 8px;
      padding: 1px 4px;
    }
  }

  @media (max-height: 460px) {
    :global([data-dense-hud="true"]) .team-hud-dock {
      width: 150px;
      min-width: 150px;
      max-width: 150px;
      padding: 4px;
      gap: 3px;
    }

    :global([data-dense-hud="true"]) .team-players-list {
      gap: 3px;
    }

    :global([data-dense-hud="true"]) .team-hud-dock .team-player-row {
      padding: 3px 5px !important;
      gap: 5px !important;
    }

    :global([data-dense-hud="true"]) .team-avatar-circle {
      width: 22px;
      height: 22px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .team-dot,
    .team-turn-dot {
      animation: none !important;
    }
  }
  @media (prefers-reduced-motion: no-preference) {
    .player-hud-card.in-island-detention .avatar-frame::after,
    .team-player-row.is-jail .team-avatar-circle::after {
      animation: detention-bars 240ms ease-in both;
    }
  }

  @keyframes detention-bars {
    from { clip-path: inset(0 0 100%); }
    to { clip-path: inset(0); }
  }
</style>
