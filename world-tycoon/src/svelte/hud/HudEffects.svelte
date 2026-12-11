<script>
  import { hudEffects, removeHudEffect } from '../stores/hudEffectsStore.js';

  const emoji = {
    tomato: '🍅', money: '💸', cash: '💰', fire: '🔥', sunglasses: '😎',
    cry: '😭', rocket: '🚀', star: '⭐', sweat: '💦', hurt: '💥', dizzy: '😵'
  };

  function animateReaction(node) {
    const animation = node.animate([
      { opacity: 1 },
      {
        transform: `translate(${(Math.random() - 0.5) * 160}px, ${-(60 + Math.random() * 120)}px) scale(${1.1 + Math.random() * 0.4}) rotate(${(Math.random() - 0.5) * 60}deg)`,
        opacity: 0
      }
    ], { duration: 900, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' });
    return animation;
  }

  function disposeAfterAnimation(node, effect) {
    const animation = effect.kind === 'reaction' ? animateReaction(node) : node.animate([
      { opacity: 0.9, transform: 'scale(1)' },
      { opacity: 0, transform: 'scale(1.4)' }
    ], { duration: 520, easing: 'ease-out', fill: 'forwards' });
    animation.onfinish = () => removeHudEffect(effect.id);
    return { destroy: () => animation.cancel() };
  }

  function animateCelebration(container, effect) {
    const nodes = Array.from(container.children);
    const targetCard = document.getElementById(`hud-card-${effect.targetPlayerIdx}`);
    const isFestival = effect.kind === 'festival';
    const startX = window.innerWidth / 2;
    const startY = window.innerHeight * (isFestival ? 0.5 : 0.24);
    const targetRect = targetCard?.getBoundingClientRect() || {
      left: startX,
      top: isFestival ? startY : 120
    };
    if (isFestival) {
      anime({
        targets: nodes,
        translateX: (el) => {
          const destX = targetRect.left + 50 + (Math.random() - 0.5) * 60;
          return (destX - parseFloat(el.style.left)) + (Math.random() - 0.5) * 200;
        },
        translateY: [
          { value: () => -120 - Math.random() * 180, duration: 400, easing: 'easeOutQuad' },
          { value: () => targetRect.top - (window.innerHeight / 2) + (Math.random() - 0.5) * 40, duration: 600, easing: 'easeInQuad' }
        ],
        scale: [
          { value: 1.4, duration: 300 },
          { value: 0.8, duration: 700 }
        ],
        rotate: () => (Math.random() - 0.5) * 720,
        opacity: [
          { value: 1, duration: 100 },
          { value: 0, delay: 750, duration: 250 }
        ],
        delay: anime.stagger(22),
        complete: () => {
          removeHudEffect(effect.id);
          if (targetCard) {
            anime({
              targets: targetCard,
              scale: [1, 1.12, 1],
              duration: 350,
              easing: 'easeOutBack'
            });
          }
        }
      });
    } else {
      anime({
        targets: nodes,
        translateX: () => (targetRect.left + 50 - startX) + (Math.random() - 0.5) * 60,
        translateY: () => (targetRect.top + 30 - startY) + (Math.random() - 0.5) * 40,
        scale: [
          { value: 1.3, duration: 200 },
          { value: 0.7, duration: 450 }
        ],
        rotate: () => (Math.random() - 0.5) * 360,
        opacity: [
          { value: 1, duration: 100 },
          { value: 0, delay: 500, duration: 200 }
        ],
        delay: anime.stagger(30),
        complete: () => {
          removeHudEffect(effect.id);
          if (targetCard) {
            anime({
              targets: targetCard,
              scale: [1, 1.14, 1],
              duration: 350,
              easing: 'easeOutBack'
            });
          }
        }
      });
    }
    return { destroy: () => anime.remove(nodes) };
  }

  function animateRentBill(bill, effect) {
    const { index: i, duration, startX, startY, endX, endY } = effect;
    let frame;
    bill.style.opacity = '0';
    function launch() {
      const startTime = performance.now();
      const vh = window.innerHeight || 720;
      const vw = window.innerWidth || 1280;
      const arcDistance = Math.abs(endX - startX);
      const arcPeak = Math.max(90, arcDistance * 0.22) + (Math.random() - 0.5) * 36;
      const midX = (startX + endX) / 2 + (Math.random() - 0.5) * 70;
      const minEndpointY = Math.min(startY, endY);
      const maxEndpointY = Math.max(startY, endY);
      // If both cards sit near the top edge, arc gently downward across the board so bills never clip above the viewport
      const midY = minEndpointY <= 185
        ? Math.min(vh - 90, maxEndpointY + Math.min(135, arcPeak * 0.65))
        : Math.max(64, minEndpointY - arcPeak);
      // Fanning initial launch impulse spread
      const fanSpreadX = (Math.random() - 0.5) * 55;
      const fanSpreadY = (Math.random() - 0.5) * 32;

      function stepBill(now) {
        const rawT = Math.min(1, (now - startTime) / duration);
        // Cubic ease-in-out spring progression
        const t = rawT < 0.5
          ? 4 * rawT * rawT * rawT
          : 1 - Math.pow(-2 * rawT + 2, 3) / 2;

        // Ballistic curve with initial launch impulse fanning out and converging to destination
        const fanInfluence = Math.sin(rawT * Math.PI) * 0.85;
        const rawBx = ((1 - t) * (1 - t) * startX + 2 * (1 - t) * t * midX + t * t * endX) + fanSpreadX * fanInfluence;
        const rawBy = ((1 - t) * (1 - t) * startY + 2 * (1 - t) * t * midY + t * t * endY) + fanSpreadY * fanInfluence;
        const bx = Math.max(36, Math.min(vw - 36, rawBx));
        const by = Math.max(36, Math.min(vh - 36, rawBy));
        const scale = 0.85 + Math.sin(rawT * Math.PI) * 0.45;

        // 3D paper aerodynamic flutter
        const flutterX = Math.sin(rawT * Math.PI * 5 + i) * 32;
        const flutterY = Math.cos(rawT * Math.PI * 4 + i) * 26;
        const rotZ = (now - startTime) * 0.18 + Math.sin(rawT * Math.PI * 3) * 18;

        bill.style.transform = `translate3d(${bx}px, ${by}px, 0) translate(-50%, -50%) perspective(500px) rotateX(${flutterX}deg) rotateY(${flutterY}deg) rotateZ(${rotZ}deg) scale(${scale})`;
        bill.style.opacity = rawT < 0.92 ? '1' : `${Math.max(0, (1 - rawT) * 12.5)}`;

        if (rawT < 1) {
          frame = requestAnimationFrame(stepBill);
        } else {
          removeHudEffect(effect.id);
          effect.onLand();
        }
      }
      frame = requestAnimationFrame(stepBill);
    }
    const delay = i === 0 ? undefined : setTimeout(launch, i * 45);
    if (i === 0) launch();
    return {
      destroy() {
        clearTimeout(delay);
        if (frame !== undefined) cancelAnimationFrame(frame);
      }
    };
  }
</script>

{#snippet rentBill(isCoin, id)}
  {#if isCoin}
    <svg class="flying-gold-coin-svg" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <radialGradient id="wtCoinGold-{id}" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stop-color="#fef08a"/>
          <stop offset="55%" stop-color="#f59e0b"/>
          <stop offset="100%" stop-color="#b45309"/>
        </radialGradient>
      </defs>
      <circle cx="16" cy="16" r="14" fill="url(#wtCoinGold-{id})" stroke="#fde047" stroke-width="1.6"/>
      <circle cx="16" cy="16" r="10.5" fill="none" stroke="#92400e" stroke-width="1" opacity="0.55"/>
      <text x="16" y="21" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="14" fill="#78350f">$</text>
    </svg>
  {:else}
    <svg class="flying-dollar-bill-svg" viewBox="0 0 120 56" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="wtBillPaper-{id}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#ecfccb"/>
          <stop offset="50%" stop-color="#d9f99d"/>
          <stop offset="100%" stop-color="#bbf7d0"/>
        </linearGradient>
      </defs>
      <rect x="1.5" y="1.5" width="117" height="53" rx="4" fill="url(#wtBillPaper-{id})" stroke="#14532d" stroke-width="2"/>
      <rect x="5.5" y="5.5" width="109" height="45" rx="2" fill="none" stroke="#166534" stroke-width="1" stroke-dasharray="2.5,1.2"/>
      <ellipse cx="60" cy="28" rx="16" ry="18" fill="#dcfce7" stroke="#15803d" stroke-width="1.4"/>
      <text x="60" y="34" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="20" fill="#14532d">$</text>
      <circle cx="24" cy="28" r="6" fill="none" stroke="#15803d" stroke-width="1" opacity="0.65"/>
      <circle cx="96" cy="28" r="6" fill="none" stroke="#15803d" stroke-width="1" opacity="0.65"/>
      <text x="11" y="16" font-family="Georgia,serif" font-weight="900" font-size="9.5" fill="#14532d">100</text>
      <text x="109" y="16" text-anchor="end" font-family="Georgia,serif" font-weight="900" font-size="9.5" fill="#14532d">100</text>
      <text x="11" y="47" font-family="Georgia,serif" font-weight="900" font-size="9.5" fill="#14532d">100</text>
      <text x="109" y="47" text-anchor="end" font-family="Georgia,serif" font-weight="900" font-size="9.5" fill="#14532d">100</text>
      <line x1="34" y1="15" x2="43" y2="15" stroke="#15803d" stroke-width="0.9" opacity="0.5"/>
      <line x1="77" y1="41" x2="86" y2="41" stroke="#15803d" stroke-width="0.9" opacity="0.5"/>
    </svg>
  {/if}
{/snippet}

<canvas id="confetti-canvas" aria-hidden="true" class="fixed inset-0 pointer-events-none z-[999]"></canvas>

{#each $hudEffects as effect (effect.id)}
  {#if effect.kind === 'reaction'}
    <div
      aria-hidden="true"
      class="hud-reaction fixed pointer-events-none"
      style:left={effect.left + 'px'}
      style:top={effect.top + 'px'}
      style:font-size={effect.type === 'tomato' ? '38px' : '32px'}
      use:disposeAfterAnimation={effect}
    >{emoji[effect.type] || '✨'}</div>
  {:else if effect.kind === 'ripple'}
    <div
      aria-hidden="true"
      class="fixed pointer-events-none rounded-2xl border-2 border-emerald-400 bg-emerald-400/20 z-50 shadow-[0_0_24px_rgba(52,211,153,0.5)]"
      style:left={effect.left + 'px'}
      style:top={effect.top + 'px'}
      style:width={effect.width + 'px'}
      style:height={effect.height + 'px'}
      use:disposeAfterAnimation={effect}
    ></div>
  {:else if effect.kind === 'rent'}
    <div aria-hidden="true" class="flying-cash-bill" style:left="0px" style:top="0px" use:animateRentBill={effect}>
      {@render rentBill(effect.index % 4 === 0, effect.id)}
    </div>
  {:else}
    {@const festival = effect.kind === 'festival'}
    <div aria-hidden="true" class="fixed inset-0 pointer-events-none overflow-hidden {festival ? 'z-[70]' : 'z-[72]'}" use:animateCelebration={effect}>
      {#each Array(festival ? 24 : 10) as _, index}
        <div
          class="absolute text-2xl select-none filter {festival ? 'drop-shadow-md' : 'drop-shadow-sm'}"
          style:left={(window.innerWidth / 2 + (Math.random() - 0.5) * (festival ? 80 : 40)) + 'px'}
          style:top={(window.innerHeight * (festival ? 0.5 : 0.24) + (festival ? 0 : (Math.random() - 0.5) * 20)) + 'px'}
        >{festival ? (index % 3 === 0 ? '💎' : '🪙') : '💵'}</div>
      {/each}
    </div>
  {/if}
{/each}

<style>
  .hud-reaction {
    z-index: 130;
    filter: drop-shadow(0 4px 8px rgb(0 0 0 / 25%));
    will-change: transform, opacity;
  }
</style>
