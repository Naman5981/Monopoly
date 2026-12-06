<script>
  import { onMount } from 'svelte';
  import { hudStore } from '../stores/hudStore.js';
  import { BUILD_CONFIG, isLocalDevEnvironment } from '../../game/buildConfig.js';
  import { isDocumentFullscreen, toggleFullscreen, subscribeFullscreenChange } from '../../ui/fullscreen.js';

  let state = $state({});
  let mobileMenuOpen = $state(false);
  let isFullscreen = $state(isDocumentFullscreen());
  const showDebug = BUILD_CONFIG.DEBUG_ENABLED && isLocalDevEnvironment();
  hudStore.subscribe(val => { state = val; });

  onMount(() => {
    function onDocClick(e) {
      if (mobileMenuOpen && !e.target.closest?.('#hud-mobile-menu-wrap')) {
        mobileMenuOpen = false;
      }
    }
    const unsubFs = subscribeFullscreenChange((val) => { isFullscreen = val; });
    window.addEventListener('click', onDocClick);
    return () => {
      window.removeEventListener('click', onDocClick);
      unsubFs();
    };
  });

  function onLobby() { window.handleLobbyButtonClick?.(); }
  function onCities() { window.openPortfolioModal?.(); }
  function onTrade() { window.openTradeModal?.(); }
  function onSpeed() { window.cycleGameSpeed?.(); }
  function onEventLog() { window.toggleEventLogDrawer?.(); mobileMenuOpen = false; }
  function onCopyRoom() { window.copyRoomInviteLink?.(); }
  function onLight() { window.cycleLightingMode?.(); }
  function onToggleSound() {
    if ((!state.soundEnabled || (state.soundVolume ?? 0) <= 0) && (state.soundVolume ?? 0) <= 0) {
      window.setGameVolume?.(0.7);
      if (!state.soundEnabled) window.toggleSound?.();
      return;
    }
    window.toggleSound?.();
  }
  function onVolumeInput(e) { window.setGameVolume?.(e.target.value / 100); }
  function onRotateLeft() {
    window.rotateBoardLeft?.();
    window.playSFX?.('click');
  }
  function onResetCam() {
    window.resetCameraView?.();
    window.playSFX?.('click');
  }
  function onRotateRight() {
    window.rotateBoardRight?.();
    window.playSFX?.('click');
  }
  function onRules() { window.openRulesModal?.(); }
  function onDebug() { window.toggleDebugPanel?.(); }
</script>

<svelte:window onkeydown={(e) => { if (mobileMenuOpen && e.key === 'Escape') mobileMenuOpen = false; }} />

<header id="main-game-hud-bar" class="fixed top-2.5 sm:top-3 inset-x-3 sm:inset-x-5 z-40 hidden flex items-center justify-between pointer-events-none select-none gap-2 flex-nowrap">
  <!-- Left Pod: Navigation & Primary Actions -->
  <div class="hud-top-left-pod flex items-center gap-1.5 sm:gap-2 pointer-events-auto flex-shrink-0">
    <button id="btn-top-lobby" onclick={onLobby} class="hud-pill text-indigo-950 font-bold cursor-pointer transition-transform duration-150 ease-out hover:scale-[1.02] active:scale-[0.96]" title="Return to Lobby" aria-label="Return to Lobby">
      <i class="fa-solid fa-house text-indigo-600"></i>
      <span class="text-xs">Lobby</span>
    </button>

    <div class="hud-top-left-sep h-5 w-px bg-slate-300/60 hidden sm:block"></div>

    <button id="btn-manage-cities" onclick={onCities} class="hud-pill text-indigo-950 transition-transform duration-150 ease-out hover:scale-[1.02] active:scale-[0.96]" title="Manage Cities" aria-label="Manage Cities Portfolio">
      <i class="fa-solid fa-city text-indigo-600"></i>
      <span class="hidden md:inline text-xs">Manage Cities</span>
      <span class="md:hidden text-xs">Cities</span>
    </button>
    <div class="hud-top-left-sep h-4 w-px bg-slate-300/60 hidden"></div>
    <button id="btn-trade" onclick={onTrade} class="hud-pill text-emerald-950 transition-transform duration-150 ease-out hover:scale-[1.02] active:scale-[0.96]" title="Trade Properties with Opponents" aria-label="Trade Properties">
      <i class="fa-solid fa-handshake text-emerald-600"></i>
      <span class="text-xs">Trade</span>
    </button>
  </div>

  <!-- Center Pod: Match Status Capsule -->
  <div id="hud-match-status-capsule" class="hud-glass-capsule pointer-events-auto md:flex items-center gap-2.5 px-3.5 shadow-sm flex-shrink-0">
    <div class="flex items-center gap-1.5 text-xs font-bold text-slate-700" title={state.isCountdown ? "Match Time Remaining" : "Elapsed Match Time"}>
      <i class="fa-regular fa-clock {state.clockUrgent ? 'text-rose-500 motion-safe:animate-spin' : 'text-slate-500'}"></i>
      <span id="hud-game-clock" class="tabular-nums font-black {state.clockUrgent ? 'text-rose-600 motion-safe:animate-pulse' : 'text-slate-800'}">{state.clock || '00:00'}</span>
    </div>

    {#if !state.isMultiplayer}
      <span class="hud-capsule-divider hud-speed-divider"></span>

      <button id="btn-game-speed" onclick={onSpeed} class="hud-capsule-btn px-2 py-0.5 rounded-full text-slate-700 hover:text-sky-600 hover:bg-slate-100 text-xs font-black cursor-pointer transition focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:outline-none" title="Game Speed (1x, 2x, 4x Turbo)" aria-label="Cycle Game Speed">
        <span id="game-speed-label" class="inline-flex items-center gap-1">
          {#if state.gameSpeed === 4}
            <i class="fa-solid fa-forward-fast text-sky-400" aria-hidden="true"></i> 4× Turbo
          {:else if state.gameSpeed === 2}
            <i class="fa-solid fa-bolt text-amber-400" aria-hidden="true"></i> 2× Fast
          {:else}
            <i class="fa-solid fa-play text-slate-500 text-[10px]" aria-hidden="true"></i> 1×
          {/if}
        </span>
      </button>
    {/if}

    <span class="hud-capsule-divider"></span>

    <div class="flex items-center gap-1.5 text-xs font-bold text-amber-900" title="Completed Sets / 3 for Instant Win">
      <i class="fa-solid fa-crown text-amber-500"></i>
      <span id="hud-bonus-counter" class="tabular-nums font-black">{state.monopolySets || '0/3 Sets'}</span>
    </div>
  </div>

  <!-- Right Pod: Settings, Atmosphere & Tools -->
  <div class="flex items-center gap-1.5 sm:gap-2 pointer-events-auto flex-shrink-0">
    {#if state.isMultiplayer && state.roomCode}
      <button onclick={onCopyRoom} class="hud-pill border-indigo-200 text-indigo-900 cursor-pointer" title="Click to copy room invite link" aria-label="Copy Room Invite Link">
        <span class="w-2 h-2 rounded-full bg-emerald-500 motion-safe:animate-pulse"></span>
        <span class="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-indigo-600 text-white tracking-wide">{state.isHost ? 'HOST' : 'GUEST'}</span>
        <span class="font-extrabold text-xs">Room: {state.roomCode}</span>
        <i class="fa-regular fa-copy text-xs text-indigo-500"></i>
      </button>
    {/if}

    <button id="btn-hud-lighting" onclick={onLight} class="hud-pill text-slate-700" title="Toggle Lighting Theme" aria-label="Toggle Lighting Atmosphere">
      <i class="fa-solid fa-sun text-amber-500"></i>
      <span class="hidden sm:inline text-xs">{state.lightingMode || 'Day'}</span>
    </button>

    <!-- Sound Control Pill -->
    <div id="hud-sound-container" class="hud-pill hud-pill-sound flex-shrink-0 flex items-center gap-1.5 px-2.5 py-1" title="Adjust Sound Volume">
      <button id="btn-sound" onclick={onToggleSound} class="text-slate-700 hover:text-slate-950 transition-colors cursor-pointer flex items-center justify-center p-1 rounded-full hover:bg-slate-100/80 active:scale-95 flex-shrink-0" title="Mute / Unmute Sound" aria-label="Mute or Unmute Sound">
        <i id="btn-sound-icon" class="fa-solid {state.soundEnabled && state.soundVolume > 0 ? (state.soundVolume >= 50 ? 'fa-volume-high' : 'fa-volume-low') : 'fa-volume-xmark'} text-xs text-sky-600"></i>
      </button>
      <div class="hidden md:flex items-center gap-1.5 flex-shrink-0">
        <input id="sound-volume-slider" type="range" min="0" max="100" value={state.soundVolume} oninput={onVolumeInput} class="sound-slider min-w-[64px] w-16 sm:w-20 flex-shrink-0" title="Slide to adjust volume" aria-label="Sound volume slider">
        <span id="sound-volume-val" class="text-[11px] font-black tabular-nums text-slate-700 w-7 text-right flex-shrink-0">{state.soundVolume}%</span>
      </div>
    </div>

    <!-- Camera Controls: Turn Left, Reset Board, Turn Right -->
    <div id="hud-camera-controls-pill" class="hud-pill !px-1.5 !gap-1 flex items-center flex-shrink-0 shadow-xs border border-slate-200/90" title="Board View Controls">
      <button
        id="btn-hud-camera-rotate-left"
        onclick={onRotateLeft}
        class="h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center text-slate-600 hover:text-indigo-600 hover:bg-slate-100 rounded-full transition-[transform,background-color,color] duration-150 ease-out active:scale-[0.96] cursor-pointer"
        title="Turn Board Left (90°)"
        aria-label="Turn Board Left"
      >
        <i class="fa-solid fa-rotate-left text-xs sm:text-sm"></i>
      </button>

      <span class="w-px h-3.5 bg-slate-200/90"></span>

      <button
        id="btn-hud-camera-reset"
        onclick={onResetCam}
        class="h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center text-slate-600 hover:text-indigo-600 hover:bg-slate-100 rounded-full transition-[transform,background-color,color] duration-150 ease-out active:scale-[0.96] cursor-pointer"
        title="Reset Board View (Home)"
        aria-label="Reset Board View"
      >
        <i class="fa-solid fa-compass text-xs sm:text-sm text-indigo-600"></i>
      </button>

      <span class="w-px h-3.5 bg-slate-200/90"></span>

      <button
        id="btn-hud-camera-rotate-right"
        onclick={onRotateRight}
        class="h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center text-slate-600 hover:text-indigo-600 hover:bg-slate-100 rounded-full transition-[transform,background-color,color] duration-150 ease-out active:scale-[0.96] cursor-pointer"
        title="Turn Board Right (90°)"
        aria-label="Turn Board Right"
      >
        <i class="fa-solid fa-rotate-right text-xs sm:text-sm"></i>
      </button>
    </div>

    <!-- Quick Utilities -->
    <button id="btn-hud-rules" onclick={onRules} class="hud-circle-icon-btn transition-transform duration-150 ease-out active:scale-[0.96]" title="How to Play & Game Rules" aria-label="How to Play and Rules">
      <i class="fa-regular fa-circle-question text-slate-700 text-sm"></i>
    </button>

    <!-- Fullscreen Toggle (Hides mobile browser address bar) -->
    <button
      id="btn-hud-fullscreen"
      type="button"
      onclick={() => toggleFullscreen()}
      class="hud-circle-icon-btn transition-transform duration-150 ease-out active:scale-[0.96]"
      title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
      aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
      aria-pressed={isFullscreen}
    >
      <i class="fa-solid {isFullscreen ? 'fa-compress' : 'fa-expand'} text-slate-700 text-xs sm:text-sm"></i>
    </button>

    <!-- Consolidated Mobile Landscape Utility Pill & Popover -->
    <div id="hud-mobile-menu-wrap" class="relative hidden">
      <button
        id="btn-hud-mobile-menu"
        type="button"
        onclick={(e) => { e.stopPropagation(); mobileMenuOpen = !mobileMenuOpen; }}
        class="hud-circle-icon-btn transition-transform duration-150 ease-out active:scale-[0.96] {mobileMenuOpen ? '!bg-indigo-600 !text-white !border-indigo-700' : ''}"
        title="View, Audio & Rules Menu"
        aria-label="Open View, Audio and Rules Menu"
        aria-expanded={mobileMenuOpen}
      >
        <i class="fa-solid fa-sliders text-xs {mobileMenuOpen ? 'text-white' : 'text-slate-700'}"></i>
      </button>

      {#if mobileMenuOpen}
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div
          id="hud-mobile-utility-popover"
          role="menu"
          onclick={(e) => e.stopPropagation()}
          class="absolute right-0 top-full mt-2 w-52 rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-2xl p-2 flex flex-col gap-1.5 z-50 text-slate-800"
        >
          <div class="flex items-center justify-between px-1.5 py-1 rounded-xl bg-slate-100/90">
            <span class="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Board</span>
            <div class="flex items-center gap-1">
              <button type="button" onclick={onRotateLeft} class="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-700 active:scale-95 cursor-pointer" title="Turn Board Left" aria-label="Turn Board Left">
                <i class="fa-solid fa-rotate-left text-xs"></i>
              </button>
              <button type="button" onclick={onResetCam} class="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-indigo-600 active:scale-95 cursor-pointer" title="Reset Board View" aria-label="Reset Board View">
                <i class="fa-solid fa-compass text-xs"></i>
              </button>
              <button type="button" onclick={onRotateRight} class="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-700 active:scale-95 cursor-pointer" title="Turn Board Right" aria-label="Turn Board Right">
                <i class="fa-solid fa-rotate-right text-xs"></i>
              </button>
            </div>
          </div>

          {#if !state.isMultiplayer}
            <button type="button" onclick={onSpeed} class="w-full px-2.5 py-2 rounded-xl hover:bg-slate-100 flex items-center justify-between text-xs font-bold cursor-pointer">
              <span class="flex items-center gap-2"><i class="fa-solid fa-forward-fast text-sky-500 w-4 text-center"></i> Speed</span>
              <span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-extrabold">{state.gameSpeed || 1}×</span>
            </button>
          {/if}

          <button type="button" onclick={onEventLog} class="w-full px-2.5 py-2 rounded-xl hover:bg-slate-100 flex items-center justify-between text-xs font-bold cursor-pointer">
            <span class="flex items-center gap-2"><i class="fa-solid fa-list-ul text-indigo-500 w-4 text-center"></i> Event Log</span>
            <i class="fa-solid fa-chevron-right text-[10px] text-slate-400"></i>
          </button>

          <button type="button" onclick={() => { onLight(); mobileMenuOpen = false; }} class="w-full px-2.5 py-2 rounded-xl hover:bg-slate-100 flex items-center justify-between text-xs font-bold cursor-pointer">
            <span class="flex items-center gap-2"><i class="fa-solid fa-sun text-amber-500 w-4 text-center"></i> Atmosphere</span>
            <span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-extrabold">{state.lightingMode || 'Day'}</span>
          </button>

          <button type="button" onclick={onToggleSound} class="w-full px-2.5 py-2 rounded-xl hover:bg-slate-100 flex items-center justify-between text-xs font-bold cursor-pointer">
            <span class="flex items-center gap-2"><i class="fa-solid {state.soundEnabled && state.soundVolume > 0 ? 'fa-volume-high text-sky-600' : 'fa-volume-xmark text-slate-400'} w-4 text-center"></i> Sound</span>
            <span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-extrabold">{state.soundEnabled && state.soundVolume > 0 ? 'ON' : 'MUTED'}</span>
          </button>

          <button type="button" onclick={() => { onRules(); mobileMenuOpen = false; }} class="w-full px-2.5 py-2 rounded-xl hover:bg-slate-100 flex items-center justify-between text-xs font-bold cursor-pointer">
            <span class="flex items-center gap-2"><i class="fa-regular fa-circle-question text-indigo-600 w-4 text-center"></i> Rules &amp; Guide</span>
            <i class="fa-solid fa-chevron-right text-[10px] text-slate-400"></i>
          </button>
        </div>
      {/if}
    </div>

    <!-- Debug Trigger -->
    {#if showDebug}
      <button id="btn-hud-debug" data-debug-ui="true" onclick={onDebug} class="hud-pill !bg-amber-400 hover:!bg-amber-300 text-slate-950 font-black border border-amber-300 !px-2.5 !py-1 text-xs flex items-center gap-1 cursor-pointer" title="Open Debug & QA Suite [Key: ~ or F2]" aria-label="Open Debug Panel">
        <i class="fa-solid fa-bug text-xs"></i>
        <span class="hidden 2xl:inline text-[11px]">DEBUG</span>
      </button>
    {/if}
  </div>
</header>
