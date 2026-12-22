import { group, box, round, gem, fir, teak, cream, deep, green, mergePaintedParts } from './modelParts.js';
function bench(g, { x, z, angle }) {
  const b = group();
  g.add(b);
  b.position.set(x, 0, z);
  b.rotation.y = angle;
  for (const side of [-1, 1]) box(b, [deep, 0.573 * side, 0.252, 0, 0.114, 0.48, 0.481]);
  for (const offset of [-0.17, 0, 0.17]) box(b, [0xb56332, 0, 0.514, offset, 1.6, 0.105, 0.147, 0.03]);
  for (const h of [0.709, 0.935]) box(b, [0xa14c24, 0, h, -0.236, 1.6, 0.186, 0.086, 0.03]);
  for (const dx of [-0.62, 0.62]) box(b, [deep, dx, 0.714, -0.295, 0.077, 0.642, 0.074]);
}

export function createParkGarden() {
  const g = group();
  for (const a of [0, Math.PI / 2]) box(g, [0xf0d6a0, 0, 0.029, 0, 1.29, 0.046, 16.54]).rotation.y = a;
  round(g, [0xe8c28f, 0, 0.05, 0, 3.204, 0.05, 3.204, 40]);
  round(g, [cream, 0, 0.086, 0, 2.968, 0.033, 2.968, 40]);

  for (let i = 0; i < 4; i++) {
    const garden = group();
    g.add(garden);
    garden.rotation.y = (i * Math.PI) / 2;
    const x = 4.83,
      z = 4.99;
    round(garden, [0x619844, x, 0.076, z, 2.095, 0.142]);
    fir(garden, [x + 0.617, 0.12, z + 0.3, 2.831]);
    fir(garden, [x + 1.23, 0.12, z - 0.88, 1.955]);
    round(garden, [teak, x - 0.716, 0.792, z, 0.17, 1.467]);
    for (const [dx, dy, dz, r] of [
      [-0.921, 1.59, 0.389, 0.819],
      [-0.369, 1.875, -0.296, 0.84],
      [-0.709, 2.417, 0.11, 0.787],
    ]) {
      gem(garden, [dy > 2 ? 0x9ec947 : 0x429846, x + dx, dy, z + dz, r]);
    }
    for (let j = 0; j < 8; j++) {
      const a = j * 0.293 + 0.29,
        px = x - 1.884 * Math.cos(a),
        pz = z - 1.872 * Math.sin(a);
      gem(garden, [green, px, 0.34, pz, 0.449]);
      gem(garden, [[0xffb629, 0xfa5844, 0xffdfcc][j % 3], px, 0.733, pz, 0.208]);
    }
    bench(garden, { x: -2.432, z: -5.302, angle: 0 });
  }

  return mergePaintedParts(g);
}
