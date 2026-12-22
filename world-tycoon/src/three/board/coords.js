/**
 * three/board/coords.js
 * Geometric layout constants and Cartesian board-coordinate calculations.
 */
import { gameState } from '../../game/state.js';

export const STEP = 3.15;
export const HALF_SPAN = 4 * STEP; // 12.6
export const BASE_TILE_Y = 0.34;
export const BASE_BUILDING_Y = 0.46;
export const TILE_WIDTH = 2.96;
export const TILE_DEPTH = 3.60;
export const CORNER_TILE_SIZE = 3.50;

const TILES_PER_SIDE = 8;
const SIDE_SPAN = 2 * HALF_SPAN;
const TILE_GAP = (SIDE_SPAN - CORNER_TILE_SIZE - (TILES_PER_SIDE - 1) * TILE_WIDTH) / TILES_PER_SIDE;

function getSideDistance(index) {
  if (index === 0 || index === TILES_PER_SIDE) return index === 0 ? 0 : SIDE_SPAN;
  return (CORNER_TILE_SIZE + TILE_WIDTH) / 2 + TILE_GAP + (index - 1) * (TILE_WIDTH + TILE_GAP);
}

export function hasPawn(tileId) {
  return gameState.players.some(player => !player.bankrupt && player.position === tileId);
}

function isCornerTile(tileId) {
  return tileId % TILES_PER_SIDE === 0;
}

export function getTileFootprint(tileId) {
  if (isCornerTile(tileId)) return { width: CORNER_TILE_SIZE, depth: CORNER_TILE_SIZE };
  const { side } = getTileWorldPosition(tileId);
  return side % 2 === 0
    ? { width: TILE_WIDTH, depth: TILE_DEPTH }
    : { width: TILE_DEPTH, depth: TILE_WIDTH };
}

export function getWorldCornerArtSide(tileId) {
  // World Tour reads from the Zurich side in the default board view.
  return tileId === 24 ? 3 : getTileWorldPosition(tileId).side;
}

/**
 * Calculates world-space (x, z) coordinates and the board side (0 to 3) for any tile ID (0 to 31).
 * @param {number} id - Tile ID on the board
 * @returns {{ x: number, z: number, side: number }}
 */
export function getTileWorldPosition(id) {
  if (id >= 0 && id <= 8) {
    return { x: HALF_SPAN - getSideDistance(id), z: HALF_SPAN, side: 0 };
  }
  if (id >= 8 && id <= 16) {
    return { x: -HALF_SPAN, z: HALF_SPAN - getSideDistance(id - 8), side: 1 };
  }
  if (id >= 16 && id <= 24) {
    return { x: -HALF_SPAN + getSideDistance(id - 16), z: -HALF_SPAN, side: 2 };
  }
  return { x: HALF_SPAN, z: -HALF_SPAN + getSideDistance(id - 24), side: 3 };
}

/**
 * Calculates dedicated curbside pawn standing offsets so pawns never step on or cover deed text.
 * @param {number} tileId
 * @param {number} playerIdx
 * @returns {{ x: number, z: number, scale: number, lift: number }}
 */
export function getPawnTileOffset(tileId, playerIdx = 0) {
  if (isCornerTile(tileId)) {
    const cornerOffsets = [
      { x: -0.45, z: 0.45 },
      { x: 0.45, z: 0.45 },
      { x: -0.45, z: -0.45 },
      { x: 0.45, z: -0.45 },
      { x: -0.52, z: 0.0 },
      { x: 0.52, z: 0.0 },
      { x: 0.0, z: 0.52 },
      { x: 0.0, z: -0.52 }
    ];
    return { ...cornerOffsets[playerIdx % cornerOffsets.length], scale: 0.775, lift: 0 };
  }

  const seats = gameState.players.flatMap((player, seat) =>
    seat === playerIdx || (!player.bankrupt && player.position === tileId) ? [seat] : []);
  const count = Math.max(1, seats.length);
  const rank = Math.max(0, seats.indexOf(playerIdx));
  const crowded = count > 4;
  const columns = crowded ? Math.ceil(count / 2) : count;
  const front = rank >= columns;
  const width = front ? count - columns : columns;
  const stride = Math.min(0.84, 2.72 / columns);
  const stagger = crowded ? (front ? -0.093 : 0.093) : 0;
  const spread = (rank % columns - (width - 1) / 2) * stride + stagger;
  const depth = crowded ? (front ? 0.067 : -0.54) : -0.22;
  const scale = crowded ? 0.513 : (count === 4 ? 0.69 : 0.775);
  const lift = crowded && !front ? 0.309 : 0;
  const { side } = getTileWorldPosition(tileId);
  const x = [spread, -depth, -spread, depth][side];
  const z = [depth, spread, -depth, -spread][side];
  return { x, z, scale, lift };
}

/**
 * Returns the Y-axis rotation in radians required for an object on a tile to face the printed tile label.
 * @param {number} tileId
 * @returns {number}
 */
export function getTileFacingAngle(tileId) {
  const pos = getTileWorldPosition(tileId);
  if (!isCornerTile(tileId)) return -pos.side * Math.PI / 2;
  if (pos.side === 0) return -Math.PI / 2;
  if (pos.side === 1) return Math.PI;
  if (pos.side === 2) return Math.PI / 2;
  return 0;
}
