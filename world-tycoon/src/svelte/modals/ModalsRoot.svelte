<script>
  import { onMount } from 'svelte';
  import { isDocumentFullscreen, reserveFullscreenEscape, subscribeFullscreenChange, toggleFullscreen } from '../../ui/fullscreen.js';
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

  let fullscreen = $state(isDocumentFullscreen());
  onMount(() => subscribeFullscreenChange(active => fullscreen = active));

  $effect(() => {
    if (fullscreen) return reserveFullscreenEscape(navigator.keyboard);
  });

  function handleFullscreenEscape(event) {
    if (event.key !== 'Escape' || !isDocumentFullscreen()) return;
    event.preventDefault();
    if (event.repeat) event.stopImmediatePropagation();
    else if (!isAnyModalOpen()) toggleFullscreen();
  }
</script>

<svelte:window onkeydowncapture={handleFullscreenEscape} />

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
