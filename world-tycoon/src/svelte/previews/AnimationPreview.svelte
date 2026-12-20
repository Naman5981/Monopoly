<script>
  import { fade, fly, scale } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';

  let darkTheme = $state(true);
  let reducedMotion = $state(false);
  let replayTick = $state(0);

  // Per-demo visibility toggles
  let showThreat = $state(true);
  let showEditName = $state(true);
  let showActionChip = $state(true);
  let showJoinFlash = $state(false);
  let auctionPct = $state(100);
  let pawnTurnKey = $state(0);
  let pawnSpinActive = $state(false);

  // Reduced-motion-safe preview transitions
  function safeEnter(node, { y = 0, start = 1, duration = 220 } = {}) {
    if (reducedMotion) {
      return fade(node, { duration: 120 });
    }
    if (y !== 0) {
      return fly(node, { y, duration, easing: cubicOut });
    }
    return scale(node, { start, duration, easing: cubicOut });
  }

  let auctionTimer;
  function startAuctionReplay() {
    clearInterval(auctionTimer);
    auctionPct = 100;
    auctionTimer = setInterval(() => {
      auctionPct = auctionPct <= 0 ? 100 : Math.max(0, auctionPct - 4);
    }, 120);
  }

  function triggerAll() {
    replayTick += 1;
    showThreat = false;
    showEditName = false;
    showActionChip = false;
    showJoinFlash = false;
    pawnSpinActive = false;

    requestAnimationFrame(() => {
      setTimeout(() => {
        showThreat = true;
        showEditName = true;
        showActionChip = true;
        showJoinFlash = true;
        pawnTurnKey += 1;
        pawnSpinActive = true;
        setTimeout(() => { showJoinFlash = false; }, 650);
      }, 90);
    });
    startAuctionReplay();
  }

  function triggerPawn() {
    pawnSpinActive = false;
    requestAnimationFrame(() => {
      pawnTurnKey += 1;
      pawnSpinActive = true;
    });
  }

  function triggerJoin() {
    showJoinFlash = false;
    requestAnimationFrame(() => {
      showJoinFlash = true;
      setTimeout(() => { showJoinFlash = false; }, 700);
    });
  }

  $effect(() => {
    startAuctionReplay();
    return () => clearInterval(auctionTimer);
  });

  const surfaceCls = $derived(darkTheme ? 'bg-slate-900 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900');
  const pageCls = $derived(darkTheme ? 'bg-slate-950 text-white' : 'bg-slate-100 text-slate-900');
  const mutedCls = $derived(darkTheme ? 'text-slate-400' : 'text-slate-600');
</script>

<main class="min-h-screen p-5 sm:p-8 transition-colors duration-200 {pageCls}" class:reduced-sim={reducedMotion}>
  <div class="max-w-6xl mx-auto flex flex-col gap-6">
    <!-- Header -->
    <header class="rounded-2xl border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 {surfaceCls}">
      <div>
        <h1 class="text-xl sm:text-2xl font-black tracking-tight flex items-center gap-2.5">
          <span class="inline-flex w-8 h-8 rounded-xl bg-amber-400 text-slate-950 items-center justify-center text-sm">
            <i class="fa-solid fa-film"></i>
          </span>
          Animation Audit — Live Preview
        </h1>
        <p class="text-xs sm:text-sm mt-1 {mutedCls}">
          Compare current behavior (Before) vs proposed compositor-only fixes (After). No game files modified.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onclick={() => darkTheme = !darkTheme}
          class="px-3.5 py-2 rounded-xl border text-xs font-extrabold cursor-pointer transition-[transform,background-color] duration-150 ease-out enabled:active:scale-[0.96] {darkTheme ? 'bg-slate-800 border-white/15 text-amber-300' : 'bg-slate-100 border-slate-300 text-slate-800'}"
        >
          <i class="fa-solid {darkTheme ? 'fa-moon' : 'fa-sun'} mr-1.5"></i>
          {darkTheme ? 'Dark Theme' : 'Light Theme'}
        </button>

        <button
          type="button"
          onclick={() => reducedMotion = !reducedMotion}
          class="px-3.5 py-2 rounded-xl border text-xs font-extrabold cursor-pointer transition-[transform,background-color] duration-150 ease-out enabled:active:scale-[0.96] {reducedMotion ? 'bg-emerald-500 border-emerald-400 text-slate-950' : (darkTheme ? 'bg-slate-800 border-white/15 text-slate-200' : 'bg-slate-100 border-slate-300 text-slate-800')}"
        >
          <i class="fa-solid fa-universal-access mr-1.5"></i>
          Reduced Motion: {reducedMotion ? 'ON' : 'OFF'}
        </button>

        <button
          type="button"
          onclick={triggerAll}
          class="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer transition-[transform,background-color] duration-150 ease-out enabled:active:scale-[0.96] shadow-md"
        >
          <i class="fa-solid fa-rotate-right mr-1.5"></i>
          Replay All
        </button>
      </div>
    </header>

    <!-- Grid of Comparisons -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <!-- 1. Monopoly Threat Banner -->
      <section class="rounded-2xl border p-5 flex flex-col gap-4 {surfaceCls}">
        <div class="flex items-start justify-between gap-2">
          <div>
            <span class="text-[10px] font-black uppercase tracking-widest text-rose-400">HIGH · Conflict + Paint Loop</span>
            <h2 class="text-base font-black mt-0.5">1. Monopoly Threat Banner</h2>
          </div>
          <button
            type="button"
            onclick={() => { showThreat = false; setTimeout(() => { showThreat = true; }, 120); }}
            class="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-bold cursor-pointer transition-transform duration-150 enabled:active:scale-[0.96]"
          >Replay</button>
        </div>

        <div class="grid grid-cols-1 gap-3">
          <div class="rounded-xl p-3 border border-rose-500/30 bg-rose-950/15 min-h-[78px] flex flex-col justify-center gap-2">
            <span class="text-[10px] font-bold uppercase tracking-wider text-rose-300">Before — dual fly + scale + box-shadow loop</span>
            {#if showThreat}
              <div class="threat-before rounded-xl px-4 py-2.5 bg-slate-950 border-2 border-amber-400 text-white flex items-center gap-3">
                <i class="fa-solid fa-triangle-exclamation text-amber-400"></i>
                <div class="text-xs"><strong class="text-amber-400">MONOPOLY THREAT</strong> · Player needs <strong>Paris</strong></div>
              </div>
            {/if}
          </div>

          <div class="rounded-xl p-3 border border-emerald-500/30 bg-emerald-950/15 min-h-[78px] flex flex-col justify-center gap-2">
            <span class="text-[10px] font-bold uppercase tracking-wider text-emerald-300">After — single smooth fly + opacity glow pulse</span>
            {#if showThreat}
              <div
                class="threat-after relative rounded-xl px-4 py-2.5 bg-slate-950 border-2 border-amber-400 text-white flex items-center gap-3"
                class:no-pulse={reducedMotion}
                transition:safeEnter={{ y: -22, duration: 320 }}
              >
                <i class="fa-solid fa-triangle-exclamation text-amber-400"></i>
                <div class="text-xs"><strong class="text-amber-400">MONOPOLY THREAT</strong> · Player needs <strong>Paris</strong></div>
              </div>
            {/if}
          </div>
        </div>
      </section>

      <!-- 2. Edit Name Modal -->
      <section class="rounded-2xl border p-5 flex flex-col gap-4 {surfaceCls}">
        <div class="flex items-start justify-between gap-2">
          <div>
            <span class="text-[10px] font-black uppercase tracking-widest text-rose-400">HIGH · Dead Tailwind Classes</span>
            <h2 class="text-base font-black mt-0.5">2. Edit Name Modal</h2>
          </div>
          <button
            type="button"
            onclick={() => { showEditName = false; setTimeout(() => { showEditName = true; }, 120); }}
            class="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-bold cursor-pointer transition-transform duration-150 enabled:active:scale-[0.96]"
          >Replay</button>
        </div>

        <div class="grid grid-cols-2 gap-3 min-h-[118px]">
          <div class="rounded-xl p-3 border border-rose-500/30 bg-rose-950/15 flex flex-col gap-2">
            <span class="text-[10px] font-bold uppercase tracking-wider text-rose-300">Before (0ms snap)</span>
            {#if showEditName}
              <div class="rounded-2xl p-3 bg-slate-950 border border-amber-400/50 text-white text-center text-xs font-bold">
                Edit Tycoon Name
                <div class="mt-2 px-2 py-1 rounded-lg bg-slate-800 text-amber-300 font-black">NAMAN</div>
              </div>
            {/if}
          </div>

          <div class="rounded-xl p-3 border border-emerald-500/30 bg-emerald-950/15 flex flex-col gap-2">
            <span class="text-[10px] font-bold uppercase tracking-wider text-emerald-300">After (220ms scale+fade)</span>
            {#if showEditName}
              <div
                class="rounded-2xl p-3 bg-slate-950 border border-amber-400/50 text-white text-center text-xs font-bold"
                transition:safeEnter={{ start: 0.94, duration: 220 }}
              >
                Edit Tycoon Name
                <div class="mt-2 px-2 py-1 rounded-lg bg-slate-800 text-amber-300 font-black">NAMAN</div>
              </div>
            {/if}
          </div>
        </div>
      </section>

      <!-- 3. ActionChipShell -->
      <section class="rounded-2xl border p-5 flex flex-col gap-4 {surfaceCls}">
        <div class="flex items-start justify-between gap-2">
          <div>
            <span class="text-[10px] font-black uppercase tracking-widest text-amber-400">MEDIUM · Upgrade Opportunity</span>
            <h2 class="text-base font-black mt-0.5">3. Action Chip (Buy / Upgrade / Buyout)</h2>
          </div>
          <button
            type="button"
            onclick={() => { showActionChip = false; setTimeout(() => { showActionChip = true; }, 140); }}
            class="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-bold cursor-pointer transition-transform duration-150 enabled:active:scale-[0.96]"
          >Replay</button>
        </div>

        <div class="grid grid-cols-2 gap-3 min-h-[104px]">
          <div class="rounded-xl p-3 border border-rose-500/30 bg-rose-950/15 flex flex-col justify-end gap-2">
            <span class="text-[10px] font-bold uppercase tracking-wider text-rose-300 mb-auto">Before (flex/hidden)</span>
            {#if showActionChip}
              <div class="rounded-2xl px-3 py-2.5 bg-slate-950 border-2 border-emerald-500/80 text-white flex items-center justify-between text-xs font-black">
                <span>Tokyo</span>
                <span class="text-emerald-400">$320K</span>
              </div>
            {/if}
          </div>

          <div class="rounded-xl p-3 border border-emerald-500/30 bg-emerald-950/15 flex flex-col justify-end gap-2">
            <span class="text-[10px] font-bold uppercase tracking-wider text-emerald-300 mb-auto">After (180ms slide-up)</span>
            {#if showActionChip}
              <div
                class="rounded-2xl px-3 py-2.5 bg-slate-950 border-2 border-emerald-500/80 text-white flex items-center justify-between text-xs font-black"
                transition:safeEnter={{ y: 18, duration: 180 }}
              >
                <span>Tokyo</span>
                <span class="text-emerald-400">$320K</span>
              </div>
            {/if}
          </div>
        </div>
      </section>

      <!-- 4. Auction Timer Bar -->
      <section class="rounded-2xl border p-5 flex flex-col gap-4 {surfaceCls}">
        <div class="flex items-start justify-between gap-2">
          <div>
            <span class="text-[10px] font-black uppercase tracking-widest text-amber-400">MEDIUM · Layout vs Compositor</span>
            <h2 class="text-base font-black mt-0.5">4. Auction Countdown Bar</h2>
          </div>
          <span class="text-xs font-mono font-bold {mutedCls}">{auctionPct}%</span>
        </div>

        <div class="flex flex-col gap-3">
          <div>
            <div class="text-[10px] font-bold uppercase tracking-wider text-rose-300 mb-1.5">Before — transition-all + width % (layout paint)</div>
            <div class="h-3 rounded-full bg-slate-800 overflow-hidden">
              <div
                class="h-full rounded-full transition-all duration-100 ease-linear {auctionPct <= 30 ? 'bg-rose-500' : 'bg-amber-400'}"
                style="width: {auctionPct}%;"
              ></div>
            </div>
          </div>

          <div>
            <div class="text-[10px] font-bold uppercase tracking-wider text-emerald-300 mb-1.5">After — transform: scaleX() (GPU compositor)</div>
            <div class="h-3 rounded-full bg-slate-800 overflow-hidden">
              <div
                class="h-full rounded-full origin-left transition-transform duration-100 ease-linear {auctionPct <= 30 ? 'bg-rose-500' : 'bg-amber-400'}"
                style="transform: scaleX({auctionPct / 100});"
              ></div>
            </div>
          </div>
        </div>
      </section>

      <!-- 5. Lobby Join Flash (Dark Mode Bug) -->
      <section class="rounded-2xl border p-5 flex flex-col gap-4 {surfaceCls}">
        <div class="flex items-start justify-between gap-2">
          <div>
            <span class="text-[10px] font-black uppercase tracking-widest text-rose-400">HIGH · Dark Theme Flash Bug</span>
            <h2 class="text-base font-black mt-0.5">5. P2P Lobby Join Ping</h2>
          </div>
          <button
            type="button"
            onclick={triggerJoin}
            class="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-bold cursor-pointer transition-transform duration-150 enabled:active:scale-[0.96]"
          >Ping Join</button>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div class="flex flex-col gap-2">
            <span class="text-[10px] font-bold uppercase tracking-wider text-rose-300">Before (hardcoded white)</span>
            <div class="slot-card rounded-xl border border-white/15 p-3 text-xs font-bold flex items-center gap-2 {darkTheme ? 'bg-slate-800 text-white' : 'bg-slate-50 text-slate-900'}" class:join-before={showJoinFlash}>
              <span class="w-2.5 h-2.5 rounded-full bg-sky-400"></span>
              Guest Joined
            </div>
          </div>

          <div class="flex flex-col gap-2">
            <span class="text-[10px] font-bold uppercase tracking-wider text-emerald-300">After (scale + sky ring)</span>
            <div class="slot-card rounded-xl border border-white/15 p-3 text-xs font-bold flex items-center gap-2 {darkTheme ? 'bg-slate-800 text-white' : 'bg-slate-50 text-slate-900'}" class:join-after={showJoinFlash && !reducedMotion}>
              <span class="w-2.5 h-2.5 rounded-full bg-sky-400"></span>
              Guest Joined
            </div>
          </div>
        </div>
      </section>

      <!-- 6. 3D Pawn Landing Shortest-Angle Yaw -->
      <section class="rounded-2xl border p-5 flex flex-col gap-4 {surfaceCls}">
        <div class="flex items-start justify-between gap-2">
          <div>
            <span class="text-[10px] font-black uppercase tracking-widest text-amber-400">MEDIUM · 3D Flight Bug</span>
            <h2 class="text-base font-black mt-0.5">6. Pawn Touchdown Rotation (170° → -170°)</h2>
          </div>
          <button
            type="button"
            onclick={triggerPawn}
            class="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-bold cursor-pointer transition-transform duration-150 enabled:active:scale-[0.96]"
          >Spin</button>
        </div>

        {#key pawnTurnKey}
          <div class="grid grid-cols-2 gap-3 text-center">
            <div class="rounded-xl p-3 border border-rose-500/30 bg-rose-950/15 flex flex-col items-center gap-2">
              <span class="text-[10px] font-bold uppercase tracking-wider text-rose-300">Before — spins 340° wrong way</span>
              <div class="w-12 h-12 rounded-full bg-slate-800 border-2 border-rose-400 flex items-center justify-center pawn-before" class:pawn-active={pawnSpinActive && !reducedMotion}>
                <i class="fa-solid fa-location-arrow text-rose-300 text-lg"></i>
              </div>
            </div>

            <div class="rounded-xl p-3 border border-emerald-500/30 bg-emerald-950/15 flex flex-col items-center gap-2">
              <span class="text-[10px] font-bold uppercase tracking-wider text-emerald-300">After — shortest 20° arc</span>
              <div class="w-12 h-12 rounded-full bg-slate-800 border-2 border-emerald-400 flex items-center justify-center pawn-after" class:pawn-active={pawnSpinActive && !reducedMotion}>
                <i class="fa-solid fa-location-arrow text-emerald-300 text-lg"></i>
              </div>
            </div>
          </div>
        {/key}
      </section>
    </div>

    <!-- 7. Press Scale Bar -->
    <section class="rounded-2xl border p-5 flex flex-col gap-4 {surfaceCls}">
      <div>
        <span class="text-[10px] font-black uppercase tracking-widest text-amber-400">MEDIUM · Tactile Consistency</span>
        <h2 class="text-base font-black mt-0.5">7. Button Press Feedback (hold click to feel)</h2>
      </div>
      <div class="flex flex-wrap gap-3 items-center">
        <button type="button" class="px-4 py-2 rounded-xl bg-rose-600/80 text-white text-xs font-bold cursor-pointer transition-transform duration-150 active:scale-90">Before: 0.90</button>
        <button type="button" class="px-4 py-2 rounded-xl bg-rose-600/80 text-white text-xs font-bold cursor-pointer transition-transform duration-150 active:scale-95">Before: 0.95</button>
        <button type="button" class="px-4 py-2 rounded-xl bg-rose-600/80 text-white text-xs font-bold cursor-pointer transition-transform duration-150 active:scale-[0.99]">Before: 0.99</button>
        <span class="mx-1 text-slate-500">|</span>
        <button type="button" class="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-black cursor-pointer transition-transform duration-150 ease-out enabled:active:scale-[0.96]">After: 0.96 (150ms)</button>
        <button type="button" disabled class="px-4 py-2 rounded-xl bg-slate-700 text-slate-400 text-xs font-black opacity-60 cursor-not-allowed transition-transform duration-150 ease-out enabled:active:scale-[0.96]">After: Disabled (locked)</button>
      </div>
    </section>
  </div>
</main>

<style>
  /* Simulated before: jarring keyframe + box-shadow paint loop */
  @keyframes threatBeforeJitter {
    0% { opacity: 0; transform: translateY(-38px) scale(0.88); }
    45% { opacity: 1; transform: translateY(6px) scale(1.03); }
    100% { opacity: 1; transform: translateY(0) scale(1); }
  }
  @keyframes shadowPulsePaint {
    0%, 100% { box-shadow: 0 8px 24px rgba(245, 158, 11, 0.35); }
    50% { box-shadow: 0 12px 42px rgba(245, 158, 11, 0.9), 0 0 24px rgba(251, 191, 36, 0.55); }
  }
  .threat-before {
    animation: threatBeforeJitter 520ms cubic-bezier(0.2, 0, 0.2, 1), shadowPulsePaint 1.4s ease-in-out infinite;
  }

  /* After: compositor-only pseudo-element opacity glow */
  .threat-after::after {
    content: '';
    position: absolute;
    inset: -3px;
    border-radius: 14px;
    box-shadow: 0 0 28px rgba(251, 191, 36, 0.65);
    opacity: 0.3;
    pointer-events: none;
    animation: opacityGlow 1.8s ease-in-out infinite alternate;
  }
  .threat-after.no-pulse::after {
    animation: none;
    opacity: 0.35;
  }
  @keyframes opacityGlow {
    from { opacity: 0.22; }
    to { opacity: 0.85; }
  }

  /* Lobby Join Ping */
  @keyframes joinBeforeWhite {
    0% { transform: scale(0.92); background-color: rgba(56, 189, 248, 0.35); }
    50% { transform: scale(1.04); background-color: rgba(255, 255, 255, 1); color: #0f172a; }
    100% { transform: scale(1); }
  }
  @keyframes joinAfterRing {
    0% { transform: scale(0.95); opacity: 0.7; }
    55% { transform: scale(1.03); opacity: 1; }
    100% { transform: scale(1); opacity: 1; }
  }
  .join-before {
    animation: joinBeforeWhite 600ms ease-out;
  }
  .join-after {
    box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.75);
    animation: joinAfterRing 320ms cubic-bezier(0.2, 0, 0, 1);
  }

  /* Pawn landing rotation demos */
  @keyframes pawnSpinLong {
    from { transform: rotate(170deg); }
    to { transform: rotate(-170deg); }
  }
  @keyframes pawnSpinShort {
    from { transform: rotate(170deg); }
    to { transform: rotate(190deg); }
  }
  .pawn-before.pawn-active {
    animation: pawnSpinLong 650ms ease-in-out forwards;
  }
  .pawn-after.pawn-active {
    animation: pawnSpinShort 350ms cubic-bezier(0.2, 0, 0, 1) forwards;
  }

  /* Simulated reduced motion */
  .reduced-sim *, .reduced-sim *::before, .reduced-sim *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
</style>
