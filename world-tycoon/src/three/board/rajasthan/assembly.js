import * as THREE from 'three';
import { createRajasthanPalaceCitadel3D } from './architecture.js';
import { createRajasthanStepwellKund3D, createRajasthanOasisGrove3D } from './nature.js';
import { createRajasthanCaravanCamp3D } from './caravan.js';

// Keep the road outside ±8.1 and the foreground clear for the dice.
export function buildRajasthanCenterpiece3D(boardGroup) {
  const court = new THREE.Group();
  court.name = 'rajasthan-centerpiece';

  function place(model, { x, y, z, scale }) {
    model.position.set(x, y, z);
    model.scale.setScalar(scale);
    court.add(model);
  }

  place(createRajasthanPalaceCitadel3D(), { x: 0, y: 0.07, z: -2.1, scale: 0.93 });
  for (const x of [-5.95, 5.95]) {
    place(createRajasthanOasisGrove3D(), { x, y: -0.21, z: -5.8, scale: 0.87 });
  }
  place(createRajasthanStepwellKund3D(), { x: 5.84, y: -0.12, z: 5.24, scale: 0.98 });
  place(createRajasthanCaravanCamp3D(), { x: -5.84, y: 0.075, z: 5.24, scale: 0.96 });
  boardGroup.add(court);
  return court;
}
