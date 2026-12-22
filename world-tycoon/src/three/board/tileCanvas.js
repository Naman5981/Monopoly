/**
 * three/board/tileCanvas.js
 * High-performance, synchronous Canvas 2D texture generator for World Tycoon board tiles.
 * 
 * Clean Code Architecture:
 * - Low-level vector icons & neon typography: ./tiles/canvasUtils.js
 * - Real-estate city & resort rendering: ./tiles/cityTileRenderer.js
 * - Special, tax, chance & corner rendering: ./tiles/specialTileRenderer.js
 * - High-level texture & emissive map composition: tileCanvas.js (facade)
 */

import { matchSettings } from '../../game/state.js';
import { hasPawn, getTileWorldPosition, getWorldCornerArtSide } from './coords.js';
import { currentBulbMode } from '../core/lighting.js';

import { drawCityTile, drawResortTile, resolveOwnerTheme } from './tiles/cityTileRenderer.js';
import { drawSpecialPanel, drawChanceTile, drawTaxTile, drawCornerTile } from './tiles/specialTileRenderer.js';
import { drawRajasthanCornerFace } from './tiles/rajasthanCornerFace.js';
import { drawWorldCornerFace } from './tiles/worldCornerFace.js';

export * from './tiles/canvasUtils.js';
export * from './tiles/cityTileRenderer.js';
export * from './tiles/specialTileRenderer.js';

/* ─────────────────────────────────────────────────────────────────────────────
   PUBLIC CANVAS TEXTURE GENERATOR
───────────────────────────────────────────────────────────────────────────── */

/**
 * Draws the entire tile face synchronously to a 512x512 canvas.
 * @param {HTMLCanvasElement} canvas
 * @param {object} tile
 * @param {object} propState
 */
export function drawTileToCanvas(canvas, tile, propState, isUpright = false) {
  const ctx = canvas.getContext('2d');
  const scaleFactor = (canvas?.width && canvas.width >= 1024) ? (canvas.width / 512) : 1;
  if (scaleFactor !== 1 && typeof ctx.save === 'function' && typeof ctx.scale === 'function') {
    ctx.save();
    ctx.scale(scaleFactor, scaleFactor);
  }
  ctx.clearRect(0, 0, 512, 512);

  const boardStyle = matchSettings.boardStyle || 'wood';
  const isCyber = boardStyle === 'cyberpunk';
  const isElegant = boardStyle === 'elegant';
  const bulbMode = currentBulbMode || matchSettings?.lightingTheme || 'day';
  const isNight = bulbMode === 'night';
  const isSunset = bulbMode === 'sunset';

  // The owner color extends under the frame and district bands.
  const isFestivalBoost = Boolean(propState?.festivalBoost);
  const { isOwned, colorHex: ownerColor } = resolveOwnerTheme(propState);
  const bgFill = isCyber ? '#080d1a' : (isElegant ? '#f8f7f4' : '#f6f1e6');

  if (isOwned) {
    ctx.fillStyle = ownerColor;
  } else if (isFestivalBoost && typeof ctx.createRadialGradient === 'function') {
    const festGrad = ctx.createRadialGradient(256, 260, 40, 256, 260, 320);
    festGrad.addColorStop(0, '#451a03');
    festGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = festGrad;
  } else {
    ctx.fillStyle = bgFill;
  }
  ctx.fillRect(0, 0, 512, 512);

  // Owned tiles have a matching 3D frame. Festival boosts keep their gold outline.
  if (isOwned && isFestivalBoost) {
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 26;
    ctx.strokeRect(13, 13, 486, 486);
  } else if (!isOwned) {
    if (isCyber) {
      ctx.strokeStyle = '#00f5ff';
      ctx.lineWidth = 10;
      ctx.strokeRect(7, 7, 498, 498);
      ctx.strokeStyle = '#d946ef';
      ctx.lineWidth = 3;
      ctx.strokeRect(16, 16, 480, 480);
    } else if (isElegant) {
      ctx.strokeStyle = '#d4af37';
      ctx.lineWidth = 12;
      ctx.strokeRect(7, 7, 498, 498);
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3;
      ctx.strokeRect(16, 16, 480, 480);
    } else {
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, 498, 498);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 4;
      ctx.strokeRect(20, 20, 472, 472);
    }

    // Skeuomorphic inner bevel highlight (top-left) and edge shadow (bottom-right)
    ctx.fillStyle = isCyber ? 'rgba(56, 189, 248, 0.25)' : 'rgba(255, 255, 255, 0.72)';
    ctx.fillRect(22, 22, 468, 4);
    ctx.fillRect(22, 22, 4, 468);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
    ctx.fillRect(22, 486, 468, 4);
    ctx.fillRect(486, 22, 4, 468);
  }

  // 3. Tile rotation facing center/street (only on board; screen-facing flyout remains 100% upright)
  if (!isUpright) {
    const side = tile.type === 'worldtour'
      ? getWorldCornerArtSide(tile.id)
      : getTileWorldPosition(tile.id).side;
    ctx.save();
    ctx.translate(256, 256);
    if (side === 1) ctx.rotate(Math.PI / 2);
    else if (side === 2) ctx.rotate(Math.PI);
    else if (side === 3) ctx.rotate(-Math.PI / 2);
    ctx.translate(-256, -256);
  }

  const occupied = !isUpright && hasPawn(tile.id);
  // 4. Inner Content
  if (tile.type === 'city') {
    drawCityTile(ctx, tile, propState, isOwned, isNight, occupied, isCyber);
  } else if (tile.type === 'resort') {
    drawResortTile(ctx, tile, propState, isOwned, isNight, occupied, isCyber);
  } else if (!isUpright && (tile.type === 'chance' || tile.type === 'tax')) {
    drawSpecialPanel(ctx, tile, isCyber);
  } else if (tile.type === 'chance') {
    drawChanceTile(ctx, isCyber);
  } else if (tile.type === 'tax') {
    drawTaxTile(ctx, tile, isCyber);
  } else if (!isUpright && matchSettings.boardEdition === 'rajasthan') {
    drawRajasthanCornerFace(ctx, tile);
  } else if (isUpright || !drawWorldCornerFace(ctx, tile)) {
    drawCornerTile(ctx, tile, isCyber);
  }

  if (!isUpright) {
    ctx.restore();
  }
  if (scaleFactor !== 1 && typeof ctx.restore === 'function') {
    ctx.restore();
  }
}

/**
 * Generates a high-intensity emissive map texture for owned city/resort tiles in night/sunset modes.
 * In Three.js MeshStandardMaterial, this texture physically emits light in the 3D scene:
 * - Pure black (#000000) for the card background (zero light emission).
 * - Glowing pure white (#ffffff) with soft bloom for City Name and Rent.
 * @param {object} tile
 * @param {object} propState
 * @returns {THREE.CanvasTexture|null}
 */
export function createTileEmissiveTexture(_tile, _propState) {
  // Diffuse canvas texture (drawTileToCanvas) provides 100% crisp, self-contained typography
  // and multi-layered neon glow shadows without dual-map kerning offsets or text doubling glitches.
  return null;
}
