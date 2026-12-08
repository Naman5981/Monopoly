<script>
  /**
   * svelte/hud/TileHoverTooltip.svelte
   * Declarative high-contrast 3D tile hover tooltip for World Tour, Festival, and special tiles.
   */
  import { tileTooltipStore, hudStore } from '../stores/hudStore.js';

  let tip = $state({});
  let hud = $state({});
  tileTooltipStore.subscribe(val => { tip = val || {}; });
  hudStore.subscribe(val => { hud = val || {}; });

  const isDarkUi = $derived(hud.lightingMode === 'Night' || hud.boardStyle === 'cyberpunk');
  const headerBorder = $derived(isDarkUi ? 'border-slate-700' : 'border-slate-200');
  const titleColor = $derived(isDarkUi ? 'text-white' : 'text-slate-900');
  const bodyColor = $derived(isDarkUi ? 'text-slate-200' : 'text-slate-700');
  const mutedColor = $derived(isDarkUi ? 'text-slate-300' : 'text-slate-600');

  const wtOverline = $derived(
    tip.mode === 'world-tour-blocked'
      ? (isDarkUi ? 'text-rose-300' : 'text-rose-700')
      : (isDarkUi ? 'text-sky-300' : 'text-indigo-700')
  );
  const festOverline = $derived(isDarkUi ? 'text-emerald-300' : 'text-emerald-700');
  const festAccent = $derived(isDarkUi ? 'text-amber-300' : 'text-amber-700');
</script>

<div
  id="tile-hover-tooltip"
  class="tile-hover-tooltip {tip.below ? 'tooltip-below' : ''} {tip.visible ? '' : 'hidden'}"
  style="left: {tip.x || 0}px; top: {tip.y || 0}px;"
>
  {#if tip.mode === 'world-tour' || tip.mode === 'world-tour-blocked'}
    <div class="flex items-center gap-2 border-b {headerBorder} pb-1.5">
      <span class="text-sm leading-none">{tip.mode === 'world-tour-blocked' ? '🚫' : '✈️'}</span>
      <span class="font-extrabold text-[11px] leading-[1.2] tracking-[0.05em] uppercase {wtOverline}">
        {tip.mode === 'world-tour-blocked' ? 'RESTRICTED DESTINATION' : 'WORLD TOUR DESTINATION'}
      </span>
    </div>
    <div class="text-[15px] leading-[1.2] tracking-[-0.01em] font-extrabold {titleColor} mt-1.5">{tip.title}</div>
    <div class="text-[12.5px] leading-[1.45] font-semibold {bodyColor} mt-1">{tip.subtitle}</div>
  {:else if tip.mode === 'festival'}
    <div class="flex items-center gap-2 border-b {headerBorder} pb-1.5">
      <span class="text-sm leading-none">🎪</span>
      <span class="font-extrabold text-[11px] leading-[1.2] tracking-[0.05em] uppercase {festOverline}">WORLD FESTIVAL HOST</span>
    </div>
    <div class="text-[15px] leading-[1.2] tracking-[-0.01em] font-extrabold {titleColor} mt-1.5">{tip.title}</div>
    <div class="text-[12.5px] leading-[1.45] font-semibold {bodyColor} mt-1">
      Rent: {tip.rentFormatted} ➔ <strong class="{titleColor} font-extrabold">{tip.boostRentFormatted} (2×)</strong>
    </div>
    <div class="text-[11px] leading-[1.3] font-extrabold {festAccent} mt-1">Click to Host Festival Here!</div>
  {:else}
    <div class="flex items-center gap-2 border-b {headerBorder} pb-1.5">
      <span class="w-3.5 h-3.5 rounded-full flex-shrink-0" style="background:{tip.accentHex || '#38bdf8'}"></span>
      <span class="font-extrabold text-sm tracking-wide {titleColor}">{tip.title}</span>
    </div>
    <div class="text-xs {mutedColor} mt-1.5 font-medium">{tip.subtitle || 'Special Board Tile'}</div>
  {/if}
</div>
