/**
 * three/theatre.js
 * Theatre.js Visual Motion Design & Cinematic Camera Director for Three.js.
 *
 * Provides timeline-driven choreography for:
 * 1. Intro Sequences (Staggered tiles, dice, pawns and HUD)
 * 2. Landmark Milestones (Dramatic low-angle focus, lighting flare & particle bursts)
 * 3. Victory Podium Reveals (Short camera arc behind the standings)
 *
 * Seamlessly integrates with @theatre/core and @theatre/studio when installed,
 * with high-performance procedural Three.js easing fallbacks built-in.
 */

import { isReducedMotion } from '../ui/anim/tokens.js';
import { updateHudState } from '../svelte/stores/hudStore.js';
import { setIntroTime } from './board/matchIntro.js';
import * as THREE from 'three';
import { context } from './core/context.js';
import { cameraState, getDefaultBoardZoom, updateIsometricCamera } from './core/camera.js';
import { getTileWorldPosition } from './board/coords.js';
import { setMonopolyThreatBeacon } from './board/highlights.js';
import { spawnFlyingThreatCard, cancelFlyingThreatCard } from './board/flyingThreatCard.js';
import { gameState, matchSettings } from '../game/state.js';

let activeCutscene = null;
let cutsceneCancel = null;
let victoryOrbitRafId = null;
let victoryOrbitCancel = null;

export const theatreState = {
  isStudioActive: false,
  project: null,
  sheets: {},
  activeCutsceneName: null
};

/**
 * Initialize Theatre.js studio & project if library is present, or prepare procedural director.
 */
export async function initTheatreSuite() {
  if (typeof window !== 'undefined' && window.Theatre) {
    try {
      const { getProject } = window.Theatre.core;
      theatreState.project = getProject('WorldTycoonCinematics');
      theatreState.sheets.intro = theatreState.project.getSheet('IntroSequence');
      theatreState.sheets.landmark = theatreState.project.getSheet('LandmarkMilestone');
      theatreState.sheets.victory = theatreState.project.getSheet('VictoryPodium');

      if (window.Theatre.studio && !window.location.search.includes('nostudio')) {
        window.Theatre.studio.initialize();
        theatreState.isStudioActive = true;
      }
      console.log('🎬 [Theatre.js] Cinematics Suite initialized successfully.');
    } catch (err) {
      console.warn('[Theatre.js] Failed to load Theatre Studio:', err);
    }
  }
}

/**
 * Plays a cinematic camera cutscene.
 * @param {'intro' | 'landmark' | 'victory'} sequenceName
 * @param {object} params
 */
export async function playCinematicCutscene(sequenceName, params = {}) {
  // If an active cutscene is running, cancel it cleanly
  if (cutsceneCancel) {
    cutsceneCancel();
    cutsceneCancel = null;
  }

  theatreState.activeCutsceneName = sequenceName;

  switch (sequenceName) {
    case 'intro':
      return playIntroCinematicFlyIn();
    case 'landmark':
      return playLandmarkCinematicReveal(params.tileId || 0);
    case 'buyout':
    case 'takeover':
      return playBuyoutCinematicFocus(params.tileId || 0, params.durationMs || 1500);
    case 'victory':
      return playVictoryCinematicOrbit(params.durationMs || 12000);
    default:
      console.warn(`[Theatre] Unknown cutscene sequence: ${sequenceName}`);
  }
}

/**
 * 1. Stage the board only after the new match has spawned its pieces.
 */
export function playIntroCinematicFlyIn(cover = null) {
  cutsceneCancel?.();
  if (!context.camera || !context.renderer || !context.scene || !context.boardGroup) return Promise.resolve();
  return new Promise(resolve => {
    let start;
    let frame;
    function finish() {
      cancelAnimationFrame(frame);
      setIntroTime(null);
      updateHudState({ matchIntro: false, matchCover: null });
      cameraState.cameraAzimuth = Math.PI / 4;
      cameraState.cameraZoom = getDefaultBoardZoom();
      cameraState.cameraAzimuthVelocity = 0;
      updateIsometricCamera();
      cutsceneCancel = null;
      theatreState.activeCutsceneName = null;
      resolve();
    }
    function animate(now) {
      const elapsed = Math.max(0, now - start);
      if (elapsed >= 2650 || gameState.phase !== 'ROLL') return finish();
      if (cover && elapsed >= 650) {
        cover = null;
        updateHudState({ matchCover: null });
      }
      setIntroTime(elapsed);
      const remaining = 1 - THREE.MathUtils.smootherstep(elapsed, 0, 1820);
      cameraState.cameraAzimuth = Math.PI / 4 - 0.32 * remaining;
      cameraState.cameraZoom = getDefaultBoardZoom() * (1 - 0.2 * remaining);
      updateIsometricCamera();
      frame = requestAnimationFrame(animate);
    }
    theatreState.activeCutsceneName = 'intro';
    cutsceneCancel = finish;
    updateHudState({ matchCover: cover, matchIntro: false });
    if (isReducedMotion()) {
      setIntroTime(2650, finish);
      return;
    }
    setIntroTime(0, () => {
      start = performance.now();
      updateHudState({ matchIntro: true });
      animate(start);
    });
  });
}

/**
 * 2. Landmark Milestone: Cinematic focus on the upgraded Skyscraper with zoom and Dutch angle.
 */
export function playLandmarkCinematicReveal(tileId) {
  if (cutsceneCancel) {
    cutsceneCancel();
    cutsceneCancel = null;
  }
  return new Promise((resolve) => {
    let cancelled = false;
    cutsceneCancel = () => { cancelled = true; resolve(); };

    const tilePos = getTileWorldPosition(tileId);
    const origTarget = cameraState.targetCameraTarget.clone();
    const origZoom = cameraState.targetCameraZoom;
    const origAzimuth = cameraState.targetCameraAzimuth;
    const snap = Math.PI / 4;
    const normalAzimuth = Math.round((origAzimuth || (Math.PI / 4)) / snap) * snap;

    // Glide camera directly to the landmark building (zero board spin)
    cameraState.targetCameraTarget.set(tilePos.x, tilePos.y + 0.8, tilePos.z);
    cameraState.targetCameraZoom = 1.5; // Smooth close-up

    // Hold dramatic framing for 2.2 seconds before returning smoothly
    setTimeout(() => {
      if (cancelled) return;
      cameraState.targetCameraTarget.copy(origTarget);
      cameraState.targetCameraZoom = origZoom;

      setTimeout(() => {
        cutsceneCancel = null;
        theatreState.activeCutsceneName = null;
        resolve();
      }, 1000);
    }, 2200);
  });
}

/**
 * 3. Victory Podium: Ease behind the winner standings.
 */
export function playVictoryCinematicOrbit(durationMs = 12000) {
  if (victoryOrbitCancel) {
    victoryOrbitCancel();
    victoryOrbitCancel = null;
  }
  if (cutsceneCancel) {
    cutsceneCancel();
    cutsceneCancel = null;
  }
  return new Promise((resolve) => {
    let cancelled = false;
    const stopOrbit = () => {
      if (cancelled) return;
      cancelled = true;
      if (victoryOrbitRafId !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(victoryOrbitRafId);
        victoryOrbitRafId = null;
      }
      if (victoryOrbitCancel === stopOrbit) victoryOrbitCancel = null;
      resolve();
    };
    victoryOrbitCancel = stopOrbit;
    cutsceneCancel = stopOrbit;

    if (isReducedMotion()) {
      cutsceneCancel = null;
      return stopOrbit();
    }
    const initialAngle = cameraState.targetCameraAzimuth;
    cameraState.targetCameraTarget.set(0, 0.8, 0);
    cameraState.targetCameraZoom = getDefaultBoardZoom() * 1.1;

    const startTime = performance.now();

    function step(now) {
      if (cancelled || gameState.phase !== 'VICTORY') {
        stopOrbit();
        return;
      }
      const elapsed = now - startTime;
      if (elapsed >= durationMs) {
        cameraState.targetCameraAzimuth = initialAngle + 0.24;
        cutsceneCancel = null;
        victoryOrbitCancel = null;
        victoryOrbitRafId = null;
        theatreState.activeCutsceneName = null;
        resolve();
        return;
      }

      cameraState.targetCameraAzimuth = initialAngle + 0.24 * THREE.MathUtils.smootherstep(elapsed, 0, durationMs);
      victoryOrbitRafId = requestAnimationFrame(step);
    }

    victoryOrbitRafId = requestAnimationFrame(step);
  });
}

/**
 * 4. Hostile Takeover / Buyout: Smooth cinematic camera pan and zoom onto the seized property for 1.5s.
 * @param {number} tileId
 * @param {number} [durationMs=1500]
 * @returns {Promise<void>}
 */
export function playBuyoutCinematicFocus(tileId, durationMs = 1500) {
  if (cutsceneCancel) {
    cutsceneCancel();
    cutsceneCancel = null;
  }
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !context.camera || !cameraState) {
      resolve();
      return;
    }

    let cancelled = false;
    cutsceneCancel = () => {
      cancelled = true;
      resolve();
    };

    const tilePos = getTileWorldPosition(tileId);
    if (!tilePos) {
      resolve();
      return;
    }

    const origTarget = cameraState.targetCameraTarget.clone();
    const origZoom = cameraState.targetCameraZoom;
    const origAzimuth = cameraState.targetCameraAzimuth;
    const snap = Math.PI / 4;
    const normalAzimuth = Math.round((origAzimuth || (Math.PI / 4)) / snap) * snap;

    // Glide camera directly to the seized property with close-up focus (zero board spin)
    cameraState.targetCameraTarget.set(tilePos.x, (tilePos.y || 0) + 0.6, tilePos.z);
    cameraState.targetCameraZoom = 2.15; // Close-up focus on property

    theatreState.activeCutsceneName = 'BuyoutFocus';

    const finish = () => {
      if (cancelled) return;
      cancelled = true;
      cameraState.targetCameraTarget.set(0, 0, 0);
      cameraState.targetCameraZoom = getDefaultBoardZoom();

      setTimeout(() => {
        cutsceneCancel = null;
        theatreState.activeCutsceneName = null;
        resolve();
      }, 350);
    };

    cutsceneCancel = finish;

    // Hold dramatic framing on the property for durationMs (1.5s)
    setTimeout(() => {
      finish();
    }, durationMs);
  });
}

/**
 * 4B. World Festival 2x Rent Boost: Smooth cinematic camera glide and zoom to the host property for 2.2s.
 * Spotlights the property for all local & multiplayer players, showing the 2x rent upgrade.
 * @param {number} tileId
 * @param {number} [durationMs=2200]
 * @returns {Promise<void>}
 */
export function playFestivalCinematicFocus(tileId, durationMs = 2200) {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !context.camera || !cameraState) {
      resolve();
      return;
    }

    let cancelled = false;
    cutsceneCancel = () => {
      cancelled = true;
      resolve();
    };

    const tilePos = getTileWorldPosition(tileId);
    if (!tilePos) {
      resolve();
      return;
    }

    // Glide camera directly to the festival city with close-up framing
    cameraState.targetCameraTarget.set(tilePos.x, (tilePos.y || 0) + 0.7, tilePos.z);
    cameraState.targetCameraZoom = 1.85;

    theatreState.activeCutsceneName = 'FestivalFocus';

    const finish = () => {
      if (cancelled) return;
      cancelled = true;
      cameraState.targetCameraTarget.set(0, 0, 0);
      cameraState.targetCameraZoom = getDefaultBoardZoom();

      setTimeout(() => {
        cutsceneCancel = null;
        theatreState.activeCutsceneName = null;
        resolve();
      }, 350);
    };

    cutsceneCancel = finish;

    setTimeout(() => {
      finish();
    }, durationMs);
  });
}

/**
 * 4C. Monopoly Completion Focus: Smoothly pans and zooms the camera to the centroid
 * of all tiles in the completed color group, then returns to full-board framing.
 * @param {number[]} tileIds
 * @param {number} [durationMs=3600]
 * @returns {Promise<void>}
 */
export function playMonopolyGroupFocus(tileIds, durationMs = 3600) {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !context.camera || !cameraState || !Array.isArray(tileIds) || tileIds.length === 0) {
      resolve();
      return;
    }

    if (cutsceneCancel) {
      cutsceneCancel();
      cutsceneCancel = null;
    }

    let cancelled = false;
    let sumX = 0;
    let sumZ = 0;
    let count = 0;
    tileIds.forEach((id) => {
      const p = getTileWorldPosition(id);
      if (p) {
        sumX += p.x;
        sumZ += p.z;
        count++;
      }
    });

    if (count === 0) {
      resolve();
      return;
    }

    const cx = sumX / count;
    const cz = sumZ / count;
    cameraState.targetCameraTarget.set(cx, 0.5, cz);
    cameraState.targetCameraZoom = count <= 2 ? 1.85 : 1.62;
    theatreState.activeCutsceneName = 'MonopolyFocus';

    const finish = () => {
      if (cancelled) return;
      cancelled = true;
      cameraState.targetCameraTarget.set(0, 0, 0);
      cameraState.targetCameraZoom = getDefaultBoardZoom();

      setTimeout(() => {
        cutsceneCancel = null;
        theatreState.activeCutsceneName = null;
        resolve();
      }, 350);
    };

    cutsceneCancel = finish;
    setTimeout(finish, durationMs);
  });
}

/**
  * Forcefully cancels any active cinematic camera cutscene and cleanly restores normal board state.
  * @param {boolean} [restoreCamera=true]
  */
export function cancelActiveCutscene(restoreCamera = true) {
  if (victoryOrbitCancel) {
    victoryOrbitCancel();
    victoryOrbitCancel = null;
  }
  if (cutsceneCancel) {
    cutsceneCancel();
    cutsceneCancel = null;
  }
  theatreState.activeCutsceneName = null;
  setMonopolyThreatBeacon(null, false);
  if (restoreCamera && cameraState) {
    cameraState.cameraAzimuthVelocity = 0;
    cameraState.targetCameraTarget.set(0, 0, 0);
    cameraState.targetCameraZoom = getDefaultBoardZoom();
    const snap = Math.PI / 4;
    cameraState.targetCameraAzimuth = Math.round((cameraState.targetCameraAzimuth || (Math.PI / 4)) / snap) * snap;
  }
}

/**
 * 5. Monopoly Threat: Smooth cinematic camera glide and focus on the missing property for ~2.0s.
 * Shows all players that acquiring this tile will complete the color group and double rent.
 * Incorporates skip listener, golden tile beacon, and dynamic speed scaling.
 *
 * @param {number} tileId
 * @param {number} [durationMs=2000]
 * @returns {Promise<void>}
 */
export function playMonopolyThreatCinematic(tileId, durationMs = 2000) {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !context.camera || !cameraState) {
      resolve();
      return;
    }

    if (cutsceneCancel) {
      cutsceneCancel();
      cutsceneCancel = null;
    }

    const gameSpeed = matchSettings?.gameSpeed || 1;
    // Scale duration with speed, minimum 3800ms so players have comfortable time to see the floating tile
    const effectiveDuration = Math.max(3800, Math.round(durationMs / Math.min(gameSpeed, 1.4)));

    let cancelled = false;
    let cleanupSkip = null;

    const snap = Math.PI / 4;
    const normalAzimuth = Math.round((cameraState.targetCameraAzimuth || (Math.PI / 4)) / snap) * snap;

    const finish = () => {
      if (cancelled) return;
      cancelled = true;
      if (cleanupSkip) cleanupSkip();
      cancelFlyingThreatCard();
      setMonopolyThreatBeacon(null, false);
      cameraState.targetCameraTarget.set(0, 0, 0);
      cameraState.targetCameraZoom = getDefaultBoardZoom();

      setTimeout(() => {
        cutsceneCancel = null;
        theatreState.activeCutsceneName = null;
        resolve();
      }, 350);
    };

    cutsceneCancel = finish;

    const tilePos = getTileWorldPosition(tileId);
    if (!tilePos) {
      resolve();
      return;
    }

    // Turn on glowing beacon ring on missing tile slot
    setMonopolyThreatBeacon(tileId, true, '#f59e0b');

    // 3D Title Deed card springs out of tile, floats up into clear sky, hovers for 1.0s with amber glow, and swoops down & dissolves
    spawnFlyingThreatCard(tileId, effectiveDuration);

    // Smoothly pan camera directly to the missing tile & sky with gentle zoom (zero board spin)
    cameraState.targetCameraTarget.set(tilePos.x, (tilePos.y || 0) + 1.2, tilePos.z);
    cameraState.targetCameraZoom = 1.48; // Gentle smooth zoom framing both tile and floating card

    theatreState.activeCutsceneName = 'MonopolyThreatFocus';

    // Click/tap to skip listener for responsive gameplay
    const onUserSkip = () => finish();
    window.addEventListener('pointerdown', onUserSkip, { once: true });
    cleanupSkip = () => {
      window.removeEventListener('pointerdown', onUserSkip);
    };

    // Hold dramatic framing on the missing property until swoop + table settle finishes
    setTimeout(() => {
      finish();
    }, effectiveDuration + 140);
  });
}

if (typeof window !== 'undefined') {
  window.playCinematicCutscene = playCinematicCutscene;
  window.playBuyoutCinematicFocus = playBuyoutCinematicFocus;
  window.playFestivalCinematicFocus = playFestivalCinematicFocus;
  window.playMonopolyThreatCinematic = playMonopolyThreatCinematic;
  window.cancelActiveCutscene = cancelActiveCutscene;
}
