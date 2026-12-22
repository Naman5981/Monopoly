import { CHANCE_WHEEL_PRIZES } from '../../game/data.js';
import * as T from 'three';
import { add, box, round, group, gold, honey, deep, cream, white, mergePaintedParts } from './modelParts.js';
function art(draw) {
  const surface = document.createElement('canvas'),
    c = surface.getContext('2d');
  surface.width = surface.height = 1024;
  c.scale(2, 2);
  draw(c);
  const t = new T.CanvasTexture(surface);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function print(g, { w, d, y, draw }) {
  const face = add(g, { geo: new T.PlaneGeometry(w, d), color: 0xffffff, pos: [0, y, 0], texture: art(draw) });
  face.rotation.x = -Math.PI / 2;
  face.castShadow = false;
  return face;
}
function label(c, [s, y, size, col = '#122f37', max = 444]) {
  c.fillStyle = col;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '900 ' + size + 'px system-ui';
  c.fillText(s, 256, y, max);
}
function deck(g) {
  const count = CHANCE_WHEEL_PRIZES.length;
  for (let i = 0; i < count; i++) {
    const card = group();
    g.add(card);
    card.position.set(0.04 - i * 0.019, 0.058 + i * 0.087, -0.709 + i * 0.027);
    card.rotation.y = (i - 3) * 0.108;
    box(card, [0x182342, 0, 0, 0, 1.23, 0.103, 1.56, 0.042]);
    box(card, [gold, 0, 0.011, 0, 1.247, 0.028, 1.566, 0.012]);
    if (i === count - 1) {
      print(card, {
        w: 1.21,
        d: 1.53,
        y: 0.054,
        draw: (c) => {
          c.fillStyle = '#152343';
          c.fillRect(0, 0, 512, 512);
          c.strokeStyle = '#ffd772';
          c.lineWidth = 9;
          c.beginPath();
          c.roundRect?.(17, 14, 478, 484, 26);
          c.stroke();
          c.lineWidth = 3;
          c.strokeRect(37, 34, 438, 444);
          for (const x of [61, 451])
            for (const y of [59, 453]) {
              c.save();
              c.translate(x, y);
              c.rotate(0.785);
              c.fillStyle = '#ffe184';
              c.fillRect(-14, -14, 28, 28);
              c.restore();
            }
          label(c, ['FORTUNE', 79, 34, '#ffe3a0']);
          label(c, ['✦', 448, 39, '#ffe3a0']);
        },
      });
      const path = new T.CatmullRomCurve3(
        [
          [-0.28, 0.25],
          [-0.197, 0.375],
          [0.097, 0.4],
          [0.233, 0.282],
          [0.212, 0.098],
          [0.012, -0.041],
          [0, -0.151],
        ].map(([x, z]) => new T.Vector3(x, 0.14, -z)),
      );
      add(card, { geo: new T.TubeGeometry(path, 27, 0.084, 10, false), color: gold, pos: [0, 0, 0], shiny: true });
      round(card, [gold, 0, 0.136, 0.395, 0.103, 0.157]);
    }
  }
}
function treasury(g) {
  const temple = group();
  g.add(temple);
  temple.position.set(0, 0, -0.869);
  for (let i = 0; i < 3; i++)
    box(temple, [
      i === 0 ? deep : cream,
      0,
      0.064 + 0.119 * i,
      0,
      1.914 - i * 0.14,
      0.129,
      1.069 - i * 0.09,
      0.023,
    ]);
  box(temple, [0x51667b, 0, 0.711, -0.147, 1.441, 0.734, 0.504, 0.029]);
  box(temple, [deep, 0, 0.653, 0.139, 0.405, 0.613, 0.122]);
  box(temple, [gold, 0, 0.635, 0.205, 0.024, 0.573, 0.038]);
  for (const x of [-0.681, -0.283, 0.283, 0.681]) {
    round(temple, [white, x, 0.715, 0.261, 0.101, 0.719, 0.082, 10]);
    for (const y of [0.408, 1.03]) box(temple, [honey, x, y, 0.261, 0.242, 0.091, 0.225, 0.013]);
  }
  box(temple, [cream, 0, 1.135, 0, 1.801, 0.134, 0.947, 0.02]);
  box(temple, [honey, 0, 1.211, 0, 1.879, 0.051, 0.966, 0.012]);
  const pediment = new T.Shape();
  pediment.moveTo(-0.948, 0);
  pediment.lineTo(0.948, 0);
  pediment.lineTo(0, 0.446);
  pediment.closePath();
  add(temple, {
    geo: new T.ExtrudeGeometry(pediment, { depth: 0.89, bevelEnabled: false }),
    pos: [0, 1.233, -0.447],
    color: deep,
  });
  for (const sign of [-1, 1])
    box(temple, [gold, sign * 0.48, 1.487, 0, 1.106, 0.061, 0.987, 0.012]).rotation.z = -sign * 0.438;
  round(temple, [gold, 0, 1.421, 0.462, 0.155, 0.06]).rotation.x = Math.PI / 2;
  const seal = print(temple, { w: 0.279, d: 0.279, y: 0, draw: (c) => label(c, ['%', 245, 355, '#65411e']) });
  seal.rotation.x = 0;
  seal.position.set(0, 1.421, 0.499);
  for (const [x, z, n] of [
    [0.862, 0.56, 5],
    [1.099, 0.367, 3],
    [-0.977, 0.522, 3],
    [-0.707, 0.63, 2],
  ]) {
    for (let i = 0; i < n; i++)
      round(temple, [i % 2 ? gold : honey, x, 0.056 + i * 0.092, z, 0.166, 0.091, 0.166, 16]);
  }
}

export function positionSpecialPiece(model, occupied) {
  const isChance = model.name === 'chance';
  if (occupied) {
    model.scale.z = isChance ? 0.47 : 0.66;
    model.position.z = isChance ? -0.98 : -0.86;
  } else {
    model.scale.z = model.scale.x;
    model.position.z = isChance ? -0.41 : -0.37;
  }
}

export function createSpecialPiece(type, occupied = false) {
  const parts = group();
  const isChance = type === 'chance';
  if (isChance) deck(parts);
  else treasury(parts);
  const model = group();
  model.add(mergePaintedParts(parts));
  const faces = [];
  parts.traverse((mesh) => {
    if (mesh.material?.map) faces.push(mesh);
  });
  for (const face of faces) model.attach(face);
  model.scale.setScalar(isChance ? 0.81 : 0.92);
  model.name = type;
  positionSpecialPiece(model, occupied);
  return model;
}
