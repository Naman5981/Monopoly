<script>
  import { hudStore } from '../stores/hudStore.js';
  import '../lobby/matchOpening.css';
  const departing = $derived(Boolean($hudStore.matchCover));
  import './mobileLandscape.css';
  /**
   * svelte/lobby/LobbyScreen.svelte
   * Master declarative Lobby screen orchestrating Header, Table Roster, Hero 3D Stage, and Match Settings.
   */
  import { lobbyStore, updateLobbyStore } from '../stores/lobbyStore.js';
  import { horizontalDrag, swipedTab } from '../../ui/setup/lobbyGestures.js';
  import { onMount } from 'svelte';
  import LobbyHeader from './LobbyHeader.svelte';
  import LobbyRoster from './LobbyRoster.svelte';
  import HeroPreview from './HeroPreview.svelte';
  import MatchSettingsPanel from './MatchSettingsPanel.svelte';
  import MultiplayerPortal from './MultiplayerPortal.svelte';

  const state = $derived($lobbyStore);

  const activeMobileTab = $derived(state.mobileLobbyTab || 'players');
  const isLobbyRoom = $derived(state.currentView === 'local' || state.currentView === 'multiplayer-room');

  let compact = $state(false);

  onMount(() => {
    const query = window.matchMedia('(orientation: landscape) and (max-height: 560px), (orientation: landscape) and (max-width: 1023px)');
    const update = () => { compact = query.matches; };
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  });

  function swipeTabs(arena) {
    const drag = horizontalDrag();
    const controller = new AbortController();
    const options = { signal: controller.signal };
    arena.addEventListener('pointerdown', event => {
      if (!compact || !isLobbyRoom || event.pointerType !== 'touch') return;
      if (event.target.closest('input, select, textarea, canvas, #lobby-hero-column')) return;
      drag.begin(event);
    }, options);
    arena.addEventListener('pointermove', drag.move, options);
    arena.addEventListener('pointercancel', drag.end, options);
    arena.addEventListener('pointerup', event => {
      const tab = swipedTab(drag.end(event), activeMobileTab);
      if (compact && isLobbyRoom && tab !== activeMobileTab) setMobileTab(tab);
    }, options);
    return { destroy: () => controller.abort() };
  }

  function navigateTabs(event) {
    const targetTab = event.key === 'Home' ? 'players' : event.key === 'End' ? 'settings'
      : ['ArrowLeft', 'ArrowRight'].includes(event.key) ? (activeMobileTab === 'players' ? 'settings' : 'players') : null;
    if (!targetTab) return;
    event.preventDefault();
    setMobileTab(targetTab);
    document.getElementById(`btn-mobile-tab-${targetTab}`)?.focus();
  }

  function setMobileTab(tab) {
    updateLobbyStore({ mobileLobbyTab: tab });
  }
</script>

<div
  id="landing-setup-screen"
  inert={departing}
  class:match-cover={departing}
  class:match-leaving={departing && $hudStore.matchIntro}
  class="lobby-view-{state.currentView || 'title'} lobby-atmo-{state.lightingTheme || 'day'} fixed inset-0 h-[100dvh] z-50 {state.visible === false && !departing ? 'hidden' : 'flex'} flex-col justify-between p-2 sm:p-3 md:p-4 lg:p-5 overflow-y-auto lg:overflow-hidden overflow-x-hidden"
>
  <!-- Atmospheric Sky Layers (Morning Corona / Sunset Horizon / Night Stars) -->
  <div class="lobby-atmo-layer lobby-atmo-corona" aria-hidden="true"></div>
  <div class="lobby-atmo-layer lobby-atmo-sunset-horizon" aria-hidden="true"></div>
  <div class="lobby-atmo-layer lobby-atmo-starfield" aria-hidden="true"></div>
  <div class="lobby-shooting-star" aria-hidden="true"></div>

  <!-- Floating Atmosphere Clouds -->
  <div id="setup-atmosphere-sky-elements" class="absolute bottom-0 left-0 right-0 pointer-events-none opacity-45 flex justify-between select-none transition-opacity duration-700 px-4 sm:px-6 2xl:px-12">
    <svg class="w-32 h-20 sm:w-36 sm:h-24 2xl:w-48 2xl:h-32 text-sky-200/15 cloud-float-1 transform -translate-y-6 pointer-events-none fill-current"><use href="#icon-cloud"></use></svg>
    <svg class="w-24 h-16 sm:w-28 sm:h-20 2xl:w-40 2xl:h-28 text-sky-100/10 cloud-float-2 transform -translate-y-3 pointer-events-none fill-current"><use href="#icon-cloud"></use></svg>
    <svg class="w-32 h-20 sm:w-36 sm:h-24 2xl:w-48 2xl:h-32 text-sky-200/15 cloud-float-1 transform -translate-y-8 pointer-events-none fill-current"><use href="#icon-cloud"></use></svg>
  </div>

  <!-- Top Header Bar -->
  <LobbyHeader />

  <!-- Main Content Arena -->
  <div use:swipeTabs id="lobby-main-arena" class="mobile-lobby-tab-{activeMobileTab} relative z-10 {isLobbyRoom ? 'flex-initial' : 'flex-1'} min-h-0 max-h-full max-w-7xl 2xl:max-w-[1540px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-4 2xl:gap-6 items-center lg:items-stretch my-auto py-1 sm:py-2">
    {#if state.currentView === 'multiplayer-portal'}
      <div id="lobby-portal-mount" class="col-span-12 max-w-3xl mx-auto w-full my-auto py-2 sm:py-4">
        <MultiplayerPortal />
      </div>
    {:else}
      <!-- Mobile Landscape Segmented Lobby Switcher (Players | Settings) -->
      {#if isLobbyRoom && compact}
        <div id="mobile-lobby-tab-bar" role="tablist" aria-label="Lobby sections" class="mobile-lobby-tab-bar">
          <button
            id="btn-mobile-tab-players"
            type="button"
            role="tab"
            aria-selected={activeMobileTab === 'players'}
            aria-controls="lobby-roster-column"
            tabindex={activeMobileTab === 'players' ? 0 : -1}
            onkeydown={navigateTabs}
            onclick={() => setMobileTab('players')}
            class="mobile-lobby-tab-btn {activeMobileTab === 'players' ? 'is-active' : ''}"
          >
            <i class="fa-solid {state.isTeamMode ? 'fa-shield-halved' : 'fa-users'}"></i>
            <span>{state.isTeamMode ? 'Teams' : 'Players'} ({state.playerCount || state.players?.length || 4}/8)</span>
          </button>
          <button
            id="btn-mobile-tab-settings"
            type="button"
            role="tab"
            aria-selected={activeMobileTab === 'settings'}
            aria-controls="lobby-settings-mount"
            tabindex={activeMobileTab === 'settings' ? 0 : -1}
            onkeydown={navigateTabs}
            onclick={() => setMobileTab('settings')}
            class="mobile-lobby-tab-btn {activeMobileTab === 'settings' ? 'is-active' : ''}"
          >
            <i class="fa-solid fa-sliders"></i>
            <span>Match Settings</span>
          </button>
        </div>
      {/if}

      <!-- Left Column: Players Roster -->
      <LobbyRoster {compact} />

      <!-- Center Column: Hero 3D Stage -->
      <HeroPreview {compact} />

      <!-- Right Column: Match Configuration -->
      <div id="lobby-settings-mount" role={compact ? 'tabpanel' : undefined} aria-labelledby={compact ? 'btn-mobile-tab-settings' : undefined} class="col-span-12 lg:col-span-4 flex flex-col items-stretch min-h-0 max-h-full">
        <MatchSettingsPanel />
      </div>
    {/if}
  </div>
</div>
