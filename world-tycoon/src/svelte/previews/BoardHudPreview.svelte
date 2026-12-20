<script>
  import { fly } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';

  let mode = $state('day'); // 'day' | 'sunset' | 'night'
  let boardStyle = $state('sakura'); // 'wood' | 'sakura' | 'elegant'
  let teamMode = $state(true);
  let showEventLog = $state(true);
  let showCelebration = $state(true);

  const isNight = $derived(mode === 'night');
  const targetSets = $derived(teamMode ? 4 : 3);
  const modeLabel = $derived(mode === 'night' ? 'Night' : (mode === 'sunset' ? 'Sunset' : 'Morning'));

  const WOOD_SKY = {
    day: 'radial-gradient(ellipse 95% 80% at 50% 34%, #e0f2fe 0%, #bae6fd 42%, #93c5fd 85%)',
    sunset: 'radial-gradient(ellipse 110% 85% at 50% 28%, #fef3c7 0%, #fb923c 55%, #431407 100%)',
    night: 'radial-gradient(ellipse 90% 75% at 50% 40%, #1e3a8a 0%, #0f172a 55%, #020617 100%)'
  };

  const SAKURA_SKY = {
    day: 'radial-gradient(ellipse 95% 80% at 50% 30%, #fff6f8 0%, #f5d8e2 50%, #e8bfd0 100%)',
    sunset: 'radial-gradient(ellipse 110% 85% at 50% 28%, #ffe9d6 0%, #f5a7b8 48%, #6e304e 100%)',
    night: 'radial-gradient(ellipse 90% 75% at 50% 38%, #311b3b 0%, #16122d 52%, #060612 100%)'
  };

  const ELEGANT_SKY = {
    day: 'radial-gradient(ellipse 95% 80% at 50% 34%, #ffffff 0%, #fbfaf8 36%, #efe6d5 72%, #ddd0ba 100%)',
    sunset: 'radial-gradient(ellipse 110% 85% at 50% 28%, #fffbeb 0%, #fef3c7 22%, #fbbf24 46%, #b45309 76%, #2e1829 100%)',
    night: 'radial-gradient(ellipse 90% 75% at 50% 40%, #232059 0%, #111936 48%, #040712 100%)'
  };

  const beforeSky = $derived(
    boardStyle === 'elegant' ? ELEGANT_SKY[mode] : WOOD_SKY[mode]
  );
  const afterSky = $derived(
    boardStyle === 'sakura' ? SAKURA_SKY[mode] : (boardStyle === 'elegant' ? ELEGANT_SKY[mode] : WOOD_SKY[mode])
  );

  const boardMeta = $derived(
    boardStyle === 'sakura'
      ? { plinth: '#5c223e', trim: '#f5b36a', lawn: '#88b671', name: 'Sakura Court', treeAfter: '#ff9fb9', trunkAfter: '#86442a', waterAfter: '#38bdf8' }
      : (boardStyle === 'elegant'
        ? { plinth: '#f5f0e6', trim: '#ffd700', lawn: '#d1fae5', name: 'Elegant Marble', treeAfter: '#047857', trunkAfter: '#ffffff', waterAfter: '#38bdf8' }
        : { plinth: '#6b3e26', trim: '#d4af37', lawn: '#4d7c0f', name: 'Classic Wood', treeAfter: '#16a34a', trunkAfter: '#78350f', waterAfter: '#06b6d4' })
  );

  const cardSurface = $derived(isNight ? 'bg-slate-900 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900');
  const pageBg = $derived(isNight ? 'bg-slate-950 text-white' : 'bg-slate-100 text-slate-900');
  const muted = $derived(isNight ? 'text-slate-400' : 'text-slate-600');
</script>

<main class="min-h-screen p-5 sm:p-8 transition-colors duration-200 {pageBg}">
  <div class="max-w-6xl mx-auto flex flex-col gap-6">
    <!-- Header Controls -->
    <header class="rounded-2xl border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 {cardSurface}">
      <div>
        <h1 class="text-xl sm:text-2xl font-black tracking-tight flex items-center gap-2.5">
          <span class="inline-flex w-8 h-8 rounded-xl bg-rose-400 text-slate-950 items-center justify-center text-sm">
            <i class="fa-solid fa-palette"></i>
          </span>
          Board Style &amp; HUD Audit — Preview
        </h1>
        <p class="text-xs sm:text-sm mt-1 {muted}">
          Compare current behavior (Before) vs proposed Sakura &amp; HUD fixes (After). No game files modified.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <!-- Board Style Switch -->
        <div class="flex rounded-xl border overflow-hidden text-xs font-extrabold {isNight ? 'border-white/15 bg-slate-800' : 'border-slate-300 bg-slate-100'}">
          {#each ['wood', 'sakura', 'elegant'] as s}
            <button
              type="button"
              onclick={() => boardStyle = s}
              class="px-3 py-1.5 cursor-pointer capitalize transition-[background-color,color] duration-150 {boardStyle === s ? 'bg-rose-500 text-white' : (isNight ? 'text-slate-300 hover:bg-slate-700' : 'text-slate-700 hover:bg-slate-200')}"
            >{s}</button>
          {/each}
        </div>

        <!-- Lighting Switch -->
        <div class="flex rounded-xl border overflow-hidden text-xs font-extrabold {isNight ? 'border-white/15 bg-slate-800' : 'border-slate-300 bg-slate-100'}">
          {#each [['day', 'Morning'], ['sunset', 'Sunset'], ['night', 'Night']] as [k, label]}
            <button
              type="button"
              onclick={() => mode = k}
              class="px-3 py-1.5 cursor-pointer transition-[background-color,color] duration-150 {mode === k ? 'bg-amber-400 text-slate-950' : (isNight ? 'text-slate-300 hover:bg-slate-700' : 'text-slate-700 hover:bg-slate-200')}"
            >{label}</button>
          {/each}
        </div>

        <!-- Team Mode Toggle -->
        <button
          type="button"
          onclick={() => teamMode = !teamMode}
          class="px-3 py-1.5 rounded-xl border text-xs font-extrabold cursor-pointer {teamMode ? 'bg-indigo-600 border-indigo-400 text-white' : (isNight ? 'bg-slate-800 border-white/15 text-slate-200' : 'bg-slate-100 border-slate-300 text-slate-800')}"
        >{teamMode ? 'Team Mode (4 Sets)' : 'Solo FFA (3 Sets)'}</button>
      </div>
    </header>

    <!-- 1. Sky & Diorama Material Reset -->
    <section class="rounded-2xl border p-5 flex flex-col gap-4 {cardSurface}">
      <div>
        <span class="text-[10px] font-black uppercase tracking-widest text-rose-400">HIGH · Missing sakura:* Presets &amp; Stale Materials</span>
        <h2 class="text-base font-black mt-0.5">1. {boardMeta.name} — {modeLabel} Atmosphere &amp; Tree/Fountain Reset</h2>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <!-- Before -->
        <div class="rounded-2xl overflow-hidden border-2 border-rose-500/40">
          <div class="px-3 py-1.5 bg-rose-950/90 text-rose-200 text-[11px] font-black uppercase tracking-wider">
            Before — {boardStyle === 'sakura' ? 'Falls back to Wood sky + stuck marble trees!' : `${boardMeta.name} (${modeLabel})`}
          </div>
          <div class="h-44 flex items-center justify-center relative p-4" style="background: {beforeSky};">
            <div class="w-56 h-28 rounded-2xl border-4 flex flex-col items-center justify-center gap-2 shadow-2xl" style="background: {boardMeta.plinth}; border-color: {boardMeta.trim};">
              <div class="flex items-end gap-4">
                <!-- Stuck white marble trunk if sakura after elegant -->
                <div class="flex flex-col items-center">
                  <div class="w-7 h-7 rounded-full" style="background: {boardStyle === 'sakura' ? '#047857' : boardMeta.treeAfter};"></div>
                  <div class="w-2.5 h-5" style="background: {boardStyle === 'sakura' ? '#ffffff' : boardMeta.trunkAfter};"></div>
                </div>
                <!-- Fountain -->
                <div class="w-10 h-10 rounded-full border-2 border-white/80" style="background: {boardStyle === 'sakura' ? '#38bdf8' : boardMeta.waterAfter};"></div>
              </div>
              <span class="text-[10px] font-black px-2 py-0.5 rounded bg-black/50 text-white">
                {boardStyle === 'sakura' ? 'Wood sky + leaked Elegant mats' : 'Re-allocates materials every switch'}
              </span>
            </div>
          </div>
        </div>

        <!-- After -->
        <div class="rounded-2xl overflow-hidden border-2 border-emerald-500/40">
          <div class="px-3 py-1.5 bg-emerald-950/90 text-emerald-200 text-[11px] font-black uppercase tracking-wider">
            After — Authentic {boardMeta.name} sky + cached material reset
          </div>
          <div class="h-44 flex items-center justify-center relative p-4" style="background: {afterSky};">
            <div class="w-56 h-28 rounded-2xl border-4 flex flex-col items-center justify-center gap-2 shadow-2xl" style="background: {boardMeta.plinth}; border-color: {boardMeta.trim};">
              <div class="flex items-end gap-4">
                <div class="flex flex-col items-center">
                  <div class="w-7 h-7 rounded-full" style="background: {boardMeta.treeAfter};"></div>
                  <div class="w-2.5 h-5" style="background: {boardMeta.trunkAfter};"></div>
                </div>
                <div class="w-10 h-10 rounded-full border-2 border-amber-200" style="background: {boardMeta.waterAfter};"></div>
              </div>
              <span class="text-[10px] font-black px-2 py-0.5 rounded bg-black/50 text-white">
                {boardStyle === 'sakura' ? 'Sakura lantern sky + blossom trees' : 'Cached GPU materials (zero leak)'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 2. TopBar & Mobile Popover -->
    <section class="rounded-2xl border p-5 flex flex-col gap-4 {cardSurface}">
      <div>
        <span class="text-[10px] font-black uppercase tracking-widest text-amber-400">MEDIUM · Hardcoded /3 Sets + Light-Only Popover</span>
        <h2 class="text-base font-black mt-0.5">2. TopBar Match Capsule &amp; Mobile Utility Popover</h2>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <!-- Before -->
        <div class="rounded-xl p-4 border border-rose-500/30 bg-rose-950/15 flex flex-col gap-3">
          <span class="text-[10px] font-bold uppercase tracking-wider text-rose-300">Before — hardcoded 0/3 + white popover in Night</span>
          <div class="flex flex-wrap items-center gap-2">
            <div class="px-3 py-1.5 rounded-full bg-white text-slate-900 border border-slate-200 text-xs font-black flex items-center gap-2 shadow">
              <i class="fa-solid fa-crown text-amber-500"></i>
              <span>0/3 Sets</span>
              <span class="text-[10px] font-bold text-rose-500">(wrong in Team Mode!)</span>
            </div>
          </div>
          <div class="w-52 rounded-2xl bg-white/95 border border-slate-200 p-2.5 text-slate-800 text-xs font-bold shadow-lg">
            <div class="flex justify-between py-1"><span>Atmosphere</span><span class="text-slate-600">{modeLabel}</span></div>
            <div class="flex justify-between py-1"><span>Sound</span><span class="text-slate-600">ON</span></div>
            <div class="text-[10px] text-rose-600 mt-1">Uses backdrop-blur-md + always white</div>
          </div>
        </div>

        <!-- After -->
        <div class="rounded-xl p-4 border border-emerald-500/30 bg-emerald-950/15 flex flex-col gap-3">
          <span class="text-[10px] font-bold uppercase tracking-wider text-emerald-300">After — dynamic 0/{targetSets} + theme-aware solid popover</span>
          <div class="flex flex-wrap items-center gap-2">
            <div class="px-3 py-1.5 rounded-full border text-xs font-black flex items-center gap-2 shadow {isNight ? 'bg-slate-900 text-amber-200 border-white/15' : 'bg-white text-amber-900 border-slate-200'}">
              <i class="fa-solid fa-crown text-amber-400"></i>
              <span>0/{targetSets} Sets</span>
            </div>
          </div>
          <div class="w-52 rounded-2xl border p-2.5 text-xs font-bold shadow-lg {isNight ? 'bg-slate-950 border-white/15 text-slate-100' : 'bg-white border-slate-200 text-slate-900'}">
            <div class="flex justify-between py-1"><span>Atmosphere</span><span class={muted}>{modeLabel}</span></div>
            <div class="flex justify-between py-1"><span>Sound</span><span class={muted}>ON</span></div>
            <div class="text-[10px] text-emerald-400 mt-1">Solid surface · respects {modeLabel} theme</div>
          </div>
        </div>
      </div>
    </section>

    <!-- 3. Bottom Dock Overlap & Event Log -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
      <!-- StatusPill vs Monopoly Celebration -->
      <section class="rounded-2xl border p-5 flex flex-col gap-4 {cardSurface}">
        <div class="flex items-start justify-between gap-2">
          <div>
            <span class="text-[10px] font-black uppercase tracking-widest text-amber-400">MEDIUM · Dock Overlap</span>
            <h2 class="text-base font-black mt-0.5">3. StatusPill vs Monopoly Celebration</h2>
          </div>
          <button
            type="button"
            onclick={() => showCelebration = !showCelebration}
            class="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-bold cursor-pointer enabled:active:scale-[0.96]"
          >{showCelebration ? 'Hide Dock' : 'Show Dock'}</button>
        </div>

        <div class="grid grid-cols-1 gap-3">
          <div class="rounded-xl p-3 border border-rose-500/30 bg-rose-950/15 h-24 relative flex items-end justify-center overflow-hidden">
            <span class="absolute top-2 left-3 text-[10px] font-bold uppercase text-rose-300">Before — pill peeks behind</span>
            <div class="px-4 py-1.5 rounded-full bg-slate-900 text-white text-[11px] font-bold border border-white/20 mb-2">Rolling dice...</div>
            {#if showCelebration}
              <div class="absolute bottom-2 px-4 py-2 rounded-xl bg-amber-500/90 text-slate-950 text-xs font-black border-2 border-white shadow-xl">
                MONOPOLY COMPLETE!
              </div>
            {/if}
          </div>

          <div class="rounded-xl p-3 border border-emerald-500/30 bg-emerald-950/15 h-24 relative flex items-end justify-center overflow-hidden">
            <span class="absolute top-2 left-3 text-[10px] font-bold uppercase text-emerald-300">After — pill hides cleanly</span>
            {#if !showCelebration}
              <div class="px-4 py-1.5 rounded-full bg-slate-900 text-white text-[11px] font-bold border border-white/20 mb-2">Rolling dice...</div>
            {:else}
              <div class="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-black border-2 border-white shadow-xl" transition:fly={{ y: 14, duration: 180, easing: cubicOut }}>
                MONOPOLY COMPLETE!
              </div>
            {/if}
          </div>
        </div>
      </section>

      <!-- Event Log Drawer -->
      <section class="rounded-2xl border p-5 flex flex-col gap-4 {cardSurface}">
        <div class="flex items-start justify-between gap-2">
          <div>
            <span class="text-[10px] font-black uppercase tracking-widest text-rose-400">HIGH · Blur + Press Scale + Contrast</span>
            <h2 class="text-base font-black mt-0.5">4. Event Log Drawer</h2>
          </div>
          <button
            type="button"
            onclick={() => showEventLog = !showEventLog}
            class="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-bold cursor-pointer enabled:active:scale-[0.96]"
          >{showEventLog ? 'Close' : 'Open'}</button>
        </div>

        <div class="grid grid-cols-1 gap-3">
          {#if showEventLog}
            <div
              class="rounded-2xl border p-3 shadow-lg {isNight ? 'bg-slate-950 border-white/15 text-slate-100' : 'bg-white border-slate-200 text-slate-900'}"
              transition:fly={{ y: 12, duration: 180, easing: cubicOut }}
            >
              <div class="flex items-center justify-between border-b pb-2 mb-2 {isNight ? 'border-white/10' : 'border-slate-200'}">
                <span class="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5">
                  <i class="fa-solid fa-list-ul {isNight ? 'text-indigo-400' : 'text-indigo-600'}"></i> Live Event Log
                </span>
                <button
                  type="button"
                  onclick={() => showEventLog = false}
                  aria-label="Close Event Log"
                  class="text-xs px-1.5 py-0.5 rounded cursor-pointer {isNight ? 'text-slate-300 hover:text-white' : 'text-slate-600 hover:text-slate-950'}"
                ><i class="fa-solid fa-xmark"></i></button>
              </div>
              <div class="text-xs space-y-1">
                <div class="border-l-2 border-indigo-400 pl-2">Solid surface (zero backdrop-blur)</div>
                <div class="border-l-2 border-emerald-400 pl-2">Crisp ✕ contrast in both Morning &amp; Night</div>
              </div>
            </div>
          {/if}
        </div>
      </section>
    </div>
  </div>
</main>
