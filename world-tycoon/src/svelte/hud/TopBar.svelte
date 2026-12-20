<script>
  import { onMount } from 'svelte';
  import { hudStore } from '../stores/hudStore.js';
  import { BUILD_CONFIG, isLocalDevEnvironment } from '../../game/buildConfig.js';
  import { isDocumentFullscreen, toggleGameFullscreen, subscribeFullscreenChange } from '../../ui/fullscreen.js';

  let state = $state({});
  let mobileMenuOpen = $state(false);
  let isFullscreen = $state(isDocumentFullscreen());
  const showDebug = BUILD_CONFIG.DEBUG_ENABLED && isLocalDevEnvironment();
  hudStore.subscribe(val => { state = val; });

  const skyModeClass = $derived(
    state.boardStyle === 'cyberpunk'
      ? 'is-cyberpunk'
      : (state.lightingMode === 'Night' ? 'is-night' : (state.lightingMode === 'Sunset' ? 'is-sunset' : 'is-morning'))
  );
  const skyDotIdx = $derived(state.lightingMode === 'Sunset' ? 1 : (state.lightingMode === 'Night' ? 2 : 0));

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
  function onSpeed() { window.cycleGameSpeed?.(); }
  function onEventLog() { window.toggleEventLogDrawer?.(); mobileMenuOpen = false; }
  function onCopyRoom() { window.copyRoomInviteLink?.(); }
  function onLight() { window.cycleLightingMode?.(); }
  function onToggleSound() { window.toggleSound?.(); }
  function onVolumeInput(e) { window.setGameVolume?.(e.target.value / 100); }
  function onChannelInput(channel, e) { window.setGameAudioChannelVolume?.(channel, e.target.value / 100); }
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

<style>
  .hud-sound-popover-card {
    width: 13rem;
    align-items: stretch;
    padding: .55rem .7rem;
    gap: .2rem;
  }

  .volume-row {
    display: grid;
    grid-template-columns: 2.55rem minmax(0, 1fr) 2rem;
    align-items: center;
    gap: .35rem;
    min-height: 1.5rem;
    font-size: .7rem;
    font-weight: 700;
  }

  .volume-row input {
    width: 100%;
    accent-color: #0284c7;
  }

  .volume-row span:last-child {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }

  .economy-boost-pill { color: #713f12; background: #fef3c7; border-radius: 999px; padding: .2rem .5rem; font-size: .7rem; font-weight: 800; white-space: nowrap; cursor: pointer; }
  .economy-boost-details { position: absolute; top: calc(100% + .4rem); left: 50%; transform: translateX(-50%); width: 13rem; padding: .65rem; border: 1px solid #d6a956; border-radius: .75rem; background: #fffbeb; color: #713f12; font-size: .75rem; box-shadow: 0 6px 20px #0003; }
  .economy-boost-notice { position: absolute; top: calc(100% + .75rem); left: 50%; transform: translateX(-50%); width: max-content; max-width: 90vw; padding: .5rem .9rem; border: 1px solid #d6a956; border-radius: .8rem; background: #fffbeb; color: #713f12; text-align: center; box-shadow: 0 6px 20px #0003; }
  .economy-boost-compact { display: none; }
  @media (max-width: 900px) {
    .economy-boost-compact { display: inline; }
    .economy-boost-full { display: none; }
  }

  #hud-mobile-utility-popover {
    max-height: calc(100dvh - max(6px, env(safe-area-inset-top)) - 54px - env(safe-area-inset-bottom));
    overflow-y: auto;
    overscroll-behavior: contain;
    touch-action: pan-y;
  }
  #hud-mobile-utility-popover > * { flex-shrink: 0; }
  @media (orientation: landscape) and (max-height: 440px) {
    #hud-mobile-utility-popover {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      width: min(27rem, 78vw);
      align-items: center;
    }
    #hud-mobile-utility-popover > [role="group"] { grid-column: 1 / -1; }
  }
</style>

<svelte:window onkeydown={(e) => { if (mobileMenuOpen && e.key === 'Escape') mobileMenuOpen = false; }} />

<header id="main-game-hud-bar" class="fixed top-2.5 sm:top-3 inset-x-3 sm:inset-x-5 z-40 {state.hudVisible ? 'flex md:grid md:grid-cols-[1fr_auto_1fr]' : 'hidden'} items-center justify-between pointer-events-none select-none gap-2 flex-nowrap">
  <!-- Left Pod: Navigation & Primary Actions -->
  <div class="hud-top-left-pod flex items-center gap-1.5 sm:gap-2 pointer-events-auto flex-shrink-0 md:justify-self-start">
    <button id="btn-top-lobby" onclick={onLobby} class="hud-pill text-indigo-950 font-bold cursor-pointer transition-transform duration-150 ease-out hover:scale-[1.02] enabled:active:scale-[0.96]" title="Return to Lobby" aria-label="Return to Lobby">
      <i class="fa-solid fa-house text-indigo-600"></i>
      <span class="text-xs">Lobby</span>
    </button>
  </div>

  <!-- Center Pod: Match Status Capsule -->
  <div id="hud-match-status-capsule" class="hud-glass-capsule pointer-events-auto md:flex items-center gap-2.5 px-3.5 shadow-sm flex-shrink-0 md:justify-self-center">
    <div class="flex items-center gap-1.5 text-xs font-bold text-slate-700" title={state.isCountdown ? "Match Time Remaining" : "Elapsed Match Time"}>
      <i class="fa-regular fa-clock {state.clockUrgent ? 'text-rose-500 motion-safe:animate-spin' : 'text-slate-500'}"></i>
      <span id="hud-game-clock" class="tabular-nums font-black {state.clockUrgent ? 'text-rose-600 motion-safe:animate-pulse' : 'text-slate-800'}">{state.clock || '00:00'}</span>
    </div>

    {#if state.economyBoostRounds > 0}
      <details class="relative">
        <summary class="economy-boost-pill list-none" aria-label={state.economyBoostRounds === 2 ? 'Economy Boost, two rounds left' : 'Economy Boost, final round'}>
          <span class="economy-boost-full">Economy Boost · {state.economyBoostRounds === 2 ? '2 rounds left' : 'Final round'}</span>
          <span class="economy-boost-compact">Boost · {state.economyBoostRounds === 2 ? '2R' : '1R'}</span>
        </summary>
        <p class="economy-boost-details">20% off city purchases and upgrades. Each active player receives $100K per round.</p>
      </details>
    {/if}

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
  <div class="flex items-center gap-1.5 sm:gap-2 pointer-events-auto flex-shrink-0 md:justify-self-end">
    {#if state.isMultiplayer && state.roomCode}
      <button onclick={onCopyRoom} class="room-invite hud-pill border-indigo-200 text-indigo-900 cursor-pointer" title="Click to copy room invite link" aria-label="Copy Room Invite Link">
        <span class="w-2 h-2 rounded-full bg-emerald-500 motion-safe:animate-pulse"></span>
        <span class="role-label px-1.5 py-0.5 rounded-full text-[10px] font-black bg-indigo-600 text-white tracking-wide">{state.isHost ? 'HOST' : 'GUEST'}</span>
        <span class="font-extrabold text-xs"><span class="room-label">Room: </span>{state.roomCode}</span>
        <i class="fa-regular fa-copy text-xs text-indigo-500"></i>
      </button>
    {/if}

    <button id="btn-hud-lighting" onclick={onLight} class="hud-sky-pill {skyModeClass}" title="Cycle Sky & Lighting Atmosphere" aria-label="Cycle Sky and Lighting Atmosphere">
      <span class="sky-emblem" aria-hidden="true">
        {#if state.boardStyle === 'cyberpunk'}
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
            <path d="M13 2L4.5 13.5H11.5L10.5 22L19.5 10.5H12.5L13 2Z" fill="#38bdf8" stroke="#e879f9" stroke-width="1.2" stroke-linejoin="round"/>
          </svg>
        {:else if state.lightingMode === 'Night'}
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
            <path d="M14.5 3.5a8.5 8.5 0 1 0 6 14.5 7 7 0 0 1-6-14.5Z" fill="#fde68a"/>
            <circle cx="18.5" cy="6.5" r="1.3" fill="#bae6fd"/>
            <circle cx="20.5" cy="11" r="0.9" fill="#ffffff"/>
          </svg>
        {:else if state.lightingMode === 'Sunset'}
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
            <path d="M5 16a7 7 0 0 1 14 0" fill="#fb923c"/>
            <path d="M12 4v2.5M6.3 7.3l1.7 1.7M17.7 7.3L16 9" stroke="#ea580c" stroke-width="2" stroke-linecap="round"/>
            <path d="M3 16.5h18" stroke="#c2410c" stroke-width="2.2" stroke-linecap="round"/>
            <path d="M6.5 20h11" stroke="#ea580c" stroke-width="1.8" stroke-linecap="round" opacity="0.65"/>
          </svg>
        {:else}
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
            <circle cx="12" cy="12" r="5" fill="#f59e0b"/>
            <path d="M12 2v2.5M12 19.5V22M4.93 4.93l1.77 1.77M17.3 17.3l1.77 1.77M2 12h2.5M19.5 12H22M4.93 19.07l1.77-1.77M17.3 6.7l1.77-1.77" stroke="#f59e0b" stroke-width="2.2" stroke-linecap="round"/>
          </svg>
        {/if}
      </span>
      <span class="hidden sm:inline text-xs font-extrabold">{state.boardStyle === 'cyberpunk' ? 'Cyberpunk' : (state.lightingMode || 'Morning')}</span>
      {#if state.boardStyle !== 'cyberpunk'}
        <span class="sky-dots hidden md:inline-flex" aria-hidden="true">
          <span class="sky-dot {skyDotIdx === 0 ? 'active' : ''}"></span>
          <span class="sky-dot {skyDotIdx === 1 ? 'active' : ''}"></span>
          <span class="sky-dot {skyDotIdx === 2 ? 'active' : ''}"></span>
        </span>
      {/if}
    </button>

    {#snippet audioSliders(desktop)}
      <label class="volume-row">
        <span>Master</span>
        <input id={desktop ? 'sound-volume-slider' : undefined} type="range" min="0" max="100" value={state.soundEnabled ? state.soundVolume : 0} oninput={onVolumeInput}>
        <span id={desktop ? 'sound-volume-val' : undefined} aria-hidden="true">{state.soundEnabled ? state.soundVolume : 0}%</span>
      </label>
      <label class="volume-row">
        <span>Music</span>
        <input type="range" min="0" max="100" value={state.musicVolume} oninput={(e) => onChannelInput('music', e)}>
        <span aria-hidden="true">{state.musicVolume}%</span>
      </label>
      <label class="volume-row">
        <span>Effects</span>
        <input type="range" min="0" max="100" value={state.effectsVolume} oninput={(e) => onChannelInput('effects', e)}>
        <span aria-hidden="true">{state.effectsVolume}%</span>
      </label>
    {/snippet}

    <div id="hud-sound-container" class="hud-sound-wrap flex-shrink-0">
      <button id="btn-sound" onclick={onToggleSound} class="hud-pill hud-sound-trigger flex items-center justify-center cursor-pointer {(!state.soundEnabled || state.soundVolume === 0) ? 'is-muted' : ''}" title="Mute / Unmute Sound" aria-label="Mute or Unmute Sound">
        <i id="btn-sound-icon" class="fa-solid {state.soundEnabled && state.soundVolume > 0 ? (state.soundVolume >= 50 ? 'fa-volume-high' : 'fa-volume-low') : 'fa-volume-xmark'} text-xs {state.soundEnabled && state.soundVolume > 0 ? 'text-sky-600' : 'text-rose-500'}"></i>
      </button>
      <div class="hud-sound-popover">
        <div class="hud-sound-popover-card" role="group" aria-label="Audio levels">
          {@render audioSliders(true)}
        </div>
      </div>
    </div>

    <!-- Camera Controls: Turn Left, Reset Board, Turn Right -->
    <div id="hud-camera-controls-pill" class="hud-pill !px-1.5 !gap-1 flex items-center flex-shrink-0 shadow-xs border border-slate-200/90" title="Board View Controls">
      <button
        id="btn-hud-camera-rotate-left"
        onclick={onRotateLeft}
        class="h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center text-slate-600 hover:text-indigo-600 hover:bg-slate-100 rounded-full transition-[transform,background-color,color] duration-150 ease-out enabled:active:scale-[0.96] cursor-pointer"
        title="Turn Board Left (90°)"
        aria-label="Turn Board Left"
      >
        <i class="fa-solid fa-rotate-left text-xs sm:text-sm"></i>
      </button>

      <span class="w-px h-3.5 bg-slate-200/90"></span>

      <button
        id="btn-hud-camera-reset"
        onclick={onResetCam}
        class="flex items-center justify-center rounded-full transition-[transform,background-color,color,padding] duration-150 ease-out enabled:active:scale-[0.96] cursor-pointer {state.isCameraOffCenter ? 'hud-cam-reset-chip h-7 px-2.5 gap-1.5 text-[11px] font-extrabold bg-sky-500/15 text-sky-600 border border-sky-400/40 hover:bg-sky-500/25' : 'h-8 w-8 sm:h-9 sm:w-9 text-slate-600 hover:text-indigo-600 hover:bg-slate-100'}"
        title="Reset Board View (Home)"
        aria-label="Reset Board View"
      >
        <i class="fa-solid fa-compass text-xs sm:text-sm {state.isCameraOffCenter ? 'text-sky-500' : 'text-indigo-600'}"></i>
        {#if state.isCameraOffCenter}
          <span>Reset</span>
        {/if}
      </button>

      <span class="w-px h-3.5 bg-slate-200/90"></span>

      <button
        id="btn-hud-camera-rotate-right"
        onclick={onRotateRight}
        class="h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center text-slate-600 hover:text-indigo-600 hover:bg-slate-100 rounded-full transition-[transform,background-color,color] duration-150 ease-out enabled:active:scale-[0.96] cursor-pointer"
        title="Turn Board Right (90°)"
        aria-label="Turn Board Right"
      >
        <i class="fa-solid fa-rotate-right text-xs sm:text-sm"></i>
      </button>
    </div>

    <!-- Quick Utilities -->
    <button id="btn-hud-rules" onclick={onRules} class="hud-circle-icon-btn transition-transform duration-150 ease-out enabled:active:scale-[0.96]" title="How to Play & Game Rules" aria-label="How to Play and Rules">
      <i class="fa-regular fa-circle-question text-slate-700 text-sm"></i>
    </button>

    <!-- Fullscreen Toggle (Hides mobile browser address bar) -->
    <button
      id="btn-hud-fullscreen"
      type="button"
      onclick={toggleGameFullscreen}
      class="hud-circle-icon-btn transition-transform duration-150 ease-out enabled:active:scale-[0.96]"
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
        class="hud-circle-icon-btn transition-transform duration-150 ease-out enabled:active:scale-[0.96] {mobileMenuOpen ? '!bg-indigo-600 !text-white !border-indigo-700' : ''}"
        title="View, Audio & Rules Menu"
        aria-label="Open View, Audio and Rules Menu"
        aria-expanded={mobileMenuOpen}
      >
        <i class="fa-solid fa-sliders text-xs {mobileMenuOpen ? 'text-white' : 'text-slate-700'}"></i>
      </button>

      {#if mobileMenuOpen}
        <div
          id="hud-mobile-utility-popover"
          role="group"
          aria-label="View, audio and rules"
          class="absolute right-0 top-full mt-2 w-52 rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-2xl p-2 flex flex-col gap-1.5 z-50 text-slate-800"
        >
          <div class="flex items-center justify-between px-1.5 py-1 rounded-xl bg-slate-100/90">
            <span class="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Board</span>
            <div class="flex items-center gap-1">
              <button type="button" onclick={onRotateLeft} class="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-700 enabled:active:scale-[0.96] cursor-pointer" title="Turn Board Left" aria-label="Turn Board Left">
                <i class="fa-solid fa-rotate-left text-xs"></i>
              </button>
              <button type="button" onclick={onResetCam} class="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-indigo-600 enabled:active:scale-[0.96] cursor-pointer" title="Reset Board View" aria-label="Reset Board View">
                <i class="fa-solid fa-compass text-xs"></i>
              </button>
              <button type="button" onclick={onRotateRight} class="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-700 enabled:active:scale-[0.96] cursor-pointer" title="Turn Board Right" aria-label="Turn Board Right">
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
            <span class="flex items-center gap-2"><i class="fa-solid {state.boardStyle === 'cyberpunk' ? 'fa-bolt text-fuchsia-400' : (state.lightingMode === 'Night' ? 'fa-moon text-indigo-400' : (state.lightingMode === 'Sunset' ? 'fa-cloud-sun text-orange-400' : 'fa-sun text-amber-500'))} w-4 text-center"></i> Atmosphere</span>
            <span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-extrabold">{state.boardStyle === 'cyberpunk' ? 'Cyberpunk' : (state.lightingMode || 'Morning')}</span>
          </button>

          <button type="button" onclick={onToggleSound} class="w-full px-2.5 py-2 rounded-xl hover:bg-slate-100 flex items-center justify-between text-xs font-bold cursor-pointer">
            <span class="flex items-center gap-2"><i class="fa-solid {state.soundEnabled && state.soundVolume > 0 ? 'fa-volume-high text-sky-600' : 'fa-volume-xmark text-slate-400'} w-4 text-center"></i> Sound</span>
            <span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-extrabold">{state.soundEnabled && state.soundVolume > 0 ? 'ON' : 'MUTED'}</span>
          </button>
          <div class="flex flex-col gap-1 px-2.5" role="group" aria-label="Audio levels">
            {@render audioSliders(false)}
          </div>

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
  {#if state.economyBoostNotice}
    <div class="economy-boost-notice" role="status">
      <strong>{state.economyBoostNotice}</strong>
      {#if state.economyBoostNotice === 'Economy Boost'}
        <p class="text-xs">20% off city purchases and upgrades · 2 rounds</p>
      {/if}
    </div>
  {/if}
</header>
