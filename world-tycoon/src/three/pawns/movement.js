/**
 * three/pawns/movement.js
 * Pawn traversal physics: parabolic jumping arcs with squash & stretch, landing tile depressions,
 * and aerial cruise flight trajectories for World Tour.
 */

import { MathUtils } from 'three';
import { context } from '../core/context.js';
import { getTileFacingAngle, getTileWorldPosition, BASE_BUILDING_Y, getPawnTileOffset } from '../board/coords.js';
import { triggerTileButtonPress, setMovingHopDestTileId } from '../board/tilePress.js';
import { updateSpeechBubbleScreenPosition } from './speech.js';
import { matchSettings } from '../../game/state.js';
import { playSFX } from '../../game/audio.js';
import { triggerBoardShockwave } from '../physics/physicsEngine.js';

function shortestAngleDelta(fromAngle, toAngle) {
  return Math.atan2(Math.sin(toAngle - fromAngle), Math.cos(toAngle - fromAngle));
}

/**
 * Animates a single tile-to-tile parabolic hopping jump.
 * @param {number} playerIdx
 * @param {{x: number, z: number}} startPos
 * @param {{x: number, z: number}} endPos
 * @param {number} step - Current step index (0 to totalSteps - 1)
 * @param {number} totalSteps - Total steps rolled
 * @param {number} destTileId - Target tile landed on
 * @returns {Promise<void>}
 */
export function hopPlayerStepAnimation(playerIdx, startPos, endPos, step, totalSteps, destTileId) {
  return new Promise(resolveHop => {
    const mesh = context.playerMeshes[playerIdx];
    const off = getPawnTileOffset(destTileId, playerIdx);
    const origin = mesh?.position.clone?.() ?? startPos;
    const speed = matchSettings.gameSpeed || 1;
    const hopDuration = Math.max(85, Math.round(340 / speed));
    const hopStart = performance.now();
    const startYaw = mesh ? mesh.rotation.y : getTileFacingAngle(destTileId);
    const targetYaw = getTileFacingAngle(destTileId);
    const deltaYaw = shortestAngleDelta(startYaw, targetYaw);
    let pressedTriggered = false;

    function stepHop(now) {
      const rawT = Math.min(1, (now - hopStart) / hopDuration);
      const easeT = -(Math.cos(Math.PI * rawT) - 1) / 2;
      const curX = origin.x + (endPos.x + off.x - origin.x) * easeT;
      const curZ = origin.z + (endPos.z + off.z - origin.z) * easeT;
      const isFinalTouchdown = (step === totalSteps - 1);

      if (isFinalTouchdown && rawT >= 0.70) {
        setMovingHopDestTileId(destTileId);
      }
      if (isFinalTouchdown && rawT >= 0.82 && !pressedTriggered) {
        pressedTriggered = true;
        triggerTileButtonPress(destTileId, -0.11, 220);
        const landPos = getTileWorldPosition(destTileId);
        triggerBoardShockwave(landPos.x, landPos.z, 14, 24);
        playSFX('pawnLand', 1, landPos);
      } else if (!isFinalTouchdown && rawT >= 0.88 && !pressedTriggered) {
        pressedTriggered = true;
        triggerTileButtonPress(destTileId, -0.05, 120);
        playSFX('pawnStep', 0.9 + (step % 3) * 0.1, endPos);
      }

      const tilePressOffset = context.activeTileDepressions[destTileId]?.currentOffset ?? 0;
      const arcHeight = Math.sin(rawT * Math.PI) * 0.95;

      if (mesh) {
        mesh.position.set(curX, MathUtils.lerp(origin.y, BASE_BUILDING_Y + off.lift, easeT) + arcHeight + (rawT > 0.8 ? tilePressOffset : 0), curZ);
        mesh.rotation.y = startYaw + deltaYaw * easeT;

        const ud = mesh.userData;
        if (ud?.armGroupL && ud?.armGroupR) {
          const swing = Math.sin(rawT * Math.PI) * 0.55;
          ud.armGroupL.rotation.x = swing * (step % 2 === 0 ? 1 : -1);
          ud.armGroupR.rotation.x = -swing * (step % 2 === 0 ? 1 : -1);
          if (ud.legGroupL && ud.legGroupR) {
            ud.legGroupL.rotation.x = -swing * 0.6 * (step % 2 === 0 ? 1 : -1);
            ud.legGroupR.rotation.x = swing * 0.6 * (step % 2 === 0 ? 1 : -1);
          }
        }

        const baseScale = MathUtils.lerp(mesh.userData.restScale ?? 0.775, off.scale, easeT);
        if (rawT === 1) mesh.userData.restScale = off.scale;
        const stretch = rawT < 0.85
          ? 1 + Math.sin(rawT * Math.PI) * 0.09
          : 0.93 + (1 - rawT) * 0.35;
        mesh.scale.set(baseScale / Math.sqrt(stretch), baseScale * stretch, baseScale / Math.sqrt(stretch));
      }

      if (rawT < 1) {
        requestAnimationFrame(stepHop);
      } else {
        setTimeout(() => {
          setMovingHopDestTileId(null);
        }, 150);
        resolveHop();
      }
    }
    requestAnimationFrame(stepHop);
  });
}

/**
 * Resets token scale, rotations, and limb swings back to rest state following hops.
 * @param {number} playerIdx
 */
export function resetTokenAfterHop(playerIdx) {
  const mesh = context.playerMeshes[playerIdx];
  if (!mesh) return;
  mesh.scale.setScalar(mesh.userData.restScale ?? 0.775);
  mesh.rotation.x = 0;
  mesh.rotation.z = 0;
  const ud = mesh.userData;
  if (ud?.armGroupL && ud?.armGroupR) {
    ud.armGroupL.rotation.x = 0;
    ud.armGroupL.rotation.y = 0;
    ud.armGroupL.rotation.z = 0;
    ud.armGroupR.rotation.x = 0;
    ud.armGroupR.rotation.y = 0;
    ud.armGroupR.rotation.z = 0;
    if (ud.legGroupL && ud.legGroupR) {
      ud.legGroupL.rotation.x = 0;
      ud.legGroupL.rotation.y = 0;
      ud.legGroupL.rotation.z = 0;
      ud.legGroupR.rotation.x = 0;
      ud.legGroupR.rotation.y = 0;
      ud.legGroupR.rotation.z = 0;
    }
  }
}

/**
 * Animates a direct high-altitude soaring flight across the diorama for World Tour.
 * @param {number} playerIdx
 * @param {number} startTileId
 * @param {number} destTileId
 * @param {Function} [onCrossStartCb] - Triggered when passing START midway through flight
 * @returns {Promise<void>}
 */
export function flyPlayerDirectFlightAnimation(playerIdx, startTileId, destTileId, onCrossStartCb) {
  if (globalThis.__WT_TEST__) {
    return Promise.resolve();
  }
  return new Promise(resolveFly => {
    const mesh = context.playerMeshes[playerIdx];
    const startPos = getTileWorldPosition(startTileId);
    const endPos = getTileWorldPosition(destTileId);
    const off = getPawnTileOffset(destTileId, playerIdx);
    const origin = mesh?.position.clone?.() ?? startPos;

    const totalSteps = (destTileId - startTileId + 32) % 32;
    const speed = matchSettings.gameSpeed || 1;
    const baseFlyDuration = Math.max(1400, Math.min(2600, 1100 + totalSteps * 45));
    const flyDuration = Math.max(350, Math.round(baseFlyDuration / speed));
    const flyStart = performance.now();
    let pressedTriggered = false;
    let startCrossedTriggered = false;

    const dx = endPos.x - startPos.x;
    const dz = endPos.z - startPos.z;
    const heading = Math.atan2(dx, dz);

    setMovingHopDestTileId(destTileId);

    function stepFly(now) {
      const rawT = Math.min(1, (now - flyStart) / flyDuration);
      // Smooth sinusoidal trajectory
      const easeT = -(Math.cos(Math.PI * rawT) - 1) / 2;

      const curX = origin.x + (endPos.x + off.x - origin.x) * easeT;
      const curZ = origin.z + (endPos.z + off.z - origin.z) * easeT;

      // High-altitude parabolic flight arc reaching ~3.8 units above diorama
      const flightAltitude = Math.sin(rawT * Math.PI) * 3.8;

      if (onCrossStartCb && !startCrossedTriggered && rawT >= 0.48) {
        startCrossedTriggered = true;
        onCrossStartCb();
      }

      if (rawT >= 0.88 && !pressedTriggered) {
        pressedTriggered = true;
        triggerTileButtonPress(destTileId, -0.11, 220);
      }

      const tilePressOffset = context.activeTileDepressions[destTileId]?.currentOffset ?? 0;

      if (mesh) {
        mesh.position.set(curX, BASE_BUILDING_Y + off.lift * easeT + flightAltitude + (rawT > 0.86 ? tilePressOffset : 0), curZ);

        const ud = mesh.userData;
        if (rawT < 0.86) {
          // In flight: bank toward flight vector, pitch along climb/descent
          mesh.rotation.y = heading;
          const pitch = (1 - rawT * 2) * 0.32;
          mesh.rotation.x = pitch;
          mesh.rotation.z = Math.sin(rawT * Math.PI * 4) * 0.08;

          if (ud?.armGroupL && ud?.armGroupR) {
            // Swept airplane wing pose
            ud.armGroupL.rotation.z = Math.PI * 0.45;
            ud.armGroupR.rotation.z = -Math.PI * 0.45;
            ud.armGroupL.rotation.x = 0;
            ud.armGroupR.rotation.x = 0;
            if (ud.legGroupL && ud.legGroupR) {
              ud.legGroupL.rotation.x = -0.35;
              ud.legGroupR.rotation.x = -0.35;
            }
          }
        } else {
          // Touchdown deceleration: smoothly align with destination facing
          const landT = (rawT - 0.86) / 0.14;
          const destFacing = getTileFacingAngle(destTileId);
          mesh.rotation.y = heading + shortestAngleDelta(heading, destFacing) * landT;
          mesh.rotation.x = (1 - landT) * -0.28;
          mesh.rotation.z = 0;

          if (ud?.armGroupL && ud?.armGroupR) {
            ud.armGroupL.rotation.z = Math.PI * 0.45 * (1 - landT);
            ud.armGroupR.rotation.z = -Math.PI * 0.45 * (1 - landT);
            if (ud.legGroupL && ud.legGroupR) {
              ud.legGroupL.rotation.x = -0.35 * (1 - landT);
              ud.legGroupR.rotation.x = -0.35 * (1 - landT);
            }
          }
        }
      }

      updateSpeechBubbleScreenPosition();

      if (rawT < 1) {
        requestAnimationFrame(stepFly);
      } else {
        if (mesh) {
          mesh.position.set(endPos.x + off.x, BASE_BUILDING_Y + off.lift + tilePressOffset, endPos.z + off.z);
          mesh.rotation.y = getTileFacingAngle(destTileId);
          mesh.rotation.x = 0;
          mesh.rotation.z = 0;
        }
        setTimeout(() => {
          setMovingHopDestTileId(null);
        }, 150);
        resolveFly();
      }
    }

    requestAnimationFrame(stepFly);
  });
}

export function flightStepDuration(totalSteps) {
  const baseDuration = totalSteps > 14 ? 120 : (totalSteps > 7 ? 150 : 190);
  return Math.max(50, Math.round(baseDuration / (matchSettings.gameSpeed || 1)));
}

/**
 * Animates high-speed aerial flight across tiles for World Tour (step-by-step fallback).
 * @param {number} playerIdx
 * @param {{x: number, z: number}} startPos
 * @param {{x: number, z: number}} endPos
 * @param {number} step
 * @param {number} totalSteps
 * @param {number} destTileId
 * @returns {Promise<void>}
 */
export function flyPlayerStepAnimation(playerIdx, startPos, endPos, step, totalSteps, destTileId) {
  if (globalThis.__WT_TEST__) {
    return Promise.resolve();
  }
  return new Promise(resolveFly => {
    const mesh = context.playerMeshes[playerIdx];
    const off = getPawnTileOffset(destTileId, playerIdx);
    const origin = mesh?.position.clone?.() ?? startPos;
    const flyDuration = flightStepDuration(totalSteps);
    const flyStart = performance.now();
    let pressedTriggered = false;

    const dx = endPos.x - startPos.x;
    const dz = endPos.z - startPos.z;
    const heading = Math.atan2(dx, dz);

    function stepFly(now) {
      const rawT = Math.min(1, (now - flyStart) / flyDuration);
      const easeT = -(Math.cos(Math.PI * rawT) - 1) / 2;
      const curX = origin.x + (endPos.x + off.x - origin.x) * easeT;
      const curZ = origin.z + (endPos.z + off.z - origin.z) * easeT;
      const isFinalTouchdown = (step === totalSteps - 1);

      let flightAltitude;
      if (isFinalTouchdown) {
        flightAltitude = Math.sin((1 - rawT) * (Math.PI / 2)) * 1.35;
      } else if (step === 0) {
        flightAltitude = Math.sin(rawT * (Math.PI / 2)) * 1.35;
      } else {
        flightAltitude = 1.3 + Math.sin(rawT * Math.PI) * 0.28;
      }

      if (isFinalTouchdown && rawT >= 0.70) {
        setMovingHopDestTileId(destTileId);
      }
      if (isFinalTouchdown && rawT >= 0.82 && !pressedTriggered) {
        pressedTriggered = true;
        triggerTileButtonPress(destTileId, -0.11, 220);
      }

      const tilePressOffset = context.activeTileDepressions[destTileId]?.currentOffset ?? 0;

      if (mesh) {
        mesh.position.set(curX, BASE_BUILDING_Y + off.lift * easeT + flightAltitude + (isFinalTouchdown && rawT > 0.8 ? tilePressOffset : 0), curZ);

        const destFacing = getTileFacingAngle(destTileId);
        if (isFinalTouchdown && rawT > 0.65) {
          const landFactor = Math.max(0, (1 - rawT) / 0.35);
          mesh.rotation.y = destFacing + shortestAngleDelta(destFacing, heading) * landFactor;
        } else {
          mesh.rotation.y = heading;
        }

        const ud = mesh.userData;
        if (ud?.armGroupL && ud?.armGroupR) {
          if (isFinalTouchdown && rawT > 0.65) {
            const landFactor = Math.max(0, (1 - rawT) / 0.35);
            ud.armGroupL.rotation.z = Math.PI * 0.42 * landFactor;
            ud.armGroupR.rotation.z = -Math.PI * 0.42 * landFactor;
            mesh.rotation.x = 0.16 * landFactor;
            mesh.rotation.z = 0;
            if (ud.legGroupL && ud.legGroupR) {
              ud.legGroupL.rotation.x = -0.32 * landFactor;
              ud.legGroupR.rotation.x = -0.32 * landFactor;
            }
          } else {
            ud.armGroupL.rotation.z = Math.PI * 0.42;
            ud.armGroupR.rotation.z = -Math.PI * 0.42;
            ud.armGroupL.rotation.x = 0;
            ud.armGroupR.rotation.x = 0;
            mesh.rotation.x = 0.16;
            mesh.rotation.z = Math.sin(rawT * Math.PI * 2) * 0.08;
            if (ud.legGroupL && ud.legGroupR) {
              ud.legGroupL.rotation.x = -0.32;
              ud.legGroupR.rotation.x = -0.32;
            }
          }
        }
      }

      updateSpeechBubbleScreenPosition();

      if (rawT < 1) {
        requestAnimationFrame(stepFly);
      } else {
        setTimeout(() => {
          setMovingHopDestTileId(null);
        }, 150);
        resolveFly();
      }
    }
    requestAnimationFrame(stepFly);
  });
}
