import * as T from 'three';
const cream = 0xfff2d7,
  ink = 0x19344c,
  red = 0xe84932,
  wood = 0x86442a,
  gold = 0xffbb39;
function gardenParts(parent) {
  function mesh(geometry, color, at) {
    const m = new T.Mesh(geometry, new T.MeshStandardMaterial({ color, roughness: 0.75, flatShading: true }));
    m.position.set(...at);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  return {
    box: (c, [x, y, z, w, h, d]) => mesh(new T.BoxGeometry(w, h, d), c, [x, y, z]),
    cone: (c, [x, y, z, b, t, h, n = 16]) => mesh(new T.CylinderGeometry(t, b, h, n), c, [x, y, z]),
    ball: (c, [x, y, z, w, h = w, d = w]) => {
      const m = mesh(new T.IcosahedronGeometry(1, 1), c, [x, y, z]);
      m.scale.set(w, h, d);
      return m;
    },
  };
}
function cherry(parts, x, z) {
  parts.cone(wood, [x, 1.2, z, 0.26, 0.16, 2.4, 7]);
  for (let i = 0; i < 6; i++) {
    const angle = i * 2.4;
    parts.ball([0xff9fb9, 0xffc6d2, 0xf47a9f][i % 3], [
      x + 0.83 * Math.sin(angle),
      2.25 + i * 0.23,
      z + 0.83 * Math.cos(angle),
      1.06,
      0.82,
      0.94,
    ]);
  }
}
function garden(parts) {
  parts.cone(0xebe2bf, [0, 0.15, 0, 2.45, 2.45, 0.29, 8]);
  for (let i = 0; i < 3; i++) {
    const y = 0.86 + i * 1.36,
      w = 2.42 - i * 0.43;
    parts.box(red, [0, y, 0, w, 1.14, w]);
    parts.box(cream, [0, y, w / 2, w * 0.67, 0.72, 0.06]);
    for (const side of [-1, 1]) parts.box(cream, [(side * w) / 2, y, 0, 0.06, 0.72, w * 0.67]);
    parts.cone(ink, [0, y + 0.77, 0, w * 1.14, 0.56, 0.8, 4]).rotation.y = Math.PI / 4;
    parts.box(gold, [0, y + 0.41, 0, w * 1.64, 0.09, w * 1.64]);
  }
  parts.cone(gold, [0, 5.17, 0, 0.17, 0.01, 1]);
  cherry(parts, -2.25, -1.66);
  cherry(parts, 2.09, -2.02);
}
function gate(parts) {
  for (const x of [-1, 1]) {
    parts.box(red, [x, 1.05, 0, 0.22, 2.1, 0.25]);
    parts.box(ink, [x, 0.24, 0, 0.29, 0.46, 0.29]);
  }
  parts.box(red, [0, 1.54, 0, 2.93, 0.18, 0.3]);
  parts.box(ink, [0, 2.09, 0, 3.4, 0.24, 0.46]);
  parts.box(gold, [0, 1.8, 0.16, 0.36, 0.46, 0.08]);
}
function solidRing(root, r, color) {
  const m = new T.Mesh(new T.RingGeometry(r - 0.035, r, 96), new T.MeshBasicMaterial({ color }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.193;
  root.add(m);
}

function addPond(root, parts) {
  parts.cone(0x329698, [0, 0.165, 0, 5.23, 5.23, 0.04, 64]);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const radius = i % 2 ? 1.9 : 3.14;
    const petal = new T.Shape();
    petal.moveTo(0, 0);
    petal.lineTo(-0.39, 0.79);
    petal.lineTo(0, radius);
    petal.lineTo(0.39, 0.79);
    petal.closePath();
    const crest = new T.Mesh(
      new T.ShapeGeometry(petal),
      new T.MeshBasicMaterial({
        color: 0xfce5b8,
        transparent: true,
        opacity: 0.38,
      }),
    );
    crest.rotation.x = -Math.PI / 2;
    crest.rotateZ(a);
    crest.position.y = 0.201;
    root.add(crest);
    const x = Math.cos(a) * 4.15,
      z = Math.sin(a) * 4.15;
    parts.cone(0x519952, [x, 0.21, z, 0.44, 0.44, 0.06, 10]);
    parts.ball(0xffb7cb, [x, 0.33, z, 0.22, 0.17, 0.22]);
  }
  for (let i = 0; i < 32; i++) {
    const angle = (i * Math.PI) / 16;
    const z = 5.86 * Math.sin(angle);
    if (z < 4.8) parts.cone(0xf4d9b0, [5.86 * Math.cos(angle), 0.19, z, 0.47, 0.47, 0.1, 7]);
  }
  parts.cone(gold, [0, 0.22, 0, 0.36, 0.36, 0.06, 8]);
  for (const r of [4.67, 4.79, 5.21]) solidRing(root, r, 0xffebae);
}

export function buildSakuraCourt() {
  const root = new T.Group();
  root.name = 'sakura-court';
  root.position.y = 0.2;
  const parts = gardenParts(root);

  // The dice settle at y=1.02 with a half-height of 0.65.
  parts.box(gold, [-0.4, 0.159, 3.6, 6.6, 0.008, 3.4]);
  parts.box(0x28766b, [-0.4, 0.165, 3.6, 6.4, 0.006, 3.2]);
  const pond = new T.Group();
  pond.position.z = -1.95;
  pond.scale.set(0.68, 1, 0.68);
  root.add(pond);
  addPond(pond, gardenParts(pond));
  for (let i = 0; i < 4; i++) {
    const group = new T.Group();
    group.position.set(i % 2 ? 5.5 : -5.5, 0.16, i < 2 ? -5.5 : 5.5);
    group.scale.set(0.72, 0.58, 0.72);
    if (i >= 2) group.rotation.y = Math.PI;
    root.add(group);
    const part = gardenParts(group);
    if (i === 0 || i === 3) garden(part);
    else {
      cherry(part, -1.25, -1.6);
      cherry(part, 1.72, -1.24);
      const entrance = new T.Group();
      entrance.position.z = 1.7;
      group.add(entrance);
      gate(gardenParts(entrance));
    }
  }
  return root;
}
