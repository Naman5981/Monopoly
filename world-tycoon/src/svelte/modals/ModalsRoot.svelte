<script>
  import { onMount } from 'svelte';
  import { isDocumentFullscreen, subscribeFullscreenChange, toggleFullscreen, dismissFullscreenHintPermanently } from '../../ui/fullscreen.js';
  import { fullscreenMode } from '../stores/hudStore.js';
  import { isAnyModalOpen } from '../stores/modalStore.js';
  import BuyoutModal from './BuyoutModal.svelte';
  import InspectorModal from './InspectorModal.svelte';
  import ChanceWheelModal from './ChanceWheelModal.svelte';
  import FestivalBoostModal from './FestivalBoostModal.svelte';
  import BuyCityModal from './BuyCityModal.svelte';
  import UpgradeCityModal from './UpgradeCityModal.svelte';
  import SellCitiesModal from './SellCitiesModal.svelte';
  import AuctionModal from './AuctionModal.svelte';
  import RulesModal from './RulesModal.svelte';
  import VictoryModal from './VictoryModal.svelte';
  import ResumeMatchModal from './ResumeMatchModal.svelte';
  import DisconnectNoticeModal from './DisconnectNoticeModal.svelte';
  import ConfirmExitLobbyModal from './ConfirmExitLobbyModal.svelte';
  import ReconnectGraceModal from './ReconnectGraceModal.svelte';
  import LeaderboardModal from './LeaderboardModal.svelte';
  import MonopolyCelebrationModal from './MonopolyCelebrationModal.svelte';
  import EditNameModal from './EditNameModal.svelte';

  onMount(() => subscribeFullscreenChange(active => {
    if (active) return;
    if ($fullscreenMode === 'locked') navigator.keyboard.unlock();
    fullscreenMode.set('windowed');
  }));

  function dismissFullscreenHint() {
    if ($fullscreenMode === 'offer-f11') dismissFullscreenHintPermanently();
  }

  async function enterWithoutEscape() {
    dismissFullscreenHintPermanently();
    if (await toggleFullscreen()) fullscreenMode.set('browser-escape');
  }

  function handleFullscreenEscape(event) {
    if (event.key !== 'Escape' || !isDocumentFullscreen()) return;
    event.preventDefault();
    if (event.repeat) event.stopImmediatePropagation();
    else if (!isAnyModalOpen()) toggleFullscreen();
  }
</script>

<svelte:window onkeydowncapture={handleFullscreenEscape} onresize={dismissFullscreenHint} />

{#if $fullscreenMode === 'offer-f11'}
  <aside class="wt-modal-card fixed top-4 left-1/2 -translate-x-1/2 z-[9999] p-4 max-w-sm pointer-events-auto text-sm" aria-label="Fullscreen options">
    <p role="status">Press <strong>F11</strong> for fullscreen with Esc to pass or dismiss dialogs. In game fullscreen, your browser uses Esc to exit.</p>
    <div class="flex gap-3 mt-3">
      <button class="wt-btn-secondary px-3 py-2 rounded-lg" onclick={enterWithoutEscape}>Use game fullscreen</button>
      <button class="px-3 py-2" onclick={dismissFullscreenHint}>Dismiss</button>
    </div>
  </aside>
{/if}

<div class="game-modals-svelte-root">
  <BuyoutModal />
  <InspectorModal />
  <ChanceWheelModal />
  <FestivalBoostModal />
  <BuyCityModal />
  <UpgradeCityModal />
  <SellCitiesModal />
  <AuctionModal />
  <RulesModal />
  <VictoryModal />
  <ResumeMatchModal />
  <DisconnectNoticeModal />
  <ConfirmExitLobbyModal />
  <ReconnectGraceModal />
  <LeaderboardModal />
  <MonopolyCelebrationModal />
  <EditNameModal />
</div>
