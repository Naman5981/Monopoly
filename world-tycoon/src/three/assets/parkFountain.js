import * as THREE from 'three';
import { group, round, cream, gold, honey, gem, add, mergePaintedParts } from './modelParts.js';
import { createFountainWaterShaderMaterial } from '../core/shaders.js';
export function createParkFountain() {
  const g = group();
  const water = [[0.424, 1.694, 0.112], [1.376, 0.968, 0.075]];
  for (const [y, r, h, col] of [
    [0.13, 2.02, 0.26, 0xb7956a],
    [0.315, 1.914, 0.154, cream],
    [0.813, 0.441, 0.683, cream],
    [1.143, 0.979, 0.18, gold],
    [1.274, 1.109, 0.158, cream],
    [1.648, 0.24, 0.51, cream],
    [1.948, 0.553, 0.151, honey],
    [2.042, 0.629, 0.129, cream],
  ]) {
    round(g, [col, 0, y, 0, r, h, r, 20]);
  }
  gem(g, [gold, 0, 2.35, 0, 0.262]);
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    const line = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0.809, 1.399, 0),
      new THREE.Vector3(1.38, 1.766, 0),
      new THREE.Vector3(1.538, 0.437, 0),
    );
    add(g, { geo: new THREE.TubeGeometry(line, 12, 0.052, 6), color: 0x85ecfa, pos: [0, 0, 0] }).rotation.y = a;
  }

  const root = group();
  root.name = 'centerpiece-concept-2-fountain';
  root.position.y = 0.075;
  root.add(mergePaintedParts(g));
  const waterMat = createFountainWaterShaderMaterial();
  const foam = new THREE.MeshBasicMaterial({ color: 0xc6ffff });
  const [lower, upper] = water.map(([y, r, h]) => {
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 20), waterMat);
    pool.position.y = y;
    const ripple = new THREE.Mesh(new THREE.TorusGeometry(r * 0.76, 0.015, 6, 32), foam);
    ripple.rotation.x = Math.PI / 2;
    ripple.position.y = y + h / 2 + 0.005;
    root.add(pool, ripple);
    return { pool, ripple };
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.195, 16, 12), waterMat);
  dome.position.y = 2.12;
  root.add(dome);
  return {
    root,
    water: { water1: lower.pool, water2: upper.pool, rippleRing1: lower.ripple, rippleRing2: upper.ripple, dome },
  };
}
