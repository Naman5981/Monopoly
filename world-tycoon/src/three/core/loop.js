/**
 * three/core/loop.js
 * Main animation and rendering loop coordinating subsystems:
 * camera damping, traffic, weather, character idle animations, building popups, lighting, and stage rendering.
 */

import { isMatchIntroActive, renderMatchFrame } from '../board/matchIntro.js';
import { context } from './context.js';
import { updateCameraDamping, cameraState } from './camera.js';
import { updateCloudsAndBalloons } from '../environment/clouds.js';
import { updateSkyDome3D } from '../environment/skyDome.js';
import { updateCenterpieceAnimation } from '../board/centerpiece.js';
import { updateAvatarIdleAnimations, renderLive3DHUDPortraits, updatePlayerTokenPositions3D } from '../pawns/tokens.js';
import { renderCityPreviewStage } from '../stages/cityPreview.js';
import { updateTileDepressionsAnimation } from '../board/tilePress.js';
import { updateStreetLampGlow, updateAvatarBreathingLights, updateTileIlluminationsAndPressLight } from './lighting.js';
import { updateActivePlayerBeacon } from '../board/highlights.js';
import { updateBuildingAnimations, animatedBuildingPopups } from '../assets/buildings.js';
import { updateCityUpgradeAnimations } from '../board/cityUpgradeAnim.js';
import { updateRegisteredShaders } from './shaders.js';
import { updateSpeechBubbleScreenPosition } from '../pawns/speech.js';
import { renderLobbyHeroStage } from '../stages/lobbyStage.js';
import { gameState, displayedCash } from '../../game/state.js';
import { createFramePacer } from './framePacer.js';
import { updatePhysicsSimulation } from '../physics/physicsEngine.js';
import { updateAudioListener, updateAdaptiveMusicTension, evaluateMatchTension } from '../../game/audio.js';

let isLoopRunning = false;
let lastFrameTime = performance.now();
const shouldRender = createFramePacer();
let lastShadowTime = -Infinity;
let lastMusicTime = -Infinity;
let lastEnvironmentTime = -Infinity;
let cachedLandingScreenEl = null;

/**
 * Main animation loop driven by requestAnimationFrame.
 */
export function animateThreeLoop(now = performance.now()) {
  requestAnimationFrame(animateThreeLoop);

  if (document.hidden || context.isContextLost || !shouldRender(now)) return;

  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) * 0.001));
  lastFrameTime = now;
  const t = now * 0.001;

  // 3. Lobby Setup Screen Bypass: When user is in lobby/setup menu, skip rendering the background 3D board!
  if (!cachedLandingScreenEl || !cachedLandingScreenEl.isConnected) {
    cachedLandingScreenEl = document.getElementById('landing-setup-screen');
  }
  const isLandingVisible = cachedLandingScreenEl && !cachedLandingScreenEl.classList.contains('hidden') && cachedLandingScreenEl.style.display !== 'none';
  if (isLandingVisible && !cachedLandingScreenEl.classList.contains('match-cover')) {
    renderLobbyHeroStage(t);
    return;
  }

  const shadowMap = context.renderer?.shadowMap;
  if (shadowMap) {
    // The shadow camera belongs to the fixed sun. Orbiting the view does
    // not require another shadow pass.
    const castersMoving = gameState.phase === 'MOVING' || animatedBuildingPopups.length > 0;
    const movingInterval = context.gpuTier === 'low' ? 50 : 1000 / 30;
    const shadowInterval = castersMoving ? movingInterval : 500;
    if (shadowMap.needsUpdate || now - lastShadowTime >= shadowInterval - 0.5) {
      shadowMap.needsUpdate = true;
      lastShadowTime = now;
    }
  }

  // 1. Camera damping & isometric orientation updates
  if (!isMatchIntroActive()) updateCameraDamping(dt);
  updateSkyDome3D(t, context.camera, cameraState);

  // Sync 3D spatial audio listener with current camera coordinates and azimuth
  if (context.camera && cameraState) {
    updateAudioListener(context.camera.position, cameraState.cameraTarget, context.camera.up);
  }

  if (now - lastMusicTime >= 330 && gameState.gameStarted && gameState.phase !== 'VICTORY') {
    lastMusicTime = now;
    updateAdaptiveMusicTension(evaluateMatchTension());
  }

  // Keep environmental updates independent of the display refresh rate.
  if (now - lastEnvironmentTime >= 1000 / 30 - 0.5) {
    lastEnvironmentTime = now;
    updateCloudsAndBalloons(t);
  }

  // 3. Central diorama centerpiece smooth animations (globe rings, fountain pulses)
  updateCenterpieceAnimation(t, dt);

  // 4. Character head tracking, breathing, and blinking
  updateAvatarIdleAnimations(t);

  // 5. Live HUD portraits are rendered at a lower cadence than the board.
  renderLive3DHUDPortraits(t);

  // 6. Modal 3D property inspector rotating diorama
  renderCityPreviewStage(now);

  // 7. Interactive tile depression spring animation (dt-independent)
  updateTileDepressionsAnimation(updatePlayerTokenPositions3D, dt);

  // 8. Environmental lighting: street lamps, filament breathing, avatar auras, and night tile glows
  updateTileIlluminationsAndPressLight(t);
  updateStreetLampGlow(t);
  updateAvatarBreathingLights(t);

  // 9. Active player turn beacon and monopoly set halos
  updateActivePlayerBeacon(t);

  // 10. Building animations (elastic popups always update; secondary wind & beacons interleaved)
  updateBuildingAnimations(now, t);
  updateCityUpgradeAnimations(dt);
  updateRegisteredShaders(t);

  // 11. Smoothly interpolate cash display values
  if (gameState && gameState.players) {
    const cashAlpha = 1 - Math.exp(-12 * dt);
    gameState.players.forEach((p, idx) => {
      const cur = displayedCash[idx];
      if (typeof cur !== 'number' || Math.abs(p.cash - cur) <= 50) {
        displayedCash[idx] = p.cash;
      } else {
        displayedCash[idx] = cur + (p.cash - cur) * cashAlpha;
      }
    });
  }

  // 12. Floating 3D speech bubble screen projection
  updateSpeechBubbleScreenPosition();

  // 13. Dynamic 3D Physics Engine Simulation Tick
  updatePhysicsSimulation(dt);

  // 14. Primary Scene Render (Direct render: crisp, natural lighting, zero artificial bloom blowout)
  if (context.renderer && context.scene && context.camera) {
    renderMatchFrame(context);
  }
}

/**
 * Starts the render loop if not already cycling.
 */
export function startRenderLoop() {
  if (!isLoopRunning) {
    isLoopRunning = true;
    animateThreeLoop();
  }
}
