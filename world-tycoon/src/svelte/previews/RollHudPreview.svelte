<script>
  import { fly } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';

  let myTurn = $state(true);
  let reducedMotion = $state(false);

  function safePop(node) {
    if (reducedMotion) return { duration: 100, css: t => `opacity: ${t}` };
    return fly(node, { y: 12, duration: 200, easing: cubicOut });
  }
</script>

<main class="min-h-screen bg-slate-950 text-white p-6 sm:p-10 flex flex-col gap-6 items-center">
  <div class="w-full max-w-5xl flex flex-col gap-6">
    <!-- Header -->
    <header class="rounded-2xl border border-white/10 bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 class="text-xl sm:text-2xl font-black tracking-tight flex items-center gap-2.5">
          <span class="inline-flex w-8 h-8 rounded-xl bg-emerald-500 text-slate-950 items-center justify-center text-sm">
            <i class="fa-solid fa-dice"></i>
          </span>
          Stationary Event Pill &amp; Hero Roll Button — Preview
        </h1>
        <p class="text-xs sm:text-sm text-slate-400 mt-1">
          Toggle turn state to compare vertical jump (Before) vs pinned pill + larger glowing Roll button (After). Zero game files modified.
        </p>
      </div>

      <div class="flex items-center gap-2.5">
        <button
          type="button"
          onclick={() => reducedMotion = !reducedMotion}
          class="px-3.5 py-2 rounded-xl border text-xs font-extrabold cursor-pointer enabled:active:scale-[0.96] transition-[transform,background-color] duration-150 {reducedMotion ? 'bg-emerald-500 border-emerald-400 text-slate-950' : 'bg-slate-800 border-white/15 text-slate-200'}"
        >
          Reduced Motion: {reducedMotion ? 'ON' : 'OFF'}
        </button>

        <button
          type="button"
          onclick={() => myTurn = !myTurn}
          class="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer enabled:active:scale-[0.96] transition-[transform,background-color] duration-150 shadow-md"
        >
          <i class="fa-solid {myTurn ? 'fa-hourglass-half' : 'fa-dice'} mr-1.5"></i>
          {myTurn ? 'Switch to Opponent Turn' : 'Switch to My Turn (Roll)'}
        </button>
      </div>
    </header>

    <!-- Side-by-Side Stages -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <!-- BEFORE -->
      <section class="rounded-2xl border-2 border-rose-500/40 bg-slate-900/70 overflow-hidden flex flex-col">
        <div class="px-4 py-2 bg-rose-950/80 text-rose-200 text-xs font-black uppercase tracking-wider flex justify-between">
          <span>Before — Pill Jumps Up When Roll Shows</span>
          <span class="opacity-75">{myTurn ? 'MY TURN' : 'WAITING'}</span>
        </div>

        <div class="relative bg-gradient-to-b from-slate-800/40 to-slate-950 flex flex-col items-center justify-end p-5" style="height: 288px;">
          <div class="flex flex-col items-center gap-2.5">
            <!-- Status pill ON TOP -> jumps upward when roll appears -->
            <div class="px-4 py-2 rounded-full bg-slate-900 border border-white/15 text-xs font-bold text-slate-100 flex items-center gap-2 shadow-lg">
              <span class="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
              <i class="fa-solid fa-dice text-amber-400"></i>
              <span>{myTurn ? 'Your turn! Roll the dice' : 'Waiting for Alex...'}</span>
            </div>

            {#if myTurn}
              <div class="flex items-center gap-3">
                <button
                  type="button"
                  onclick={() => myTurn = false}
                  class="px-5 py-2.5 rounded-full text-white font-black text-sm uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                  style="background: linear-gradient(180deg, #10b981 0%, #059669 100%); border-bottom: 4px solid #064e3b;"
                >
                  <i class="fa-solid fa-dice text-lg"></i>
                  <span>Roll</span>
                  <kbd class="text-[11px] bg-black/25 px-2 py-0.5 rounded-full font-mono">SPACE</kbd>
                </button>
                <div class="w-11 h-11 rounded-full bg-white text-slate-900 border-4 border-amber-400 font-black text-sm flex items-center justify-center shrink-0">15</div>
              </div>
            {/if}
          </div>
        </div>
      </section>

      <!-- AFTER -->
      <section class="rounded-2xl border-2 border-emerald-500/40 bg-slate-900/70 overflow-hidden flex flex-col">
        <div class="px-4 py-2 bg-emerald-950/80 text-emerald-200 text-xs font-black uppercase tracking-wider flex justify-between">
          <span>After — Pinned Pill + Bigger Glowing Roll</span>
          <span class="opacity-75">{myTurn ? 'MY TURN' : 'WAITING'}</span>
        </div>

        <div class="relative bg-gradient-to-b from-slate-800/40 to-slate-950 flex flex-col items-center justify-end p-5" style="height: 288px;">
          <div class="flex flex-col items-center gap-3">
            <!-- Roll station ABOVE stationary status pill -->
            {#if myTurn}
              <div class="relative flex items-center justify-center gap-4" transition:safePop>
                <div class="roll-aura-wrap relative" class:no-pulse={reducedMotion}>
                  <button
                    type="button"
                    onclick={() => myTurn = false}
                    class="roll-hero-btn relative z-10 rounded-full text-white font-black text-lg sm:text-xl uppercase tracking-wider flex items-center gap-3 cursor-pointer enabled:active:scale-[0.96] transition-transform duration-150 ease-out focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                    style="padding: 16px 30px 16px 32px;"
                  >
                    <i class="fa-solid fa-dice text-2xl -ml-0.5 drop-shadow-xs" aria-hidden="true"></i>
                    <span>Roll</span>
                    <kbd class="text-[11px] leading-none bg-black/30 px-2.5 py-1 rounded-full font-mono font-bold border border-white/25 tracking-widest">SPACE</kbd>
                  </button>
                </div>

                <!-- Circular Timer Ring docked neatly to right -->
                <div class="rounded-full bg-white text-slate-900 border-[4.5px] border-amber-400 font-black text-base flex items-center justify-center shadow-lg tabular-nums shrink-0" style="width: 52px; height: 52px;">
                  15
                </div>
              </div>
            {/if}

            <!-- Status Pill permanently anchored at bottom center -->
            <div class="px-4 py-2 rounded-full bg-slate-900 border border-white/15 text-xs font-bold text-slate-100 flex items-center gap-2 shadow-lg">
              <span class="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
              <i class="fa-solid fa-dice text-amber-400"></i>
              <span>{myTurn ? 'Your turn! Roll the dice' : 'Waiting for Alex...'}</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>
</main>

<style>
  /* AA-contrast emerald tactile 3D button matching game's .wt-push-btn language */
  .roll-hero-btn {
    background: linear-gradient(180deg, #059669 0%, #047857 100%);
    border-bottom: 5px solid #064e3b;
    box-shadow:
      inset 0 1.5px 0 rgba(167, 243, 208, 0.55),
      0 10px 24px rgba(4, 120, 87, 0.45);
    text-shadow: 0 1px 2px rgba(2, 44, 34, 0.65);
  }

  /* Compositor-only dual-layer aura: soft halo (::before) + expanding ring (::after) */
  .roll-aura-wrap::before {
    content: '';
    position: absolute;
    inset: -12px;
    border-radius: 9999px;
    background: radial-gradient(
      ellipse at center,
      rgba(52, 211, 153, 0.62) 0%,
      rgba(16, 185, 129, 0.30) 48%,
      rgba(250, 204, 21, 0.16) 68%,
      transparent 80%
    );
    opacity: 0.5;
    pointer-events: none;
    animation: rollAuraGlow 1.7s ease-in-out infinite alternate;
  }

  .roll-aura-wrap::after {
    content: '';
    position: absolute;
    inset: -4px;
    border-radius: 9999px;
    border: 2px solid rgba(110, 231, 183, 0.72);
    opacity: 0;
    pointer-events: none;
    animation: rollAuraRing 1.7s cubic-bezier(0.16, 1, 0.3, 1) infinite;
  }

  .roll-aura-wrap.no-pulse::before {
    animation: none;
    opacity: 0.55;
  }
  .roll-aura-wrap.no-pulse::after {
    animation: none;
    opacity: 0.35;
  }

  @keyframes rollAuraGlow {
    from {
      opacity: 0.38;
      transform: scale(0.96);
    }
    to {
      opacity: 0.92;
      transform: scale(1.06);
    }
  }

  @keyframes rollAuraRing {
    0% {
      opacity: 0.7;
      transform: scale(0.99);
    }
    100% {
      opacity: 0;
      transform: scale(1.16, 1.28);
    }
  }
</style>
