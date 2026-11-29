<script>
  import { modalStore } from '../stores/modalStore.js';
  import { hudStore } from '../stores/hudStore.js';

  let state = $state({});
  let hud = $state({});
  modalStore.subscribe(val => { state = val.rules || {}; });
  hudStore.subscribe(val => { hud = val || {}; });

  const isDarkTheme = $derived(hud.lightingMode === 'Night' || hud.boardStyle === 'cyberpunk');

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

<div id="modal-rules" role="dialog" aria-modal="true" aria-label="World Tycoon Rules" tabindex="-1" class="fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-[1000] items-center justify-center p-4 overscroll-contain {state.visible ? 'flex' : 'hidden'}" onclick={onBackdropClick} onkeydown={(e) => { if (e.key === 'Escape') onClose(); }}>
  <div class="game-modal-shell modal-shell-sky max-w-lg w-full shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
    <!-- Grand Banner Header (Victory Style) -->
    <div class="game-modal-header bg-gradient-to-r from-sky-600 to-indigo-700 p-5 text-white relative overflow-hidden flex items-center justify-between shadow-md">
      <!-- Floating Watermark Icons -->
      <svg class="ui-watermark -right-3 -top-3 w-28 h-28 text-white/10" aria-hidden="true"><use href="#icon-scroll"></use></svg>
      <svg class="ui-watermark -left-3 -bottom-3 w-28 h-28 text-white/10" aria-hidden="true"><use href="#icon-globe"></use></svg>

      <div class="relative z-10 flex items-center gap-3.5">
        <div class="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-xs border border-white/30 flex items-center justify-center text-2xl shadow-inner text-white">
          <svg class="ui-icon w-6 h-6 text-white" aria-hidden="true"><use href="#icon-scroll"></use></svg>
        </div>
        <div>
          <div class="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-black/20 backdrop-blur-xs text-[10px] font-black uppercase tracking-widest text-sky-100 shadow-xs mb-1 border border-white/20">
            <svg class="ui-icon w-3 h-3 text-sky-200" aria-hidden="true"><use href="#icon-crown"></use></svg> OFFICIAL RULEBOOK
          </div>
          <h3 class="font-rounded font-black text-xl sm:text-2xl text-white tracking-wide drop-shadow-md">
            WORLD TYCOON RULES
          </h3>
          <p class="text-xs font-bold text-sky-100 drop-shadow mt-0.5">
            Everything you need to build and conquer a global empire
          </p>
        </div>
      </div>

      <button onclick={onClose} class="relative z-10 w-9 h-9 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center cursor-pointer transition shadow-xs border border-white/30 active:scale-[0.96]" title="Close rules [Esc]" aria-label="Close rules">
        <svg class="ui-icon w-4 h-4 text-white" aria-hidden="true"><use href="#icon-xmark"></use></svg>
      </button>
    </div>

    <!-- Rulebook Accolade Cards -->
    <div class="p-5 overflow-y-auto space-y-3.5 text-sm leading-relaxed overscroll-contain {isDarkTheme ? 'bg-slate-950/95' : 'bg-gradient-to-b from-white to-slate-50/70'}">
      <div class="victory-accolade-box victory-accolade-box-emerald">
        <svg class="ui-icon w-8 h-8 text-emerald-600 flex-shrink-0" aria-hidden="true"><use href="#icon-money"></use></svg>
        <div>
          <div class="text-xs font-black text-emerald-950 uppercase tracking-wider">STARTING CAPITAL & SALARY</div>
          <div class="text-xs font-semibold text-emerald-900 mt-0.5">
            Start with <strong>2,000K (2M)</strong> (1,500K in 4–5P). Collect <strong>+250K</strong> when passing START, or <strong>+350K Super Bonus</strong> when landing on it!
          </div>
        </div>
      </div>

      <div class="victory-accolade-box victory-accolade-box-sky">
        <svg class="ui-icon w-8 h-8 text-sky-600 flex-shrink-0" aria-hidden="true"><use href="#icon-city"></use></svg>
        <div>
          <div class="text-xs font-black text-sky-950 uppercase tracking-wider">CITIES, HOUSES & MULTI-UPGRADES</div>
          <div class="text-xs font-semibold text-sky-900 mt-0.5">
            Buy world cities and erect 3D Houses & Megatowers. Build up to <strong>+2 Levels</strong> in one visit! Owning a full color set doubles district rent!
          </div>
        </div>
      </div>

      <div class="victory-accolade-box victory-accolade-box-purple">
        <svg class="ui-icon w-8 h-8 text-purple-600 flex-shrink-0" aria-hidden="true"><use href="#icon-pin"></use></svg>
        <div>
          <div class="text-xs font-black text-purple-950 uppercase tracking-wider">HOSTILE BUYOUTS & LANDMARK CAPS</div>
          <div class="text-xs font-semibold text-purple-900 mt-0.5">
            Take over rival cities for 2× price. Seller receives 1.4× + houses; 30% is burned as <strong>Bank Tax</strong>. On the 2nd takeover, the city locks forever as an immune <strong>Protected Landmark</strong>! Maxed Skyscrapers are also immune.
          </div>
        </div>
      </div>

      <div class="victory-accolade-box">
        <svg class="ui-icon w-8 h-8 text-amber-500 flex-shrink-0" aria-hidden="true"><use href="#icon-trophy"></use></svg>
        <div>
          <div class="text-xs font-black text-amber-950 uppercase tracking-wider">4 WAYS TO WIN THE CROWN</div>
          <div class="text-xs font-semibold text-amber-900 mt-0.5">
            💥 <strong>Bankruptcy:</strong> Bankrupt all rivals &bull; 👑 <strong>Triple Monopoly:</strong> First to 3 color sets &bull; 🌐 <strong>Line Monopoly:</strong> Conquer an entire board edge &bull; ⏱️ <strong>Match Timer:</strong> Highest Net Worth when timer ends!
          </div>
        </div>
      </div>
    </div>
  </div>
</div>
