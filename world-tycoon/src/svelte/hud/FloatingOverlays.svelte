<script>
  import { safeScale } from '../utils/motion.js';
  /**
   * svelte/hud/FloatingOverlays.svelte
   * Declarative floating 3D canvas overlays: token speech bubble, tile hover tooltip,
   * World Tour flight banner, and World Festival boost banner.
   */
  import { hudStore } from '../stores/hudStore.js';
  import { modalStore } from '../stores/modalStore.js';
  import TileHoverTooltip from './TileHoverTooltip.svelte';

  let hud = $state({});
  hudStore.subscribe(val => { hud = val || {}; });

  const speech = $derived(hud.speechBubble || {});
  const botCallout = $derived(hud.botCallout || {});
  const isDarkTheme = $derived(hud.lightingMode === 'Night' || hud.boardStyle === 'cyberpunk');

  function openFestivalBoostModal() {
    window.openFestivalBoostModalFromBanner?.();
  }
</script>

<!-- Floating Speech Bubble Over Active / Speaking Player Token -->
<div
  id="token-speech-bubble"
  role="status"
  aria-live="polite"
  class="token-speech-bubble {isDarkTheme ? 'token-speech-dark' : ''} {speech.visible ? '' : 'hidden'}"
>
  {#key speech.key}
    <span class="token-speech-inner">
      {#if speech.isBotCallout}
        <span class="token-speech-dot" style="background-color: {speech.colorHex || '#f97316'};"></span>
      {/if}
      <span>{speech.text || ''}</span>
    </span>
  {/key}
</div>

<!-- Dedicated Bot Trash-Talk Callout (persists independently across turn/chance transitions) -->
<div
  id="bot-callout-bubble"
  role="status"
  aria-live="polite"
  class="token-speech-bubble {isDarkTheme ? 'token-speech-dark' : ''} {botCallout.visible ? '' : 'hidden'}"
>
  {#key botCallout.key}
    <span class="token-speech-inner">
      <span class="token-speech-dot" style="background-color: {botCallout.colorHex || '#f97316'};"></span>
      <span>{botCallout.text || ''}</span>
    </span>
  {/key}
</div>

<!-- High-Contrast 3D Tile Hover Tooltip -->
<TileHoverTooltip />

<!-- World Tour Destination Selection Banner -->
<div id="world-tour-banner" class="world-tour-banner fixed top-16 left-1/2 -translate-x-1/2 z-40 {hud.flightBannerVisible ? 'flex' : 'hidden'} bg-gradient-to-r from-sky-600 to-indigo-700 text-white px-5 py-2 rounded-full font-extrabold text-[13px] leading-[1.35] shadow-xl border-2 border-white items-center gap-2 select-none">
  <i class="fa-solid fa-plane-departure motion-safe:animate-bounce" aria-hidden="true"></i>
  <span>WORLD TOUR — Click any highlighted tile to fly.</span>
</div>

<!-- World Festival Selection Banner -->
<div id="festival-select-banner" class="fixed top-16 left-1/2 -translate-x-1/2 z-40 {$modalStore.festivalBoost.bannerVisible ? 'flex' : 'hidden'} bg-gradient-to-r from-emerald-600 to-teal-700 text-white px-5 py-2.5 rounded-full font-black text-xs shadow-2xl border-2 border-white/90 items-center gap-2.5 motion-safe:animate-pulse select-none pointer-events-auto">
  <i class="fa-solid fa-champagne-glasses text-amber-300 text-sm motion-safe:animate-bounce" aria-hidden="true"></i>
  <span><strong>WORLD FESTIVAL!</strong> Click any flashing owned city on the board to double rent (2×)!</span>
  <button onclick={openFestivalBoostModal} class="bg-white/20 hover:bg-white/30 text-white px-3 py-1 rounded-full text-[11px] font-black cursor-pointer ml-1 transition-colors duration-150 inline-flex items-center gap-1.5" title="Open Property List"><i class="fa-solid fa-list-ul text-[10px]" aria-hidden="true"></i><span>View List</span></button>
</div>

{#each hud.floatingCash || [] as effect (effect.id)}
  <div
    class="floating-cash-pop {effect.isGain ? 'is-gain text-emerald-600' : 'is-loss text-rose-600'}"
    style:left={effect.left + 'px'}
    style:top={effect.top + 'px'}
  >
    {effect.text}
  </div>
{/each}

{#if hud.hudVisible && hud.diceSum}
  <div
    id="dice-sum-badge"
    role="status"
    class="fixed left-1/2 top-1/2 z-40 -translate-x-1/2 -translate-y-1/2 pointer-events-none rounded-full bg-slate-900 text-white px-4 py-2 font-black shadow-lg"
    transition:safeScale={{ start: 0.85, duration: 220 }}
  >{hud.diceSum}</div>
{/if}
