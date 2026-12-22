/**
 * three/board/tiles/cityTileRenderer.js
 * 2D Canvas rendering for City and Resort real-estate tiles.
 */

import { GROUP_META, PLAYER_THEMES } from '../../../game/data.js';
import { gameState, matchSettings } from '../../../game/state.js';
import { fmtMoney } from '../../../game/utils.js';
import { calculateTileRent } from '../../../game/rules.js';
import { BOARD_FONT_FAMILY, drawCadastralGrid, drawWhiteNeonText, drawCrispNeonPrice, fillRoundRect } from './canvasUtils.js';

/**
 * Resolves full owner theme metadata (colorHex, charColor, ownerPlayer) for a tile,
 * respecting Team Mode (Red #ef4444 / Blue #3b82f6) and Solo custom colors.
 * @param {object|null} propState
 * @returns {{ isOwned: boolean, ownerPlayer: object|null, colorHex: string, charColor: number }}
 */
export function resolveOwnerTheme(propState) {
  const ownerIdx = propState?.owner;
  const isOwned = Boolean(ownerIdx !== null && ownerIdx !== undefined && gameState?.players?.[ownerIdx]);
  if (!isOwned) {
    return { isOwned: false, ownerPlayer: null, colorHex: '#b91c1c', charColor: 0x6366f1 };
  }
  const ownerPlayer = gameState.players[ownerIdx];
  const theme = PLAYER_THEMES[ownerIdx] || null;
  const isTeam = Boolean(matchSettings?.teamMode);
  const teamId = ownerPlayer.teamId !== undefined ? ownerPlayer.teamId : (ownerIdx % 2);
  const colorHex = isTeam ? (teamId === 0 ? '#ef4444' : '#3b82f6') : (ownerPlayer.colorHex || theme?.colorHex || '#3b82f6');
  const charColor = isTeam ? (teamId === 0 ? 0xef4444 : 0x3b82f6) : (ownerPlayer.charColor ?? theme?.charColor ?? 0x6366f1);
  return { isOwned: true, ownerPlayer, colorHex, charColor };
}

/**
 * Resolves the owner theme color for on-tile rent price text.
 * @param {object|null} propState
 * @returns {string}
 */
export function getOwnerThemeColor(propState) {
  return resolveOwnerTheme(propState).colorHex;
}

/**
 * Draws the persistent '🎪 2× FESTIVAL' capsule badge on boosted city/resort tiles.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} [badgeY=320]
 */
export function drawFestivalBadge(ctx, badgeY = 298) {
  const badgeW = 270;
  const badgeH = 44;
  const badgeX = 256 - badgeW / 2;

  ctx.save();
  ctx.fillStyle = '#f59e0b';
  ctx.shadowColor = 'rgba(245, 158, 11, 0.55)';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(badgeX, badgeY, badgeW, badgeH, badgeH / 2);
  else ctx.rect(badgeX, badgeY, badgeW, badgeH);
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 3;
  ctx.stroke?.();

  ctx.fillStyle = '#0b1120';
  ctx.font = `900 22px ${BOARD_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🎪 2× FESTIVAL', 256, badgeY + badgeH / 2 + 1);
  ctx.restore();
}

export function drawFestivalCornerSash(ctx) {
  if (!ctx) return;
  ctx.save();
  ctx.translate(415, 75);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#b45309';
  ctx.fillRect(-100, -18, 200, 36);
  ctx.fillStyle = '#fef08a';
  ctx.font = `900 20px ${BOARD_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('2× RENT', 0, 1);
  ctx.restore();
}

/**
 * Backwards-compatible export for tests.
 */
export function drawUnownedPill(ctx, isCyber) {
  // Kept unowned tiles clean and pristine without cluttering placeholder stickers
  if (!ctx) return;
  ctx.save?.();
  ctx.restore?.();
}

function drawRentFade(ctx, centerY) {
  if (typeof ctx.createRadialGradient !== 'function') return;
  ctx.save();
  ctx.translate(256, centerY);
  ctx.scale(1.48, 0.74);
  const fade = ctx.createRadialGradient(0, 0, 8, 0, 0, 185);
  fade.addColorStop(0.00, 'rgba(255, 255, 255, 0.94)');
  fade.addColorStop(0.15, 'rgba(255, 255, 255, 0.89)');
  fade.addColorStop(0.28, 'rgba(255, 255, 255, 0.78)');
  fade.addColorStop(0.40, 'rgba(255, 255, 255, 0.62)');
  fade.addColorStop(0.52, 'rgba(255, 255, 255, 0.44)');
  fade.addColorStop(0.64, 'rgba(255, 255, 255, 0.27)');
  fade.addColorStop(0.76, 'rgba(255, 255, 255, 0.14)');
  fade.addColorStop(0.88, 'rgba(255, 255, 255, 0.05)');
  fade.addColorStop(1.00, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = fade;
  ctx.beginPath();
  ctx.arc(0, 0, 185, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPropertyTitleAndPrice(ctx, { tile, propState, isOwned, isCyber, occupied }) {
  const nameLen = tile.name.length;
  const fullSize = nameLen <= 6 ? 88 : (nameLen <= 9 ? 74 : (nameLen <= 11 ? 62 : 52));
  const nameFontSize = occupied ? Math.min(60, fullSize) : fullSize;
  const nameFont = `900 ${nameFontSize}px ${BOARD_FONT_FAMILY}`;
  const maxTextW = isOwned ? 424 : 452;

  const valStr = isOwned ? fmtMoney(calculateTileRent(tile.id)) : fmtMoney(tile.price);
  const valLen = valStr.length;
  const isFestivalBoost = Boolean(isOwned && propState?.festivalBoost);
  const priceSize = valLen <= 4 ? 122 : (valLen <= 5 ? 110 : (valLen <= 6 ? 98 : 86));
  const valFontSize = occupied ? Math.min(isFestivalBoost ? 84 : 98, priceSize) : priceSize;
  const valFont = `900 ${valFontSize}px ${BOARD_FONT_FAMILY}`;

  const nameY = occupied ? (isFestivalBoost ? 306 : 323) : (isOwned ? 242 : 210);
  const valY = occupied ? (isFestivalBoost ? 419 : 406) : (isFestivalBoost ? 402 : (isOwned ? 378 : 368));
  if (isFestivalBoost) {
    drawFestivalCornerSash(ctx);
    drawFestivalBadge(ctx, occupied ? 334 : 294);
    drawWhiteNeonText(ctx, tile.name, 256, nameY, nameFont, maxTextW);
    drawCrispNeonPrice(ctx, valStr, 256, valY, valFont, '#fde047');
    return;
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (isOwned) drawRentFade(ctx, valY);

  // High-contrast City Name
  ctx.strokeStyle = isCyber ? '#020617' : '#ffffff';
  ctx.lineWidth = 10;
  ctx.font = nameFont;
  ctx.strokeText(tile.name, 256, nameY, maxTextW);
  ctx.fillStyle = isCyber ? '#ffffff' : '#020617';
  ctx.fillText(tile.name, 256, nameY, maxTextW);

  ctx.font = valFont;
  if (isOwned) {
    ctx.fillStyle = '#020617';
    ctx.fillText(valStr, 256, valY + 2, 360);
    return;
  }

  ctx.save();
  ctx.fillStyle = isCyber ? '#0f172a' : '#dcfce7';
  ctx.strokeStyle = isCyber ? '#38bdf8' : '#059669';
  ctx.lineWidth = 5;
  fillRoundRect(ctx, 46, valY - 56, 420, 112, 22, true, true);
  ctx.restore();

  ctx.fillStyle = isCyber ? '#38bdf8' : '#064e3b';
  ctx.fillText(valStr, 256, valY + 2, 392);
}

export function drawCityTile(ctx, tile, propState, isOwned, isNight, occupied, isCyber) {
  const groupColor = (tile.group && GROUP_META[tile.group]) ? GROUP_META[tile.group].hex : '#38bdf8';

  drawCadastralGrid(ctx, isCyber);

  // Top Group Color Strip (clear of 26px owner border & 3D buildings when owned)
  const stripX = isOwned ? 28 : 16;
  const stripY = isOwned ? 28 : 16;
  const stripW = isOwned ? 456 : 480;
  const stripH = isOwned ? 80 : 76;
  const dividerColor = (isCyber || isNight || Boolean(propState?.festivalBoost)) ? '#fde047' : '#0f172a';

  ctx.fillStyle = groupColor;
  ctx.fillRect(stripX, stripY, stripW, stripH);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.fillRect(stripX, stripY, stripW, 6);
  ctx.fillStyle = dividerColor;
  ctx.fillRect(stripX, stripY + stripH, stripW, 5);

  // Bottom District Color Footer Bar (360° visibility when camera rotates behind skyscrapers)
  const footerY = isOwned ? 464 : 474;
  const footerH = isOwned ? 18 : 22;
  ctx.fillStyle = groupColor;
  ctx.fillRect(stripX, footerY, stripW, footerH);
  ctx.fillStyle = dividerColor;
  ctx.fillRect(stripX, footerY - 4, stripW, 4);

  drawPropertyTitleAndPrice(ctx, { tile, propState, isOwned, isCyber, occupied });
}

export function drawResortTile(ctx, tile, propState, isOwned, isNight, occupied, isCyber) {
  const resortColor = '#0ea5e9';
  const bgInset = isOwned ? 29 : 22;

  if (!isCyber) {
    if (!isOwned) {
      const bgGrad = ctx.createLinearGradient(0, bgInset, 0, 512 - bgInset);
      bgGrad.addColorStop(0, '#f0fdfa');
      bgGrad.addColorStop(0.35, '#f8fafc');
      bgGrad.addColorStop(1, '#fefce8');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(bgInset, bgInset, 512 - bgInset * 2, 512 - bgInset * 2);
    }

    // Subtle tropical wave contours along upper margin
    ctx.strokeStyle = isOwned ? 'rgba(255, 255, 255, 0.45)' : 'rgba(14, 165, 233, 0.22)';
    ctx.lineWidth = 3;
    for (let w = 0; w < 3; w++) {
      ctx.beginPath();
      ctx.arc(100 + w * 156, 120, 56, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }
  } else {
    drawCadastralGrid(ctx, isCyber);
  }

  // Top Resort Header Strip (clear of 26px owner border when owned)
  const stripX = isOwned ? 28 : 16;
  const stripY = isOwned ? 28 : 16;
  const stripW = isOwned ? 456 : 480;
  ctx.fillStyle = resortColor;
  ctx.fillRect(stripX, stripY, stripW, 58);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.40)';
  ctx.fillRect(stripX, stripY, stripW, 7);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(stripX, stripY + 58, stripW, 4);

  // Header Title
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 30px ${BOARD_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RESORT', 256, stripY + 29);

  drawPropertyTitleAndPrice(ctx, { tile, propState, isOwned, isCyber, occupied });
}
