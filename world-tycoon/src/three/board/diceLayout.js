import { matchSettings } from '../../game/state.js';

export const TRAY_Z = 5.43;
const tray = { scale: 0.84, y: 1.326, z: TRAY_Z, x: [-0.94, 0.94], stagger: 0.18 };
const pond = { scale: 1, y: 1.02, z: 3.6, x: [-1.5, 0.7], stagger: 0 };

export function diceLayout() {
  return matchSettings.boardStyle === 'sakura' ? pond : tray;
}

export function diceSeat(index) {
  const layout = diceLayout();
  return { x: layout.x[index], y: layout.y, z: layout.z + (index ? layout.stagger : -layout.stagger) };
}

export function placeDice(meshes) {
  meshes.forEach((mesh, index) => {
    const { x, y, z } = diceSeat(index);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(diceLayout().scale);
  });
}

// Keep the tumbling cube inside the smaller, oval tray, including its corners.
export function reboundAtTray(die) {
  if (diceLayout() !== tray) return;
  const dx = die.pos.x / 1.57;
  const dz = (die.pos.z - TRAY_Z) / 1.24;
  const distance = Math.hypot(dx, dz);
  if (distance <= 1) return;
  die.pos.x /= distance;
  die.pos.z = TRAY_Z + (die.pos.z - TRAY_Z) / distance;
  const outward = (die.vel.x * dx + die.vel.z * dz) / distance;
  if (outward <= 0) return;
  die.vel.x -= (1.55 * outward * dx) / distance;
  die.vel.z -= (1.55 * outward * dz) / distance;
}
