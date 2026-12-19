<script>
  import { onMount } from 'svelte';
  import { isDocumentFullscreen, subscribeFullscreenChange } from '../../ui/fullscreen.js';
  import { reserveModalEscape } from '../stores/modalStore.js';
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

  let fullscreen = $state(false);
  onMount(() => {
    fullscreen = isDocumentFullscreen();
    return subscribeFullscreenChange(active => fullscreen = active);
  });

  $effect(() => {
    if (fullscreen) return reserveModalEscape(navigator.keyboard);
  });
</script>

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
