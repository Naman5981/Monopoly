/**
 * three/core/input.js
 * Mouse and pointer interaction: raycasting, drag-orbit board rotation, hover tooltips, and tile clicking.
 */

import * as THREE from 'three';
import { context } from './context.js';
import { cameraState, getDefaultBoardZoom, applyZoomAtPoint, handleMouseWheelZoom, handleCameraWindowResize, updateIsometricCamera } from './camera.js';
import { BOARD_TILES, GROUP_META, PLAYER_THEMES } from '../../game/data.js';
import { gameState } from '../../game/state.js';
import { fmtMoney } from '../../game/utils.js';
import { calculateTileRent } from '../../game/rules.js';
import { triggerTileButtonPress } from '../board/tilePress.js';
import { BASE_TILE_Y } from '../board/coords.js';
import { networkState } from '../../network/p2pState.js';

function isCameraZoomed() {
  const threshold = getDefaultBoardZoom() + 0.05;
  return cameraState.targetCameraZoom > threshold || cameraState.cameraZoom > threshold;
}

const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BASE_TILE_Y);
const panRaycaster = new THREE.Raycaster();
const panMouseVec = new THREE.Vector2();
const panPoint = new THREE.Vector3();

function getGroundPoint(clientX, clientY) {
  if (!context.camera) return null;
  panMouseVec.x = (clientX / window.innerWidth) * 2 - 1;
  panMouseVec.y = -(clientY / window.innerHeight) * 2 + 1;
  panRaycaster.setFromCamera(panMouseVec, context.camera);
  const hit = panRaycaster.ray.intersectPlane(groundPlane, panPoint);
  return hit ? hit.clone() : null;
}

let lastHoverCheckTime = 0;

/**
 * Traverses up the hierarchy of intersected meshes to discover associated tile ID.
 * @param {THREE.Intersection[]} intersects
 * @returns {number|undefined}
 */
export function getIntersectedTileId(intersects) {
  for (let i = 0; i < intersects.length; i++) {
    let obj = intersects[i].object;
    while (obj && obj !== context.boardGroup && obj !== context.scene) {
      if (obj.userData?.tileId !== undefined) {
        return obj.userData.tileId;
      }
      if (obj.userData?.playerIdx !== undefined) {
        const p = gameState.players[obj.userData.playerIdx];
        if (p) return p.position;
      }
      obj = obj.parent;
    }
  }
  return undefined;
}

let cachedTileMeshes = null;
let lastTilesMeshMapRef = null;

function getTileMeshes() {
  if (!cachedTileMeshes || lastTilesMeshMapRef !== context.tilesMeshMap) {
    cachedTileMeshes = Object.values(context.tilesMeshMap);
    lastTilesMeshMapRef = context.tilesMeshMap;
  }
  return cachedTileMeshes;
}

let cachedTargets = null;
let lastTargetsRefresh = 0;

export function invalidateRaycastTargets() {
  cachedTargets = null;
}

/**
 * Comprehensive raycaster: tests tiles, placed building models, corner landmarks, and player tokens.
 * @returns {number|undefined}
 */
export function findIntersectedTileId() {
  if (!context.raycaster) return undefined;

  const now = performance.now();
  if (!cachedTargets || now - lastTargetsRefresh > 600) {
    lastTargetsRefresh = now;
    cachedTargets = [
      ...Object.values(context.tilesMeshMap || {}),
      ...Object.values(context.tileBuildingGroups || {}),
      ...Object.values(context.cornerLandmarkGroups || {}),
      ...(context.playerMeshes || [])
    ];
  }

  if (context.flightHighlightsGroup && context.flightHighlightsGroup.visible) {
    const flightHits = context.raycaster.intersectObjects(context.flightHighlightsGroup.children, true);
    if (flightHits.length > 0) {
      const tileId = getIntersectedTileId(flightHits);
      if (tileId !== undefined) return tileId;
    }
  }

  if (cachedTargets.length > 0) {
    const intersects = context.raycaster.intersectObjects(cachedTargets, true);
    if (intersects.length > 0) {
      const tileId = getIntersectedTileId(intersects);
      if (tileId !== undefined) return tileId;
    }
  }

  return undefined;
}

/**
 * Handles hover events to render the property inspector tooltip and tactile tile hover lifts.
 * @param {PointerEvent|MouseEvent} event
 */
export function handleCanvasHover(event) {
  const tooltip = document.getElementById('tile-hover-tooltip');
  if (!context.raycaster || !context.camera || !tooltip) return;

  if (typeof window !== 'undefined') {
    window.__wtLastCursorPos = { x: event.clientX, y: event.clientY };
  }

  context.mouseVec.x = (event.clientX / window.innerWidth) * 2 - 1;
  context.mouseVec.y = -(event.clientY / window.innerHeight) * 2 + 1;
  context.raycaster.setFromCamera(context.mouseVec, context.camera);

  const tileId = findIntersectedTileId();
  if (tileId !== undefined) {
    const isNewHover = (context.hoveredTileId !== tileId);
    context.hoveredTileId = tileId;
    const tile = BOARD_TILES[tileId];
    if (tile) {
      const flightBanner = document.getElementById('world-tour-banner');
      const isFlightBannerActive = Boolean(flightBanner && !flightBanner.classList.contains('hidden'));
      const isWorldTourActive = (gameState.phase === 'WORLD_TOUR') || isFlightBannerActive;
      const festivalBanner = document.getElementById('festival-select-banner');
      const isFestivalBannerActive = Boolean(festivalBanner && !festivalBanner.classList.contains('hidden'));
      const isFestivalSelectActive = (gameState.phase === 'FESTIVAL_SELECT') || isFestivalBannerActive;

      // Tactile button hover response: elevate hovered tile (0.24 in World Tour, 0.08 in standard play)
      BOARD_TILES.forEach(t => {
        if (context.activeTileDepressions[t.id]) {
          const isTarget = (t.id === tileId);
          if (isTarget) {
            const isElevated = isWorldTourActive ||
              (isFestivalSelectActive && gameState.properties[t.id]?.owner === (typeof networkState !== 'undefined' && networkState.isMultiplayer ? networkState.localPlayerIdx : gameState.currentPlayerIdx));
            context.activeTileDepressions[t.id].targetOffset = isElevated ? 0.24 : 0.08;
          } else if (context.activeTileDepressions[t.id].targetOffset > 0) {
            context.activeTileDepressions[t.id].targetOffset = 0;
          }
        }
      });

      if (isWorldTourActive) {
        if (isNewHover) tooltip.innerHTML = `
          <div class="flex items-center gap-2 border-b border-indigo-400 pb-1.5">
            <span class="text-base">✈️</span>
            <span class="font-extrabold text-xs tracking-wide text-white">WORLD TOUR DESTINATION</span>
          </div>
          <div class="text-sm font-extrabold text-amber-300 mt-1.5">${tile.name}</div>
          <div class="text-xs text-slate-200 font-semibold mt-0.5">Click to fly here immediately!</div>
        `;
        tooltip.style.left = `${event.clientX}px`;
        tooltip.style.top = `${event.clientY}px`;
        tooltip.classList.remove('hidden');
        if (context.renderer?.domElement) context.renderer.domElement.style.cursor = 'pointer';
        return;
      }

      if (isFestivalSelectActive) {
        const pIdx = networkState?.isMultiplayer ? networkState.localPlayerIdx : gameState.currentPlayerIdx;
        const isOwnedByMe = gameState.properties[tileId]?.owner === pIdx;
        if (isOwnedByMe) {
          const curRent = fmtMoney(calculateTileRent(tileId));
          const boostRent = fmtMoney(calculateTileRent(tileId) * (gameState.properties[tileId]?.festivalBoost ? 1 : 2));
          if (isNewHover) tooltip.innerHTML = `
            <div class="flex items-center gap-2 border-b border-emerald-400 pb-1.5">
              <span class="text-base">🎪</span>
              <span class="font-extrabold text-xs tracking-wide text-white">WORLD FESTIVAL HOST</span>
            </div>
            <div class="text-sm font-extrabold text-emerald-300 mt-1.5">${tile.name}</div>
            <div class="text-xs text-emerald-100 font-bold mt-0.5">Rent: ${curRent} ➔ <strong class="text-white">${boostRent} (2×)</strong></div>
            <div class="text-[11px] text-amber-300 font-black mt-1">Click to Host Festival Here!</div>
          `;
          tooltip.style.left = `${event.clientX}px`;
          tooltip.style.top = `${event.clientY}px`;
          tooltip.classList.remove('hidden');
          if (context.renderer?.domElement) context.renderer.domElement.style.cursor = 'pointer';
          return;
        }
      }

      if (tile.type === 'city' || tile.type === 'resort') {
        tooltip.classList.add('hidden');
        if (typeof window !== 'undefined' && typeof window.openTileHoverPreview === 'function') {
          window.openTileHoverPreview(tileId, { x: event.clientX, y: event.clientY });
        }
        if (context.renderer?.domElement) context.renderer.domElement.style.cursor = 'pointer';
        return;
      }

      if (typeof window !== 'undefined' && typeof window.closeTileHoverPreview === 'function') {
        window.closeTileHoverPreview();
      }

      const st = gameState.properties[tileId];
      const isDarkUi = typeof document !== 'undefined' && document.body?.classList?.contains('theme-dark-ui');
      const groupColor = tile.group ? GROUP_META[tile.group].hex : '#38bdf8';
      const ownerColor = (st?.owner !== null && st?.owner !== undefined)
        ? (gameState.players[st.owner]?.colorHex || PLAYER_THEMES[st.owner]?.colorHex || '#38bdf8')
        : null;
      const ownerText = (st?.owner !== null && st?.owner !== undefined)
        ? `<span class="inline-flex items-center gap-1.5 font-extrabold ${isDarkUi ? 'text-white' : 'text-slate-900'}"><span class="w-2.5 h-2.5 rounded-full inline-block" style="background:${ownerColor}"></span>${gameState.players[st.owner]?.name}</span>`
        : `<span class="${isDarkUi ? 'text-slate-300' : 'text-slate-600'}">Unowned</span>`;

      let detailsHtml = '';
      if (tile.type === 'city' || tile.type === 'resort') {
        const curRent = (st?.owner !== null && st?.owner !== undefined)
          ? fmtMoney(calculateTileRent(tileId))
          : fmtMoney(tile.rent[0]);
        const rentCls = isDarkUi ? 'text-emerald-300' : 'text-emerald-700';
        const labelCls = isDarkUi ? 'text-slate-300' : 'text-slate-600';
        const valCls = isDarkUi ? 'text-white' : 'text-slate-900';
        detailsHtml = `<div class="flex justify-between items-baseline gap-4 text-xs ${labelCls} mt-2"><span>Price: <strong class="${valCls} font-extrabold">$${fmtMoney(tile.price)}</strong></span><span>Rent: <strong class="${rentCls} text-sm font-black">$${curRent}</strong></span></div><div class="text-xs ${labelCls} mt-1">Owner: ${ownerText}</div>`;
      } else {
        detailsHtml = `<div class="text-xs ${isDarkUi ? 'text-slate-300' : 'text-slate-600'} mt-1.5 font-medium">${tile.subtitle || 'Special Board Tile'}</div>`;
      }

      if (isNewHover) {
        const headerBorder = isDarkUi ? 'border-slate-700' : 'border-slate-200';
        const titleColor = isDarkUi ? 'text-white' : 'text-slate-900';
        tooltip.innerHTML = `<div class="flex items-center gap-2 border-b ${headerBorder} pb-1.5"><span class="w-3.5 h-3.5 rounded-full flex-shrink-0" style="background:${groupColor}"></span><span class="font-extrabold text-sm tracking-wide ${titleColor}">${tile.name}</span></div>${detailsHtml}`;
      }
      tooltip.classList.toggle('tooltip-below', event.clientY < 120);
      tooltip.style.left = `${event.clientX}px`;
      tooltip.style.top = `${event.clientY}px`;
      tooltip.classList.remove('hidden');
      if (context.renderer?.domElement) context.renderer.domElement.style.cursor = 'pointer';
      return;
    }
  }

  // Pointer moved away: smoothly reset hover elevation offsets
  context.hoveredTileId = null;
  BOARD_TILES.forEach(t => {
    if (context.activeTileDepressions[t.id] && context.activeTileDepressions[t.id].targetOffset > 0) {
      context.activeTileDepressions[t.id].targetOffset = 0;
    }
  });

  tooltip.classList.add('hidden');
  if (typeof window !== 'undefined' && typeof window.closeTileHoverPreview === 'function') {
    window.closeTileHoverPreview();
  }
  const isZoomed = isCameraZoomed();
  if (context.renderer?.domElement) context.renderer.domElement.style.cursor = isZoomed ? 'grab' : 'default';
}

/**
 * Handles clicks onto tiles or empty 3D space.
 * @param {PointerEvent|MouseEvent} event
 */
export function handleCanvasClick(event) {
  if (!context.raycaster || !context.camera) return;

  if (typeof window !== 'undefined') {
    window.__wtLastCursorPos = { x: event.clientX, y: event.clientY };
  }

  context.mouseVec.x = (event.clientX / window.innerWidth) * 2 - 1;
  context.mouseVec.y = -(event.clientY / window.innerHeight) * 2 + 1;
  context.raycaster.setFromCamera(context.mouseVec, context.camera);

  const clickedTileId = findIntersectedTileId();
  if (clickedTileId !== undefined) {
    // Tactile button animation: punchy mechanical push-down (safely kept above diorama rim)
    triggerTileButtonPress(clickedTileId, -0.11, 220);
    if (typeof context.onTileClick === 'function') {
      context.onTileClick(clickedTileId);
    }
    return;
  }

  // Clicked outside board tile: dismiss property inspector if open
  if (typeof window.closeInspectorModal === 'function') {
    window.closeInspectorModal();
  }
}

/**
 * Wires up mouse and touch pointer event listeners to the canvas domElement.
 * @param {HTMLCanvasElement} domElement
 * @param {Function} onTileClickCb
 */
export function initInputHandlers(domElement, onTileClickCb) {
  context.onTileClick = onTileClickCb;

  // Ensure browser does not hijack 2-finger pinch or touch pan on WebGL canvas
  if (domElement?.style) {
    domElement.style.touchAction = 'none';
  }

  const PINCH_SENSITIVITY = 2.15;

  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let lastDragX = 0;
  let lastDragY = 0;
  let dragButton = 0;
  let isPanningMode = false;
  let pointerMoved = false;

  const activePointers = new Map();
  let isPinching = false;
  let lastPinchDist = 0;

  function getPinchMetrics() {
    const pts = Array.from(activePointers.values());
    if (pts.length < 2) return null;
    const dx = pts[1].clientX - pts[0].clientX;
    const dy = pts[1].clientY - pts[0].clientY;
    return {
      dist: Math.hypot(dx, dy),
      midX: (pts[0].clientX + pts[1].clientX) * 0.5,
      midY: (pts[0].clientY + pts[1].clientY) * 0.5
    };
  }

  domElement.addEventListener('contextmenu', e => e.preventDefault());

  domElement.addEventListener('pointerdown', e => {
    activePointers.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY, pointerType: e.pointerType });

    if (activePointers.size >= 2) {
      isPinching = true;
      isDragging = false;
      isPanningMode = false;
      pointerMoved = true;
      const metrics = getPinchMetrics();
      lastPinchDist = metrics ? metrics.dist : 0;
      const tooltip = document.getElementById('tile-hover-tooltip');
      if (tooltip) tooltip.classList.add('hidden');
      return;
    }

    isDragging = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    lastDragX = e.clientX;
    lastDragY = e.clientY;
    dragButton = e.button;
    pointerMoved = false;

    const isZoomed = isCameraZoomed();
    // Left-click / single-touch while zoomed in or middle-click pans
    isPanningMode = (e.button === 1) || (e.button === 0 && isZoomed);

    if (isPanningMode) {
      domElement.style.cursor = 'grabbing';
    }
  });

  window.addEventListener('pointermove', e => {
    if (activePointers.has(e.pointerId)) {
      activePointers.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY, pointerType: e.pointerType });
    }

    if (isPinching && activePointers.size >= 2) {
      e.preventDefault?.();
      const metrics = getPinchMetrics();
      if (metrics && lastPinchDist > 0 && metrics.dist > 0) {
        const rawRatio = metrics.dist / lastPinchDist;
        const amplifiedFactor = Math.pow(rawRatio, PINCH_SENSITIVITY);
        applyZoomAtPoint(amplifiedFactor, metrics.midX, metrics.midY, true);
        lastPinchDist = metrics.dist;
      }
      return;
    }

    if (isDragging) {
      const totalDx = e.clientX - dragStartX;
      const totalDy = e.clientY - dragStartY;

      if (Math.hypot(totalDx, totalDy) > 4) {
        pointerMoved = true;
      }

      if (pointerMoved && isPanningMode) {
        domElement.style.cursor = 'grabbing';
        const prevPt = getGroundPoint(lastDragX, lastDragY);
        const currPt = getGroundPoint(e.clientX, e.clientY);
        if (prevPt && currPt) {
          const delta = currPt.clone().sub(prevPt);
          // Move camera target opposite to drag vector so world moves 1:1 with cursor
          cameraState.targetCameraTarget.sub(delta);
          cameraState.cameraTarget.sub(delta);

          const maxPan = 13.5;
          cameraState.targetCameraTarget.x = Math.max(-maxPan, Math.min(maxPan, cameraState.targetCameraTarget.x));
          cameraState.targetCameraTarget.z = Math.max(-maxPan, Math.min(maxPan, cameraState.targetCameraTarget.z));
          cameraState.cameraTarget.x = Math.max(-maxPan, Math.min(maxPan, cameraState.cameraTarget.x));
          cameraState.cameraTarget.z = Math.max(-maxPan, Math.min(maxPan, cameraState.cameraTarget.z));

          updateIsometricCamera();
        }

        lastDragX = e.clientX;
        lastDragY = e.clientY;
      }

      const tooltip = document.getElementById('tile-hover-tooltip');
      if (tooltip) tooltip.classList.add('hidden');
    } else {
      if (e.pointerType === 'touch') return;
      const target = e.target;
      if (target && target.closest && (target.closest('#main-game-hud-bar') || target.closest('[id^="modal-"]') || target.closest('#event-log-drawer') || target.closest('#hud-bottom-left-container') || target.closest('#debug-suite-panel'))) {
        const tooltip = document.getElementById('tile-hover-tooltip');
        if (tooltip) tooltip.classList.add('hidden');
        if (typeof window !== 'undefined' && typeof window.closeTileHoverPreview === 'function') {
          window.closeTileHoverPreview();
        }
        return;
      }
      const now = performance.now();
      if (now - lastHoverCheckTime > 30) {
        lastHoverCheckTime = now;
        handleCanvasHover(e);
      }
    }
  });

  function handlePointerEnd(e) {
    activePointers.delete(e.pointerId);

    if (isPinching) {
      if (activePointers.size < 2) {
        isPinching = false;
        lastPinchDist = 0;
        isDragging = false;
      }
      return;
    }

    if (!isDragging) return;
    isDragging = false;

    const isZoomed = isCameraZoomed();
    domElement.style.cursor = isZoomed ? 'grab' : 'default';

    if (e.type === 'pointerup' && !pointerMoved) {
      if (dragButton === 0) {
        handleCanvasClick(e);
      }
    }
  }

  window.addEventListener('pointerup', handlePointerEnd);
  window.addEventListener('pointercancel', handlePointerEnd);

  // Mouse-centric zoom directly toward point under cursor
  domElement.addEventListener('wheel', handleMouseWheelZoom, { passive: false });

  // Window resize & mobile orientation changes
  window.addEventListener('resize', handleCameraWindowResize);
  window.addEventListener('orientationchange', () => {
    handleCameraWindowResize();
    setTimeout(handleCameraWindowResize, 120);
  });
  window.visualViewport?.addEventListener('resize', handleCameraWindowResize);
}
