<script>
  import { modalStore, isAnyModalOpen } from '../stores/modalStore.js';
  import { hudStore } from '../stores/hudStore.js';
  import ActionChipShell from '../components/ActionChipShell.svelte';
  import PushButton from '../components/PushButton.svelte';

  let state = $state({});
  let hud = $state({});
  modalStore.subscribe(val => { state = val.buyCity || {}; });
  hudStore.subscribe(val => { hud = val || {}; });

  const isDarkTheme = $derived(hud.lightingMode === 'Night');
  const formatCurrency = (val) => {
    const str = String(val || '0');
    return str.startsWith('$') ? str : `$${str}`;
  };

  function onConfirmBuy() {
    window.confirmBuyCity?.();
  }

  function onPassBuy() {
    window.passBuyCity?.();
  }

  function handleWindowKeydown(e) {
    if (!state.visible || e.defaultPrevented || isAnyModalOpen('buyCity')) return;
    if (e.target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.target.isContentEditable)) return;
    const space = e.code === 'Space' || e.key === ' ' || e.key === 'Spacebar';
    if (space || e.key === 'Enter') {
      e.preventDefault();
      if (!e.repeat && state.canAfford) onConfirmBuy();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onPassBuy();
    }
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<ActionChipShell modalId="modal-buy-city" cardId="modal-buy-city-card" visible={state.visible} themeAware={true}>
  <!-- Top Summary Line -->
  <div class="purchase-facts flex items-center justify-between gap-2 pb-2.5 border-b {isDarkTheme ? 'border-white/10' : 'border-slate-100'}">
    <div class="purchase-heading flex items-center gap-2.5 truncate min-w-0">
      <span class="w-3 h-3 rounded-full shrink-0" style="background-color: {state.colorHex || '#0284c7'}; box-shadow: 0 0 0 3px {isDarkTheme ? 'rgba(255,255,255,0.12)' : 'rgba(14,165,233,0.16)'};"></span>
      <div class="min-w-0">
        <h3 id="buy-modal-name" class="font-display font-black text-base sm:text-lg leading-tight truncate {isDarkTheme ? 'text-white' : 'text-slate-900'}">
          {state.cityName || 'City'}
        </h3>
        <div id="buy-modal-country" class="text-[11px] font-bold uppercase tracking-wider truncate {isDarkTheme ? 'text-slate-400' : 'text-slate-500'}">
          {state.countryName || 'Estate'}
        </div>
      </div>
    </div>

    <div class="purchase-values flex items-center rounded-xl px-2.5 sm:px-3 py-1 shrink-0 border {isDarkTheme ? 'bg-emerald-500/15 border-emerald-400/35' : 'bg-emerald-50 border-emerald-200'}">
      <div class="purchase-price hidden leading-none">
        <span class="text-[10px] font-black uppercase tracking-wider">Price</span>
        <strong class="font-mono text-base tabular-nums">{formatCurrency(state.priceFormatted)}</strong>
      </div>
      <div class="flex flex-col items-end leading-none">
        <span class="text-[10px] font-black uppercase tracking-wider {isDarkTheme ? 'text-emerald-400' : 'text-emerald-700'}">Base Rent</span>
        <span id="buy-modal-rent" class="font-mono font-black text-base sm:text-lg tabular-nums mt-0.5 {isDarkTheme ? 'text-emerald-300' : 'text-emerald-700'}">
          {formatCurrency(state.rentFormatted)}
        </span>
      </div>
    </div>
  </div>

  <!-- Hidden compatibility price element + visible balance preview -->
  <span id="buy-modal-price" class="hidden">{state.priceFormatted || '0'}</span>
  {#if state.balancePreview}
    <div class="flex items-center justify-between text-[11px] font-bold px-1 {isDarkTheme ? 'text-slate-300' : 'text-slate-600'}">
      <span class="uppercase tracking-wider">Balance After</span>
      <span id="buy-modal-balance-preview" class="font-mono font-black tabular-nums {isDarkTheme ? 'text-sky-300' : 'text-sky-700'}">{state.balancePreview}</span>
    </div>
  {:else}
    <span id="buy-modal-balance-preview" class="hidden"></span>
  {/if}

  {#if state.setProgress}
    {@const progress = state.setProgress}
    <div class="px-3 py-1.5 rounded-xl border flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs font-bold {progress.completesSet
      ? (isDarkTheme ? 'bg-amber-500/15 border-amber-400/40 text-amber-200' : 'bg-amber-50 border-amber-200 text-amber-900')
      : (isDarkTheme ? 'bg-white/5 border-white/10 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-700')}">
      <span>{progress.isTeam ? 'Your team owns' : 'You own'} {progress.ownedCount}/{progress.totalCount} · {progress.name}</span>
      {#if progress.completesSet}
        <span class="font-black">Completes set · Base rent {formatCurrency(state.rentFormatted)} → {formatCurrency(progress.completedRentFormatted)}</span>
      {:else}
        <span>After buy {progress.afterPurchase}/{progress.totalCount}</span>
      {/if}
    </div>
  {/if}

  <!-- Action Buttons Row -->
  <div class="flex items-center gap-2 pt-0.5">
    <PushButton
      id="btn-confirm-buy"
      title="Buy (Space or Enter)"
      onclick={onConfirmBuy}
      disabled={!state.canAfford}
      variant="green"
      className="flex-1"
      frontClass="text-xs sm:text-sm font-black"
    >
      <span>Buy for {formatCurrency(state.priceFormatted)}</span>
      {#if state.savingsFormatted}
        <span class="text-xs"><s>{state.originalPriceFormatted}</s> · Save {state.savingsFormatted}</span>
      {/if}
    </PushButton>

    <PushButton
      id="btn-pass-buy"
      onclick={onPassBuy}
      variant="slate"
      className="shrink-0"
      frontClass="text-xs sm:text-sm font-black px-4"
    >
      <span>Pass</span>
    </PushButton>
  </div>
</ActionChipShell>
