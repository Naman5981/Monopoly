/**
 * three/assets/landmarks.js
 * Corner landmark placement and legacy models used by the Rajasthan board.
 */

import * as THREE from 'three';
import { context } from '../core/context.js';
import { disposeHierarchy } from '../core/dispose.js';
import { getTileWorldPosition, getWorldCornerArtSide, BASE_BUILDING_Y } from '../board/coords.js';
import { matchSettings } from '../../game/state.js';
import { buildWorldCornerLandmark } from './worldCornerModels.js';
import { buildIslandLandmark3D, buildStartLandmark3D } from './legacyStartIslandLandmarks.js';
import { buildFlightTerminalLandmark3D, buildFestivalPlazaLandmark3D } from './legacyFestivalFlightLandmarks.js';

export * from './legacyStartIslandLandmarks.js';
export * from './legacyFestivalFlightLandmarks.js';

function tagLandmarkTileId(group, tileId) {
  if (!group) return;
  group.userData.tileId = tileId;
  group.traverse(child => {
    if (child.isMesh || child.isGroup) {
      child.userData.tileId = tileId;
    }
  });
}

const legacyLandmarkBuilders = {
  0: buildStartLandmark3D,
  8: buildIslandLandmark3D,
  16: buildFestivalPlazaLandmark3D,
  24: buildFlightTerminalLandmark3D
};

function createCornerLandmark(tileId, group, edition) {
  if (edition === 'rajasthan') {
    const landmark = legacyLandmarkBuilders[tileId]({ x: 0, z: 0 }, group);
    landmark.position.y = 0;
    return landmark;
  }

  const rotations = [0, -Math.PI / 2, Math.PI, Math.PI / 2];
  const landmark = buildWorldCornerLandmark(tileId);
  // Rotate a centered parent so the offset shoulder rotates with the model.
  const facing = new THREE.Group();
  facing.rotation.y = rotations[getWorldCornerArtSide(tileId)];
  facing.add(landmark);
  group.add(facing);
  return facing;
}

export function refreshCornerLandmarks3D(edition) {
  for (const group of Object.values(context.cornerLandmarkGroups)) {
    if (group.userData.edition === edition) continue;

    const { tileId } = group.userData;
    group.children.forEach(disposeHierarchy);
    group.clear();
    tagLandmarkTileId(createCornerLandmark(tileId, group, edition), tileId);
    group.userData.edition = edition;
  }
}

export function buildFourCornerLandmarks3D(boardGroup) {
  context.cornerLandmarkGroups = {};
  for (const tileId of [0, 8, 16, 24]) {
    const { x, z } = getTileWorldPosition(tileId);
    const group = new THREE.Group();
    group.position.set(x, BASE_BUILDING_Y, z);
    group.userData.tileId = tileId;
    boardGroup.add(group);
    context.cornerLandmarkGroups[tileId] = group;
  }
  refreshCornerLandmarks3D(matchSettings.boardEdition || 'world');
}
