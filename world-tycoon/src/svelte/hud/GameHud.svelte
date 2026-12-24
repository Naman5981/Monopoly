<script>
  import { hudStore } from '../stores/hudStore.js';
  import HudEffects from './HudEffects.svelte';
  import TopBar from './TopBar.svelte';
  import PlayerCards from './PlayerCards.svelte';
  import StatusPill from './StatusPill.svelte';
  import GameBanners from './GameBanners.svelte';
  import FloatingOverlays from './FloatingOverlays.svelte';
  import EventLogDrawer from './EventLogDrawer.svelte';
</script>

<div class="game-hud-svelte-root" style:visibility={$hudStore.matchCover && !$hudStore.matchIntro ? "hidden" : undefined} class:opening={$hudStore.matchIntro}>
  <TopBar />
  <PlayerCards />
  <StatusPill />
  <GameBanners />
  <FloatingOverlays />
  <EventLogDrawer />
  <HudEffects />
</div>

<style>
  @media (prefers-reduced-motion: no-preference) {
    .opening :global(#main-game-hud-bar),
    .opening :global([id^="hud-card-"]),
    .opening :global(#hud-bottom-status-wrap) {
      animation: arrive 0.52s ease-out 1.15s backwards;
    }
    .opening :global([id^="hud-card-"]) { animation-delay: 1.38s; }
    .opening :global(#hud-right-players [id^="hud-card-"]) { animation-delay: 1.5s; }
    .opening :global([id^="hud-card-"]:nth-child(n+2)) { animation-delay: 1.69s; }
    .opening :global(#hud-bottom-status-wrap) { animation-delay: 2.06s; }
  }
  @keyframes arrive {
    from { opacity: 0; scale: 0.95; }
  }
</style>
