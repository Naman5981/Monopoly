import { audioChannelVolumes, soundEnabled, soundVolume, gameState } from '../state.js';
import { getCtx, getMasterGainNode } from './context.js';

const tracks = [
  new URL('./roll-and-go.mp3', import.meta.url),
  new URL('./going-twice.mp3', import.meta.url),
  new URL('./building-boom.mp3', import.meta.url)
];

let library;

async function loadTrack(ctx, url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Music HTTP ' + response.status);
  return ctx.decodeAudioData(await response.arrayBuffer());
}

class AdaptiveMusicEngine {
  baseVolume = 0.32;
  layers = [];
  tense = false;
  running = false;
  session = 0;

  async start() {
    if (this.running || !soundEnabled || soundVolume <= 0) return;
    if (typeof window === 'undefined' || !(window.AudioContext || window.webkitAudioContext)) return;

    this.running = true;
    const session = ++this.session;
    this.setTension(evaluateMatchTension());
    try {
      const ctx = getCtx();
      if (!ctx.decodeAudioData) return this.stop();
      library ??= Promise.all(tracks.map(url => loadTrack(ctx, url))).catch(error => {
        library = undefined;
        throw error;
      });
      const buffers = await library;
      if (session !== this.session) return;
      this.ctx = ctx;
      this.musicGain = ctx.createGain();
      this.duckGain = ctx.createGain();
      this.musicGain.connect(this.duckGain);
      this.duckGain.connect(getMasterGainNode());
      this.musicGain.gain.value = 0;
      this.updateVolume();
      const start = ctx.currentTime + 0.05;
      this.layers = buffers.map((buffer, index) => {
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        source.buffer = buffer;
        source.loop = true;
        gain.gain.value = index === this.track ? 1 : 0;
        source.connect(gain);
        gain.connect(this.musicGain);
        source.start(start);
        return { source, gain };
      });
    } catch (error) {
      if (session !== this.session) return;
      this.stop();
      console.warn('Could not start board music', error);
    }
  }

  stop() {
    this.session++;
    this.running = false;
    this.tense = false;
    if (!this.layers.length) return;
    const now = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setTargetAtTime(0, now, 0.025);
    for (const { source } of this.layers) source.stop(now + 0.15);
    this.layers = [];
    this.musicGain = this.duckGain = undefined;
  }

  setTension(factor) {
    this.tense = factor >= (this.tense ? 0.4 : 0.55);
    const boost = gameState.gameStarted && gameState.phase !== 'VICTORY' && gameState.economyBoost?.roundsLeft;
    const next = boost ? 2 : Number(this.tense);
    if (next === this.track) return;
    this.track = next;
    this.layers.forEach(({ gain }, index) => {
      gain.gain.setTargetAtTime(index === next ? 1 : 0, this.ctx.currentTime, 0.25);
    });
  }

  setVolume(vol) {
    this.baseVolume = Math.max(0, Math.min(1, vol));
    this.updateVolume();
  }

  updateVolume() {
    this.musicGain?.gain.setTargetAtTime(this.baseVolume * audioChannelVolumes.music, this.ctx.currentTime, 0.1);
  }

  duck() {
    if (!this.duckGain) return;
    const now = this.ctx.currentTime;
    const gain = this.duckGain.gain;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(0.48, now, 0.025);
    gain.setTargetAtTime(1, now + 0.55, 0.18);
  }
}


export const adaptiveMusic = new AdaptiveMusicEngine();

export function startAdaptiveMusic() {
  return adaptiveMusic.start();
}

export function stopAdaptiveMusic() {
  adaptiveMusic.stop();
}

export function updateAdaptiveMusicTension(factor) {
  adaptiveMusic.setTension(factor);
}



/**
 * Evaluates the live dynamic tension of the current match.
 * Transitions between 0.0 (Chill Tycoon Ambient) to 1.0 (Suspenseful Orchestral).
 * Tension rises when multiple players are low on liquid capital and facing bankruptcy.
 * @returns {number} 0.0 to 1.0
 */
export function evaluateMatchTension() {
  if (!gameState || !gameState.gameStarted || !gameState.players || gameState.players.length === 0) {
    return 0.0;
  }
  const players = gameState.players;
  const activePlayers = players.filter(p => !p.bankrupt);
  if (activePlayers.length <= 1) return 1.0;

  let lowCashCount = 0;
  let criticalCashCount = 0;
  const DANGER_THRESHOLD = 450000;
  const CRITICAL_THRESHOLD = 220000;

  for (const p of activePlayers) {
    if (p.cash <= CRITICAL_THRESHOLD) {
      criticalCashCount++;
      lowCashCount++;
    } else if (p.cash <= DANGER_THRESHOLD) {
      lowCashCount++;
    }
  }

  const monopoliesCount = Object.keys(gameState.achievedMonopolies || {}).length;
  const monopolyFactor = Math.min(0.35, monopoliesCount * 0.12);

  const deadCount = players.length - activePlayers.length;
  const deadFactor = deadCount * 0.20;

  let liquidityTension = 0;
  if (criticalCashCount >= 2) {
    liquidityTension = 0.85;
  } else if (criticalCashCount === 1 && lowCashCount >= 2) {
    liquidityTension = 0.70;
  } else if (lowCashCount >= 2) {
    liquidityTension = 0.55;
  } else if (criticalCashCount === 1) {
    liquidityTension = 0.40;
  } else if (lowCashCount === 1) {
    liquidityTension = 0.25;
  }

  const rawTension = Math.max(liquidityTension, monopolyFactor + deadFactor);
  return Math.max(0.0, Math.min(1.0, rawTension));
}
