<script>
  import { onDestroy } from 'svelte';
  import { modalStore } from '../stores/modalStore.js';
  import PushButton from '../components/PushButton.svelte';
  import {
    closeInspectorModal,
    upgradeCityLevel,
    downgradeCityLevel
  } from '../../ui/modals/inspector.js';

  let state = $state({});
  modalStore.subscribe(val => { state = val.inspector || {}; });

  const tile = $derived(state?.tile);
  const isPinned = $derived(Boolean(state?.isPinned));
  const accentHex = $derived(state?.groupHex || '#0284c7');
  const ownerHex = $derived(state?.isOwned ? (state?.ownerColorHex || '#10b981') : null);
  const topBarStyle = $derived(
    ownerHex
      ? `background: linear-gradient(90deg, ${accentHex} 0%, ${accentHex} 45%, ${ownerHex} 100%);`
      : `background: ${accentHex};`
  );

  const CARD_W = 296;
  const CARD_H = 356;

  const levelEmblem = $derived.by(() => {
    if (tile?.type === 'resort') return '🏖️';
    if (!state?.isOwned) return '📍';
    const lvl = state?.level || 0;
    if (lvl >= 4) return '🏙️';
    if (lvl >= 1) return '🏠';
    return '🚩';
  });

  const levelShortText = $derived.by(() => {
    if (!state?.isOwned) return 'Unowned';
    if (tile?.type === 'resort') return state.resortsOwned === 2 ? '2 Resorts' : '1 Resort';
    const lvl = state?.level || 0;
    return lvl >= 4 ? 'MAX' : `${lvl} / 4`;
  });

  const cardStyle = $derived.by(() => {
    if (!state?.anchorPos || typeof window === 'undefined') {
      return 'right: 20px; bottom: 20px;';
    }
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 720;
    const margin = 14;
    const { x, y } = state.anchorPos;

    let left = x + 18;
    if (left + CARD_W + margin > vw) {
      left = x - CARD_W - 18;
    }
    left = Math.max(margin, Math.min(vw - CARD_W - margin, left));

    let top = y - Math.round(CARD_H * 0.42);
    top = Math.max(margin, Math.min(vh - CARD_H - margin, top));

    return `left: ${Math.round(left)}px; top: ${Math.round(top)}px;`;
  });

  let keyListenerAttached = false;
  function handleWindowKeydown(e) {
    if (e.key === 'Escape' && state?.visible) {
      closeInspectorModal();
    }
  }

  $effect(() => {
    if (typeof window === 'undefined') return;
    if (state?.visible && !keyListenerAttached) {
      window.addEventListener('keydown', handleWindowKeydown);
      keyListenerAttached = true;
    } else if (!state?.visible && keyListenerAttached) {
      window.removeEventListener('keydown', handleWindowKeydown);
      keyListenerAttached = false;
    }
  });

  onDestroy(() => {
    if (typeof window !== 'undefined' && keyListenerAttached) {
      window.removeEventListener('keydown', handleWindowKeydown);
    }
  });

  function onClose() {
    closeInspectorModal();
  }

  function onUpgrade() {
    if (tile) upgradeCityLevel(tile.id);
  }

  function onDowngrade() {
    if (tile) downgradeCityLevel(tile.id);
  }
</script>

<div
  id="modal-tile-inspector"
  class="fixed inset-0 z-50 pointer-events-none {state?.visible ? 'flex' : 'hidden'}"
>
  <div
    id="modal-tile-inspector-card"
    style="{cardStyle} --insp-accent: {accentHex}; {ownerHex ? `--insp-owner: ${ownerHex}; border-color: color-mix(in srgb, ${ownerHex} 42%, var(--wt-border));` : ''}"
    class="deed-card font-ui {state?.visible ? 'is-open' : ''} {isPinned ? 'is-pinned pointer-events-auto' : 'pointer-events-none'}"
  >
    <!-- District + Owner Accent Bar -->
    <div class="deed-accent-bar" style={topBarStyle}></div>

    <!-- Compact Header -->
    <header
      id="insp-header"
      class="deed-header"
      style={ownerHex ? `background: color-mix(in srgb, ${ownerHex} 8%, var(--wt-surface-subtle));` : ''}
    >
      <div class="deed-top-pills">
        <div class="flex items-center gap-1.5 min-w-0">
          <span id="insp-group" class="district-tag">
            <span class="district-dot" style="background: {accentHex};"></span>
            <span class="truncate">{state?.groupName || ''}</span>
          </span>
          {#if state?.festivalBoost}
            <span class="festival-pill">🎪 2×</span>
          {/if}
        </div>

        <div class="flex items-center gap-1.5 shrink-0">
          <div
            id="insp-owner-pill"
            class="owner-chip"
            style={ownerHex ? `background: color-mix(in srgb, ${ownerHex} 14%, var(--wt-surface)); border-color: color-mix(in srgb, ${ownerHex} 45%, transparent); color: ${ownerHex};` : ''}
          >
            {#if state?.isOwned}
              <span class="owner-dot" style="background: {ownerHex};"></span>
              <span class="truncate max-w-[82px]">{state?.ownerName}</span>
            {:else}
              <span class="owner-dot" style="background: #94a3b8;"></span>
              <span>Unowned</span>
            {/if}
          </div>

          {#if isPinned}
            <button
              id="insp-close-btn"
              onclick={onClose}
              aria-label="Close inspector"
              class="close-x"
            >
              ✕
            </button>
          {/if}
        </div>
      </div>

      <div class="deed-hero-row">
        <div class="deed-title-block">
          <div
            class="level-emblem"
            style={ownerHex ? `border-color: color-mix(in srgb, ${ownerHex} 45%, var(--wt-border)); background: color-mix(in srgb, ${ownerHex} 10%, var(--wt-surface));` : ''}
            aria-hidden="true"
          >{levelEmblem}</div>
          <div class="min-w-0">
            <h3 id="insp-title" class="city-name font-display truncate">{tile?.name || ''}</h3>
            {#if state?.isOwned}
              <span
                class="level-subbadge"
                style="background: color-mix(in srgb, {accentHex} 16%, transparent); color: {accentHex};"
              >
                {#if tile?.type === 'resort'}
                  {levelShortText.toUpperCase()} OWNED
                {:else}
                  LVL {state?.level ?? 0} · {(state?.levelLabel || 'Owned').toUpperCase()}
                {/if}
              </span>
            {:else}
              <span class="level-subbadge is-unowned">AVAILABLE DEED</span>
            {/if}
          </div>
        </div>

        <div class="rent-callout">
          <span class="rent-callout-lbl">{state?.isOwned ? 'CURRENT RENT' : 'BASE RENT'}</span>
          <span class="rent-callout-val">
            {state?.isOwned ? (state?.currentRentFormatted || '—') : (state?.rentTiers?.[0]?.rent || '—')}
            {#if state?.isMonopolySet}
              <span class="text-xs font-extrabold text-amber-500 ml-1">(2×)</span>
            {/if}
          </span>
        </div>
      </div>
    </header>

    <!-- Readable Deed Body -->
    <section class="deed-body">
      <!-- Price, Build Cost & Level Strip -->
      <div class="stats-strip">
        <div class="stat-cell">
          <span class="stat-lbl">PRICE</span>
          <span class="stat-val">{state?.priceFormatted || '—'}</span>
        </div>
        <div class="stat-cell">
          <span class="stat-lbl">BUILD</span>
          <span class="stat-val">
            {#if state?.upgradeSavingsFormatted}<s>{state.originalUpgradeFormatted}</s> {/if}
            {state?.houseCostFormatted || '—'}
            {#if state?.upgradeSavingsFormatted}<small> · Save {state.upgradeSavingsFormatted}</small>{/if}
          </span>
        </div>
        <div class="stat-cell">
          <span class="stat-lbl">{tile?.type === 'resort' ? 'SET' : 'LEVEL'}</span>
          <span class="stat-val">{levelShortText}</span>
        </div>
      </div>

      <!-- Full Rent Schedule -->
      <div id="insp-rent-list" class="tiers-list">
        {#each state?.rentTiers || [] as tier}
          {@const isActiveRow = Boolean(tier.isCurrent && state?.isOwned)}
          <div class="tier-row {isActiveRow ? 'is-current' : ''} {tier.isMax ? 'is-max' : ''}">
            <div class="tier-left">
              <span class="tier-badge">{tier.badgeText || '—'}</span>
              <span class="tier-name truncate">{tier.label}</span>
              {#if isActiveRow}
                <span class="current-pill">CURRENT</span>
              {/if}
            </div>
            <span class="tier-rent">{tier.rent || '—'}</span>
          </div>
        {/each}
      </div>

      <!-- Interactive Actions / Hover Hint -->
      <div id="insp-actions" class="actions-footer">
        {#if !isPinned}
          <div class="footer-hint">Click tile to pin deed &amp; manage</div>
        {:else if !state?.isOwned}
          <div class="deed-note">
            Land here to purchase for {#if state?.purchaseSavingsFormatted}<s>{state.priceFormatted}</s> {/if}
            <strong>{state?.purchasePriceFormatted || state?.priceFormatted || '—'}</strong>
            {#if state?.purchaseSavingsFormatted} · Save {state.purchaseSavingsFormatted}{/if}
          </div>
        {:else if state?.isOwner}
          <div class="btn-row">
            {#if !state?.isStandingOnTile}
              <div class="deed-note flex-1">Land on your city to upgrade</div>
            {:else if !state?.isTurnActionable}
              <div class="deed-note flex-1">Wait for your turn to build</div>
            {:else if (state?.level ?? 0) < 4}
              <PushButton
                onclick={onUpgrade}
                disabled={!state?.canUpgrade}
                variant="green"
                size="sm"
                showArrow={false}
                className="flex-1"
                frontClass="text-[11px] font-extrabold"
              >
                <span>
                  {state?.canUpgrade
                    ? `Upgrade (${state?.houseCostFormatted})`
                    : `Need ${state?.houseCostFormatted}`}
                </span>
              </PushButton>
            {:else}
              <div class="max-pill">★ MAXED OUT</div>
            {/if}

            {#if state?.canDowngrade && state?.isStandingOnTile && state?.isTurnActionable}
              <PushButton
                onclick={onDowngrade}
                variant="red"
                size="sm"
                showArrow={false}
                className="shrink-0"
                frontClass="text-[11px] font-extrabold"
              >
                <span>Sell (+{state?.downgradeRefundFormatted})</span>
              </PushButton>
            {/if}
          </div>
        {:else}
          <div class="deed-note">Owned by {state?.ownerName}</div>
        {/if}
      </div>
    </section>
  </div>
</div>

<style>
  .deed-card {
    position: fixed;
    width: 296px;
    border-radius: 16px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    background: var(--wt-surface);
    color: var(--wt-text);
    border: 1px solid var(--wt-border);
    box-shadow: var(--wt-shadow-modal);
    font-variant-numeric: tabular-nums;
    transform-origin: top left;
    opacity: 0;
    transform: translateY(-4px) scale(0.94);
    transition:
      opacity 140ms ease-out,
      transform 190ms cubic-bezier(0.22, 1.25, 0.36, 1);
    will-change: opacity, transform;
  }

  .deed-card.is-open {
    opacity: 1;
    transform: translateY(0) scale(1);
  }

  .deed-accent-bar {
    height: 4px;
    width: 100%;
    flex-shrink: 0;
  }

  .deed-header {
    padding: 10px 12px;
    border-bottom: 1px solid var(--wt-divider);
    background: var(--wt-surface-subtle);
  }

  .deed-top-pills {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    margin-bottom: 8px;
  }

  .district-tag {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 9.5px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--wt-text-muted);
    min-width: 0;
  }

  .district-dot {
    width: 8px;
    height: 8px;
    border-radius: 999px;
    flex-shrink: 0;
  }

  .festival-pill {
    font-size: 9.5px;
    font-weight: 800;
    padding: 1.5px 6px;
    border-radius: 999px;
    background: rgba(245, 158, 11, 0.16);
    color: #d97706;
    border: 1px solid rgba(245, 158, 11, 0.35);
    flex-shrink: 0;
  }

  :global(body.theme-dark-ui) .festival-pill {
    color: #fbbf24;
  }

  .owner-chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 10px;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 999px;
    background: var(--wt-surface-elevated);
    border: 1px solid var(--wt-border);
    color: var(--wt-text);
  }

  .owner-dot {
    width: 6px;
    height: 6px;
    border-radius: 999px;
    flex-shrink: 0;
  }

  .close-x {
    width: 22px;
    height: 22px;
    border-radius: 7px;
    border: 1px solid var(--wt-border);
    background: var(--wt-surface);
    color: var(--wt-text-muted);
    font-size: 11px;
    font-weight: 800;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: background 120ms ease, color 120ms ease;
  }

  .close-x:hover {
    background: var(--wt-surface-elevated);
    color: var(--wt-text);
  }

  .deed-hero-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .deed-title-block {
    display: flex;
    align-items: center;
    gap: 9px;
    min-width: 0;
  }

  .level-emblem {
    width: 34px;
    height: 34px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 16px;
    flex-shrink: 0;
    border: 1px solid var(--wt-border);
    background: var(--wt-surface);
  }

  .city-name {
    margin: 0;
    font-size: 15px;
    font-weight: 900;
    letter-spacing: -0.01em;
    line-height: 1.15;
    color: var(--wt-text);
  }

  .level-subbadge {
    display: inline-flex;
    align-items: center;
    margin-top: 3px;
    font-size: 9.5px;
    font-weight: 800;
    padding: 1.5px 7px;
    border-radius: 6px;
    letter-spacing: 0.03em;
  }

  .level-subbadge.is-unowned {
    background: var(--wt-surface-elevated);
    color: var(--wt-text-muted);
  }

  .rent-callout {
    text-align: right;
    flex-shrink: 0;
    padding: 4px 9px;
    border-radius: 10px;
    background: rgba(16, 185, 129, 0.1);
    border: 1px solid rgba(16, 185, 129, 0.28);
  }

  .rent-callout-lbl {
    display: block;
    font-size: 8.5px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: #059669;
  }

  :global(body.theme-dark-ui) .rent-callout-lbl {
    color: #34d399;
  }

  .rent-callout-val {
    display: block;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 15px;
    font-weight: 900;
    color: #047857;
    line-height: 1.15;
  }

  :global(body.theme-dark-ui) .rent-callout-val {
    color: #6ee7b7;
  }

  .deed-body {
    padding: 10px 12px 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .stats-strip {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    border-radius: 10px;
    background: var(--wt-surface-subtle);
    border: 1px solid var(--wt-divider);
    overflow: hidden;
  }

  .stat-cell {
    padding: 6px 4px;
    text-align: center;
  }

  .stat-cell + .stat-cell {
    border-left: 1px solid var(--wt-divider);
  }

  .stat-lbl {
    display: block;
    font-size: 8.5px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.07em;
    color: var(--wt-text-muted);
  }

  .stat-val {
    display: block;
    margin-top: 1px;
    font-size: 12px;
    font-weight: 800;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    color: var(--wt-text);
  }

  .tiers-list {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .tier-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 5.5px 9px;
    border-radius: 9px;
    border: 1px solid var(--wt-divider);
    background: var(--wt-surface-subtle);
    font-size: 11.5px;
  }

  .tier-row.is-current {
    background: color-mix(in srgb, var(--insp-accent) 12%, transparent);
    border-color: color-mix(in srgb, var(--insp-accent) 55%, transparent);
    box-shadow: inset 3px 0 0 var(--insp-accent);
  }

  .tier-row.is-max:not(.is-current) {
    border-color: rgba(245, 158, 11, 0.35);
  }

  .tier-left {
    display: flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
  }

  .tier-badge {
    min-width: 32px;
    height: 19px;
    padding: 0 5px;
    border-radius: 5px;
    font-size: 9.5px;
    font-weight: 800;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: var(--wt-surface-elevated);
    color: var(--wt-text-muted);
    border: 1px solid var(--wt-border);
    flex-shrink: 0;
  }

  .tier-row.is-current .tier-badge {
    background: var(--insp-accent);
    color: #ffffff;
    border-color: var(--insp-accent);
  }

  .tier-name {
    font-weight: 600;
    color: var(--wt-text);
  }

  .tier-row.is-current .tier-name {
    font-weight: 800;
  }

  .current-pill {
    font-size: 8.5px;
    font-weight: 900;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    padding: 1.5px 5px;
    border-radius: 4px;
    background: var(--insp-accent);
    color: #ffffff;
    flex-shrink: 0;
  }

  .tier-rent {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-weight: 800;
    font-size: 12px;
    color: var(--wt-text);
    flex-shrink: 0;
  }

  .tier-row.is-current .tier-rent {
    color: var(--insp-accent);
  }

  .actions-footer {
    margin-top: 2px;
  }

  .footer-hint {
    text-align: center;
    font-size: 10.5px;
    font-weight: 600;
    color: var(--wt-text-muted);
    padding: 6px 8px;
    border-radius: 8px;
    border: 1px dashed var(--wt-border);
  }

  .deed-note {
    text-align: center;
    font-size: 11px;
    font-weight: 700;
    color: var(--wt-text-muted);
    padding: 7px 10px;
    border-radius: 9px;
    background: var(--wt-surface-subtle);
    border: 1px solid var(--wt-divider);
  }

  .btn-row {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .btn-upgrade {
    flex: 1;
    border: none;
    border-radius: 9px;
    padding: 8px 10px;
    font-size: 11.5px;
    font-weight: 800;
    cursor: pointer;
    transition: opacity 120ms ease, transform 120ms ease;
  }

  .btn-upgrade.is-ready {
    background: linear-gradient(135deg, #10b981, #059669);
    color: #ffffff;
  }

  .btn-upgrade.is-ready:hover {
    opacity: 0.94;
  }

  .btn-upgrade.is-disabled {
    background: var(--wt-surface-elevated);
    color: var(--wt-text-muted);
    border: 1px solid var(--wt-border);
    cursor: not-allowed;
  }

  .max-pill {
    flex: 1;
    text-align: center;
    border-radius: 9px;
    padding: 7px 10px;
    font-size: 11px;
    font-weight: 900;
    letter-spacing: 0.04em;
    background: rgba(245, 158, 11, 0.14);
    color: #d97706;
    border: 1px solid rgba(245, 158, 11, 0.35);
  }

  :global(body.theme-dark-ui) .max-pill {
    color: #fbbf24;
  }

  .btn-sell {
    border: 1px solid rgba(244, 63, 94, 0.35);
    border-radius: 9px;
    padding: 8px 10px;
    font-size: 11.5px;
    font-weight: 800;
    background: rgba(244, 63, 94, 0.1);
    color: #e11d48;
    cursor: pointer;
    flex-shrink: 0;
  }

  :global(body.theme-dark-ui) .btn-sell {
    color: #fda4af;
  }
</style>
