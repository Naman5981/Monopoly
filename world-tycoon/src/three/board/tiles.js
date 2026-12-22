/**
 * three/board/tiles.js
 * Board tile blocks:
 * - Canvas 2D texture generation for city deeds, colors, rents, and flags.
 * - Procedural bevel borders and illuminated glass frames.
 * - Building group placement and dynamic upgrade tier switching (Flag, Cottages, Skyscrapers).
 */
import { createSpecialPiece, positionSpecialPiece } from '../assets/specialPieces.js';

import * as THREE from 'three';
import { BOARD_FLAG_SCALE } from '../assets/ownershipFlag.js';
import { context } from '../core/context.js';
import { BOARD_TILES, GROUP_META, PLAYER_THEMES } from '../../game/data.js';
import { gameState, matchSettings } from '../../game/state.js';
import { ownsFullColorGroup } from '../../game/rules.js';
import { hasPawn, getTileWorldPosition, getTileFootprint, BASE_TILE_Y, BASE_BUILDING_Y, TILE_WIDTH, TILE_DEPTH } from './coords.js';
import { currentBulbMode, getLightPlayerAccent, getGroundPoolTexture, setLightingThemeCallback } from '../core/lighting.js';
import {
  createDetailedFlagMesh,
  createDetailedHouseMesh,
  createDetailedSkyscraperMesh,
  createDetailedResortMesh,
  animatedBuildingPopups
} from '../assets/buildings.js';
import { disposeHierarchy } from '../core/dispose.js';
import { refreshCornerLandmarks3D } from '../assets/landmarks.js';
import { updateDioramaCenterForEdition } from './diorama.js';
import { drawTileToCanvas, createTileEmissiveTexture, resolveOwnerTheme } from './tileCanvas.js';
import { createLinenCardstockBumpTexture, configureCrispTexture } from './skinTextures.js';

export function refreshPawnLanes() {
  for (const tile of BOARD_TILES) {
    if (tile.type === 'chance' || tile.type === 'tax') {
      const piece = context.tileBuildingGroups[tile.id]?.children[0];
      if (piece) positionSpecialPiece(piece, hasPawn(tile.id));
      continue;
    }
    if (tile.type !== 'city' && tile.type !== 'resort') continue;
    const data = context.tilesMeshMap[tile.id]?.userData;
    const texture = data?.topMat?.map;
    const occupied = hasPawn(tile.id);
    if (!texture || data.occupied === occupied) continue;
    data.occupied = occupied;
    drawTileToCanvas(texture.image, tile, gameState.properties[tile.id]);
    texture.needsUpdate = true;
  }
}

let cachedFestivalSpriteTex = null;
let pendingTileRefreshRaf = 0;
const sideRibbonTexCache = new Map();

function getSideRibbonTexture(districtHex, baseHex, topAtLeft) {
  const key = `${districtHex}|${baseHex}|${topAtLeft ? 1 : 0}`;
  if (sideRibbonTexCache.has(key)) return sideRibbonTexCache.get(key);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 16;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 16);
  ctx.fillStyle = districtHex;
  if (topAtLeft) {
    ctx.fillRect(0, 0, 46, 16);
    ctx.fillRect(236, 0, 20, 16);
  } else {
    ctx.fillRect(0, 0, 20, 16);
    ctx.fillRect(210, 0, 46, 16);
  }
  const tex = configureCrispTexture(new THREE.CanvasTexture(c), { isColor: true });
  sideRibbonTexCache.set(key, tex);
  return tex;
}

function getUnownedDistrictHex(tile) {
  if (tile?.type === 'resort') return '#0ea5e9';
  if (tile?.type === 'city' && tile.group && GROUP_META[tile.group]) return GROUP_META[tile.group].hex;
  return null;
}

function applySideFaceMaterials(materials, { tile, pos, isOwned, sideColor, ownerTheme, isCyber, isElegant, isNight, isSunset }) {
  const districtHex = !isOwned ? getUnownedDistrictHex(tile) : null;
  const baseHex = isCyber ? '#0b1220' : (isElegant ? '#fafaf9' : '#e2e8f0');
  const side = pos?.side ?? 0;
  const isEW = side === 1 || side === 3;
  // Face indices in BoxGeometry: 0:+X, 1:-X, 3:-Y, 4:+Z, 5:-Z
  const railMap = districtHex ? {
    0: isEW ? null : (side === 2),
    1: isEW ? null : (side === 0),
    4: isEW ? (side === 3) : null,
    5: isEW ? (side === 1) : null
  } : null;

  [0, 1, 3, 4, 5].forEach(idx => {
    const mat = materials[idx];
    if (!mat) return;
    if (districtHex && idx !== 3) {
      const topAtLeft = railMap[idx];
      if (topAtLeft === null) {
        mat.map = null;
        mat.color.setStyle(districtHex);
      } else {
        mat.map = getSideRibbonTexture(districtHex, baseHex, topAtLeft);
        mat.color.setHex(0xffffff);
      }
    } else {
      mat.map = null;
      mat.color?.copy(sideColor);
    }
    mat.roughness = isCyber ? 0.28 : (isElegant ? 0.18 : 0.42);
    mat.metalness = isCyber ? 0.85 : (isElegant ? 0.25 : 0.04);
    if (mat.emissive) {
      if (isOwned && isNight && ownerTheme) {
        mat.emissive.setStyle(ownerTheme.colorHex);
        mat.emissiveIntensity = 0.50;
      } else if (isOwned && isSunset && ownerTheme) {
        mat.emissive.setStyle(ownerTheme.colorHex);
        mat.emissiveIntensity = 0.25;
      } else {
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
      }
    }
    mat.needsUpdate = true;
  });
}

export function getTileVisualKey(tile, propState) {
  const owner = propState?.owner ?? null;
  const isOwned = owner !== null && owner !== undefined;
  const resolvedOwner = isOwned ? resolveOwnerTheme(propState) : null;
  const ownerColor = resolvedOwner?.colorHex || '';
  const level = propState?.level ?? 0;
  const isMonopoly = Boolean(
    isOwned && tile.group && ownsFullColorGroup(owner, tile.group)
  );
  // Tile face typography/cardstock is shared across Day, Sunset, and Night; Festival 2x retains its gold accents
  return `${matchSettings.boardStyle || 'wood'}|${matchSettings.boardEdition || 'world'}|${matchSettings.teamMode ? 1 : 0}|${isOwned ? owner : ''}|${ownerColor}|${level}|${propState?.mortgaged ? 1 : 0}|${propState?.festivalBoost ? 1 : 0}|${propState?.taxBonus ?? 0}|${isMonopoly ? 1 : 0}`;
}

/**
 * Renders a crisp 2D canvas texture for a tile synchronously.
 * Conforms to Clean Code SRP: Presentation is decoupled into tileCanvas.js.
 * @param {object} tile - Tile definition object
 * @param {object} propState - Dynamic property ownership and mortgage state
 * @returns {THREE.CanvasTexture}
 */
export function createTileTexture(tile, propState, isUpright = false) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;

  // Render tile face directly to canvas context
  drawTileToCanvas(c, tile, propState, isUpright);

  const tex = new THREE.CanvasTexture(c);
  return configureCrispTexture(tex, { isColor: true });
}

export function createTileBorderFrame(colorHex, rimW = TILE_WIDTH, rimD = TILE_DEPTH) {
  const frameGroup = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    emissive: new THREE.Color(colorHex),
    emissiveIntensity: 0.30,
    roughness: 0.28,
    metalness: 0.35,
    transparent: true,
    opacity: 0.96
  });

  const rimThick = 0.14;
  const rimH = 0.045;

  const barNSGeo = new THREE.BoxGeometry(rimW, rimH, rimThick);
  const barN = new THREE.Mesh(barNSGeo, mat);
  barN.position.set(0, 0.125, -(rimD - rimThick) / 2);
  const barS = new THREE.Mesh(barNSGeo, mat);
  barS.position.set(0, 0.125, (rimD - rimThick) / 2);

  const barEWGeo = new THREE.BoxGeometry(rimThick, rimH, Math.max(0.1, rimD - rimThick * 2));
  const barE = new THREE.Mesh(barEWGeo, mat);
  barE.position.set((rimW - rimThick) / 2, 0.125, 0);
  const barW = new THREE.Mesh(barEWGeo, mat);
  barW.position.set(-(rimW - rimThick) / 2, 0.125, 0);

  frameGroup.add(barN, barS, barE, barW);
  frameGroup.userData = { borderMat: mat };
  return frameGroup;
}

export function buildAllBoardTiles3D(boardGroup) {
  context.tilesMeshMap = {};
  context.tileBuildingGroups = {};
  context.activeTileDepressions = {};
  context.tileGroundLightPools = {};
  context.activeTileIlluminations = {};
  context.tileBorderFrames = {};

  BOARD_TILES.forEach(tile => {
    const pos = getTileWorldPosition(tile.id);
    const propState = gameState?.properties?.[tile.id] || null;
    const resolvedOwner = resolveOwnerTheme(propState);
    const isOwned = resolvedOwner.isOwned;
    const ownerTheme = isOwned ? resolvedOwner : null;
    const lightPlayerAccent = ownerTheme ? getLightPlayerAccent(ownerTheme.colorHex, 0.40) : null;
    const boardStyle = matchSettings.boardStyle || 'wood';
    const isCyber = (boardStyle === 'cyberpunk');
    const isElegant = (boardStyle === 'elegant');

    const sideColor = isOwned
      ? new THREE.Color(ownerTheme.colorHex)
      : (isCyber ? new THREE.Color(0x0b1220) : (isElegant ? new THREE.Color(0xfafaf9) : new THREE.Color(0xe2e8f0)));

    const makeSideMat = () => new THREE.MeshStandardMaterial({
      color: sideColor.clone(),
      roughness: isCyber ? 0.28 : (isElegant ? 0.18 : 0.42),
      metalness: isCyber ? 0.85 : (isElegant ? 0.25 : 0.04)
    });
    const sideMat = makeSideMat();
    const isDistrictTile = tile.type === 'city' || tile.type === 'resort';
    const topTex = createTileTexture(tile, propState);
    const emissiveTex = createTileEmissiveTexture(tile, propState);
    const isNight = (currentBulbMode === 'night');
    const topMat = new THREE.MeshStandardMaterial({
      map: topTex,
      bumpMap: createLinenCardstockBumpTexture(),
      bumpScale: isCyber ? 0.008 : 0.018,
      emissiveMap: emissiveTex || null,
      emissive: new THREE.Color(emissiveTex ? 0xffffff : 0x000000),
      emissiveIntensity: emissiveTex ? (isNight ? 0.85 : 0.55) : 0,
      roughness: isCyber ? 0.32 : (isElegant ? 0.48 : 0.72),
      metalness: isCyber ? 0.15 : (isElegant ? 0.06 : 0.02),
      envMapIntensity: isCyber ? 0.45 : 0.16
    });
    const { width: geoW, depth: geoD } = getTileFootprint(tile.id);

    const materials = isDistrictTile
      ? [makeSideMat(), makeSideMat(), topMat, sideMat, makeSideMat(), makeSideMat()]
      : [sideMat, sideMat, topMat, sideMat, sideMat, sideMat];
    applySideFaceMaterials(materials, {
      tile,
      pos,
      isOwned,
      sideColor,
      ownerTheme,
      isCyber,
      isElegant,
      isNight,
      isSunset: currentBulbMode === 'sunset'
    });
    const tileMesh = new THREE.Mesh(new THREE.BoxGeometry(geoW, 0.24, geoD), materials);
    tileMesh.position.set(pos.x, BASE_TILE_Y, pos.z);
    tileMesh.receiveShadow = true;
    tileMesh.castShadow = true;
    tileMesh.userData = {
      tileId: tile.id,
      topMat,
      sideMat,
      occupied: hasPawn(tile.id),
      lastTileVisualKey: getTileVisualKey(tile, propState)
    };

    const borderFrame = createTileBorderFrame(ownerTheme ? ownerTheme.colorHex : '#e2e8f0', geoW, geoD);
    borderFrame.visible = !!isOwned;
    if (isOwned && ownerTheme) {
      const isLocalPlayer = Boolean(propState?.owner != null && propState.owner === gameState?.localPlayerIdx);
      borderFrame.userData.borderMat.emissiveIntensity = isLocalPlayer ? 0.55 : 0.28;
    }
    tileMesh.add(borderFrame);
    context.tileBorderFrames[tile.id] = borderFrame;

    boardGroup.add(tileMesh);
    context.tilesMeshMap[tile.id] = tileMesh;

    const poolGeo = new THREE.PlaneGeometry(geoW - 0.04, geoD - 0.04);
    const poolMat = new THREE.MeshBasicMaterial({
      map: getGroundPoolTexture(),
      color: ownerTheme ? new THREE.Color(ownerTheme.colorHex) : 0xffeedd,
      transparent: true,
      opacity: isOwned ? 0.26 : 0.0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const groundPool = new THREE.Mesh(poolGeo, poolMat);
    groundPool.rotation.x = -Math.PI / 2;
    groundPool.position.set(pos.x, 0.04, pos.z);
    groundPool.visible = false;
    boardGroup.add(groundPool);
    context.tileGroundLightPools[tile.id] = groundPool;

    const bGroup = new THREE.Group();
    bGroup.position.set(pos.x, BASE_BUILDING_Y, pos.z);
    if (pos.side === 1) bGroup.rotation.y = -Math.PI / 2;
    else if (pos.side === 2) bGroup.rotation.y = Math.PI;
    else if (pos.side === 3) bGroup.rotation.y = Math.PI / 2;
    bGroup.userData = { tileId: tile.id };
    if (tile.type === 'chance' || tile.type === 'tax') bGroup.add(createSpecialPiece(tile.type, tileMesh.userData.occupied));
    boardGroup.add(bGroup);
    context.tileBuildingGroups[tile.id] = bGroup;
    context.activeTileDepressions[tile.id] = { currentOffset: 0, targetOffset: 0 };
    context.activeTileIlluminations[tile.id] = { currentIllum: 0 };
  });

  if (!context.tilePressPointLight) {
    context.tilePressPointLight = new THREE.PointLight(0xffeedd, 0, 7.5, 1.8);
    context.tilePressPointLight.position.set(0, 1.2, 0);
    context.tilePressPointLight.visible = false;
    boardGroup.add(context.tilePressPointLight);
  }
}

/**
 * Updates an individual tile's 2D canvas texture and placed 3D building model (Flag / House / Skyscraper).
 * @param {number} tileId
 */
export function refreshTileTextureAndBuildings(tileId) {
  const tile = BOARD_TILES[tileId];
  const mesh = context.tilesMeshMap[tileId];
  if (!tile || !mesh) return;

  const propState = gameState.properties[tile.id] || null;
  const visualKey = getTileVisualKey(tile, propState);
  const topMat = Array.isArray(mesh.material) ? mesh.material[2] : null;
  if (topMat && mesh.userData?.lastTileVisualKey !== visualKey) {
    const newTex = createTileTexture(tile, propState);
    const newEmissiveTex = createTileEmissiveTexture(tile, propState);
    const isNight = (currentBulbMode === 'night');
    const isSunset = (currentBulbMode === 'sunset');

    if (topMat.map) topMat.map.dispose();
    topMat.map = newTex;

    if (topMat.emissiveMap) topMat.emissiveMap.dispose();
    topMat.emissiveMap = newEmissiveTex || null;
    if (topMat.emissive) {
      if (newEmissiveTex && (isNight || isSunset)) {
        topMat.emissive.setHex(0xffffff);
        topMat.emissiveIntensity = isNight ? 0.85 : 0.55;
      } else {
        topMat.emissive.setHex(0x000000);
        topMat.emissiveIntensity = 0;
      }
    }
    topMat.needsUpdate = true;
    mesh.userData.occupied = hasPawn(tileId);
    mesh.userData.lastTileVisualKey = visualKey;
  }
  const isNight = (currentBulbMode === 'night');
  const isSunset = (currentBulbMode === 'sunset');

  const resolvedOwner = resolveOwnerTheme(propState);
  const isOwned = resolvedOwner.isOwned;
  const ownerPlayer = resolvedOwner.ownerPlayer;
  const ownerColor = resolvedOwner.charColor;
  const ownerTheme = isOwned ? resolvedOwner : null;
  const lightPlayerAccent = ownerTheme ? getLightPlayerAccent(ownerTheme.colorHex, 0.40) : null;

  const boardStyle = matchSettings.boardStyle || 'wood';
  const isCyber = (boardStyle === 'cyberpunk');
  const isElegant = (boardStyle === 'elegant');

  const sideColor = isOwned
    ? new THREE.Color(ownerTheme.colorHex)
    : (isCyber ? new THREE.Color(0x0b1220) : (isElegant ? new THREE.Color(0xfafaf9) : new THREE.Color(0xe2e8f0)));

  if (Array.isArray(mesh.material)) {
    const pos = getTileWorldPosition(tileId);
    applySideFaceMaterials(mesh.material, {
      tile,
      pos,
      isOwned,
      sideColor,
      ownerTheme,
      isCyber,
      isElegant,
      isNight,
      isSunset
    });
  }

  const frame = context.tileBorderFrames[tileId];
  const isFestival = Boolean(propState?.festivalBoost);
  if (frame && frame.userData?.borderMat) {
    if (isOwned && ownerTheme) {
      frame.visible = true;
      const borderHex = isFestival ? '#f59e0b' : ownerTheme.colorHex;
      frame.userData.borderMat.color.setStyle(borderHex);
      frame.userData.borderMat.emissive.setStyle(borderHex);
      const isLocalPlayer = Boolean(propState?.owner != null && propState.owner === gameState?.localPlayerIdx);
      if (isFestival) {
        frame.userData.borderMat.emissiveIntensity = 1.05;
      } else if (isNight) {
        frame.userData.borderMat.emissiveIntensity = isLocalPlayer ? 1.15 : 0.85;
      } else if (isSunset) {
        frame.userData.borderMat.emissiveIntensity = isLocalPlayer ? 0.75 : 0.50;
      } else {
        frame.userData.borderMat.emissiveIntensity = isLocalPlayer ? 0.55 : 0.28;
      }
    } else {
      frame.visible = false;
      frame.userData.borderMat.emissiveIntensity = 0;
    }
  }

  const pool = context.tileGroundLightPools[tileId];
  if (pool && pool.material) {
    if (isFestival) {
      pool.visible = true;
      pool.material.color?.setStyle?.('#f59e0b');
      pool.material.opacity = isNight ? 0.55 : 0.35;
    } else {
      pool.visible = false;
      pool.material.opacity = 0;
    }
  }

  if ([0, 8, 16, 24].includes(tileId)) return;

  const bGroup = context.tileBuildingGroups[tileId];
  if (!bGroup || tile.type === 'chance' || tile.type === 'tax') return;
  while (bGroup.children.length > 0) {
    const child = bGroup.children[0];
    disposeHierarchy(child);
    bGroup.remove(child);
  }
  const pos = getTileWorldPosition(tileId);
  if (pos.side === 1) bGroup.rotation.y = -Math.PI / 2;
  else if (pos.side === 2) bGroup.rotation.y = Math.PI;
  else if (pos.side === 3) bGroup.rotation.y = Math.PI / 2;
  else bGroup.rotation.y = 0;

  if (tile.type === 'resort') {
    const isOwned = Boolean(propState && propState.owner !== null);
    const resortOwnerColor = isOwned ? ownerColor : null;
    const resortMesh = createDetailedResortMesh(resortOwnerColor, isOwned, { boardEdition: matchSettings.boardEdition, id: tile.id });
    resortMesh.position.set(0, 0, -1.35);
    bGroup.add(resortMesh);
    if (isOwned) {
      animatedBuildingPopups.push({ mesh: resortMesh, startTime: performance.now(), duration: 420, targetScale: 1.0 });
    }
    return;
  }

  if (!propState || propState.owner === null) return;

  const lvl = propState.level || 0;
  const customOwner = (typeof propState.owner === 'number') ? matchSettings?.customPlayers?.[propState.owner] : null;
  const buildingSkin = (customOwner || ownerPlayer)?.buildingSkin || 'bldg_classic';

  if (lvl === 0) {
    const flagMesh = createDetailedFlagMesh(ownerColor);
    // Flag placed cleanly at top-left rim so pole plinth never encroaches on property text
    flagMesh.position.set(-0.48, 0, -1.35);
    flagMesh.scale.set(0.01, 0.01, 0.01);
    bGroup.add(flagMesh);
    animatedBuildingPopups.push({ mesh: flagMesh, startTime: performance.now(), duration: 400, targetScale: BOARD_FLAG_SCALE });
  } else if (lvl >= 1 && lvl <= 3) {
    const hGroup = createDetailedHouseMesh(ownerColor, lvl - 1, buildingSkin);
    // House sits comfortably on upper rim of tile with generous margin
    hGroup.position.set(0, 0, -1.35);
    hGroup.scale.set(0.01, 0.01, 0.01);
    bGroup.add(hGroup);
    animatedBuildingPopups.push({ mesh: hGroup, startTime: performance.now(), duration: 420, targetScale: 0.92 });
  } else if (lvl >= 4) {
    const towerGroup = createDetailedSkyscraperMesh(ownerColor, buildingSkin);
    // Skyscraper sits at upper rim with balanced height that leaves city name fully clear
    towerGroup.position.set(0, 0, -1.35);
    towerGroup.scale.set(0.01, 0.01, 0.01);
    bGroup.add(towerGroup);
    animatedBuildingPopups.push({ mesh: towerGroup, startTime: performance.now(), duration: 480, targetScale: 0.85 });
  }

  if (isFestival && typeof document !== 'undefined') {
    const sprite = createFestivalBadgeSprite();
    if (sprite) {
      const yOffset = lvl >= 4 ? 3.55 : (lvl >= 1 ? 2.45 : 1.95);
      sprite.position.set(0, yOffset, -1.35);
      bGroup.add(sprite);
    }
  }
}

function createFestivalBadgeSprite() {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 192;
    canvas.height = 72;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(6, 6, 180, 60, 30);
    else ctx.rect(6, 6, 180, 60);
    ctx.fill();
    ctx.strokeStyle = '#fffbeb';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = '#0b1120';
    ctx.font = '900 32px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🎪 2×', 96, 37);

    if (!cachedFestivalSpriteTex) {
      const tex = new THREE.CanvasTexture(canvas);
      cachedFestivalSpriteTex = configureCrispTexture(tex, { isColor: true });
    }
    const mat = new THREE.SpriteMaterial({ map: cachedFestivalSpriteTex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(1.65, 0.62, 1);
    return sprite;
  } catch (_) {
    return null;
  }
}

export const updateTileMesh = refreshTileTextureAndBuildings;

/**
 * Refreshes a tile and all sibling tiles in its color group so 2x monopoly rent updates across the entire set.
 * @param {number} tileId
 */
export function refreshTileAndGroup(tileId) {
  refreshTilesAndGroups([tileId]);
}

/**
 * Refreshes a batch of tiles and their color-group siblings once each, after all state mutations complete.
 * @param {Iterable<number>} tileIds
 */
export function refreshTilesAndGroups(tileIds) {
  const toRefresh = new Set();
  for (const tileId of tileIds) {
    toRefresh.add(tileId);
    const tile = BOARD_TILES[tileId];
    if (!tile?.group) continue;
    for (const sibling of BOARD_TILES) {
      if (sibling.group === tile.group) toRefresh.add(sibling.id);
    }
  }
  for (const id of toRefresh) {
    refreshTileTextureAndBuildings(id);
  }
}

/**
 * Refreshes textures, side colors, and materials across board tiles progressively across frames
 * so Morning/Sunset/Night transitions never hitch the main thread.
 * @param {{ immediate?: boolean }} [opts]
 */
export function refreshAllTileTexturesAndMaterials(opts = {}) {
  const edition = matchSettings?.boardEdition || 'world';
  refreshCornerLandmarks3D(edition);
  if (context.lastDioramaEdition !== edition) {
    context.lastDioramaEdition = edition;
    updateDioramaCenterForEdition(edition);
  }

  if (pendingTileRefreshRaf && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(pendingTileRefreshRaf);
    pendingTileRefreshRaf = 0;
  }

  if (opts?.immediate || typeof requestAnimationFrame !== 'function') {
    BOARD_TILES.forEach(tile => {
      refreshTileTextureAndBuildings(tile.id);
    });
    return;
  }

  const queue = BOARD_TILES.map(t => t.id);
  let cursor = 0;
  const BATCH_SIZE = 6;

  function stepBatch() {
    const end = Math.min(cursor + BATCH_SIZE, queue.length);
    for (; cursor < end; cursor++) {
      refreshTileTextureAndBuildings(queue[cursor]);
    }
    if (cursor < queue.length) {
      pendingTileRefreshRaf = requestAnimationFrame(stepBatch);
    } else {
      pendingTileRefreshRaf = 0;
    }
  }

  stepBatch();
}

// Automatically re-render board tile textures when Day / Sunset / Night mode changes
setLightingThemeCallback(() => {
  refreshAllTileTexturesAndMaterials();
});
