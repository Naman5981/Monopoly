import * as THREE from 'three';
import { context } from '../core/context.js';
import { disposeHierarchy } from '../core/dispose.js';
import { BASE_BUILDING_Y, getPawnTileOffset, getTileFacingAngle, getTileWorldPosition } from '../board/coords.js';
import { updateSpeechBubbleScreenPosition } from './speech.js';
import { flightStepDuration } from './movement.js';
import { isReducedMotion } from '../../ui/anim/common.js';

export const ISLAND_TILE = 8;

export function detentionRoute(origin, playerIdx) {
  const steps = (ISLAND_TILE - origin + 32) % 32;
  return Array.from({ length: steps + 1 }, (_, step) => {
    const tile = (origin + step) % 32;
    const center = getTileWorldPosition(tile);
    const offset = getPawnTileOffset(tile, playerIdx);
    return { tile, x: center.x + offset.x, z: center.z + offset.z };
  });
}

function createStorm(desert) {
  const storm = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({ color: desert ? 0xffb342 : 0x63e6ff });
  for (let i = 0; i < 7; i++) {
    const ribbon = new THREE.Mesh(new THREE.TorusGeometry(.65 + i * .074, .027, 6, 40, 4.3), material);
    ribbon.position.y = .13 + i * .33;
    ribbon.rotation.set(Math.PI / 2 + .14, 0, i * 2);
    storm.add(ribbon);
  }
  return storm;
}

export function sampleStorm(route, progress) {
  const distance = progress * (route.length - 1);
  const step = Math.floor(distance);
  const from = route[step];
  const to = route[step + 1] ?? from;
  const blend = (1 - Math.cos(Math.PI * (distance - step))) / 2;
  const lift = Math.min(1, distance, route.length - 1 - distance);
  return {
    x: THREE.MathUtils.lerp(from.x, to.x, blend),
    z: THREE.MathUtils.lerp(from.z, to.z, blend),
    height: 2 * Math.sin(lift * Math.PI / 2)
  };
}

function drawStorm({ pawn, storm, route }, progress) {
  const { x, z, height } = sampleStorm(route, progress);
  pawn.position.set(x, BASE_BUILDING_Y + height, z);
  const facing = THREE.MathUtils.lerp(getTileFacingAngle(route[0].tile), getTileFacingAngle(ISLAND_TILE), progress);
  pawn.rotation.y = facing + progress * Math.PI * 4;
  storm.position.copy(pawn.position);
  storm.rotation.y = progress * 20;
  storm.scale.setScalar(height / 2);
  updateSpeechBubbleScreenPosition();
}

export async function animateStormCapture({ playerIdx, origin, desert, active }) {
  const pawn = context.playerMeshes[playerIdx];
  if (globalThis.__WT_TEST__ || !pawn?.parent || origin === ISLAND_TILE || isReducedMotion()) return;
  const route = detentionRoute(origin, playerIdx);
  const steps = route.length - 1;
  const duration = steps * flightStepDuration(steps);
  const storm = createStorm(desert);
  pawn.parent.add(storm);
  const start = performance.now();
  try {
    while (true) {
      const now = await new Promise(resolve => requestAnimationFrame(resolve));
      if (!active() || pawn !== context.playerMeshes[playerIdx]) return;
      const progress = THREE.MathUtils.clamp((now - start) / duration, 0, 1);
      drawStorm({ pawn, storm, route }, progress);
      if (progress === 1) break;
    }
  } finally {
    storm.removeFromParent();
    disposeHierarchy(storm);
  }
}
