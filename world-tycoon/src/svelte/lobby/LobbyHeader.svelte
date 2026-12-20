<script>
  /**
   * svelte/lobby/LobbyHeader.svelte
   * Declarative lobby top bar: navigation, player profile capsule, logo, version pill, rules, and sound controls.
   */
  import { hudStore } from '../stores/hudStore.js';
  import { lobbyStore } from '../stores/lobbyStore.js';
  import { BUILD_CONFIG, isLocalDevEnvironment } from '../../game/buildConfig.js';
  import { isDocumentFullscreen, toggleGameFullscreen, subscribeFullscreenChange } from '../../ui/fullscreen.js';

  let confirmReset = $state(false);
  let resetTimer = null;
  let isFullscreen = $state(isDocumentFullscreen());
  const state = $derived($lobbyStore);

  $effect(() => subscribeFullscreenChange((val) => { isFullscreen = val; }));

  const isTitle = $derived(state.currentView === 'title');
  const showDebug = BUILD_CONFIG.DEBUG_ENABLED && isLocalDevEnvironment();

  function backToTitle() {
    window.showTitleScreen?.();
  }

  function editName() {
    if (isTitle) {
      window.promptEditPlayerName?.();
    }
  }

  function toggleDebug() {
    window.toggleDebugPanel?.();
  }

  function openRules() {
    window.openRulesModal?.();
  }

  function toggleSound() {
    window.toggleSound?.();
  }

  function onVolumeInput(e) {
    window.setGameVolume?.(e.target.value / 100);
  }

  function resetLobby() {
    if (!confirmReset) {
      confirmReset = true;
      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => { confirmReset = false; }, 3000);
      return;
    }
    clearTimeout(resetTimer);
    window.location.reload();
  }
</script>

<div class="lobby-header relative z-20 max-w-7xl 2xl:max-w-[1540px] w-full mx-auto flex items-center justify-between md:grid md:grid-cols-[1fr_auto_1fr] md:items-center gap-1.5 sm:gap-3 flex-shrink-0 pt-0.5 pb-1.5 sm:pb-2 mb-1">
  <!-- Left: Navigation & Player Profile Capsule (Unified 38px Height) -->
  <div class="flex items-center gap-1.5 sm:gap-2 md:justify-self-start">
    {#if !isTitle}
      <button id="btn-lobby-back-to-title" onclick={backToTitle} class="h-[38px] px-2.5 sm:px-3 rounded-full bg-white hover:bg-slate-50 text-slate-800 font-black text-xs shadow-md border-2 border-slate-200 cursor-pointer inline-flex items-center justify-center gap-1.5 flex-shrink-0 whitespace-nowrap transition-transform hover:scale-[1.02] enabled:active:scale-[0.96]" title="Return to Title Menu" aria-label="Return to Title Menu">
        <i class="fa-solid fa-arrow-left text-sky-600 text-xs"></i>
        <span class="hidden sm:inline font-black text-xs uppercase tracking-wider">Back</span>
      </button>
    {/if}

    <div class="h-[38px] flex items-center gap-1.5 sm:gap-2 bg-white/95 rounded-full px-1.5 py-0.5 pr-2.5 sm:pr-3 shadow-md border-2 border-white backdrop-blur-sm flex-shrink-0">
      <div id="setup-profile-avatar" class="w-7 h-7 rounded-full border-2 border-emerald-400 overflow-hidden flex items-center justify-center bg-gradient-to-br from-emerald-100 to-teal-200 font-black text-emerald-800 text-xs shadow-inner flex-shrink-0">
        {(state.activeDisplayName || 'T')[0]?.toUpperCase() || 'T'}
      </div>
      <div class="flex items-center gap-1.5 sm:gap-2">
        <button type="button" id="setup-profile-name-btn" disabled={!isTitle} class="flex items-center gap-1 sm:gap-1.5 {isTitle ? 'cursor-pointer hover:opacity-80' : 'cursor-default'} transition max-w-[70px] sm:max-w-[120px] md:max-w-none bg-transparent border-0 p-0" onclick={editName} title={isTitle ? 'Click to edit your tycoon name' : 'Names are locked in lobby - return to Home Screen to change'}>
          <span id="setup-profile-name" class="text-xs sm:text-sm font-black uppercase text-slate-800 tracking-wider truncate">
            {state.activeDisplayName || 'TYCOON'}
          </span>
          <svg class="ui-icon w-3 h-3 text-amber-500 flex-shrink-0" aria-hidden="true"><use href="#icon-crown"></use></svg>
          <i id="setup-profile-edit-icon" class="fa-solid {isTitle ? 'fa-pen text-amber-500' : 'fa-lock text-slate-400'} text-[10px] ml-0.5 flex-shrink-0"></i>
        </button>
      </div>
    </div>
  </div>

  <!-- Center: World Tycoon Double Dice Logo -->
  <div class="lobby-brand flex flex-col items-center justify-center flex-shrink-0 select-none md:justify-self-center">
    <div class="inline-flex items-center justify-center gap-2">
      <svg class="w-7 h-7 sm:w-8 sm:h-8 flex-shrink-0 drop-shadow-[0_3px_6px_rgba(2,6,23,0.45)]" viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <g transform="translate(3, 6) rotate(-12 12 12)">
          <rect y="2.5" width="22" height="22" rx="5.5" fill="#9f1239"/>
          <rect width="22" height="22" rx="5.5" fill="#fb7185" stroke="#091526" stroke-width="2.5"/>
          <circle cx="7" cy="7" r="2.1" fill="#fff"/>
          <circle cx="15" cy="15" r="2.1" fill="#fff"/>
        </g>
        <g transform="translate(21, 16) rotate(10 12 12)">
          <rect y="2.5" width="22" height="22" rx="5.5" fill="#b45309"/>
          <rect width="22" height="22" rx="5.5" fill="#fbbf24" stroke="#091526" stroke-width="2.5"/>
          <circle cx="7" cy="7" r="2" fill="#451a03"/>
          <circle cx="11" cy="11" r="2" fill="#451a03"/>
          <circle cx="15" cy="15" r="2" fill="#451a03"/>
        </g>
      </svg>
      <div class="font-display font-black text-lg sm:text-2xl lg:text-[28px] leading-none tracking-wide flex items-baseline gap-1.5">
        <span class="text-white [paint-order:stroke_fill] [-webkit-text-stroke:3px_#091526] drop-shadow-[0_3px_0_#091526]">WORLD</span>
        <span class="text-amber-400 [paint-order:stroke_fill] [-webkit-text-stroke:3px_#451a03] drop-shadow-[0_3px_0_#451a03]">TYCOON</span>
      </div>
    </div>
    <div class="inline-flex items-center justify-center gap-1.5 mt-1 px-2.5 py-0.5 rounded-full bg-white/95 border border-sky-200 shadow-sm">
      <span class="inline-flex items-center gap-0.5" aria-hidden="true">
        <span class="w-1.5 h-1.5 rounded-[2px] bg-sky-500"></span>
        <span class="w-1.5 h-1.5 rounded-[2px] bg-amber-400"></span>
        <span class="w-1.5 h-1.5 rounded-[2px] bg-rose-500"></span>
      </span>
      <span class="font-ui text-[9px] sm:text-[10px] font-extrabold tracking-[0.14em] uppercase text-sky-800 leading-none">
        GLOBAL EDITION
      </span>
    </div>
  </div>

  <!-- Right: Rules, Audio & Quick Action Buttons (Unified 38px Height) -->
  <div class="flex items-center gap-1 sm:gap-2 md:justify-self-end">
    {#if showDebug}
      <button data-debug-ui="true" onclick={toggleDebug} class="h-[38px] top-pill px-2.5 sm:px-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shadow-md border-2 border-white cursor-pointer flex items-center gap-1 flex-shrink-0 transition-transform hover:scale-105 enabled:active:scale-[0.96]" title="Open Debug & QA Suite [Key: ~ or F2]" aria-label="Open Debug & QA Suite">
        <i class="fa-solid fa-bug text-slate-900 text-xs"></i>
        <span class="hidden sm:inline">DEBUG</span>
      </button>
    {/if}
    <button onclick={openRules} class="h-[38px] top-pill px-2.5 sm:px-3.5 bg-white hover:bg-slate-50 text-slate-800 font-extrabold text-xs shadow-md border-2 border-white cursor-pointer flex items-center gap-1.5 flex-shrink-0 transition-transform hover:scale-105 enabled:active:scale-[0.96]" title="How to Play & Rules" aria-label="How to Play & Rules">
      <i class="fa-solid fa-book-open text-sky-600 text-xs"></i>
      <span class="hidden sm:inline">RULES</span>
    </button>
    <div class="h-[38px] flex items-center gap-1.5 bg-white/95 backdrop-blur-xs px-2.5 rounded-full shadow-md border-2 border-white flex-shrink-0" title="Adjust Sound Volume">
      <button onclick={toggleSound} id="setup-btn-sound" class="text-slate-700 hover:text-slate-900 cursor-pointer flex items-center justify-center p-1 rounded-full hover:bg-slate-100/80 enabled:active:scale-[0.96] flex-shrink-0" title="Mute / Unmute Sound" aria-label="Mute or Unmute Sound">
        <i id="setup-btn-sound-icon" class="fa-solid {$hudStore.soundEnabled && $hudStore.soundVolume > 0 ? ($hudStore.soundVolume >= 50 ? 'fa-volume-high' : 'fa-volume-low') : 'fa-volume-xmark text-rose-500'} text-xs"></i>
      </button>
      <input type="range" id="setup-sound-slider" min="0" max="100" value={$hudStore.soundVolume ?? 75} oninput={onVolumeInput} class="sound-slider hidden sm:inline-block w-14 sm:w-18 flex-shrink-0" title="Slide to adjust volume" aria-label="Volume Slider" />
      <span id="setup-sound-volume-val" class="hidden sm:inline-block text-[11px] font-black tabular-nums text-slate-700 w-7 text-right flex-shrink-0">{$hudStore.soundVolume ?? 75}%</span>
    </div>
    <button
      id="btn-lobby-fullscreen"
      type="button"
      onclick={toggleGameFullscreen}
      class="h-[38px] w-[38px] rounded-full bg-white hover:bg-slate-50 text-slate-800 shadow-md border-2 border-white flex items-center justify-center flex-shrink-0 transition-transform hover:scale-105 enabled:active:scale-[0.96] cursor-pointer"
      title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
      aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
      aria-pressed={isFullscreen}
    >
      <i class="fa-solid {isFullscreen ? 'fa-compress' : 'fa-expand'} text-xs text-slate-700"></i>
    </button>
    <button
      onclick={resetLobby}
      class="h-[38px] rounded-full border-2 border-white text-white shadow-md flex items-center justify-center flex-shrink-0 transition-[transform,background-color] duration-150 hover:scale-105 enabled:active:scale-[0.96] cursor-pointer {confirmReset ? 'px-3 bg-rose-600 hover:bg-rose-700 gap-1.5 text-xs font-black' : 'w-[38px] bg-rose-500 hover:bg-rose-600'}"
      title="Reset Match Settings"
      aria-label={confirmReset ? 'Click again to confirm match reset' : 'Reset Match Settings'}
    >
      <i class="fa-solid {confirmReset ? 'fa-check' : 'fa-rotate-left'} text-xs font-black"></i>
      {#if confirmReset}
        <span>Confirm?</span>
      {/if}
    </button>
  </div>
</div>
