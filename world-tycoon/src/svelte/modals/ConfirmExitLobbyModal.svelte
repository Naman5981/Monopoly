<script>
  import { modalStore } from '../stores/modalStore.js';

  let state = $state({});
  modalStore.subscribe(val => { state = val.confirmExitLobby || {}; });

  function onCancel() {
    if (typeof window !== 'undefined' && typeof window.closeConfirmExitLobbyModal === 'function') {
      window.closeConfirmExitLobbyModal();
    }
  }

  function onConfirm() {
    if (typeof window !== 'undefined' && typeof window.confirmExitToLobbyAction === 'function') {
      window.confirmExitToLobbyAction();
    }
  }

  function onBackdropClick(e) {
    if (e.target === e.currentTarget) {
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

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  id="modal-confirm-exit-lobby"
  role="dialog"
  aria-modal="true"
  aria-labelledby="confirm-exit-lobby-title"
  onclick={onBackdropClick}
  class="fixed inset-0 z-[1000] items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm overscroll-contain overflow-y-auto select-none {state.visible ? 'flex' : 'hidden'}"
>
  <div class="wt-modal-card relative w-full max-w-sm p-5 sm:p-6 flex flex-col gap-4 font-ui pointer-events-auto my-auto">
    <div class="flex items-start gap-3.5">
      <div class="wt-subtle-row w-10 h-10 rounded-xl flex items-center justify-center text-base shrink-0" style="color: var(--wt-accent-rose);" aria-hidden="true">
        <i class="fa-solid fa-door-open"></i>
      </div>

      <div class="space-y-1 min-w-0">
        <div class="text-[10px] font-bold uppercase tracking-[0.08em]" style="color: var(--wt-accent-rose);">
          Active Match
        </div>
        <h2 id="confirm-exit-lobby-title" class="font-display font-black text-xl tracking-tight leading-tight">
          {state.title || 'Exit to Lobby?'}
        </h2>
        <p id="confirm-exit-lobby-desc" class="wt-muted text-xs sm:text-sm font-medium leading-snug">
          {state.description || 'Current match progress will be lost.'}
        </p>
      </div>
    </div>

    <div class="grid grid-cols-2 gap-2.5 w-full pt-1">
      <button
        type="button"
        onclick={onCancel}
        class="wt-btn-secondary min-h-[44px] py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition-[transform,opacity] duration-150 ease-out active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
      >
        Keep Playing
      </button>
      <button
        type="button"
        onclick={onConfirm}
        class="min-h-[44px] py-2.5 px-3 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs sm:text-sm font-extrabold cursor-pointer transition-[transform,background-color] duration-150 ease-out active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
      >
        Exit Match
      </button>
    </div>
  </div>
</div>
