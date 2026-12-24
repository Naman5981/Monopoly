<script>
  import { hudStore } from '../stores/hudStore.js';
  import '../lobby/matchOpening.css';
  const departing = $derived($hudStore.matchCover === 'resume');
  import { modalStore } from '../stores/modalStore.js';
  import PushButton from '../components/PushButton.svelte';

  let state = $state({});
  modalStore.subscribe(val => { state = val.resumeMatch || {}; });

  function onDiscard() {
    if (typeof window !== 'undefined' && typeof window.discardSavedMatch === 'function') {
      window.discardSavedMatch();
    }
  }

  function onResume() {
    if (typeof window !== 'undefined' && typeof window.resumeLastSavedMatch === 'function') {
      window.resumeLastSavedMatch();
    }
  }
</script>

<div
  id="modal-resume-match"
  inert={departing}
  class:match-cover={departing}
  class:match-leaving={departing && $hudStore.matchIntro}
  role="dialog"
  aria-modal="true"
  aria-labelledby="resume-match-title"
  class="fixed inset-0 z-[1000] items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm overscroll-contain select-none {state.visible || departing ? 'flex' : 'hidden'}"
>
  <div class="wt-modal-card relative w-full max-w-md p-5 sm:p-6 flex flex-col gap-4 font-ui">
    <!-- Header -->
    <div class="flex items-center justify-between gap-3">
      <div class="flex items-center gap-3 min-w-0">
        <div class="wt-subtle-row w-10 h-10 rounded-xl flex items-center justify-center text-base shrink-0" style="color: var(--wt-accent-emerald);" aria-hidden="true">
          <i class="fa-solid fa-play"></i>
        </div>
        <div class="min-w-0">
          <div class="text-[10px] font-bold uppercase tracking-[0.08em]" style="color: var(--wt-accent-emerald);">
            Saved Session
          </div>
          <h2 id="resume-match-title" class="font-display font-black text-xl tracking-tight leading-tight">
            Resume Match?
          </h2>
        </div>
      </div>

      {#if state.isMultiplayer}
        <span class="wt-subtle-row font-mono text-[11px] font-bold px-2.5 py-1 rounded-lg shrink-0" style="color: var(--wt-accent-amber);">
          Room {state.roomCode || 'CODE'}
        </span>
      {/if}
    </div>

    <!-- Compact Match Meta Strip -->
    <div id="resume-match-meta" class="wt-divider-y wt-muted py-2.5 flex items-center justify-between text-xs font-semibold">
      <span class="flex items-center gap-1.5 tabular-nums">
        <i class="fa-solid fa-stopwatch text-emerald-500" aria-hidden="true"></i>
        <strong class="font-mono font-bold" style="color: var(--wt-text);">{state.matchTimeFormatted || '00:00'}</strong>
      </span>
      <span class="inline-flex items-center gap-1.5 font-display font-black" style="color: var(--wt-text);">
        <span class="w-2.5 h-2.5 rounded-full inline-block shrink-0" style="background:{state.currentPlayerColor || '#10b981'}"></span>
        <span>{state.currentPlayerName || 'Player'}'s Turn</span>
      </span>
    </div>

    <!-- Players Roster -->
    <div id="resume-player-roster" class="space-y-1 max-h-48 overflow-y-auto pr-0.5">
      {#if state.players && state.players.length > 0}
        {#each state.players as p}
          <div class="wt-subtle-row flex items-center justify-between px-2.5 py-2 rounded-xl text-xs">
            <div class="flex items-center gap-2 min-w-0">
              <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:{p.colorHex || '#6366f1'}"></span>
              <span class="font-display font-black text-xs sm:text-sm truncate">{p.name}</span>
              {#if p.isAI}
                <span class="wt-btn-secondary text-[10px] font-bold uppercase px-1.5 py-0.5 rounded">Bot</span>
              {/if}
            </div>
            <div class="text-end flex items-center gap-2 shrink-0 tabular-nums">
              <span class="font-mono font-bold text-xs sm:text-sm" style="color: var(--wt-accent-emerald);">${p.cashFormatted}</span>
              <span class="wt-muted text-[11px] font-medium">
                ({p.ownedCount} {p.ownedCount === 1 ? 'city' : 'cities'})
              </span>
            </div>
          </div>
        {/each}
      {/if}
    </div>

    <!-- Action Buttons -->
    <div class="grid grid-cols-2 gap-2.5 pt-1">
      <PushButton
        onclick={onDiscard}
        variant="slate"
        fullWidth={true}
        frontClass="text-xs sm:text-sm font-bold"
      >
        <span>New Game</span>
      </PushButton>
      <PushButton
        onclick={onResume}
        variant="green"
        fullWidth={true}
        frontClass="text-xs sm:text-sm font-extrabold"
      >
        <span>Resume Match</span>
      </PushButton>
    </div>
  </div>
</div>
