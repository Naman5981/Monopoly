/**
 * three/board/coords.js
 * Geometric layout constants and Cartesian board-coordinate calculations.
 */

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
 * @returns {{ x: number, z: number }}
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
    return cornerOffsets[playerIdx % cornerOffsets.length];
  }

  const pos = getTileWorldPosition(tileId);
  const spreadVariants = [-0.65, 0.65, -0.40, 0.40, -0.15, 0.15, -0.82, 0.82];
  const spread = spreadVariants[playerIdx % spreadVariants.length];
  const curbDist = 0.85; // positioned towards the inner avenue curb

  if (pos.side === 0) return { x: spread, z: -curbDist };
  if (pos.side === 1) return { x: curbDist, z: spread };
  if (pos.side === 2) return { x: spread, z: curbDist };
  return { x: -curbDist, z: spread };
}

/**
 * Returns the Y-axis rotation in radians required for an object on a tile to face the center/street.
 * @param {number} tileId
 * @returns {number}
 */
export function getTileFacingAngle(tileId) {
  const pos = getTileWorldPosition(tileId);
  if (pos.side === 0) return -Math.PI / 2;
  if (pos.side === 1) return Math.PI;
  if (pos.side === 2) return Math.PI / 2;
  return 0;
}
