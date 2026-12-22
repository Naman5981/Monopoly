import {
  box,
  round,
  gem,
  group,
  cream,
  white,
  teak,
  honey,
  gold,
  deep,
  fir,
  add,
  mergePaintedParts,
} from './modelParts.js';
import * as T from 'three';
function mountAbu(g, color) {
  box(g, [0x416c51, 0, 0.06, 0, 2.39, 0.12, 0.856, 0.052]);
  box(g, [0x8abe59, 0, 0.133, 0, 2.35, 0.058, 0.817, 0.026]);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++)
      gem(g, [i === 1 ? 0x97a7a4 : 0x75847f, side * (0.71 + i * 0.14), 0.185, 0.16, 0.149 - i * 0.029]);
    fir(g, [side * 0.888, 0.156, -0.085, side === 1 ? 1.14 : 0.91]);
  }
  box(g, [cream, 0, 0.472, -0.035, 1.233, 0.624, 0.568, 0.018]);
  box(g, [teak, 0, 0.208, 0.02, 1.365, 0.127, 0.671, 0.022]);
  for (const x of [-0.42, 0.42]) {
    for (const z of [-0.33, 0.257]) {
      box(g, [teak, x, 0.496, z, 0.277, 0.328, 0.035]);
      box(g, [0x245372, x, 0.5, z * 1.08, 0.218, 0.25, 0.021]);
      box(g, [gold, x, 0.515, z * 1.14, 0.016, 0.256, 0.021]);
    }
    box(g, [color, x, 0.337, 0.313, 0.317, 0.072, 0.068]);
  }
  box(g, [teak, 0, 0.459, 0.268, 0.232, 0.397, 0.081]);
  box(g, [0x17394b, 0, 0.52, 0.319, 0.152, 0.159, 0.02]);
  for (const x of [-0.605, -0.214, 0.214, 0.605]) round(g, [teak, x, 0.463, 0.312, 0.028, 0.409]);
  box(g, [cream, 0, 0.244, 0.342, 0.401, 0.08, 0.159]);
  box(g, [teak, 0, 0.726, -0.011, 1.451, 0.085, 0.788]);

  const cap = round(g, [color, 0, 0.91, 0, 0.577, 0.33, 0.17, 4]);
  cap.geometry.rotateY(Math.PI / 4);
  cap.scale.set(1.86, 1, 1);
  for (let i = 0; i < 3; i++) {
    const lip = round(g, [color, 0, 0.777 + i * 0.095, 0, 0.588 - i * 0.118, 0.036, 0.552 - i * 0.118, 4]);
    lip.geometry.rotateY(Math.PI / 4);
    lip.scale.x = 1.86;
  }
  box(g, [gold, 0, 1.071, 0, 0.494, 0.04, 0.263, 0.012]);
  box(g, [cream, 0, 0.931, 0.139, 0.404, 0.396, 0.391, 0.011]);
  box(g, [deep, 0, 0.985, 0.344, 0.19, 0.209, 0.02]);
  box(g, [gold, 0, 0.984, 0.36, 0.021, 0.226, 0.024]);
  const roof = round(g, [color, 0, 1.256, 0.108, 0.426, 0.274, 0.018, 4]);
  roof.rotation.y = Math.PI / 4;
  gem(g, [gold, 0, 1.417, 0.108, 0.052]);
  for (const x of [-0.576, -0.273, 0.273, 0.576]) gem(g, [0x53923b, x, 0.279, 0.352, 0.078]);
}
function tent(g, { owned, x, y, z, size, color }) {
  const t = group();
  t.position.set(x, y, z);
  t.scale.setScalar(size);
  g.add(t);
  round(t, [cream, 0, 0.267, 0, 0.409, 0.534, 0.373, 12]);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    add(t, {
      geo: new T.CylinderGeometry(0.024, 0.483, 0.43, 1, 1, true, a, Math.PI / 6),
      color: i % 2 ? color : white,
      pos: [0, 0.743, 0],
    });
    const trim = round(t, [color, Math.sin(a) * 0.397, 0.258, Math.cos(a) * 0.397, 0.013, 0.514, 0.011, 5]);
    trim.rotation.z = Math.sin(a) * 0.051;
    trim.rotation.x = -Math.cos(a) * 0.051;
  }
  round(t, [gold, 0, 0.533, 0, 0.481, 0.036, 0.478, 12]);
  box(t, [0x61362c, 0, 0.201, 0.386, 0.276, 0.398, 0.045]);
  for (const side of [-1, 1])
    box(t, [color, side * 0.107, 0.241, 0.412, 0.082, 0.474, 0.033]).rotation.z = side * 0.218;
  if (owned) {
    round(t, [honey, 0, 1.029, 0, 0.018, 0.21]);
    gem(t, [gold, 0, 1.139, 0, 0.037]);
    box(t, [color, 0.114, 1.066, 0, 0.211, 0.105, 0.024]);
  }
}
function dunes(g, { color, owned }) {
  box(g, [0xb36336, 0, 0.065, 0, 2.46, 0.13, 0.87, 0.061]);
  box(g, [0xffc668, 0, 0.136, 0, 2.43, 0.092, 0.839, 0.044]);
  for (const x of [-0.86, 0.841]) gem(g, [0xffda87, x, 0.165, -0.118, 0.28]).scale.set(1.24, 0.625, 1);
  tent(g, { owned, x: -0.352, y: 0.181, z: -0.024, size: 0.951, color });
  tent(g, { owned, x: 0.519, y: 0.179, z: -0.067, size: 0.725, color });
  for (const x of [-0.97, 0.935, 0.18]) {
    round(g, [teak, x, 0.343, 0.222, 0.024, 0.35]);
    round(g, [honey, x, 0.529, 0.222, 0.064, 0.154, 0.049, 6]);
    round(g, [0x763c26, x, 0.63, 0.222, 0.087, 0.06, 0.015, 6]);
  }
  box(g, [color, 0.205, 0.193, 0.273, 0.446, 0.032, 0.287, 0.01]);
  for (let i = 0; i < 4; i++) box(g, [cream, 0.054 + i * 0.1, 0.212, 0.273, 0.021, 0.01, 0.269]);
}

export function createRajasthanResort({ tileId, ownerColor, owned }) {
  const g = group();
  const color = owned ? ownerColor : '#168c91';
  if (tileId === 7) mountAbu(g, color);
  else dunes(g, { color, owned });
  return mergePaintedParts(g);
}
