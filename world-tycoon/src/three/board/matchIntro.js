import { MathUtils, Vector3, Quaternion } from 'three';

let firstFrameReady;
let elapsed = null;
let used = 0;
const poses = [];

export function isMatchIntroActive() {
  return elapsed !== null;
}

export function setIntroTime(time, onRendered) {
  firstFrameReady = onRendered;
  elapsed = time;
  if (time === null) poses.length = 0;
}

function lift(mesh, progress, height, spin = 0) {
  if (!mesh || progress >= 1) return;
  const pose = poses[used] ??= { position: new Vector3(), scale: new Vector3(), rotation: new Quaternion() };
  used++;
  pose.mesh = mesh;
  pose.position.copy(mesh.position);
  pose.scale.copy(mesh.scale);
  pose.rotation.copy(mesh.quaternion);
  mesh.position.y += height * (1 - progress);
  mesh.scale.multiplyScalar(Math.max(0.001, progress));
  if (spin) mesh.rotateX(spin * (1 - progress));
}

function stagePieces(scene) {
  for (const id in scene.tilesMeshMap) {
    const delay = 160 + Math.min(Number(id), 32 - Number(id)) * 41;
    const progress = MathUtils.smootherstep(elapsed, delay, delay + 760);
    lift(scene.tilesMeshMap[id], progress, 3);
    lift(scene.tileBuildingGroups[id], progress, 3);
    lift(scene.cornerLandmarkGroups[id], progress, 3);
  }
  scene.diceMeshes.forEach((die, i) => {
    lift(die, MathUtils.smootherstep(elapsed, 1220 + i * 100, 1880 + i * 100), 2.7, 1.6);
  });
  scene.playerMeshes.forEach((pawn, i) => {
    lift(pawn, MathUtils.smootherstep(elapsed, 1330 + i * 105, 1840 + i * 105), 2);
  });
}

// Render-only poses keep dice physics, pawn movement and guest snapshots independent.
export function renderMatchFrame(scene) {
  const { renderer, camera, boardGroup } = scene;
  if (elapsed === null || !boardGroup) return renderer.render(scene.scene, camera);
  const y = boardGroup.position.y;
  try {
    boardGroup.position.y -= 2 * (1 - MathUtils.smootherstep(elapsed, 0, 1120));
    stagePieces(scene);
    renderer.render(scene.scene, camera);
  } finally {
    boardGroup.position.y = y;
    while (used) {
      const { mesh, position, rotation, scale } = poses[--used];
      mesh.position.copy(position);
      mesh.quaternion.copy(rotation);
      mesh.scale.copy(scale);
    }
  }
  const ready = firstFrameReady;
  firstFrameReady = undefined;
  ready?.();
}
