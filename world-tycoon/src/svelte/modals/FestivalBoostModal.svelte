<script>
  import { modalStore } from '../stores/modalStore.js';

  let state = $state({});
  modalStore.subscribe(val => { state = val.festivalBoost || {}; });

  function onClose() {
    window.closeFestivalBoostModal?.();
  }

  function onSelectCity(id) {
    window.chooseFestivalBoostCity?.(id);
  }

  function onCloseNoProps() {
    window.closeFestivalNoPropertiesModal?.();
  }

  function handleWindowKeydown(e) {
    if (e.key !== 'Escape') return;
    if (state.visible) {
      e.preventDefault();
      onClose();
    } else if (state.noPropertiesVisible) {
      e.preventDefault();
      onCloseNoProps();
    }
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<!-- 1. World Festival City Selection Modal -->
<div id="modal-festival-boost" role="dialog" aria-modal="true" aria-label="Host the Festival" class="fixed inset-0 bg-slate-950/75 backdrop-blur-xs z-[1000] items-center justify-center p-4 overscroll-contain {state.visible ? 'flex' : 'hidden'}">
  <div id="modal-festival-boost-card" class="wt-modal-card relative max-w-lg w-full flex flex-col overflow-hidden max-h-[90vh] font-ui">
    <!-- Header -->
    <div class="wt-divider-b px-5 py-4 flex items-center justify-between gap-3 shrink-0" style="background: radial-gradient(ellipse 70% 100% at 20% 0%, rgba(16,185,129,0.16), transparent 75%);">
      <div class="min-w-0">
        <div class="text-[10px] font-bold uppercase tracking-[0.08em]" style="color: var(--wt-accent-emerald);">
          2× Rent Multiplier
        </div>
        <h3 class="font-display font-black text-lg sm:text-xl tracking-tight leading-tight">
          HOST THE FESTIVAL
        </h3>
        <p class="wt-muted text-xs font-medium mt-0.5">
          Select a city for {state.playerName || 'Player'} ({state.ownedProperties?.length || 0} owned)
        </p>
      </div>
      <button
        onclick={onClose}
        class="wt-btn-secondary w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-[transform,opacity] duration-150 ease-out active:scale-[0.96]"
        title="Close"
        aria-label="Close festival modal"
      >
        <i class="fa-solid fa-xmark text-sm" aria-hidden="true"></i>
      </button>
    </div>

    <!-- Properties list -->
    <div id="festival-boost-grid" class="p-4 sm:p-5 overflow-y-auto space-y-2 max-h-[52vh]">
      {#each state.ownedProperties || [] as prop}
        <button
          type="button"
          onclick={() => onSelectCity(prop.id)}
          class="wt-subtle-card w-full text-start px-3.5 py-2.5 rounded-xl cursor-pointer transition-[transform,opacity] duration-150 ease-out active:scale-[0.98] flex items-center justify-between"
        >
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="w-3 h-3 rounded-full shrink-0" style="background-color: {prop.color};"></span>
            <div class="min-w-0">
              <div class="font-display font-black text-sm truncate">{prop.name}</div>
              <div class="wt-muted text-xs font-medium tabular-nums">Tier {prop.level || 0}</div>
            </div>
          </div>
          <div class="text-end shrink-0 tabular-nums">
            <div class="text-xs font-bold" style="color: var(--wt-accent-emerald);">{prop.rentFormatted}</div>
            <div class="text-[11px] font-semibold" style="color: var(--wt-accent-amber);">2× Boost</div>
          </div>
        </button>
      {/each}
    </div>

    <div class="wt-divider-t px-4 py-3 shrink-0">
      <button
        onclick={onClose}
        class="wt-btn-secondary w-full min-h-[40px] py-2 rounded-xl text-xs font-bold cursor-pointer transition-[transform,opacity] duration-150 ease-out active:scale-[0.98]"
      >
        Or Click Directly on the 3D Board
      </button>
    </div>
  </div>
</div>

<!-- 2. World Festival No Properties Alert Modal -->
<div id="modal-festival-no-properties" role="alertdialog" aria-modal="true" class="fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-50 items-center justify-center p-4 overscroll-contain {state.noPropertiesVisible ? 'flex' : 'hidden'}">
  <div id="modal-festival-no-properties-card" class="wt-modal-card relative w-full max-w-sm p-5 sm:p-6 overflow-hidden flex flex-col gap-4 font-ui" tabindex="-1">
    <div class="flex items-start gap-3">
      <div class="wt-subtle-row w-10 h-10 rounded-xl flex items-center justify-center text-base shrink-0" style="color: var(--wt-accent-amber);" aria-hidden="true">
        <i class="fa-solid fa-masks-theater"></i>
      </div>
      <div class="min-w-0">
        <div class="text-[10px] font-bold uppercase tracking-[0.08em]" style="color: var(--wt-accent-amber);">
          World Festival
        </div>
        <h2 id="festival-no-props-title" class="font-display font-black text-xl tracking-tight leading-tight">
          No Properties Owned
        </h2>
      </div>
    </div>

    <p id="festival-no-props-desc" class="wt-muted text-xs sm:text-sm font-medium leading-relaxed">
      You visited the World Festival, but you currently do not own any cities or resorts to receive a 2× Rent Boost.
    </p>

    <button
      id="btn-festival-no-props-ok"
      onclick={onCloseNoProps}
      class="min-h-[44px] w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-extrabold cursor-pointer transition-[transform,background-color] duration-150 ease-out active:scale-[0.96]"
    >
      Continue Turn
    </button>
  </div>
</div>
