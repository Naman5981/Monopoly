<script>
  import { modalStore } from '../stores/modalStore.js';

  let state = $state({});
  modalStore.subscribe(val => { state = val.rules || {}; });

  function onClose() {
    window.closeRulesModal?.();
  }

  function onBackdropClick(e) {
    window.handleModalBackdropClick?.(e, window.closeRulesModal);
  }

  function handleWindowKeydown(e) {
    if (!state.visible) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<div id="modal-rules" role="dialog" aria-modal="true" aria-label="World Tycoon Rules" tabindex="-1" class="fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-[1200] items-center justify-center p-4 overscroll-contain {state.visible ? 'flex' : 'hidden'}" onclick={onBackdropClick} onkeydown={(e) => { if (e.key === 'Escape') onClose(); }}>
  <div class="wt-modal-card relative max-w-lg w-full flex flex-col max-h-[90vh] overflow-hidden font-ui">
    <!-- Header -->
    <div class="wt-divider-b relative px-5 py-4 flex items-center justify-between gap-3 shrink-0" style="background: radial-gradient(ellipse 70% 100% at 20% 0%, rgba(56,189,248,0.14), transparent 75%);">
      <div class="flex items-center gap-3 min-w-0">
        <div class="wt-subtle-row w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style="color: var(--wt-accent-sky);" aria-hidden="true">
          <svg class="ui-icon w-5 h-5" aria-hidden="true"><use href="#icon-scroll"></use></svg>
        </div>
        <div class="min-w-0">
          <div class="text-[10px] font-bold uppercase tracking-[0.08em]" style="color: var(--wt-accent-sky);">
            Official Rulebook
          </div>
          <h3 class="font-display font-black text-lg sm:text-xl tracking-tight leading-tight">
            WORLD TYCOON RULES
          </h3>
        </div>
      </div>

      <button
        onclick={onClose}
        class="wt-btn-secondary w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-[transform,opacity] duration-150 ease-out active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
        title="Close rules [Esc]"
        aria-label="Close rules"
      >
        <svg class="ui-icon w-4 h-4" aria-hidden="true"><use href="#icon-xmark"></use></svg>
      </button>
    </div>

    <!-- Rulebook Sections -->
    <div class="p-5 overflow-y-auto space-y-3 text-sm leading-relaxed overscroll-contain">
      <div class="wt-subtle-row rounded-2xl p-3.5 flex items-start gap-3">
        <svg class="ui-icon w-6 h-6 shrink-0 mt-0.5" style="color: var(--wt-accent-emerald);" aria-hidden="true"><use href="#icon-money"></use></svg>
        <div>
          <div class="text-xs font-black uppercase tracking-wider" style="color: var(--wt-accent-emerald);">Starting Capital & Salary</div>
          <div class="wt-muted text-xs font-medium mt-0.5">
            Start with <strong style="color: var(--wt-text);" class="tabular-nums">2,000K (2M)</strong> (1,500K in 4–5P). Collect <strong style="color: var(--wt-text);" class="tabular-nums">+250K</strong> when passing START, or <strong style="color: var(--wt-text);" class="tabular-nums">+350K Super Bonus</strong> when landing on it! On Island, each roll has a 20% chance to land doubles and escape.
          </div>
        </div>
      </div>

      <div class="wt-subtle-row rounded-2xl p-3.5 flex items-start gap-3">
        <svg class="ui-icon w-6 h-6 shrink-0 mt-0.5" style="color: var(--wt-accent-sky);" aria-hidden="true"><use href="#icon-city"></use></svg>
        <div>
          <div class="text-xs font-black uppercase tracking-wider" style="color: var(--wt-accent-sky);">Cities, Houses & Multi-Upgrades</div>
          <div class="wt-muted text-xs font-medium mt-0.5">
            Buy world cities and erect 3D Houses & Megatowers. Build up to <strong style="color: var(--wt-text);">+2 Levels</strong> in one visit! Owning a full city set doubles base district rent. Both resorts count as one set and unlock higher resort rents.
          </div>
        </div>
      </div>

      <div class="wt-subtle-row rounded-2xl p-3.5 flex items-start gap-3">
        <svg class="ui-icon w-6 h-6 shrink-0 mt-0.5" style="color: var(--wt-accent-purple);" aria-hidden="true"><use href="#icon-pin"></use></svg>
        <div>
          <div class="text-xs font-black uppercase tracking-wider" style="color: var(--wt-accent-purple);">Hostile Buyouts & Landmark Caps</div>
          <div class="wt-muted text-xs font-medium mt-0.5">
            Take over rival cities for 2× price. Seller receives 1.4× + houses; 30% is burned as <strong style="color: var(--wt-text);">Bank Tax</strong>. On the 2nd takeover, the city locks forever as an immune <strong style="color: var(--wt-text);">Protected Landmark</strong>! <strong style="color: var(--wt-text);">Resorts</strong> are immune to hostile buyouts and can only be acquired from another player when sold at auction.
          </div>
        </div>
      </div>

      <div class="wt-subtle-row rounded-2xl p-3.5 flex items-start gap-3">
        <svg class="ui-icon w-6 h-6 shrink-0 mt-0.5" style="color: var(--wt-accent-amber);" aria-hidden="true"><use href="#icon-trophy"></use></svg>
        <div>
          <div class="text-xs font-black uppercase tracking-wider" style="color: var(--wt-accent-amber);">4 Ways to Win the Crown</div>
          <div class="wt-muted text-xs font-medium mt-0.5">
            <strong style="color: var(--wt-text);">Bankruptcy:</strong> Bankrupt all rivals &bull; <strong style="color: var(--wt-text);">Triple Monopoly:</strong> First to 3 color sets (4 in Team Mode) &bull; <strong style="color: var(--wt-text);">Line Monopoly:</strong> Conquer a full board edge &bull; <strong style="color: var(--wt-text);">Match Timer:</strong> Highest Net Worth!
          </div>
        </div>
      </div>
    </div>
  </div>
</div>
