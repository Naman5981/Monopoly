import { getTileWorldPosition } from './coords.js';

export function forwardTileRoute(origin, destination, tileCount) {
  const steps = (destination - origin + tileCount) % tileCount;
  return Array.from({ length: steps + 1 }, (_, step) => (origin + step) % tileCount);
}

export function routePoints({ origin, destination, tileCount, getOffset }) {
  return forwardTileRoute(origin, destination, tileCount).map(tile => {
    const { x, z } = getTileWorldPosition(tile);
    const offset = getOffset(tile);
    return { tile, x: x + offset.x, z: z + offset.z };
  });
}
