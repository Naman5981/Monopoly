<script>
  /**
   * svelte/lobby/HeroPreview.svelte
   * Declarative 3D Hero stage, archetype switcher, candy color swatches, and game mode cards.
   */
  import { lobbyStore } from '../stores/lobbyStore.js';
  import LobbyNetworkStatus from './LobbyNetworkStatus.svelte';
  import PushButton from '../components/PushButton.svelte';
  import { onMount } from 'svelte';
  import { initLobbyHeroStage, updateLobbyHeroAvatar } from '../../three/scene.js';

  const ARCHETYPE_OPTIONS = [
    { id: 0, name: 'Maharaja', icon: '🪷' },
    { id: 1, name: 'Astro-Tycoon', icon: '🚀' },
    { id: 2, name: 'Shogun', icon: '⛩️' },
    { id: 3, name: 'Alchemist', icon: '🔮' },
    { id: 4, name: 'Beat Mogul', icon: '🎧' },
    { id: 5, name: 'Pharaoh', icon: '🏺' },
    { id: 6, name: 'Viking Jarl', icon: '🛡️' }
  ];

  const CANDY_PALETTE = [
    { hex: '#ef4444', charColor: 0xef4444, name: 'Ruby Red' },
    { hex: '#3b82f6', charColor: 0x3b82f6, name: 'Sky Blue' },
    { hex: '#22c55e', charColor: 0x22c55e, name: 'Lawn Green' },
    { hex: '#84cc16', charColor: 0x84cc16, name: 'Lime' },
    { hex: '#8b5cf6', charColor: 0x8b5cf6, name: 'Purple' },
    { hex: '#fb923c', charColor: 0xfb923c, name: 'Peach' },
    { hex: '#ec4899', charColor: 0xec4899, name: 'Pink' },
    { hex: '#06b6d4', charColor: 0x06b6d4, name: 'Turquoise' }
  ];

  let state = $state({});
  let canvasEl = $state(null);
  lobbyStore.subscribe(val => { state = val; });

  const activePlayer = $derived(
    state.players?.[state.selectedPlayerIdx || 0] || state.players?.[0] || {}
  );
  const isTitle = $derived(state.currentView === 'title');
  const summaryCash = $derived.by(() => {
    const amt = Number(state.startingCash || 1500000);
    return amt >= 1000000 ? `$${(amt / 1000000).toFixed(amt % 1000000 === 0 ? 0 : 1)}M` : `$${Math.round(amt / 1000)}K`;
  });
  const summaryBoard = $derived(state.boardEdition === 'rajasthan' ? 'Rajasthan' : 'World Tour');
  const summaryMode = $derived(state.isTeamMode ? 'Team Mode' : 'Solo FFA');
  const summaryDuration = $derived(`${state.matchDuration || 15}m`);

  onMount(() => {
    const canvas = canvasEl || document.getElementById('lobby-avatar-3d-canvas');
    if (canvas && typeof initLobbyHeroStage === 'function') {
      initLobbyHeroStage(canvas);
      if (activePlayer) {
        const hex = activePlayer.colorHex || '#3b82f6';
        const parsedHex = hex ? parseInt(hex.replace('#', '0x'), 16) : 0x3b82f6;
        const charCol = (typeof activePlayer.charColor === 'number') ? activePlayer.charColor : parsedHex;
        updateLobbyHeroAvatar(activePlayer.hatStyle || 0, hex, charCol);
      }
    }
  });

  $effect(() => {
    if (activePlayer && typeof updateLobbyHeroAvatar === 'function') {
      const hat = activePlayer.hatStyle || 0;
      const color = activePlayer.colorHex || '#3b82f6';
      const parsedHex = color ? parseInt(color.replace('#', '0x'), 16) : 0x3b82f6;
      const charCol = (typeof activePlayer.charColor === 'number') ? activePlayer.charColor : parsedHex;
      updateLobbyHeroAvatar(hat, color, charCol);
    }
  });

  function selectArchetype(archIdx) {
    const targetIdx = state.selectedPlayerIdx || 0;
    window.setPlayerArchetype?.(targetIdx, archIdx);
  }

  function nextArchetype() {
    window.cycleAvatarNext?.();
  }

  function selectColor(hex, charColor) {
    const parsed = (typeof charColor === 'number')
      ? charColor
      : (hex ? parseInt(hex.replace('#', '0x'), 16) : 0x3b82f6);
    window.setLocalPlayerColor?.(hex, parsed);
  }

  function editName() {
    window.promptEditPlayerName?.();
  }

  function startLocal() {
    window.showLocalSetup?.();
  }

  function startMultiplayer() {
    window.showMultiplayerSetup?.();
  }

  function dismissHeadsUp() {
    window.dismissNameHeadsUp?.(true);
  }
</script>

{#snippet colorSelectorBlock()}
  <div class="lobby-hero-swatches-pill relative z-20 flex items-center gap-1.5 sm:gap-2 flex-wrap justify-center bg-white/80 backdrop-blur-xs p-1.5 rounded-full border-2 border-white/90 shadow-md mt-1">
    <!-- Color Swatches Bar: Hidden in Team Mode (strictly Red & Blue) -->
    {#if !state.isTeamMode}
      <div id="setup-color-swatches-container" class="flex items-center gap-1 px-1">
        <span class="text-[11px] font-black uppercase text-slate-600 tracking-wider mr-0.5">COLOR</span>
        <div id="setup-color-swatches" class="flex items-center gap-1.5">
          {#each CANDY_PALETTE as candy}
            {@const canEditColor = state.canChangeCurrentColor !== false}
            {@const candyHex = candy.hex.toLowerCase()}
            {@const isSelected = (state.selectedColorHex || activePlayer.colorHex || '').toLowerCase() === candyHex}
            {@const takenByHuman = (state.players || []).find(p => p.idx !== activePlayer.idx && !p.isAI && (p.colorHex || '').toLowerCase() === candyHex)}
            {@const isBlocked = Boolean(takenByHuman) || !canEditColor}
            <button
              type="button"
              onclick={() => selectColor(candy.hex, candy.charColor)}
              disabled={isBlocked}
              aria-pressed={isSelected}
              class="w-6 h-6 rounded-full border-2 transition-[transform,box-shadow] duration-150 flex items-center justify-center {takenByHuman ? 'opacity-35 grayscale cursor-not-allowed pointer-events-none border-slate-300' : (!canEditColor ? 'opacity-45 cursor-not-allowed pointer-events-none border-white/60' : 'cursor-pointer border-white/80 hover:scale-105')} {isSelected && !takenByHuman ? 'scale-110 !border-white ring-2 ring-sky-400 shadow-sm' : ''}"
              style="background-color: {candy.hex};"
              title={takenByHuman ? `${candy.name} (Taken by ${takenByHuman.name})` : (!canEditColor ? 'Select your own player to edit color' : candy.name)}
              aria-label={takenByHuman ? `${candy.name} - Taken by ${takenByHuman.name}` : `Select ${candy.name}`}
            >
              {#if takenByHuman}
                <i class="fa-solid fa-lock text-[9px] text-white drop-shadow"></i>
              {:else if isSelected}
                <i class="fa-solid fa-check text-[10px] text-white drop-shadow"></i>
              {/if}
            </button>
          {/each}
        </div>
      </div>
    {:else}
      <!-- Team Mode: Locked Team Badge -->
      <div class="flex items-center gap-1.5 px-3 py-1 rounded-full {activePlayer.teamId === 0 ? 'bg-rose-50 border border-rose-300 text-rose-800' : 'bg-sky-50 border border-sky-300 text-sky-800'} shadow-2xs">
        <span class="w-2.5 h-2.5 rounded-full {activePlayer.teamId === 0 ? 'bg-rose-500' : 'bg-sky-500'} shadow-2xs motion-safe:animate-pulse"></span>
        <span class="text-xs font-black tracking-wider uppercase">{activePlayer.teamId === 0 ? '🔴 TEAM RED' : '🔵 TEAM BLUE'}</span>
      </div>
    {/if}
  </div>
{/snippet}

<div id="lobby-hero-column" class="col-span-12 lg:col-span-4 flex flex-col items-center justify-between min-h-[420px] lg:min-h-0 py-2 relative {!isTitle ? 'lobby-hero-stage-card' : ''}">
  <!-- Sunburst Radial Halo with Depth Glow -->
  <div class="lobby-podium-halo"></div>

  <!-- Hero 3D Stage Section with Integrated Archetype Badge Dock -->
  <div id="lobby-hero-stage-group" class="relative z-20 flex flex-col items-center justify-center my-auto w-full">
    <!-- Archetype Selector Header Anchored Above 3D Model (Option 2: Direct 7-Icon Dock) -->
    <div class="flex flex-col items-center gap-1.5 mb-1 sm:mb-1.5">
      {#if isTitle}
        <div id="setup-archetype-dock" role="radiogroup" aria-label="Select Pawn Style" class="flex items-center gap-1 bg-white/90 backdrop-blur-xs p-1 rounded-full border-2 border-white shadow-md">
          {#each ARCHETYPE_OPTIONS as arch}
            {@const isActive = ((activePlayer?.hatStyle ?? 0) % 7) === arch.id}
            <button
              type="button"
              role="radio"
              aria-checked={isActive}
              aria-label={arch.name}
              title={arch.name}
              onclick={() => selectArchetype(arch.id)}
              class="w-9 h-9 rounded-full flex items-center justify-center text-base transition-[transform,background-color,box-shadow] duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 active:scale-[0.96] {isActive ? 'bg-sky-500 text-white shadow-md scale-105' : 'bg-transparent hover:bg-slate-200/80 hover:-translate-y-0.5'}"
            >
              <span class="select-none leading-none">{arch.icon}</span>
            </button>
          {/each}
        </div>
      {/if}
      <button type="button" id="setup-character-archetype-name" disabled={!isTitle} class="px-4 py-1 rounded-full {isTitle ? 'bg-slate-900/75 text-white border border-white/25 cursor-pointer hover:bg-slate-900/90 active:scale-[0.96]' : 'bg-slate-900/65 text-slate-100 border border-white/20 cursor-default'} font-black text-[11px] sm:text-xs shadow-sm flex items-center justify-center gap-2 tracking-widest uppercase select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400" onclick={nextArchetype} title={isTitle ? 'Click to cycle next archetype' : 'Locked in lobby — change on Home Screen'} aria-label="Pawn archetype name">
        {#if !isTitle}
          <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" style="background-color: {activePlayer?.colorHex || '#3b82f6'}; box-shadow: 0 0 8px {activePlayer?.colorHex || '#3b82f6'};"></span>
          <span>{activePlayer?.name || 'PLAYER'} • {state.archetypeName || 'MAHARAJA'}</span>
          <i class="fa-solid fa-lock text-[9px] text-slate-400 ml-0.5" aria-hidden="true"></i>
        {:else}
          <span>{state.archetypeName || 'MAHARAJA'}</span>
        {/if}
      </button>
    </div>

    <!-- 3D Canvas Stage with Spotlight Ring -->
    <div id="lobby-avatar-3d-canvas-wrapper" class="lobby-stage-ring relative flex flex-col items-center justify-center">
      <canvas id="lobby-avatar-3d-canvas" bind:this={canvasEl} width="512" height="512" class="w-[205px] h-[205px] sm:w-[245px] sm:h-[245px] lg:w-[300px] lg:h-[300px] 2xl:w-[350px] 2xl:h-[350px] pointer-events-auto relative z-10 touch-none cursor-grab active:cursor-grabbing" title="Drag to spin 360°"></canvas>
      <span class="lobby-spin-hint">Drag to spin 360°</span>
    </div>

    {#if isTitle}
      {@render colorSelectorBlock()}
    {/if}
  </div>

  <!-- Bottom / Right Controls: Mode Actions -->
  <div class="lobby-hero-default-controls relative z-20 flex flex-col items-center gap-2 sm:gap-2.5 2xl:gap-3 w-full">
    {#if !isTitle}
      {@render colorSelectorBlock()}
    {/if}

    {#if state.currentView === 'title'}
      <!-- A. Title Screen Primary Menu (LOCAL vs MULTIPLAYER) -->
      <div id="title-menu-actions" class="w-full max-w-sm lg:max-w-md 2xl:max-w-lg flex flex-col items-center gap-2 sm:gap-2.5 2xl:gap-3.5 mt-0.5 relative z-30 pointer-events-auto">
        <!-- First-Time Name Heads Up Notification Banner -->
        {#if !state.isNameHeadsUpDismissed}
          <div id="home-name-heads-up" class="w-full rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-300 p-3 sm:p-3.5 shadow-xl border-2 border-white flex flex-col gap-1.5 relative">
            <div class="flex items-start justify-between gap-2">
              <div class="flex items-center gap-1.5">
                <span class="w-5 h-5 rounded-full bg-slate-950 text-amber-300 flex items-center justify-center text-[10px] shadow-inner flex-shrink-0">
                  <i class="fa-solid fa-lightbulb"></i>
                </span>
                <span class="font-black text-[11px] sm:text-xs uppercase tracking-wider text-slate-950">Heads Up! Tycoon Name</span>
              </div>
              <button onclick={dismissHeadsUp} class="w-5 h-5 rounded-full bg-slate-950/10 hover:bg-slate-950/20 text-slate-800 flex items-center justify-center text-xs cursor-pointer transition" title="Dismiss" aria-label="Dismiss name change hint">
                <i class="fa-solid fa-xmark text-[10px]"></i>
              </button>
            </div>
            <p class="text-[11px] sm:text-xs font-bold text-slate-900 leading-snug">
              You can customize your player name right here on the Home Screen! Once you enter Local or Multiplayer lobbies, names are locked.
            </p>
            <div class="flex items-center gap-2 mt-0.5">
              <button onclick={() => { editName(); dismissHeadsUp(); }} class="flex-1 py-1.5 px-3 rounded-xl bg-slate-950 hover:bg-slate-800 text-amber-300 font-black text-xs flex items-center justify-center gap-1 shadow-md cursor-pointer transition-[background-color,transform] duration-150">
                <i class="fa-solid fa-pen text-[10px]"></i> Change Name
              </button>
              <button onclick={dismissHeadsUp} class="py-1.5 px-3 rounded-xl bg-white/90 hover:bg-white text-slate-900 font-black text-xs shadow-2xs border border-white cursor-pointer transition-[background-color,transform] duration-150">
                Got It!
              </button>
            </div>
          </div>
        {:else}
          <!-- Tycoon Profile Quick Card on Home Screen (shown once Heads Up is dismissed) -->
          <div class="w-full max-w-sm sm:max-w-md mx-auto flex items-center justify-between px-3.5 sm:px-4 py-1 sm:py-1.5 rounded-full bg-white/95 border-2 border-amber-300/80 shadow-xs">
            <div class="flex items-center gap-2 min-w-0">
              <span class="w-2 h-2 rounded-full bg-emerald-500 motion-safe:animate-pulse flex-shrink-0"></span>
              <span class="text-[10px] sm:text-[11px] font-black uppercase text-amber-800 tracking-wider flex-shrink-0">YOUR NAME:</span>
              <strong id="home-tycoon-name-display" class="text-xs sm:text-sm font-black text-slate-800 uppercase truncate">
                {state.activeDisplayName || 'TYCOON'}
              </strong>
            </div>
            <button onclick={editName} class="px-2.5 sm:px-3 py-0.5 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 font-black text-[11px] sm:text-xs cursor-pointer transition-[background-color,transform] duration-150 shadow-2xs flex items-center gap-1 flex-shrink-0" title="Edit your Tycoon name" aria-label="Edit Tycoon Name">
              <i class="fa-solid fa-pen text-[10px] sm:text-[10px]"></i>
              <span>EDIT</span>
            </button>
          </div>
        {/if}

        <!-- Game Mode Cards -->
        <div id="title-game-modes-grid" class="w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 lg:gap-3.5">
          <!-- Local Play Button -->
          <PushButton
            onclick={startLocal}
            variant="green"
            fullWidth={true}
            frontClass="w-full py-2.5 sm:py-3 lg:py-3.5 px-4 sm:px-5 justify-between font-rounded group"
            title="Play solo against bots or pass-and-play"
            ariaLabel="Play Local Mode with Bots"
          >
            <div class="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div class="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-base sm:text-lg shadow-inner border border-white/30 flex-shrink-0">
                <i class="fa-solid fa-gamepad text-white"></i>
              </div>
              <div class="text-left min-w-0">
                <div class="text-sm sm:text-base lg:text-lg font-black leading-tight tracking-wider truncate">LOCAL PLAY</div>
                <div class="text-[10px] font-extrabold text-emerald-100 uppercase tracking-widest truncate">Pass &amp; Play + Bots</div>
              </div>
            </div>
            <i class="fa-solid fa-chevron-right text-emerald-100 text-xs group-hover:translate-x-1 transition-transform flex-shrink-0 ml-1"></i>
          </PushButton>

          <!-- Multiplayer Button -->
          <PushButton
            onclick={startMultiplayer}
            variant="blue"
            fullWidth={true}
            frontClass="w-full py-2.5 sm:py-3 lg:py-3.5 px-4 sm:px-5 justify-between font-rounded group"
            title="Host private room or join via room code"
            ariaLabel="Play Multiplayer Online via Room Code"
          >
            <div class="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div class="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-base sm:text-lg shadow-inner border border-white/30 flex-shrink-0">
                <i class="fa-solid fa-globe text-white"></i>
              </div>
              <div class="text-left min-w-0">
                <div class="text-sm sm:text-base lg:text-lg font-black leading-tight tracking-wider truncate">MULTIPLAYER</div>
                <div class="text-[10px] font-extrabold text-sky-100 uppercase tracking-widest truncate">Online via Room Code</div>
              </div>
            </div>
            <i class="fa-solid fa-chevron-right text-sky-100 text-xs group-hover:translate-x-1 transition-transform flex-shrink-0 ml-1"></i>
          </PushButton>
        </div>
      </div>
    {:else}
      <!-- B. Lobby Setup Actions (Match Summary + START MATCH & Multiplayer Room Hero Capsule) -->
      <div id="lobby-setup-actions" class="w-full max-w-sm flex flex-col items-center gap-2.5 mt-1">
        <div id="lobby-match-summary-strip" class="w-full grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-slate-950/50 border border-white/15 backdrop-blur-xs">
          <div class="text-center py-1 px-1.5 rounded-xl bg-white/5">
            <span class="block text-[9px] font-extrabold tracking-widest uppercase text-slate-400">MODE</span>
            <span class="block text-[11px] font-black text-white truncate">{summaryMode}</span>
          </div>
          <div class="text-center py-1 px-1.5 rounded-xl bg-white/5">
            <span class="block text-[9px] font-extrabold tracking-widest uppercase text-slate-400">BOARD</span>
            <span class="block text-[11px] font-black text-white truncate">{summaryBoard}</span>
          </div>
          <div class="text-center py-1 px-1.5 rounded-xl bg-white/5">
            <span class="block text-[9px] font-extrabold tracking-widest uppercase text-slate-400">CAPITAL</span>
            <span class="block text-[11px] font-black text-white truncate">{summaryCash} • {summaryDuration}</span>
          </div>
        </div>
        <LobbyNetworkStatus variant="room" />
        <LobbyNetworkStatus variant="play" />
      </div>
    {/if}
  </div>
</div>
