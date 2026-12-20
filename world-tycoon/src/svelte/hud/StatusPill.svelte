<script>
  import { animateToastAccordionPush } from '../../ui/anim/common.js';
  import { safeFly } from '../utils/motion.js';
  import { hudStore } from '../stores/hudStore.js';
  import { modalStore, isAnyModalOpen } from '../stores/modalStore.js';
  import PushButton from '../components/PushButton.svelte';

  let state = $state({});
  let modals = $state({});
  hudStore.subscribe(val => { state = val; });
  modalStore.subscribe(val => { modals = val || {}; });

  const hideStatusPillForDock = $derived(
    Boolean(modals.buyCity?.visible || modals.upgradeCity?.visible || modals.buyout?.visible || modals.auction?.visible || modals.sellCities?.visible || modals.monopolyCelebration?.visible)
  );

  function onStatusPill() { window.handleStatusPillClick?.(); }
  function onRoll() { window.handleRollButtonClick?.(); }
  function onBail() { window.handlePayIslandBail?.(); }

  // Turn timer ring math: circumference is 113
  let timerOffset = $derived(
    113 - ((state.turnTimeLeft ?? 15) / (state.turnMax || 15)) * 113
  );

  let formattedText = $derived.by(() => {
    const raw = state.statusPill?.text || 'Welcome to World Tycoon! Roll to start.';
    if (typeof raw !== 'string') return raw;
    let cleaned = raw.replace(/^(?:🎲|⏳|⚡|🤔)\s*/, '');
    if (typeof window !== 'undefined' && window.innerHeight <= 560 && window.innerWidth > window.innerHeight) {
      cleaned = cleaned.replace(/\s*or press Space!?/i, '').replace(/Roll the dice$/i, 'Tap Roll!');
    }
    return cleaned;
  });

  function handleWindowKeydown(e) {
    if (e.target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.target.isContentEditable)) return;
    if (e.code === 'Space' || e.key === ' ' || e.key === 'Spacebar' || e.keyCode === 32) {
      if (isAnyModalOpen()) return;
      if (state.rollButton?.visible && state.rollButton?.enabled) {
        e.preventDefault();
        onRoll();
      }
    }
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<!-- Turn Lock Notification Toast -->
{#if state.toast?.visible}
  <div id="turn-lock-toast" use:animateToastAccordionPush role="status" aria-live="polite" class="turn-lock-toast flex items-center gap-2">
    <i class="fa-solid fa-lock text-amber-400"></i>
    <span>{state.toast.text || 'Wait for your turn!'}</span>
  </div>
{/if}

<!-- Unified Bottom Action Dock (Status Pill permanently anchored at bottom center; Roll station mounts above it) -->
<div id="hud-bottom-status-wrap" data-roll-active={state.rollButton?.visible ? 'true' : 'false'} class="fixed bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 z-40 {state.hudVisible ? 'flex' : 'hidden'} flex-col items-center gap-3 pointer-events-none w-full max-w-xl px-4 transition-[transform,opacity] duration-300">
  <!-- Roll Station: Bail + Centered Hero Roll + 15s Timer Ring (mounts above stationary pill) -->
  {#if state.rollButton?.visible}
    <div id="hud-roll-station" transition:safeFly={{ y: 12, duration: 200 }} class="relative flex items-center justify-center pointer-events-auto">
      <!-- Island Pay Bail Button -->
      {#if state.bailButton?.visible}
        <PushButton
          id="btn-escape-island"
          onclick={onBail}
          variant="orange"
          size="sm"
          className="max-sm:static max-sm:mr-2 sm:absolute sm:right-full sm:mr-3"
          frontClass="whitespace-nowrap"
          disabled={!state.bailButton.canAfford}
          title={state.bailButton.title}
        >
          <i class="fa-solid fa-lock-open text-sm" aria-hidden="true"></i>
          <span id="bottom-bail-label">{state.bailButton.label || 'Pay 150K Bail'}</span>
        </PushButton>
      {/if}

      <!-- Primary Roll Button with Compositor-Only Active Aura -->
      <div class="roll-btn-aura-wrap relative {state.rollButton?.enabled ? 'is-active' : ''}">
        <PushButton
          id="btn-bottom-roll"
          onclick={onRoll}
          variant="green"
          size="lg"
          ariaDisabled={!state.rollButton?.enabled}
          frontClass="relative z-10 uppercase tracking-wider pl-8 pr-7 py-4 text-base sm:text-lg"
          title="Roll Dice [Space]"
        >
          <i class="fa-solid fa-dice text-2xl -ml-0.5" aria-hidden="true"></i>
          <span id="bottom-roll-label">{state.rollButton?.label || 'Roll'}</span>
          <kbd class="text-[11px] leading-none bg-black/30 px-2.5 py-1 rounded-full font-mono font-bold text-white/95 border border-white/25 hidden sm:inline-block tracking-widest">SPACE</kbd>
        </PushButton>
      </div>

      <!-- Circular Turn Timer Ring -->
      <div class="hud-turn-timer-ring absolute left-full ml-4 w-13 h-13 w-[52px] h-[52px] flex items-center justify-center drop-shadow-md">
        <svg class="w-[52px] h-[52px] -rotate-90" viewBox="0 0 44 44">
          <circle class="hud-turn-timer-bg" cx="22" cy="22" r="18" fill="#ffffff" stroke="#e2e8f0" stroke-width="4.5"></circle>
          <circle cx="22" cy="22" r="18" fill="none" stroke="#f59e0b" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="113" stroke-dashoffset={timerOffset}></circle>
        </svg>
        <span id="turn-timer-text" class="hud-turn-timer-text absolute font-rounded font-extrabold text-base text-slate-800 tabular-nums">
          {state.turnTimeLeft !== undefined ? state.turnTimeLeft : 15}
        </span>
      </div>
    </div>
  {/if}

  <!-- Status Pill (permanently stationary at bottom center; hidden when a bottom action dock is open) -->
  <button type="button" id="hud-status-pill" onclick={onStatusPill} aria-label="Open activity log or roll dice" class="hud-status-pill pointer-events-auto cursor-pointer transition-[transform,filter,opacity] duration-150 hover:brightness-105 hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 {hideStatusPillForDock ? 'opacity-0 pointer-events-none' : ''}" title="Click to roll dice or view activity log">
    <div class="hud-status-pill-avatar shrink-0">
      <span id="hud-status-pill-dot" class="w-2.5 h-2.5 rounded-full {state.statusPill?.isThinking ? 'motion-safe:animate-ping' : ''}" style="background-color: {state.statusPill?.dotColor || '#10b981'}"></span>
    </div>
    <div id="hud-status-pill-icon" class="hud-status-pill-icon text-sm flex items-center justify-center shrink-0" aria-hidden="true">
      {#if state.statusPill?.icon === '🎲'}
        <i class="fa-solid fa-dice text-amber-400"></i>
      {:else if state.statusPill?.icon === '⏳'}
        <i class="fa-solid fa-hourglass-half text-amber-400"></i>
      {:else if state.statusPill?.icon === '⚡'}
        <i class="fa-solid fa-bolt text-amber-400"></i>
      {:else if state.statusPill?.icon === '🤔'}
        <i class="fa-solid fa-brain text-amber-400"></i>
      {:else}
        <span>{state.statusPill?.icon || ''}</span>
      {/if}
    </div>
    <div id="hud-status-pill-text" class="hud-status-pill-text truncate text-left">
      {@html formattedText}
    </div>
    <div class="hud-status-pill-badge text-xs text-slate-300 font-extrabold uppercase tracking-wider hidden sm:flex items-center gap-1 border-l border-white/20 pl-2 shrink-0">
      <i class="fa-solid fa-list-ul text-[10px] text-amber-400" aria-hidden="true"></i> LOG
    </div>
  </button>
</div>
