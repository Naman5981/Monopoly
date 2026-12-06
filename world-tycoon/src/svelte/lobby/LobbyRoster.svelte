<script>
  /**
   * svelte/lobby/LobbyRoster.svelte
   * Declarative left-column roster: Table players count badge, player setup cards list, and add/randomize actions.
   */
  import { lobbyStore } from "../stores/lobbyStore.js";
  import PlayerSetupCards from "./PlayerSetupCards.svelte";
  import { animateTelemetryBadgePop } from "../../ui/anim/lobby.js";

  let state = $state({});
  lobbyStore.subscribe((val) => {
    state = val;
  });

  const playerCount = $derived(state.players?.length || state.playerCount || 4);
  const isGuest = $derived(Boolean(state.isMultiplayer && !state.isHost));

  let prevBalanceValid = null;
  $effect(() => {
    const cur = state.isTeamBalanceValid;
    if (
      state.isTeamMode &&
      prevBalanceValid !== null &&
      prevBalanceValid !== cur
    ) {
      animateTelemetryBadgePop("#table-player-count-badge");
    }
    prevBalanceValid = cur;
  });

  function addBot() {
    window.addBotOrSlot?.();
  }

  function removeBot() {
    window.removeBotOrSlot?.();
  }

  function randomizeNames() {
    window.randomizeAllNames?.();
  }
</script>

<div
  id="lobby-roster-column"
  class="col-span-12 lg:col-span-4 game-panel-card p-3 sm:p-4 2xl:p-5 flex flex-col justify-between shadow-xl h-auto lg:h-full max-h-full min-h-0"
>
  <div class="min-h-0 flex flex-col">
    <!-- Header -->
    <div
      class="flex items-center justify-between border-b-2 border-sky-100 pb-2.5 mb-2.5 flex-shrink-0"
    >
      <div
        class="flex items-center gap-2.5 font-black text-sm sm:text-base 2xl:text-lg text-[#0284c7] uppercase tracking-wide"
      >
        <i
          class="fa-solid {state.isTeamMode
            ? 'fa-shield-halved'
            : 'fa-users'} text-sky-500 text-lg"
        ></i>
        <span>{state.isTeamMode ? "TEAM ALLIANCE" : "TABLE PLAYERS"}</span>
      </div>
      <div
        id="table-player-count-badge"
        class="px-3 py-1 rounded-full font-black text-xs sm:text-sm border shadow-2xs flex items-center gap-1.5 {state.isTeamMode
          ? state.isTeamBalanceValid
            ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
            : 'bg-rose-50 text-rose-800 border-rose-300 animate-pulse'
          : 'bg-sky-100 text-sky-700 border-sky-200'}"
      >
        {#if state.isTeamMode}
          <span class="text-[10px] font-black uppercase tracking-wider"
            >{state.isTeamBalanceValid
              ? playerCount === 8
                ? "4v4 READY"
                : playerCount === 6
                  ? "3v3 READY"
                  : "2v2 READY"
              : "UNBALANCED"}</span
          >
        {/if}
        <span class="tabular-nums">{playerCount}/8</span>
      </div>
    </div>

    <!-- Roster list with Svelte 5 PlayerSetupCards -->
    <div id="setup-players-roster" class="space-y-2 sm:space-y-2.5 flex-1 min-h-0 overflow-y-auto pr-0.5">
      <PlayerSetupCards />
      {#if !state.isTeamMode && playerCount < 8}
        {#each Array(8 - playerCount) as _, emptyIdx}
          {#if isGuest}
            <div class="lobby-roster-slot open-solo-seat w-full p-2.5 sm:p-3 rounded-2xl border-2 border-dashed border-slate-200/80 bg-slate-50/40 flex items-center justify-between text-slate-400 select-none">
              <div class="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div class="open-seat-circle w-9 h-9 sm:w-10 sm:h-10 rounded-full border-2 border-dashed border-slate-200 flex items-center justify-center flex-shrink-0">
                  <i class="fa-solid fa-user-clock text-xs"></i>
                </div>
                <div class="flex flex-col text-left min-w-0">
                  <span class="text-xs sm:text-sm font-bold tracking-wide leading-tight truncate">Open Seat {playerCount + emptyIdx + 1}</span>
                  <span class="text-[10px] font-bold uppercase tracking-wider opacity-75 leading-tight">Waiting for host</span>
                </div>
              </div>
              <span class="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/80 border border-slate-200 flex-shrink-0">Waiting...</span>
            </div>
          {:else}
            <button
              type="button"
              onclick={addBot}
              aria-label="Add player or bot to seat {playerCount + emptyIdx + 1}"
              class="lobby-roster-slot open-solo-seat w-full p-2.5 sm:p-3 rounded-2xl border-2 border-dashed border-slate-200/90 bg-slate-50/50 hover:border-sky-300 hover:bg-sky-50/70 hover:text-sky-700 flex items-center justify-between text-slate-400 transition cursor-pointer"
            >
              <div class="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div class="open-seat-circle w-9 h-9 sm:w-10 sm:h-10 rounded-full border-2 border-dashed border-slate-300 flex items-center justify-center flex-shrink-0">
                  <i class="fa-solid fa-plus text-xs"></i>
                </div>
                <div class="flex flex-col text-left min-w-0">
                  <span class="text-xs sm:text-sm font-bold tracking-wide leading-tight truncate">Open Seat {playerCount + emptyIdx + 1}</span>
                  <span class="text-[10px] font-bold uppercase tracking-wider opacity-75 leading-tight">Available seat</span>
                </div>
              </div>
              <span class="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/80 border border-slate-200 flex-shrink-0">+ Add</span>
            </button>
          {/if}
        {/each}
      {/if}
    </div>
  </div>

  <!-- Add bot / Remove bot / Randomize actions (Host / Local only) -->
  <div class="pt-3 border-t-2 border-sky-100 space-y-2 flex-shrink-0 mt-3">
    {#if !isGuest}
      <button
        onclick={addBot}
        disabled={playerCount >= 8}
        aria-label="Add player or bot"
        class="w-full py-2.5 rounded-2xl font-rounded font-black text-xs sm:text-sm text-white game-btn game-btn-blue shadow-md flex items-center justify-center gap-1.5 transition-transform duration-150 active:scale-[0.96] disabled:opacity-40 disabled:cursor-not-allowed"
      >
        <i class="fa-solid fa-plus text-xs"></i> Add Player / Bot
      </button>
      <div class="grid grid-cols-2 gap-2">
        <button
          onclick={removeBot}
          disabled={playerCount <= 2}
          class="py-2 rounded-xl font-rounded font-extrabold text-xs text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 cursor-pointer shadow-2xs flex items-center justify-center gap-1.5 transition-[transform,background-color] duration-150 active:scale-[0.96] disabled:opacity-40 disabled:cursor-not-allowed"
          title="Remove last player"
          aria-label="Remove last player"
        >
          <i class="fa-solid fa-minus text-[10px]"></i> Remove Seat
        </button>
        <button
          onclick={randomizeNames}
          class="py-2 rounded-xl font-rounded font-extrabold text-xs text-sky-700 bg-sky-50/80 hover:bg-sky-100 border border-sky-200 transition-[transform,background-color] duration-150 cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs active:scale-[0.96]"
          title="Randomize names of all AI Bots at the table"
        >
          <i class="fa-solid fa-dice text-sky-500"></i> Randomize
        </button>
      </div>
    {:else}
      <div class="w-full py-3 px-3.5 rounded-2xl bg-amber-50 border-2 border-amber-200 text-amber-900 text-xs font-black flex items-center justify-center gap-2">
        <i class="fa-solid fa-lock text-amber-600"></i>
        <span>Table slots controlled by Room Host</span>
      </div>
    {/if}
  </div>
</div>
