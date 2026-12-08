/**
 * three/board/flyingThreatCard.js
 * 3D Monopoly Threat Tile Detach, Hover & Table-Settle Animation.
 *
 * Animates the exact 3D board tile mesh (`context.tilesMeshMap[tileId]`) directly:
 * - Zero mesh swap and zero table clipping.
 * - Phase 1 (Detach & Resize): Lifts smoothly from BASE_TILE_Y, scales 1.0 -> 1.55,
 *   and slerps its +Y top face toward the camera.
 * - Phase 2 (Hover): Smooth zero-velocity-boundary hover with warm amber socket glow.
 * - Phase 3 (Fly Back & Settle): Descends with easeInOutCubic back into its exact
 *   board slot and triggers a subtle physical spring settle via tilePress.js.
 */

import * as THREE from 'three';
import { context } from '../core/context.js';
import { BOARD_TILES } from '../../game/data.js';
import { getTileWorldPosition, BASE_TILE_Y } from './coords.js';
import { triggerTileButtonPress } from './tilePress.js';

let activeAnimId = null;
let activeState = null;

const REST_QUAT = new THREE.Quaternion();
const FLIP_X_QUAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
const UP_AXIS = new THREE.Vector3(0, 1, 0);

function easeOutCubic(x) {
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutCubic(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function getSideRollQuat(side) {
  const angle = side === 1 ? Math.PI / 2 : (side === 2 ? Math.PI : (side === 3 ? -Math.PI / 2 : 0));
  return new THREE.Quaternion().setFromAxisAngle(UP_AXIS, angle);
}

function computeTargetQuat(outQuat, sideRollQuat) {
  if (context.camera) {
    return outQuat.copy(context.camera.quaternion).multiply(FLIP_X_QUAT).multiply(sideRollQuat);
  }
  return outQuat.copy(REST_QUAT);
}

function cleanupFlight(snapToRestY = true) {
  if (activeAnimId && typeof cancelAnimationFrame !== 'undefined') {
    cancelAnimationFrame(activeAnimId);
    activeAnimId = null;
  }

  if (!activeState) return;
  const st = activeState;
  activeState = null;

  if (st.tileMesh) {
    st.tileMesh.quaternion.copy(REST_QUAT);
    st.tileMesh.scale.setScalar(1);
    st.tileMesh.renderOrder = 0;
    st.tileMesh.position.x = st.pos.x;
    st.tileMesh.position.z = st.pos.z;
    if (snapToRestY) {
      st.tileMesh.position.y = BASE_TILE_Y;
    }
  }

  if (st.bGroup) {
    st.bGroup.visible = true;
  }

  if (st.socketLight) {
    if (context.scene) context.scene.remove(st.socketLight);
    if (typeof st.socketLight.dispose === 'function') st.socketLight.dispose();
  }
}

/**
 * Animates the exact 3D board tile detaching from its socket, resizing & tilting
 * toward the camera, hovering, and flying back to settle onto the table.
 * @param {number} tileId
 * @param {number} [durationMs=4000]
 */
export function spawnFlyingThreatCard(tileId, durationMs = 4000) {
  cancelFlyingThreatCard();

  const tile = BOARD_TILES[tileId];
  const pos = getTileWorldPosition(tileId);
  const tileMesh = context.tilesMeshMap?.[tileId];
  if (!tile || !pos || !tileMesh || !context.scene) return;

  const bGroup = context.tileBuildingGroups?.[tileId] || null;
  if (bGroup) bGroup.visible = false;

  const socketLight = new THREE.PointLight(0xf59e0b, 0, 8.5);
  socketLight.position.set(pos.x, BASE_TILE_Y + 0.85, pos.z);
  context.scene.add(socketLight);

  tileMesh.renderOrder = 25;

  const sideRollQuat = getSideRollQuat(pos.side);

  const st = {
    tileId,
    tileMesh,
    bGroup,
    pos,
    socketLight,
    settledTriggered: false,
    sideRollQuat,
    targetQuat: new THREE.Quaternion()
  };
  activeState = st;

  const totalAnimTime = Math.max(3800, durationMs);
  const liftDuration = 620;
  const swoopDuration = 780;
  const hoverDuration = totalAnimTime - liftDuration - swoopDuration;
  const targetSkyY = BASE_TILE_Y + 3.25;
  const startTime = performance.now();

  const animateTile = () => {
    if (activeState !== st) return;

    const elapsed = performance.now() - startTime;
    computeTargetQuat(st.targetQuat, st.sideRollQuat);

    if (elapsed < liftDuration) {
      // Phase 1: Exact 3D tile detaches smoothly from table, scales up & tilts toward camera
      const p = Math.min(1, elapsed / liftDuration);
      const e = easeOutCubic(p);

      tileMesh.position.set(pos.x, BASE_TILE_Y + (targetSkyY - BASE_TILE_Y) * e, pos.z);
      tileMesh.quaternion.copy(REST_QUAT).slerp(st.targetQuat, e);
      tileMesh.scale.setScalar(1.0 + 0.55 * e);
      socketLight.intensity = smoothstep(0.05, 0.7, p) * 2.4;
    } else if (elapsed < liftDuration + hoverDuration) {
      // Phase 2: Smooth zero-velocity-boundary hover
      const hoverElapsed = (elapsed - liftDuration) * 0.001;
      const hp = (elapsed - liftDuration) / Math.max(1, hoverDuration);
      const env = smoothstep(0, 0.18, hp) * smoothstep(1, 0.82, hp);

      tileMesh.position.set(pos.x, targetSkyY + Math.sin(hoverElapsed * 2.4) * 0.065 * env, pos.z);
      tileMesh.quaternion.copy(st.targetQuat);
      tileMesh.scale.setScalar(1.55);
      socketLight.intensity = 2.1 + Math.sin(hoverElapsed * 3.0) * 0.35;
    } else if (elapsed < totalAnimTime) {
      // Phase 3: Smooth easeInOutCubic return & subtle table-settling spring bounce
      const p = Math.min(1, (elapsed - liftDuration - hoverDuration) / swoopDuration);
      const e = easeInOutCubic(p);

      tileMesh.position.set(pos.x, targetSkyY - (targetSkyY - BASE_TILE_Y) * e, pos.z);
      tileMesh.quaternion.copy(st.targetQuat).slerp(REST_QUAT, e);
      tileMesh.scale.setScalar(1.55 - 0.55 * e);
      socketLight.intensity = Math.max(0, 1 - smoothstep(0.3, 0.88, p)) * 2.1;

      if (p >= 0.92 && !st.settledTriggered) {
        st.settledTriggered = true;
        triggerTileButtonPress(tileId, -0.055, 160);
      }
    } else {
      // Complete: preserve subtle table spring bounce if already triggered
      cleanupFlight(!st.settledTriggered);
      return;
    }

    if (typeof requestAnimationFrame !== 'undefined') {
      activeAnimId = requestAnimationFrame(animateTile);
    }
  };

  if (typeof requestAnimationFrame !== 'undefined') {
    activeAnimId = requestAnimationFrame(animateTile);
  }
}

/**
 * Cleanly cancels the threat tile flight and restores resting board tile transform.
 */
export function cancelFlyingThreatCard() {
  cleanupFlight(true);
}
