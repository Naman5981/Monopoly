/**
 * game/audio/sfx.js
 * Shared routing for sampled and procedural Web Audio effects.
 */

import { audioChannelVolumes, soundEnabled, soundVolume } from '../state.js';
import { getCtx, getAudioDestination, createSpatialPanner } from './context.js';
import { adaptiveMusic } from './music.js';
import { playUiSFX } from './sfx/uiSfx.js';
import { playBoardSFX } from './sfx/boardSfx.js';
import { playEventSFX } from './sfx/eventSfx.js';
import { effectsBus, playMatchSound, suppressEffect } from './sfx/matchSounds.js';
import { playTabletop } from './sfx/tabletop.js';

const HIGH_FREQ_COOLDOWN_MS = 25;
const HIGH_FREQ_SFX = new Set(['hop', 'pawnStep', 'wheelTick', 'click', 'uiTap']);
const lastPlayedSfxAt = new Map();

export function resetSfxCooldowns() {
  lastPlayedSfxAt.clear();
}

/**
 * Play a tabletop sample or a procedural effect.
 * Pawn traversal uses the pawnStep and pawnLand cues.
 * @param {'matchVictory'|'gameStart'|'economyBoost'|'pawnStep'|'pawnLand'|'click'|'dice'|'diceShuffle'|'diceBounce'|'hop'|'cash'|'build'|'monopoly'|'monopolyThreat'|'festivalBoost'|'festival'|'bankrupt'|'gavel'|'win'|'victory'|'flight'|'whoosh'|'hurt'|'flinch'|'wheelTick'|'wheelLock'|'jail'|'jailDoor'|'island'|'islandDetained'|'jailbreak'|'jailRattle'|'jackpot'|'chanceReward'|'payRent'|'receiveRent'|'auctionBid'|'auctionJump'|'auctionWon'|'doubles'|'uiTap'|'pop'|'fireworkLaunch'|'fireworkBoom'|'takeover'|'buyout'} type
 * @param {number} [volumeMultiplier=1.0]
 * @param {{x: number, y?: number, z: number}|null} [worldPos=null] Optional 3D emitter coordinates for spatial audio
 */
export function playSFX(type, volumeMultiplier = 1.0, worldPos = null) {
  if (!soundEnabled || soundVolume <= 0 || audioChannelVolumes.effects <= 0) return;
  if (typeof document !== 'undefined' && document.hidden) return;
  if (HIGH_FREQ_SFX.has(type)) {
    const nowMs = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const prev = lastPlayedSfxAt.get(type);
    if (prev !== undefined && nowMs - prev < HIGH_FREQ_COOLDOWN_MS) return;
    lastPlayedSfxAt.set(type, nowMs);
  }
  try {
    const ctx = getCtx();
    const now = ctx.currentTime;
    const output = getAudioDestination();
    if (playMatchSound(ctx, type, output) || suppressEffect(type)) return;
    const dest = effectsBus(ctx, output);
    const soundOutput = (worldPos && ctx.createPanner) ? createSpatialPanner(ctx, worldPos, dest) : dest;
    const vol = Math.max(0.01, volumeMultiplier);

    const played = playTabletop(ctx, { type, volume: vol, output: soundOutput })
      || playUiSFX(ctx, now, soundOutput, vol, type)
      || playBoardSFX(ctx, now, soundOutput, vol, type)
      || playEventSFX(ctx, now, soundOutput, vol, type);
    if (played && type === 'auctionWon') adaptiveMusic.duck();
  } catch (_) { /* silently ignore audio errors */ }
}
