<script>
  /**
   * svelte/modals/EditNameModal.svelte
   * Sleek luxury dialog for changing Tycoon Name.
   * Replaces native browser window.prompt with an AAA animated Svelte dialog.
   */
  import { modalStore, closeEditNameModal } from '../stores/modalStore.js';
  import { hudStore } from '../stores/hudStore.js';
  import { setPlayerSetupName } from '../../ui/setup/playerCards.js';
  import { safeFade, safeScale } from '../utils/motion.js';

  let state = $state({});
  let hud = $state({});
  let inputVal = $state('');
  let inputEl = $state(null);

  modalStore.subscribe(val => {
    state = val.editName || {};
  });
  hudStore.subscribe(val => { hud = val || {}; });

  const isDarkTheme = $derived(hud.lightingMode === 'Night' || hud.boardStyle === 'cyberpunk');

  $effect(() => {
    if (state.visible) {
      inputVal = state.currentName || '';
      // Focus after microtask / animation frame
      setTimeout(() => {
        if (inputEl) {
          inputEl.focus();
          inputEl.select();
        }
      }, 50);
    }
  });

  function onSave() {
    const trimmed = (inputVal || '').trim().slice(0, 14);
    if (trimmed) {
      if (typeof window !== 'undefined' && typeof window.setPlayerSetupName === 'function') {
        window.setPlayerSetupName(state.playerIdx ?? 0, trimmed);
      } else {
        setPlayerSetupName(state.playerIdx ?? 0, trimmed);
      }
      window.dismissNameHeadsUp?.(true);
    }
    closeEditNameModal();
  }

  function onCancel() {
    closeEditNameModal();
  }

  function onKeyDown(e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      onSave();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onCancel();
    }
  }
  function handleWindowKeydown(e) {
    if (!state.visible) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      onCancel();
    }
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} />

{#if state.visible}
  <!-- ═══════════════════════════════════════════════════════════════════
       TYCOON NAME MODAL: Luxury Glassmorphic Dialog
       ═══════════════════════════════════════════════════════════════════ -->
  <div
    id="modal-edit-name"
    class="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-950/75 select-none"
    transition:safeFade={{ duration: 150 }}
    onclick={(e) => { if (e.target === e.currentTarget) onCancel(); }}
    onkeydown={onKeyDown}
    role="dialog"
    aria-modal="true"
    aria-labelledby="edit-name-title"
    tabindex="-1"
  >
    <div
      transition:safeScale={{ start: 0.94, duration: 220 }}
      class="relative w-full max-w-sm sm:max-w-md border-2 rounded-3xl p-6 sm:p-7 shadow-2xl flex flex-col items-center text-center {isDarkTheme ? 'bg-slate-950 border-amber-400/50 text-white' : 'bg-white border-amber-300 text-slate-900'}"
    >
      <!-- Header Icon Badge -->
      <div class="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-500 text-slate-950 flex items-center justify-center text-2xl shadow-lg shadow-amber-500/25 border-2 border-white/60 mb-3.5">
        <i class="fa-solid fa-crown text-slate-950"></i>
      </div>

      <!-- Title & Subtitle -->
      <h2 id="edit-name-title" class="text-lg sm:text-xl font-black uppercase tracking-wider {isDarkTheme ? 'text-white' : 'text-slate-900'}">
        YOUR TYCOON NAME
      </h2>
      <p class="text-xs font-semibold mt-1 mb-5 {isDarkTheme ? 'text-slate-400' : 'text-slate-600'}">
        Choose your official tycoon identity for leaderboards &amp; multiplayer
      </p>

      <!-- Input Card Container -->
      <div class="w-full relative mb-5">
        <div class="relative flex items-center">
          <input
            bind:this={inputEl}
            bind:value={inputVal}
            type="text"
            maxlength="14"
            placeholder="ENTER NAME..."
            id="tycoon-name-modal-input"
            class="w-full px-4 py-3 sm:py-3.5 rounded-2xl border-2 font-black text-base sm:text-lg uppercase tracking-wider placeholder:normal-case placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-amber-400 transition-[border-color,box-shadow,background-color] duration-150 text-center {isDarkTheme ? 'bg-slate-800/90 border-amber-400/60 text-amber-300 placeholder:text-slate-500 focus:border-amber-300' : 'bg-slate-50 border-amber-400 text-slate-900 placeholder:text-slate-400 focus:border-amber-500'}"
          />
        </div>
        <div class="flex items-center justify-between px-2 mt-1.5 text-[11px] font-mono {isDarkTheme ? 'text-slate-400' : 'text-slate-600'}">
          <span>Max 14 characters</span>
          <span class="font-bold {(inputVal || '').length >= 14 ? 'text-amber-500' : (isDarkTheme ? 'text-slate-500' : 'text-slate-500')}">
            {(inputVal || '').length} / 14
          </span>
        </div>
      </div>

      <!-- Action Buttons -->
      <div class="w-full flex items-center gap-3">
        <button
          type="button"
          id="btn-edit-name-cancel"
          onclick={onCancel}
          class="flex-1 py-3 rounded-xl border font-black text-xs uppercase tracking-wider transition-[transform,background-color,border-color] duration-150 ease-out cursor-pointer enabled:active:scale-[0.96] {isDarkTheme ? 'bg-slate-800/90 hover:bg-slate-700/90 text-slate-200 border-slate-700' : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'}"
        >
          Cancel
        </button>
        <button
          type="button"
          id="btn-edit-name-save"
          onclick={onSave}
          class="flex-1 py-3 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-400 hover:brightness-110 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg shadow-amber-500/25 border border-white/50 transition-[transform,filter] duration-150 ease-out cursor-pointer enabled:active:scale-[0.96] flex items-center justify-center gap-1.5"
        >
          <i class="fa-solid fa-check text-xs"></i>
          <span>Save Name</span>
        </button>
      </div>
    </div>
  </div>
{/if}
