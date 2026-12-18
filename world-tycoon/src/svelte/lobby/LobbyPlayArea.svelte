<script>
  import { lobbyStore, updateLobbyStore } from '../stores/lobbyStore.js';
  import PushButton from '../components/PushButton.svelte';
  import { fmtMoney } from '../../game/utils.js';

  let { compact = false } = $props();
  const state = $derived($lobbyStore);
  const isGuest = $derived(state.isMultiplayer && !state.isHost);
  const isBlocked = $derived(state.isTeamMode && !state.isTeamBalanceValid);
  const mode = $derived(state.isTeamMode ? 'Team Mode' : 'Solo FFA');
  const board = $derived(state.boardEdition === 'rajasthan' ? 'Rajasthan' : 'World Tour');
  const capital = $derived('$' + fmtMoney(state.startingCash ?? 1500000));
  const duration = $derived((state.matchDuration ?? 15) + ' min');
  let copiedCode = $state('');
  let copyError = $state(false);

  function editTeams() {
    updateLobbyStore({ mobileLobbyTab: 'players' });
    if (compact) document.getElementById('btn-mobile-tab-players')?.focus();
    else document.querySelector('#lobby-roster-column button:not([disabled])')?.focus();
  }

  async function copyCode() {
    const code = state.roomCode;
    try {
      await navigator.clipboard.writeText(code);
      copiedCode = code;
      copyError = false;
    } catch {
      copyError = true;
    }
  }
</script>

<section class="play-area" class:compact aria-label="Play area">
  {#if compact}
    <button class="board-summary" aria-controls="lobby-settings-mount" onclick={() => updateLobbyStore({ mobileLobbyTab: 'settings' })}>
      <small>Match settings ›</small>
      <strong>{board}</strong>
      <span>{mode} · {capital} · {duration}</span>
    </button>
  {:else}
  <p class="match-summary">{mode} · {board} · {capital} · {duration}</p>
  {/if}

  {#if isGuest && compact && state.isRoomActive}
    <p class="host-status" role="status">Waiting for host</p>
  {:else if isGuest}
    <div class="play-row">
      <div>
        <p class="host-status" role="status">Waiting for host</p>
        {#if state.roomCode}
          <p class="room-code">Room <code>{state.roomCode}</code></p>
        {/if}
      </div>
      {#if state.roomCode}
        <button type="button" class="secondary" onclick={copyCode}>Copy code</button>
      {/if}
    </div>
    {#if copyError}
      <p class="copy-feedback" role="status">Select and copy the room code above.</p>
    {:else if copiedCode && copiedCode === state.roomCode}
      <p class="copy-feedback" role="status">Room code copied.</p>
    {/if}
  {:else}
    {#if isBlocked}
      <div class="play-row balance">
        <p id="lobby-start-blocker" role="status">{state.teamBalanceError || 'Balance the teams to start the match.'}</p>
        <button type="button" class="secondary" onclick={editTeams}>Edit teams</button>
      </div>
    {/if}
    <PushButton
      id="landing-play-btn"
      variant="green"
      size="lg"
      disabled={isBlocked}
      ariaDescribedBy={isBlocked ? 'lobby-start-blocker' : undefined}
      className="lobby-start-button"
      frontClass="min-h-[44px] px-7 font-rounded font-black tracking-wide uppercase"
      onclick={() => window.startGameFromLandingPage?.()}
    >
      <i class="fa-solid fa-play" aria-hidden="true"></i>
      <span>Start Match</span>
    </PushButton>
  {/if}
</section>

<style>
  .play-area {
    width: 100%;
    display: grid;
    gap: .5rem;
    padding: .75rem;
    color: #edf7ff;
    background: #132e48;
    border: 1px solid #355975;
    border-radius: .875rem;
    box-shadow: 0 8px 22px #040c1b65;
  }

  .compact {
    position: relative;
    z-index: 26;
    flex: none;

    background: none;
    border: none;
    box-shadow: none;
    padding: 0;
    margin: 0;
    text-align: center;
  }
  .board-summary {
    display: grid;
    gap: .22rem;
    padding: clamp(6px, 2dvh, 16px) .65rem;
    background: #ffffff12;
    border: 1px solid #ffffff30;
    border-radius: .85rem;
    text-align: start;
    color: white;
    font-size: clamp(11px, 1.5vw, 15px);
    font-weight: 700;
  }
  .board-summary small { text-transform: uppercase; letter-spacing: .08em; color: #bae6fd; }
  .board-summary strong { font-size: 1.4em; }
  .compact .balance { flex-wrap: wrap; justify-content: center; }
  .match-summary {
    color: #deefff;
    font-size: .875rem;
    font-weight: 750;
    text-align: center;
  }

  .play-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: .625rem;
  }

  .balance, .room-code, .copy-feedback { font-size: .8125rem; }
  .balance { color: #ffdb9a; }
  .host-status { font-weight: 800; }
  .room-code { color: #abc2d9; }
  .room-code code { color: #fff; font-weight: 800; letter-spacing: .1em; }
  .copy-feedback { color: #b9e8da; }

  button { cursor: pointer; }
  button:focus-visible { outline: 3px solid #fcd178; outline-offset: 3px; }

  .secondary {
    min-height: 44px;
    flex: none;
    padding: .375rem .75rem;
    color: #edf7ff;
    font-size: .875rem;
    font-weight: 750;
    background: #183952;
    border: 1px solid #476d89;
    border-radius: .625rem;
  }

  .secondary:hover { background: #214665; }

  .play-area :global(.lobby-start-button) {
    justify-self: center;
    width: min(100%, 19rem);
  }

  .play-area :global(.lobby-start-button:focus-visible) {
    outline: 3px solid #fcd178;
    outline-offset: 3px;
  }
</style>
