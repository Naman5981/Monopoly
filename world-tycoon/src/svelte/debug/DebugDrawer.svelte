<script>
  /**
   * svelte/debug/DebugDrawer.svelte
   * Pure declarative Svelte 5 Developer & QA Suite panel.
   * Standardized with World Tycoon's `.wt-modal-card` / `--wt-*` design system
   * and dynamically synced with active Board Edition, Team Mode, and game state.
   */
  import { debugStore, updateDebugStore, toggleDebugStoreVisible, setDebugStoreTab } from '../stores/debugStore.js';
  import { hudStore } from '../stores/hudStore.js';
  import { BOARD_TILES, GROUP_META, BOARD_EDITIONS } from '../../game/data.js';
  import { gameState, debugState, matchSettings } from '../../game/state.js';
  import { BUILD_CONFIG } from '../../game/buildConfig.js';
  import { fmtMoney } from '../../game/utils.js';
  import { calculateTileRent } from '../../game/rules.js';
  import {
    getActiveEditionChancePrizes,
    debugRoll,
    debugTeleport,
    debugSetPropertyOwner,
    debugSetPropertyLevel,
    debugToggleFestivalBoost,
    debugGrantMonopoly,
    debugClearGroup,
    debugAdjustCash,
    debugSetCash,
    debugToggleIsland,
    debugForceTurn,
    debugAdvanceTurn,
    debugToggleFreezeAI,
    debugSetEconomyBoost,
    debugStepAI,
    debugTriggerChancePrize,
    debugAdjustFestivalPot,
    debugTriggerFestivalJackpot,
    debugTriggerVictory,
    debugTriggerBuyModal,
    debugTriggerBuyoutModal,
    debugTriggerUpgradeModal,
    debugTriggerAuction,
    debugTriggerUpgradeAnim,
    debugTogglePlayerTeam,
    debugTogglePlayerAI,
    debugBankruptPlayer,
    debugTriggerAlertPreview
  } from '../../game/debug/actions.js';
  import { debugRunScenario } from '../../game/debug/scenarios.js';

  let hud = $derived($hudStore || {});

  function handleDebugShortcut(event) {
    if (event.repeat || event.target?.closest?.('input, textarea, select, [contenteditable]')) return;
    if (!['`', '~', 'F2'].includes(event.key)) return;
    event.preventDefault();
    toggleDebugStoreVisible();
  }

  const isDarkTheme = $derived(hud.lightingMode === 'Night' || hud.boardStyle === 'cyberpunk');

  // Re-evaluate live board edition, tiles, groups, and prizes whenever $debugStore.rev or edition changes
  let activeEditionId = $derived((void $debugStore.rev, matchSettings?.boardEdition || 'world'));
  let activeEditionMeta = $derived(BOARD_EDITIONS[activeEditionId] || BOARD_EDITIONS.world);
  let allTiles = $derived((void $debugStore.rev, void activeEditionId, [...BOARD_TILES]));
  let purchasableTiles = $derived(allTiles.filter(t => t.type === 'city' || t.type === 'resort'));
  let groupKeys = $derived((void $debugStore.rev, void activeEditionId, Object.keys(GROUP_META)));
  let activeChancePrizes = $derived((void $debugStore.rev, void activeEditionId, getActiveEditionChancePrizes()));

  let currPlayer = $derived.by(() => {
    void $debugStore.rev;
    return gameState?.players && gameState.players[gameState.currentPlayerIdx]
      ? gameState.players[gameState.currentPlayerIdx]
      : { name: 'Player 0', isAI: false };
  });

  let selectedPropState = $derived.by(() => {
    void $debugStore.rev;
    return gameState?.properties && gameState.properties[$debugStore.selectedPropId]
      ? gameState.properties[$debugStore.selectedPropId]
      : { owner: null, level: 0, festivalBoost: false };
  });

  let selectedPropRent = $derived.by(() => {
    void $debugStore.rev;
    return calculateTileRent($debugStore.selectedPropId);
  });

  let selectedPlayerState = $derived.by(() => {
    void $debugStore.rev;
    return gameState?.players && gameState.players[$debugStore.selectedPlayerIdx]
      ? gameState.players[$debugStore.selectedPlayerIdx]
      : { cash: 0, position: 0, inIsland: false, islandTurns: 0, bankrupt: false, isAI: false, teamId: 0, name: 'Player' };
  });

  function handleRoll() {
    debugRoll(Number($debugStore.forcedD1), Number($debugStore.forcedD2));
  }

  function handleTeleport() {
    debugTeleport(
      gameState?.currentPlayerIdx ?? 0,
      Number($debugStore.selectedTileId),
      $debugStore.teleportTriggersLanding !== false
    );
  }

  function handleToggleFreeze() {
    debugToggleFreezeAI();
    updateDebugStore({ freezeAI: Boolean(debugState?.freezeAI) });
  }

  function handleStepAI() {
    debugStepAI();
    updateDebugStore({});
  }

  function handleSetPropOwner(ownerIdx) {
    debugSetPropertyOwner(Number($debugStore.selectedPropId), ownerIdx, false);
    updateDebugStore({});
  }

  function handleSetPropLevel(level) {
    debugSetPropertyLevel(Number($debugStore.selectedPropId), level);
    updateDebugStore({});
  }

  function handleToggleBoost() {
    debugToggleFestivalBoost(Number($debugStore.selectedPropId));
    updateDebugStore({});
  }

  function handleMonopoly() {
    debugGrantMonopoly($debugStore.selectedGroup, Number($debugStore.selectedPlayerIdx), 2);
    updateDebugStore({});
  }

  function handleClearGroup() {
    debugClearGroup($debugStore.selectedGroup);
    updateDebugStore({});
  }

  function handleAdjustCash(amount) {
    debugAdjustCash(Number($debugStore.selectedPlayerIdx), amount);
    updateDebugStore({});
  }

  function handleSetCash() {
    debugSetCash(Number($debugStore.selectedPlayerIdx), Number($debugStore.cashInput));
    updateDebugStore({});
  }

  function handleToggleIsland() {
    debugToggleIsland(Number($debugStore.selectedPlayerIdx));
    updateDebugStore({});
  }

  function handleTriggerChance() {
    debugTriggerChancePrize(Number($debugStore.selectedChancePrize), gameState?.currentPlayerIdx ?? 0);
  }

  function handleAdjustPot(amount) {
    debugAdjustFestivalPot(amount);
    updateDebugStore({});
  }

  function handleScenario(name) {
    debugRunScenario(name);
    updateDebugStore({});
  }

  function handleSetSpeed(spd) {
    if (typeof window !== 'undefined' && typeof window.setGameSpeed === 'function') {
      window.setGameSpeed(spd);
    } else if (matchSettings) {
      matchSettings.gameSpeed = spd;
    }
    updateDebugStore({});
  }
</script>

<svelte:window onkeydown={handleDebugShortcut} />

<div
  id="debug-suite-panel"
  class="wt-modal-card {$debugStore.visible ? 'flex' : 'hidden'} fixed top-12 right-3 z-[1400] w-[440px] max-w-[96vw] max-h-[86vh] flex-col overflow-hidden select-none font-ui text-xs"
  style="display: {$debugStore.visible ? 'flex' : 'none'};"
  role="dialog"
  aria-label="World Tycoon Developer and QA Suite"
>
  <!-- 1. Header Bar -->
  <div class="px-3.5 py-2.5 border-b flex items-center justify-between gap-2 shrink-0" style="border-color: var(--wt-divider);">
    <div class="flex items-center gap-2.5 min-w-0">
      <div class="w-8 h-8 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-black text-sm shadow-xs shrink-0">
        <i class="fa-solid fa-bug" aria-hidden="true"></i>
      </div>
      <div class="min-w-0">
        <div class="font-display font-black text-sm tracking-tight flex items-center gap-1.5 flex-wrap">
          <span>DEV &amp; QA SUITE</span>
          <span class="wt-subtle-row font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-md" style="color: var(--wt-accent-amber);">
            v{BUILD_CONFIG.VERSION}
          </span>
          <span class="wt-subtle-row text-[10px] font-extrabold px-1.5 py-0.5 rounded-md uppercase" style="color: var(--wt-accent-sky);">
            {activeEditionMeta.id === 'rajasthan' ? 'Rajasthan' : 'Global'}
          </span>
          {#if gameState?.isTeamMode}
            <span class="wt-subtle-row text-[10px] font-extrabold px-1.5 py-0.5 rounded-md uppercase" style="color: var(--wt-accent-emerald);">
              2v2 Team
            </span>
          {/if}
        </div>
        <div id="debug-header-subtitle" class="wt-muted text-[10px] font-semibold truncate">
          <span>Turn: <strong>P{gameState?.currentPlayerIdx ?? 0} ({currPlayer.name})</strong></span> &bull;
          <span>Phase: <strong>{gameState?.phase ?? 'INIT'}</strong></span> &bull;
          <span class={$debugStore.freezeAI ? 'text-rose-500 font-extrabold' : ''}>{$debugStore.freezeAI ? 'AI FROZEN' : 'AI Active'}</span>
        </div>
      </div>
    </div>

    <div class="flex items-center gap-1.5 shrink-0">
      <label class="flex items-center gap-1 text-[10px] font-bold">
        <input type="checkbox" checked={Boolean($hudStore.economyBoostRounds)} disabled={!$hudStore.hudVisible || ($hudStore.isMultiplayer && !$hudStore.isHost)} onchange={(event) => debugSetEconomyBoost(event.currentTarget.checked)}>
        Economy Boost
      </label>
      <button
        type="button"
        onclick={handleStepAI}
        class="wt-btn-secondary px-2 py-1.5 rounded-xl text-[10px] font-black cursor-pointer transition-[transform,opacity] duration-150 enabled:active:scale-[0.96]"
        title="Step AI Turn Once"
      >
        Step AI
      </button>
      <button
        type="button"
        onclick={handleToggleFreeze}
        class="px-2.5 py-1.5 rounded-xl text-[10px] font-black cursor-pointer transition-[transform,background-color] duration-150 enabled:active:scale-[0.96] {$debugStore.freezeAI ? 'bg-rose-500 text-white' : 'wt-btn-secondary'}"
        title="Toggle AI Automation Pause"
      >
        <span id="quick-freeze-label">{$debugStore.freezeAI ? 'Resume' : 'Freeze AI'}</span>
      </button>
      <button
        type="button"
        onclick={() => toggleDebugStoreVisible(false)}
        class="wt-btn-secondary w-7 h-7 rounded-xl flex items-center justify-center cursor-pointer transition-[transform,opacity] duration-150 enabled:active:scale-[0.96]"
        title="Close Panel (~ or F2)"
        aria-label="Close Debug Panel"
      >
        <i class="fa-solid fa-xmark text-xs"></i>
      </button>
    </div>
  </div>

  <!-- 2. Tab Navigation Bar -->
  <div class="flex items-center gap-1 px-2.5 py-1.5 border-b shrink-0 overflow-x-auto" style="border-color: var(--wt-divider);">
    {#each [
      { id: 'dice', label: '🎲 Dice' },
      { id: 'props', label: '🏙️ Props' },
      { id: 'players', label: '👤 Players' },
      { id: 'events', label: '⚡ Events' },
      { id: 'scenarios', label: '🧪 Scenarios' }
    ] as tab}
      <button
        id="debug-tab-btn-{tab.id}"
        type="button"
        onclick={() => setDebugStoreTab(tab.id)}
        class="flex-1 py-1.5 px-2 rounded-xl text-center transition-[transform,background-color,color] duration-150 flex items-center justify-center gap-1 text-[11px] font-extrabold whitespace-nowrap cursor-pointer enabled:active:scale-[0.96] {$debugStore.activeTab === tab.id ? 'bg-indigo-600 text-white shadow-xs' : 'wt-muted hover:opacity-80'}"
      >
        {tab.label}
      </button>
    {/each}
  </div>

  <!-- 3. Tab Contents Area -->
  <div class="p-3 space-y-2.5 flex-1 overflow-y-auto overscroll-contain">
    <!-- TAB 1: DICE & TURNS -->
    {#if $debugStore.activeTab === 'dice'}
      <div id="debug-tab-content-dice" class="space-y-2.5">
        <div class="wt-subtle-row p-3 rounded-2xl space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-[10px] font-black uppercase tracking-wider" style="color: var(--wt-accent-amber);">🎲 Forced Dice Override</span>
            <span class="wt-muted font-mono text-[10px] font-bold">Doubles: {gameState?.doublesCount ?? 0}/3</span>
          </div>
          <div class="flex items-center gap-2">
            <select
              id="debug-d1"
              bind:value={$debugStore.forcedD1}
              class="flex-1 rounded-xl px-2.5 py-1.5 font-bold text-center border {isDarkTheme ? 'bg-slate-900 border-white/15 text-white' : 'bg-white border-slate-200 text-slate-900'}"
            >
              {#each [1, 2, 3, 4, 5, 6] as d}
                <option value={d}>Die 1: {d}</option>
              {/each}
            </select>
            <select
              id="debug-d2"
              bind:value={$debugStore.forcedD2}
              class="flex-1 rounded-xl px-2.5 py-1.5 font-bold text-center border {isDarkTheme ? 'bg-slate-900 border-white/15 text-white' : 'bg-white border-slate-200 text-slate-900'}"
            >
              {#each [1, 2, 3, 4, 5, 6] as d}
                <option value={d}>Die 2: {d}</option>
              {/each}
            </select>
            <button
              type="button"
              onclick={handleRoll}
              class="px-4 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black cursor-pointer shadow-xs enabled:active:scale-[0.96] transition"
            >
              Roll
            </button>
          </div>
          <div class="grid grid-cols-3 gap-1.5 pt-0.5">
            <button
              type="button"
              onclick={() => { $debugStore.forcedD1 = 6; $debugStore.forcedD2 = 6; handleRoll(); }}
              class="wt-btn-secondary py-1.5 rounded-xl font-bold text-[10px] cursor-pointer"
            >
              Double 6s
            </button>
            <button
              type="button"
              onclick={() => { $debugStore.forcedD1 = 1; $debugStore.forcedD2 = 1; handleRoll(); }}
              class="wt-btn-secondary py-1.5 rounded-xl font-bold text-[10px] cursor-pointer"
            >
              Double 1s
            </button>
            <button
              type="button"
              onclick={() => debugAdvanceTurn(true)}
              class="wt-btn-secondary py-1.5 rounded-xl font-bold text-[10px] cursor-pointer"
              style="color: var(--wt-accent-sky);"
            >
              Skip Turn ⏭
            </button>
          </div>
        </div>

        <div class="wt-subtle-row p-3 rounded-2xl space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span class="text-[10px] font-black uppercase tracking-wider" style="color: var(--wt-accent-sky);">🚀 Teleport Player</span>
            <label class="flex items-center gap-1.5 text-[10px] font-bold cursor-pointer">
              <input type="checkbox" bind:checked={$debugStore.teleportTriggersLanding} class="accent-sky-500 rounded" />
              <span>Trigger Landing</span>
            </label>
          </div>
          <div class="flex items-center gap-2">
            <select
              id="debug-teleport-tile"
              bind:value={$debugStore.selectedTileId}
              class="flex-1 min-w-0 rounded-xl px-2.5 py-1.5 font-bold border {isDarkTheme ? 'bg-slate-900 border-white/15 text-white' : 'bg-white border-slate-200 text-slate-900'}"
            >
              {#each allTiles as t}
                <option value={t.id}>[{t.id}] {t.group ? `[${t.group.toUpperCase()}] ` : ''}{t.name} ({t.type?.toUpperCase()})</option>
              {/each}
            </select>
            <button
              type="button"
              onclick={handleTeleport}
              class="px-4 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-black cursor-pointer shadow-xs enabled:active:scale-[0.96] transition shrink-0"
            >
              Go
            </button>
          </div>
        </div>

        {#if gameState?.turnOrder?.length > 0}
          <div class="wt-subtle-row px-3 py-2 rounded-2xl flex items-center justify-between gap-2 text-[10px]">
            <span class="wt-muted font-black uppercase tracking-wider shrink-0">Turn Order</span>
            <div class="flex items-center gap-1 flex-wrap justify-end">
              {#each gameState.turnOrder as pIdx}
                {@const tp = gameState.players?.[pIdx]}
                <span class="px-1.5 py-0.5 rounded-md font-black {pIdx === gameState.currentPlayerIdx ? 'bg-indigo-600 text-white' : 'wt-btn-secondary'}">
                  P{pIdx}{tp?.teamId !== undefined && gameState.isTeamMode ? (tp.teamId === 0 ? '🔴' : '🔵') : ''}
                </span>
              {/each}
            </div>
          </div>
        {/if}
      </div>

    <!-- TAB 2: PROPERTIES -->
    {:else if $debugStore.activeTab === 'props'}
      <div id="debug-tab-content-props" class="space-y-2.5">
        <div class="wt-subtle-row p-3 rounded-2xl space-y-2">
          <span class="text-[10px] font-black uppercase tracking-wider" style="color: var(--wt-accent-amber);">Select Property ({activeEditionMeta.badge})</span>
          <select
            id="debug-prop-select"
            bind:value={$debugStore.selectedPropId}
            class="w-full rounded-xl px-2.5 py-1.5 font-bold border {isDarkTheme ? 'bg-slate-900 border-white/15 text-white' : 'bg-white border-slate-200 text-slate-900'}"
          >
            {#each purchasableTiles as t}
              <option value={t.id}>{t.group ? `[${t.group.toUpperCase()}] ` : '[RESORT] '}{t.name} ({fmtMoney(t.price)})</option>
            {/each}
          </select>

          <div class="grid grid-cols-2 gap-1.5 p-2 rounded-xl text-[10px] border" style="border-color: var(--wt-divider);">
            <div>Owner: <span id="debug-prop-val-owner" class="font-bold" style="color: var(--wt-accent-amber);">{selectedPropState.owner !== null ? `P${selectedPropState.owner}` : 'Bank'}</span></div>
            <div>Level: <span id="debug-prop-val-level" class="font-bold" style="color: var(--wt-accent-sky);">{selectedPropState.level}</span></div>
            <div>Rent: <span id="debug-prop-val-rent" class="font-bold" style="color: var(--wt-accent-emerald);">{fmtMoney(selectedPropRent)}</span></div>
            <div>Status: <span id="debug-prop-val-status" class="font-bold text-indigo-500">{selectedPropState.festivalBoost ? '2× BOOSTED' : 'Normal'}</span></div>
          </div>

          <div class="grid grid-cols-3 gap-1.5 pt-0.5">
            <button
              type="button"
              onclick={() => handleSetPropOwner(gameState?.currentPlayerIdx ?? 0)}
              class="py-1.5 px-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10px] cursor-pointer"
            >
              Give Active
            </button>
            <button
              type="button"
              onclick={() => handleSetPropOwner(-1)}
              class="wt-btn-secondary py-1.5 px-2 rounded-xl font-bold text-[10px] cursor-pointer"
            >
              Make Bank
            </button>
            <button
              type="button"
              onclick={handleToggleBoost}
              class="py-1.5 px-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[10px] cursor-pointer"
            >
              2× Boost
            </button>
          </div>

          <div class="flex items-center gap-1 pt-0.5">
            {#each [0, 1, 2, 3, 4] as lvl}
              <button
                type="button"
                onclick={() => handleSetPropLevel(lvl)}
                class="flex-1 py-1 rounded-xl font-bold text-[10px] cursor-pointer {selectedPropState.level === lvl ? 'bg-indigo-600 text-white' : 'wt-btn-secondary'}"
              >
                Lvl {lvl}
              </button>
            {/each}
          </div>

          <div class="grid grid-cols-4 gap-1.5 pt-0.5">
            <button
              type="button"
              onclick={() => debugTriggerBuyModal($debugStore.selectedPropId)}
              class="wt-btn-secondary py-1 rounded-xl font-bold text-[10px] cursor-pointer"
            >
              Buy Modal
            </button>
            <button
              type="button"
              onclick={() => debugTriggerBuyoutModal($debugStore.selectedPropId)}
              class="wt-btn-secondary py-1 rounded-xl font-bold text-[10px] cursor-pointer"
              style="color: var(--wt-accent-rose);"
            >
              Buyout
            </button>
            <button
              type="button"
              onclick={() => debugTriggerUpgradeModal($debugStore.selectedPropId)}
              class="wt-btn-secondary py-1 rounded-xl font-bold text-[10px] cursor-pointer"
              style="color: var(--wt-accent-emerald);"
            >
              Upgrade
            </button>
            <button
              type="button"
              onclick={() => debugTriggerAuction($debugStore.selectedPropId)}
              class="wt-btn-secondary py-1 rounded-xl font-bold text-[10px] cursor-pointer"
              style="color: var(--wt-accent-amber);"
            >
              Auction
            </button>
          </div>
        </div>

        <div class="wt-subtle-row p-3 rounded-2xl space-y-2">
          <span class="text-[10px] font-black uppercase tracking-wider text-indigo-500">Group Monopoly Actions</span>
          <div class="flex items-center gap-2">
            <select
              id="debug-monopoly-group"
              bind:value={$debugStore.selectedGroup}
              class="flex-1 rounded-xl px-2.5 py-1.5 font-bold border {isDarkTheme ? 'bg-slate-900 border-white/15 text-white' : 'bg-white border-slate-200 text-slate-900'}"
            >
              {#each groupKeys as k}
                <option value={k}>{GROUP_META[k]?.name || k} ({k.toUpperCase()})</option>
              {/each}
            </select>
            <button
              type="button"
              onclick={handleMonopoly}
              class="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black cursor-pointer"
            >
              Monopoly
            </button>
            <button
              type="button"
              onclick={handleClearGroup}
              class="wt-btn-secondary px-3 py-1.5 rounded-xl font-bold cursor-pointer"
              style="color: var(--wt-accent-rose);"
            >
              Clear
            </button>
          </div>
        </div>
      </div>

    <!-- TAB 3: PLAYERS -->
    {:else if $debugStore.activeTab === 'players'}
      <div id="debug-tab-content-players" class="space-y-2.5">
        <div class="wt-subtle-row p-3 rounded-2xl space-y-2">
          <span class="text-[10px] font-black uppercase tracking-wider" style="color: var(--wt-accent-emerald);">Select Player</span>
          <select
            id="debug-player-select"
            bind:value={$debugStore.selectedPlayerIdx}
            class="w-full rounded-xl px-2.5 py-1.5 font-bold border {isDarkTheme ? 'bg-slate-900 border-white/15 text-white' : 'bg-white border-slate-200 text-slate-900'}"
          >
            {#each (gameState?.players || []) as p, idx}
              <option value={idx}>P{idx}: {p.name} {p.isAI ? '(AI)' : '(YOU)'}{gameState?.isTeamMode ? (p.teamId === 0 ? ' [RED]' : ' [BLUE]') : ''}</option>
            {/each}
          </select>

          <div class="grid grid-cols-2 gap-1.5 p-2 rounded-xl text-[10px] border" style="border-color: var(--wt-divider);">
            <div>Cash: <span id="debug-player-val-cash" class="font-bold" style="color: var(--wt-accent-emerald);">{fmtMoney(selectedPlayerState.cash)}</span></div>
            <div>Pos: <span id="debug-player-val-pos" class="font-bold" style="color: var(--wt-accent-sky);">{selectedPlayerState.position} ({allTiles[selectedPlayerState.position]?.name || ''})</span></div>
            <div>Island: <span id="debug-player-val-island" class="font-bold" style="color: var(--wt-accent-amber);">{selectedPlayerState.inIsland ? 'YES' : 'No'}</span></div>
            <div>Role: <span id="debug-player-val-type" class="font-bold text-indigo-500">{selectedPlayerState.bankrupt ? 'BANKRUPT' : (selectedPlayerState.isAI ? 'AI Bot' : 'Human')}</span></div>
          </div>

          <div class="flex items-center gap-2 pt-0.5">
            <input
              type="number"
              bind:value={$debugStore.cashInput}
              step="100000"
              class="flex-1 rounded-xl px-2.5 py-1.5 font-mono text-center font-bold border {isDarkTheme ? 'bg-slate-900 border-white/15 text-white' : 'bg-white border-slate-200 text-slate-900'}"
            />
            <button
              type="button"
              onclick={handleSetCash}
              class="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black cursor-pointer"
            >
              Set Cash
            </button>
          </div>

          <div class="grid grid-cols-4 gap-1.5 pt-0.5">
            <button type="button" onclick={() => handleAdjustCash(500000)} class="wt-btn-secondary py-1.5 rounded-xl font-bold text-[10px] cursor-pointer" style="color: var(--wt-accent-emerald);">+$500k</button>
            <button type="button" onclick={() => handleAdjustCash(-500000)} class="wt-btn-secondary py-1.5 rounded-xl font-bold text-[10px] cursor-pointer" style="color: var(--wt-accent-rose);">-$500k</button>
            <button type="button" onclick={handleToggleIsland} class="wt-btn-secondary py-1.5 rounded-xl font-bold text-[10px] cursor-pointer" style="color: var(--wt-accent-amber);">Jail</button>
            <button type="button" onclick={() => debugForceTurn(Number($debugStore.selectedPlayerIdx))} class="wt-btn-secondary py-1.5 rounded-xl font-bold text-[10px] cursor-pointer" style="color: var(--wt-accent-sky);">Force Turn</button>
          </div>

          <div class="grid grid-cols-3 gap-1.5 pt-0.5">
            <button type="button" onclick={() => debugTogglePlayerAI(Number($debugStore.selectedPlayerIdx))} class="wt-btn-secondary py-1.5 rounded-xl font-bold text-[10px] cursor-pointer">
              Toggle AI/Human
            </button>
            <button type="button" onclick={() => debugBankruptPlayer(Number($debugStore.selectedPlayerIdx))} class="wt-btn-secondary py-1.5 rounded-xl font-bold text-[10px] cursor-pointer" style="color: var(--wt-accent-rose);">
              Bankrupt
            </button>
            {#if gameState?.isTeamMode}
              <button type="button" onclick={() => debugTogglePlayerTeam(Number($debugStore.selectedPlayerIdx))} class="wt-btn-secondary py-1.5 rounded-xl font-bold text-[10px] cursor-pointer text-indigo-500">
                Swap Team
              </button>
            {:else}
              <div class="flex items-center gap-1">
                {#each [1, 2, 4] as spd}
                  <button
                    type="button"
                    onclick={() => handleSetSpeed(spd)}
                    class="flex-1 py-1.5 rounded-xl font-black text-[10px] cursor-pointer {matchSettings?.gameSpeed === spd ? 'bg-sky-500 text-white' : 'wt-btn-secondary'}"
                  >
                    {spd}×
                  </button>
                {/each}
              </div>
            {/if}
          </div>
        </div>
      </div>

    <!-- TAB 4: EVENTS & ALERTS -->
    {:else if $debugStore.activeTab === 'events'}
      <div id="debug-tab-content-events" class="space-y-2.5">
        <div class="wt-subtle-row p-3 rounded-2xl space-y-2">
          <span class="text-[10px] font-black uppercase tracking-wider" style="color: var(--wt-accent-amber);">🎲 {activeEditionMeta.badge} Chance Deck</span>
          <div class="flex items-center gap-2">
            <select
              id="debug-chance-prize-select"
              bind:value={$debugStore.selectedChancePrize}
              class="flex-1 min-w-0 rounded-xl px-2.5 py-1.5 font-bold border {isDarkTheme ? 'bg-slate-900 border-white/15 text-white' : 'bg-white border-slate-200 text-slate-900'}"
            >
              {#each activeChancePrizes as p, idx}
                <option value={idx}>{p.label} - {p.desc}</option>
              {/each}
            </select>
            <button
              type="button"
              onclick={handleTriggerChance}
              class="px-4 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black cursor-pointer shrink-0"
            >
              Trigger
            </button>
          </div>
          <div class="grid grid-cols-2 gap-1.5 pt-0.5">
            <button type="button" onclick={() => debugTriggerUpgradeAnim($debugStore.selectedPropId)} class="wt-btn-secondary py-1.5 rounded-xl font-bold text-[10px] cursor-pointer" style="color: var(--wt-accent-amber);">
              ✨ 3D Upgrade Anim
            </button>
            <button type="button" onclick={() => debugTriggerAlertPreview('festivalSelect')} class="wt-btn-secondary py-1.5 rounded-xl font-bold text-[10px] cursor-pointer" style="color: var(--wt-accent-emerald);">
              🎪 Festival Modal
            </button>
          </div>
        </div>

        <div class="wt-subtle-row p-3 rounded-2xl space-y-2">
          <span class="text-[10px] font-black uppercase tracking-wider" style="color: var(--wt-accent-emerald);">🎪 World Festival Jackpot Pot</span>
          <div class="flex items-center justify-between text-xs">
            <span class="wt-muted font-bold">Current Pot:</span>
            <span id="debug-festival-pot-val" class="font-mono font-black" style="color: var(--wt-accent-amber);">{fmtMoney(gameState?.festivalPot || 0)}</span>
          </div>
          <div class="grid grid-cols-3 gap-1.5">
            <button type="button" onclick={() => handleAdjustPot(500000)} class="wt-btn-secondary py-1.5 rounded-xl font-bold text-[10px] cursor-pointer" style="color: var(--wt-accent-emerald);">+$500k</button>
            <button type="button" onclick={() => handleAdjustPot(2000000)} class="wt-btn-secondary py-1.5 rounded-xl font-bold text-[10px] cursor-pointer" style="color: var(--wt-accent-emerald);">+$2M</button>
            <button type="button" onclick={() => debugTriggerFestivalJackpot(gameState?.currentPlayerIdx ?? 0)} class="py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[10px] cursor-pointer">Win Jackpot</button>
          </div>
        </div>

        <div class="wt-subtle-row p-3 rounded-2xl space-y-1.5">
          <span class="text-[10px] font-black uppercase tracking-wider text-indigo-500">🚨 Alert &amp; Banner QA Previews</span>
          <div class="grid grid-cols-2 gap-1.5">
            <button type="button" onclick={() => debugTriggerAlertPreview('monopolyThreat')} class="wt-btn-secondary py-1.5 rounded-xl font-bold text-[10px] cursor-pointer">⚠️ Threat Banner</button>
            <button type="button" onclick={() => debugTriggerAlertPreview('buyout')} class="wt-btn-secondary py-1.5 rounded-xl font-bold text-[10px] cursor-pointer">⚔️ Hostile Stamp</button>
            <button type="button" onclick={() => debugTriggerAlertPreview('disconnect')} class="wt-btn-secondary py-1.5 rounded-xl font-bold text-[10px] cursor-pointer">🔌 Disconnect Alert</button>
            <button type="button" onclick={() => debugTriggerAlertPreview('reconnect')} class="wt-btn-secondary py-1.5 rounded-xl font-bold text-[10px] cursor-pointer">🛰️ Reconnect Alert</button>
          </div>
        </div>

        <button
          type="button"
          onclick={() => debugTriggerVictory(gameState?.currentPlayerIdx ?? 0)}
          class="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs cursor-pointer shadow-xs enabled:active:scale-[0.96] transition"
        >
          🏆 Instant Victory Trigger
        </button>
      </div>

    <!-- TAB 5: SCENARIOS -->
    {:else if $debugStore.activeTab === 'scenarios'}
      <div id="debug-tab-content-scenarios" class="space-y-1.5">
        <span class="text-[10px] font-black uppercase tracking-wider text-indigo-500 block mb-1">1-Click Current-Game QA Scenarios</span>
        {#each [
          { key: 'hostile-buyout', label: '⚔️ Hostile Buyout Modal & Stamp', accent: 'var(--wt-accent-amber)' },
          { key: 'free-upgrade-chance', label: '✨ Free Upgrade Chance + 3D Halo', accent: 'var(--wt-accent-emerald)' },
          { key: 'auction-frenzy', label: '🔨 Live Bank Auction', accent: 'var(--wt-accent-sky)' },
          { key: 'monopoly-ready', label: '👑 1-Step Monopoly Ready', accent: 'var(--wt-accent-sky)' },
          { key: 'rent-squeeze', label: '💸 Rent Squeeze / Debt Crisis', accent: 'var(--wt-accent-rose)' },
          { key: 'festival-jackpot', label: '🎪 Festival Jackpot + 2× Boost', accent: 'var(--wt-accent-emerald)' },
          { key: 'world-tour', label: '✈️ World Tour Flight Landing', accent: 'var(--wt-accent-sky)' },
          { key: 'island-bail', label: '🏝️ Island Detention & Bail', accent: 'var(--wt-accent-amber)' },
          { key: 'triple-monopoly-win', label: '🏆 Triple Monopoly Instant Win', accent: 'var(--wt-accent-amber)' },
          { key: 'clean-slate', label: '🧹 Clean Slate (Reset All Props)', accent: 'var(--wt-text-muted)' }
        ] as sc}
          <button
            type="button"
            onclick={() => handleScenario(sc.key)}
            class="wt-subtle-row w-full py-2 px-3 rounded-xl text-left font-bold flex items-center justify-between cursor-pointer transition-[transform,opacity] duration-150 hover:opacity-90 enabled:active:scale-[0.96] border"
            style="border-color: var(--wt-divider); color: {sc.accent};"
          >
            <span>{sc.label}</span>
            <i class="fa-solid fa-chevron-right text-[10px] opacity-60"></i>
          </button>
        {/each}
      </div>
    {/if}
  </div>
</div>
