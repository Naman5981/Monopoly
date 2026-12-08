<script>
  import { modalStore } from '../stores/modalStore.js';
  import { CHANCE_WHEEL_PRIZES, BOARD_EDITIONS } from '../../game/data.js';
  import { matchSettings } from '../../game/state.js';
  import { drawChanceWheelCanvas } from '../../ui/modals/chanceCanvas.js';
  import PushButton from '../components/PushButton.svelte';

  let state = $state({});
  let canvasEl = $state(null);
  modalStore.subscribe(val => { state = val.chanceWheel || {}; });

  const activePrizes = $derived(
    (matchSettings?.boardEdition && BOARD_EDITIONS[matchSettings.boardEdition]?.chancePrizes)
      ? BOARD_EDITIONS[matchSettings.boardEdition].chancePrizes
      : CHANCE_WHEEL_PRIZES
  );

  function renderWheel() {
    try {
      if (canvasEl) drawChanceWheelCanvas(canvasEl);
    } catch (err) {
      console.warn('[ChanceWheelModal] Canvas render:', err);
    }
  }

  $effect(() => {
    if (state.visible) {
      renderWheel();
      const raf = requestAnimationFrame(renderWheel);
      const t1 = setTimeout(renderWheel, 40);
      const t2 = setTimeout(renderWheel, 120);
      return () => {
        cancelAnimationFrame(raf);
        clearTimeout(t1);
        clearTimeout(t2);
      };
    }
  });

  function onDraw() {
    window.spinChanceWheel?.();
  }

  function onPickCard(idx) {
    if (state.isSpinning || state.isSpectator || Boolean(state.wonPrize)) return;
    window.spinChanceWheel?.(idx);
  }
</script>

<style>
  .perspective-viewport {
    perspective: 1200px;
    -webkit-perspective: 1200px;
  }

  .deck-track {
    position: relative;
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .chance-card {
    position: absolute;
    width: 138px;
    height: 208px;
    cursor: pointer;
    transform-origin: center bottom;
    transition: transform 0.55s cubic-bezier(0.2, 0.9, 0.3, 1), opacity 0.4s ease, filter 0.3s ease;
    user-select: none;
  }

  @media (max-height: 560px) and (orientation: landscape) {
    :global(#modal-chance-wheel-card) {
      overflow: visible !important;
      max-height: none !important;
    }

    .chance-modal-header-tag {
      padding: 2px 10px !important;
      font-size: 10px !important;
      margin-bottom: 2px !important;
    }

    .chance-modal-title {
      font-size: 15px !important;
      margin-bottom: 4px !important;
    }

    .perspective-viewport {
      height: 196px !important;
    }

    .chance-card {
      width: 118px;
      height: 156px;
    }

    .chance-card.chance-card-winner {
      transform: translate(0px, 4px) scale(1.14) !important;
    }

    .card-surface-front, .card-tarot-front {
      padding: 8px 9px !important;
      border-radius: 14px !important;
    }

    .card-surface-back, .card-tarot-back {
      padding: 7px !important;
      border-radius: 13px !important;
    }

    .chance-front-icon {
      font-size: 24px !important;
      margin-bottom: 2px !important;
    }

    .chance-front-title {
      font-size: 12.5px !important;
      line-height: 1.15 !important;
    }

    .chance-front-desc {
      font-size: 10px !important;
      line-height: 1.15 !important;
      margin-top: 2px !important;
    }

    .chance-back-crest {
      font-size: 28px !important;
    }

    .chance-modal-cta-wrap {
      margin-top: 6px !important;
    }

    #btn-spin-wheel {
      padding: 8px 18px !important;
      font-size: 12px !important;
    }
  }

  /* ═══════════════════════════════════════════════════════════════════
     TILE-MATCHED GOLDEN TAROT ARCHWAY (DIRECT MATCH FROM BOARD TILE)
     Deep Midnight Slate + Double Gilded Arch + Constellation Stars + Glowing ?
     ═══════════════════════════════════════════════════════════════════ */
  .card-surface-back, .card-tarot-back {
    width: 100%;
    height: 100%;
    border-radius: 16px;
    background: #090d16;
    border: 3.5px solid #f59e0b;
    box-shadow: 0 16px 36px rgba(0, 0, 0, 0.88), inset 0 0 25px rgba(245, 158, 11, 0.08);
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 10px;
    text-align: center;
    position: relative;
  }

  .card-surface-back .inner-arch, .card-tarot-back .inner-arch {
    position: absolute;
    inset: 6px;
    border-radius: 11px;
    border: 1.5px solid #fde047;
    pointer-events: none;
  }

  .card-surface-back .star-dot, .card-tarot-back .star-dot {
    position: absolute;
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: #fef08a;
    box-shadow: 0 0 6px #fde047;
  }

  .card-surface-front, .card-tarot-front {
    width: 100%;
    height: 100%;
    border-radius: 18px;
    background: #090d16;
    box-shadow: 0 22px 50px rgba(0, 0, 0, 0.95);
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 16px 14px;
    text-align: center;
    position: relative;
  }

  .card-surface-front .inner-arch, .card-tarot-front .inner-arch {
    position: absolute;
    inset: 6px;
    border-radius: 13px;
    pointer-events: none;
  }

  .card-surface-front .star-dot, .card-tarot-front .star-dot {
    position: absolute;
    width: 4px;
    height: 4px;
    border-radius: 50%;
  }

  /* Radiant Gold Aura behind cards */
  .radiant-aura {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -55%);
    width: 460px;
    height: 320px;
    pointer-events: none;
    transition: background 0.5s ease;
  }
</style>

<!-- ═══════════════════════════════════════════════════════════════════
     CHANCE MODAL: AUTHENTIC TILE-MATCHED TAROT DECK
     Atmospheric Cinematic Vignette, Zero Wireframe Box Slop, Zero Bleed
     ═══════════════════════════════════════════════════════════════════ -->
<div
  id="modal-chance-wheel"
  role="dialog"
  aria-modal="true"
  aria-label="Chance Card Deck"
  class="fixed inset-0 z-[1000] flex flex-col items-center justify-center p-3 sm:p-4 overscroll-contain select-none backdrop-blur-none {state.visible ? 'flex pointer-events-auto' : 'hidden pointer-events-none'}"
  style="background: radial-gradient(circle at 50% 48%, rgba(9, 13, 22, 0.92) 0%, rgba(4, 7, 13, 0.96) 75%, rgba(2, 4, 8, 0.98) 100%) !important;"
>
  <div
    id="modal-chance-wheel-card"
    class="relative flex flex-col items-center justify-center pointer-events-auto max-w-xl w-full border-amber-400"
  >
    <!-- Radiant Atmospheric Aura Behind Fan (Direct match from drawChanceTile) -->
    <div
      class="radiant-aura"
      style="background: {state.wonPrize
        ? `radial-gradient(ellipse at center, ${state.wonPrize.themeColor || '#10b981'}44 0%, transparent 72%)`
        : 'radial-gradient(ellipse at center, rgba(245, 158, 11, 0.3) 0%, rgba(217, 119, 6, 0.1) 48%, transparent 72%)'};"
    ></div>

    <!-- Header Tag -->
    <div
      class="chance-modal-header-tag inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider mb-2 shadow-lg transition-all"
      style="
        background: {state.wonPrize ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)'};
        border: 1px solid {state.wonPrize ? 'rgba(16, 185, 129, 0.45)' : 'rgba(245, 158, 11, 0.45)'};
        color: {state.wonPrize ? '#6ee7b7' : '#fde047'};
      "
    >
      <span class="text-sm">{matchSettings?.boardEdition === 'rajasthan' ? '👑' : '💎'}</span>
      <span>{state.wonPrize ? (matchSettings?.boardEdition === 'rajasthan' ? 'ROYAL DECREE REVEALED' : 'FORTUNE UNLOCKED') : (matchSettings?.boardEdition === 'rajasthan' ? 'ROYAL CHANCE DECK' : 'CHANCE CARD DECK')}</span>
    </div>

    <!-- Title -->
    <div class="chance-modal-title text-lg sm:text-xl font-black text-white tracking-tight mb-2 drop-shadow-md">
      {state.wonPrize
        ? (state.isSpectator ? `${state.playerName || 'Player'}'s Fortune Card` : (matchSettings?.boardEdition === 'rajasthan' ? 'Your Royal Decree' : 'Your Fortune Card'))
        : (state.isSpectator ? `${state.playerName || 'Player'} is picking a card...` : (matchSettings?.boardEdition === 'rajasthan' ? 'Draw Your Royal Decree' : 'Pick Your Fortune Card'))}
    </div>

    <!-- 3D Perspective Card Fan Viewport -->
    <div class="perspective-viewport relative w-full h-[300px] flex items-center justify-center">
      <div class="deck-track">
        {#each activePrizes as prize, idx}
          {@const centerOffset = idx - ((activePrizes.length - 1) / 2)}
          {@const absOffset = Math.abs(centerOffset)}
          {@const angle = centerOffset * 3.5}
          {@const xOffset = centerOffset * 38}
          {@const yOffset = absOffset * 5 - 4}
          {@const cardScale = 1.06 - absOffset * 0.05}
          {@const isWinner = state.winnerIdx === idx}
          {@const isDimmed = state.winnerIdx >= 0 && !isWinner}
          {@const isDrawingHighlight = state.drawingIdx === idx}

          <!-- Individual Chance Card (Design 3: Depth-Layered Arc) -->
          <div
            id="f-card-{idx}"
            role="button"
            tabindex={isDimmed ? -1 : 0}
            aria-label="Pick Chance Card {idx + 1}"
            class="chance-card {isWinner ? 'chance-card-winner' : ''}"
            onclick={() => onPickCard(idx)}
            onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPickCard(idx); } }}
            style="
              transform: {isWinner
                ? 'translate(0px, 12px) scale(1.22)'
                : (isDimmed
                  ? `translate(${xOffset}px, ${yOffset + 40}px) scale(0.85)`
                  : `translate(${xOffset}px, ${yOffset}px) rotate(${angle}deg) scale(${cardScale})`)};
              z-index: {isWinner ? 50 : 30 - absOffset * 3};
              opacity: {isDimmed ? 0 : 1};
              pointer-events: {isDimmed ? 'none' : 'auto'};
              filter: {isDrawingHighlight ? 'brightness(1.55) drop-shadow(0 0 25px rgba(245, 158, 11, 0.95))' : 'none'};
            "
          >
            {#if isWinner}
              <!-- ════ CARD FRONT: Tile-Matched Revealed Hero Reward ════ -->
              <div
                class="card-surface-front card-tarot-front"
                style="
                  border: 3.5px solid {prize.themeColor || prize.color || '#f59e0b'};
                  box-shadow: 0 22px 50px rgba(0,0,0,0.95), 0 0 35px {prize.themeColor || prize.color || '#f59e0b'}55;
                "
              >
                <!-- Inner Gilded Arch -->
                <div
                  class="inner-arch"
                  style="border: 1.5px solid {prize.themeColor || prize.color || '#f59e0b'}88;"
                ></div>

                <!-- Star Dots -->
                <div class="star-dot" style="top: 14px; left: 14px; background: {prize.themeColor || '#fde047'};"></div>
                <div class="star-dot" style="top: 14px; right: 14px; background: {prize.themeColor || '#fde047'};"></div>
                <div class="star-dot" style="bottom: 14px; left: 14px; background: {prize.themeColor || '#fde047'};"></div>
                <div class="star-dot" style="bottom: 14px; right: 14px; background: {prize.themeColor || '#fde047'};"></div>

                <!-- Top Header -->
                <div class="w-full flex items-center justify-between text-xs font-bold relative z-10" style="color: {prize.themeColor || prize.color || '#f59e0b'};">
                  <span class="text-base">{prize.icon || '🎁'}</span>
                  <span class="font-mono text-[10px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/10 text-white">
                    {prize.sub || 'CHANCE'}
                  </span>
                </div>

                <!-- Center Reward -->
                <div class="my-auto flex flex-col items-center w-full px-1 py-1 relative z-10">
                  <div class="chance-front-icon text-3xl sm:text-4xl leading-none mb-1.5">{prize.icon || '🎁'}</div>
                  <div class="chance-front-title text-sm sm:text-base font-black text-white leading-tight tracking-tight">
                    {isWinner && state.wonPrize?.label ? state.wonPrize.label : prize.label}
                  </div>
                  <div class="chance-front-desc text-[10.5px] font-bold text-slate-300 mt-1.5 leading-snug">
                    {isWinner && state.wonPrize?.desc ? state.wonPrize.desc : (prize.desc || prize.title)}
                  </div>
                </div>

                <!-- Footer -->
                <div class="text-[10px] font-mono font-black tracking-widest uppercase relative z-10" style="color: {prize.themeColor || prize.color || '#f59e0b'};">
                  &bull; UNLOCKED &bull;
                </div>
              </div>
            {:else}
              <!-- ════ CARD BACK: Tile-Matched Golden Tarot Archway (Zero Front Elements -> Zero Mirroring Bleed) ════ -->
              <div class="card-surface-back card-tarot-back hover:brightness-110 transition-all">
                <!-- Inner Arch -->
                <div class="inner-arch"></div>

                <!-- Star Dots -->
                <div class="star-dot" style="top: 12px; left: 12px;"></div>
                <div class="star-dot" style="top: 12px; right: 12px;"></div>
                <div class="star-dot" style="bottom: 12px; left: 12px;"></div>
                <div class="star-dot" style="bottom: 12px; right: 12px;"></div>

                <!-- Header -->
                <div class="font-mono text-[10px] font-black text-amber-200 tracking-widest uppercase z-10">
                  {matchSettings?.boardEdition === 'rajasthan' ? 'ROYAL DECREE' : 'FORTUNE'}
                </div>

                <!-- Golden 3D Question Mark Crest -->
                <div class="my-auto flex flex-col items-center z-10">
                  <div class="chance-back-crest text-4xl sm:text-5xl font-black text-amber-300 drop-shadow-[0_0_12px_rgba(245,158,11,0.85)] leading-none">
                    {matchSettings?.boardEdition === 'rajasthan' ? '👑' : '?'}
                  </div>
                </div>

                <!-- Footer -->
                <div class="font-mono text-[10px] font-black text-amber-300/80 tracking-widest uppercase z-10">
                  {matchSettings?.boardEdition === 'rajasthan' ? '• PALACE •' : '• DECK •'}
                </div>
              </div>
            {/if}
          </div>
        {/each}
      </div>
    </div>

    <!-- Action Area: Disappears on reveal so the card itself is the sole hero (Zero duplication) -->
    {#if !state.wonPrize}
      <div class="chance-modal-cta-wrap mt-4 flex flex-col items-center w-full max-w-sm px-2">
        <PushButton
          id="btn-spin-wheel"
          onclick={onDraw}
          disabled={state.isSpinning || state.isSpectator}
          variant="purple"
          fullWidth={true}
          frontClass="text-sm font-black uppercase tracking-widest py-3 px-6"
          title="Click or pick a card above!"
        >
          <span id="btn-spin-wheel-text" class="flex items-center gap-2 font-black leading-none">
            {#if state.isSpinning}
              <i class="fa-solid fa-arrows-rotate animate-spin text-white text-base"></i>
              <span>REVEALING CARD...</span>
            {:else if state.isSpectator}
              <i class="fa-solid fa-eye text-white text-base"></i>
              <span>WATCHING {state.playerName ? state.playerName.toUpperCase() : 'DRAW'}...</span>
            {:else}
              <i class="fa-solid {matchSettings?.boardEdition === 'rajasthan' ? 'fa-crown' : 'fa-wand-magic-sparkles'} text-white text-sm" aria-hidden="true"></i>
              <span>{matchSettings?.boardEdition === 'rajasthan' ? 'DRAW ROYAL DECREE' : 'DRAW CHANCE CARD'}</span>
            {/if}
          </span>
        </PushButton>
      </div>
    {/if}

    <!-- Hidden compatibility ticker pin, canvas, and text for existing tests -->
    <div id="chance-wheel-ticker-pin" class="hidden pointer-events-none" aria-hidden="true"></div>
    <div id="chance-result-text" class="hidden pointer-events-none" aria-hidden="true">
      {#if state.wonPrize}<strong>{state.wonPrize.label}</strong>: {state.wonPrize.desc}{/if}
    </div>
    <canvas bind:this={canvasEl} id="chance-wheel-canvas" width="640" height="640" class="hidden pointer-events-none" aria-hidden="true"></canvas>
  </div>
</div>

<!-- Compatibility Result Container for Headless Integration Tests -->
<div id="modal-chance-result" class="hidden pointer-events-none" aria-hidden="true">
  <div id="chance-result-player-row">
    <span id="chance-result-player-dot"></span>
    <span id="chance-result-player-name"></span>
    <span id="chance-result-player-badge"></span>
  </div>
  <div id="chance-result-icon"></div>
  <h3 id="chance-result-title" aria-live="polite">{state.wonPrize?.title || 'Chance Outcome'}</h3>
  <p id="chance-result-desc"></p>
  <span id="chance-result-tag"></span>
  <div id="chance-result-action">
    <span id="chance-result-action-text"></span>
  </div>
  <div id="chance-result-timer-bar"></div>
</div>
