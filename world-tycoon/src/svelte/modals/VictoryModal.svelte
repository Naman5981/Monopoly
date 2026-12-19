<script>
  import { modalStore } from '../stores/modalStore.js';
  import NetWorthChart from '../components/NetWorthChart.svelte';
  import PushButton from '../components/PushButton.svelte';

  let state = $state({});
  let hoveredPlayerIdx = $state(null);

  modalStore.subscribe(val => {
    state = val.victory || {};
    if (!state.visible) hoveredPlayerIdx = null;
  });

  const accentColor = $derived(state.winnerColorHex || '#3b82f6');
  const hasChart = $derived(Boolean(state.historyChart && !state.historyChart.empty && state.historyChart.series?.length > 0));

  function onReturnLobby() {
    window.handleReturnToLobbyFromVictory?.();
  }

  function onPlayAgain() {
    window.handlePlayAgainAction?.();
  }
</script>

<div id="modal-victory" role="dialog" aria-modal="true" aria-labelledby="victory-title" class="fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-[9999] items-center justify-center p-3 sm:p-5 overflow-y-auto overscroll-contain {state.visible ? 'flex' : 'hidden'}">
  <div id="victory-card" class="wt-modal-card relative max-w-2xl w-full max-h-[92vh] overflow-hidden flex flex-col z-10 victory-card-animate my-auto font-ui">
    <!-- Subtle Winner-Tinted Top Ambient Spotlight -->
    <div
      class="pointer-events-none absolute inset-x-0 top-0 h-44"
      style="background: radial-gradient(ellipse 75% 100% at 25% 0%, {accentColor}22, transparent 70%);"
      aria-hidden="true"
    ></div>

    <div class="victory-columns-grid relative z-10 grid grid-cols-1 md:grid-cols-12 overflow-y-auto">
      <!-- Left Zone: Hero Identity + Open Typographic Metrics + Actions -->
      <div class="victory-col-left md:col-span-5 p-5 flex flex-col justify-between gap-5 border-b md:border-b-0 md:wt-divider-e" style="border-color: var(--wt-divider);">
        <div class="space-y-3">
          <div class="flex items-center gap-2.5">
            <div class="wt-subtle-row w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style="color: var(--wt-accent-amber);" aria-hidden="true">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M19 5h-2V3H7v2H5c-1.1 0-2 .9-2 2v1c0 2.55 1.92 4.63 4.39 4.94A5.01 5.01 0 0 0 11 15.9V19H7v2h10v-2h-4v-3.1a5.01 5.01 0 0 0 3.61-2.96C19.08 12.63 21 10.55 21 8V7c0-1.1-.9-2-2-2zM5 8V7h2v3.82C5.84 10.4 5 9.3 5 8zm14 0c0 1.3-.84 2.4-2 2.82V7h2v1z"/>
              </svg>
            </div>
            <span class="text-[11px] font-bold uppercase tracking-[0.08em]" style="color: var(--wt-accent-amber);">
              {state.accoladeTitle || 'GLOBAL CHAMPION'}
            </span>
          </div>

          <div>
            <h2 id="victory-title" class="font-display font-black text-2xl sm:text-[28px] leading-[1.06] tracking-[-0.025em]">
              {state.title || 'VICTORY!'}
            </h2>
            <p class="wt-muted text-xs font-medium mt-1.5">
              {state.turnNumber ? `${state.turnNumber} turns` : 'Match complete'}{state.isTeamMode ? ' • Team Alliance' : ''}
            </p>
          </div>
        </div>

        <!-- Open Typographic Metrics -->
        <div class="wt-divider-y grid grid-cols-3 gap-2.5 py-3">
          <div class="min-w-0">
            <div class="wt-muted text-[10px] font-bold uppercase tracking-[0.06em]">Net Worth</div>
            <div class="font-display font-black text-base sm:text-lg tabular-nums mt-0.5 truncate" style="color: var(--wt-accent-amber);">
              {state.winnerNetWorthFormatted || state.finalCashFormatted || '$0'}
            </div>
          </div>
          <div class="min-w-0">
            <div class="wt-muted text-[10px] font-bold uppercase tracking-[0.06em]">Final Cash</div>
            <div class="font-display font-black text-base sm:text-lg tabular-nums mt-0.5 truncate" style="color: var(--wt-accent-emerald);">
              {state.finalCashFormatted || '$0'}
            </div>
          </div>
          <div class="min-w-0">
            <div class="wt-muted text-[10px] font-bold uppercase tracking-[0.06em]">Empire</div>
            <div class="font-display font-black text-base sm:text-lg tabular-nums mt-0.5 truncate">
              {state.empireCitiesCount || '0 Cities'}
            </div>
          </div>
        </div>

        {#if state.multiplayerStatus}
          <div id="victory-multiplayer-status" class="wt-subtle-card text-xs font-semibold px-3 py-2 rounded-xl" style="color: var(--wt-accent-amber);">
            {state.multiplayerStatus}
          </div>
        {/if}

        <!-- Actions -->
        <div class="grid grid-cols-2 gap-2.5">
          <PushButton
            id="btn-victory-lobby"
            onclick={onReturnLobby}
            variant="slate"
            fullWidth={true}
            frontClass="text-xs font-bold"
            title="Return to Table Lobby with all players"
          >
            <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
            </svg>
            <span>LOBBY</span>
          </PushButton>

          <PushButton
            id="btn-victory-play-again"
            onclick={onPlayAgain}
            disabled={state.playAgainDisabled}
            variant="green"
            fullWidth={true}
            frontClass="text-xs font-extrabold {state.playAgainHighlight ? 'ring-4 ring-amber-300' : ''}"
            title="Start immediate rematch"
          >
            <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true">
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>
            </svg>
            <span id="btn-victory-play-again-text">{state.playAgainText || 'PLAY AGAIN'}</span>
          </PushButton>
        </div>
      </div>

      <!-- Right Zone: Ranked Standings + Net Worth Trajectory -->
      <div class="victory-col-right md:col-span-7 p-5 flex flex-col justify-between gap-4">
        <div class="space-y-2">
          <div class="wt-muted flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.08em] px-2.5">
            <span>Standings</span>
            <span>Net Worth</span>
          </div>

          <div class="space-y-1">
            {#each state.standings || [] as player (player.id)}
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <div
                onmouseenter={() => { hoveredPlayerIdx = player.id; }}
                onmouseleave={() => { hoveredPlayerIdx = null; }}
                class="flex items-center justify-between px-2.5 py-2 rounded-xl transition-colors duration-150 {player.isWinner ? 'wt-subtle-row' : ''}"
              >
                <div class="flex items-center gap-2.5 min-w-0">
                  <span class="wt-muted text-xs font-bold tabular-nums w-4 text-center">{player.rank}</span>
                  <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color: {player.colorHex};"></span>
                  <span class="text-xs font-extrabold truncate">{player.name}</span>
                  {#if state.isTeamMode && player.teamId !== undefined}
                    <span class="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded {player.teamId === 0 ? 'bg-rose-500/15 text-rose-400' : 'bg-sky-500/15 text-sky-400'}">
                      {player.teamId === 0 ? 'Red' : 'Blue'}
                    </span>
                  {/if}
                </div>

                <div class="flex items-center gap-4 shrink-0">
                  <span class="wt-muted text-xs font-medium tabular-nums">
                    {player.citiesCount} {player.citiesCount === 1 ? 'city' : 'cities'}
                  </span>
                  <span
                    class="text-xs font-bold tabular-nums w-16 text-end"
                    style="color: {player.bankrupt ? 'var(--wt-accent-rose)' : (player.isWinner ? 'var(--wt-accent-amber)' : 'var(--wt-text)')};"
                  >
                    {player.bankrupt ? 'OUT' : player.netWorthFormatted}
                  </span>
                </div>
              </div>
            {/each}
          </div>
        </div>

        {#if state.awards?.length > 0}
          <div class="wt-divider-t pt-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
            {#each state.awards as award (award.id)}
              <div class="wt-subtle-card rounded-2xl p-2.5 flex flex-col gap-0.5 border" style="border-color: {award.colorHex}44;">
                <div class="text-[10px] font-black uppercase tracking-[0.06em]" style="color: {award.colorHex};">
                  {award.icon} {award.title}
                </div>
                <div class="text-xs font-extrabold truncate">{award.playerName}</div>
                <div class="wt-muted text-[11px] font-medium truncate">{award.detail}</div>
              </div>
            {/each}
          </div>
        {/if}

        {#if hasChart}
          <div class="wt-divider-t pt-3">
            <NetWorthChart chart={state.historyChart} spotlightIdx={hoveredPlayerIdx} />
          </div>
        {/if}
      </div>
    </div>
  </div>
</div>
