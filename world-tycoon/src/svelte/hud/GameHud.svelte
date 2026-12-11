<script>
  import HudEffects from './HudEffects.svelte';
  import TopBar from './TopBar.svelte';
  import PlayerCards from './PlayerCards.svelte';
  import StatusPill from './StatusPill.svelte';
  import GameBanners from './GameBanners.svelte';
  import FloatingOverlays from './FloatingOverlays.svelte';
  import EventLogDrawer from './EventLogDrawer.svelte';
</script>

<div class="game-hud-svelte-root">
  <TopBar />
  <PlayerCards />
  <StatusPill />
  <GameBanners />
  <FloatingOverlays />
  <EventLogDrawer />
  <HudEffects />
</div>
