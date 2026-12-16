import * as THREE from "three";
const gold = 0xffb72e,
  ivory = 0xffe4a9,
  rose = 0xc64342,
  teal = 0x107a78,
  dark = 0x302636,
  sand = 0xe28b42;
function add(parent, { geometry, color, at }) {
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ color, roughness: 0.78 }),
  );
  mesh.position.set(...at);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function parts(parent) {
  return {
    box: (color, [x, y, z, w, h, d]) =>
      add(parent, {
        color,
        geometry: new THREE.BoxGeometry(w, h, d),
        at: [x, y, z],
      }),
    round: (color, [x, y, z, r, h, top = r]) =>
      add(parent, {
        color,
        geometry: new THREE.CylinderGeometry(top, r, h, 16),
        at: [x, y, z],
      }),
    ball: (color, [x, y, z, w, h = w, d = w]) => {
      const mesh = add(parent, {
        color,
        geometry: new THREE.SphereGeometry(1, 16, 10),
        at: [x, y, z],
      });
      mesh.scale.set(w, h, d);
      return mesh;
    },
  };
}
function flag({ box }, { x, y, color }) {
  box(dark, [x, y + 0.17, 0, 0.022, 0.4, 0.022]);
  box(color, [x + 0.13, y + 0.285, 0, 0.26, 0.14, 0.035]).rotation.z = 0.12;
}
function pavilion(partsKit, { x, y, r, color }) {
  partsKit.round(ivory, [x, y, 0, r, 0.07]);
  partsKit.ball(color, [x, y + 0.03, 0, r * 0.91, r * 0.79, r * 0.91]);
  partsKit.round(gold, [x, y + r * 0.85, 0, 0.06, 0.18, 0.008]);
}
function gateway(partsKit) {
  for (const x of [-0.88, 0.88]) {
    partsKit.round(rose, [x, 0.54, 0, 0.26, 1.08]);
    for (const y of [0.1, 0.81, 1.04]) partsKit.round(ivory, [x, y, 0, 0.28, 0.065]);
    partsKit.box(teal, [x, 0.53, 0.253, 0.13, 0.38, 0.03]);
    pavilion(partsKit, { x, y: 1.1, r: 0.32, color: teal });
  }
  for (let i = -8; i <= 8; i++) {
    const height = 0.3 + 0.58 * (1 - Math.sqrt(1 - (i / 8) ** 2));
    partsKit.box(0xf17157, [i * 0.085, 1.18 - height / 2, 0, 0.086, height, 0.34]);
    partsKit.box(ivory, [i * 0.085, 1.18 - height, 0.01, 0.087, 0.09, 0.36]);
  }
  partsKit.box(gold, [0, 1.19, 0, 1.46, 0.09, 0.46]);
  pavilion(partsKit, { x: 0, y: 1.26, r: 0.37, color: rose });
  flag(partsKit, { x: 0, y: 1.58, color: gold });
  for (const x of [-0.41, 0.41]) partsKit.ball(gold, [x, 1.06, 0.18, 0.055]);
}
function fortress(partsKit) {
  partsKit.box(sand, [0, 0.45, 0, 1.75, 0.9, 0.48]);
  for (let i = -4; i <= 4; i++)
    partsKit.box(sand, [i * 0.185, 0.95, 0, 0.12, 0.17, 0.45]);
  for (const x of [-0.93, 0.93]) {
    partsKit.round(0xbd582d, [x, 0.57, 0, 0.31, 1.14, 0.26]);
    partsKit.round(gold, [x, 1.12, 0, 0.32, 0.09]);
    for (let i = 0; i < 8; i++)
      partsKit.box(sand, [
        x + 0.24 * Math.cos((i * Math.PI) / 4),
        1.24,
        0.24 * Math.sin((i * Math.PI) / 4),
        0.12,
        0.18,
        0.12,
      ]);
    partsKit.box(dark, [x, 0.78, 0.28, 0.075, 0.25, 0.04]);
  }
  partsKit.box(dark, [0, 0.245, 0.25, 0.82, 0.49, 0.06]);
  partsKit.round(dark, [0, 0.48, 0.25, 0.41, 0.06]).rotation.x = Math.PI / 2;
  for (let i = -3; i <= 3; i++)
    partsKit.box(0x9e9b91, [i * 0.108, 0.36, 0.31, 0.044, 0.72, 0.05]);
  partsKit.box(dark, [0, 0.47, 0.35, 0.84, 0.08, 0.05]);
  partsKit.box(gold, [0, 0.42, 0.4, 0.24, 0.22, 0.08]);
  partsKit.ball(dark, [0, 0.43, 0.445, 0.045]);
}
function fair(partsKit, group) {
  for (const [x, r, y, color] of [
    [-0.86, 0.34, 0.44, teal],
    [0.86, 0.34, 0.44, rose],
    [0, 0.58, 0.68, 0xd12660],
  ]) {
    partsKit.round(ivory, [x, y / 2, 0, r * 0.92, y]);
    for (let i = 0; i < 12; i++) {
      const angle = (i * Math.PI) / 6;
      add(group, {
        color: i % 2 ? gold : color,
        geometry: new THREE.CylinderGeometry(
          0.04,
          r,
          y,
          3,
          1,
          true,
          angle,
          Math.PI / 6,
        ),
        at: [x, y * 1.5, 0],
      }).material.side = THREE.DoubleSide;
      partsKit.ball(i % 2 ? gold : color, [
        x + Math.sin(angle + 0.26) * r * 0.94,
        y,
        Math.cos(angle + 0.26) * r * 0.94,
        r * 0.26,
        0.105,
        r * 0.26,
      ]);
    }
    partsKit.box(color, [x, y * 0.4, r * 0.91, r * 0.75, y * 0.8, 0.04]);
    partsKit.box(dark, [x, y * 0.35, r * 0.96, r * 0.46, y * 0.7, 0.04]);
    flag(partsKit, { x, y: y * 2, color });
  }
}
function train(partsKit) {
  for (let i = -7; i <= 7; i++)
    partsKit.box(0x864b32, [i * 0.19, 0.025, 0, 0.11, 0.05, 0.78]);
  for (const z of [-0.23, 0.23]) partsKit.box(dark, [0, 0.07, z, 2.86, 0.065, 0.06]);
  partsKit.box(rose, [0, 0.39, 0, 2.44, 0.15, 0.67]);
  partsKit.round(teal, [0.31, 0.71, 0, 0.32, 1.44]).rotation.z = Math.PI / 2;
  for (const x of [-0.29, 0.32, 0.91, 1.04])
    partsKit.round(gold, [x, 0.71, 0, 0.336, 0.055]).rotation.z = Math.PI / 2;
  partsKit.box(0x8d2236, [-0.78, 0.81, 0, 0.75, 0.74, 0.64]);
  for (const x of [-0.95, -0.62])
    partsKit.box(ivory, [x, 0.91, 0.33, 0.225, 0.31, 0.04]);
  partsKit.box(teal, [-0.78, 1.22, 0, 0.93, 0.1, 0.8]);
  partsKit.round(dark, [0.71, 1.18, 0, 0.105, 0.39, 0.18]);
  partsKit.round(gold, [0.71, 1.38, 0, 0.19, 0.07]);
  partsKit.ball(gold, [0.05, 1, 0, 0.14]);
  for (const x of [-0.9, -0.34, 0.22, 0.78])
    for (const z of [-0.34, 0.34]) {
      for (const [r, c, h] of [
        [0.225, dark, 0.09],
        [0.17, rose, 0.11],
        [0.075, gold, 0.13],
      ])
        partsKit.round(c, [x, 0.32, z, r, h]).rotation.x = Math.PI / 2;
    }
  partsKit.box(ivory, [-0.05, 0.32, 0.42, 1.73, 0.052, 0.044]);
}
export function buildRajasthanCornerLandmark(id) {
  const group = new THREE.Group();
  group.position.z = -1.12;
  group.scale.set(1, 0.91, 0.64);
  const build = { 0: gateway, 8: fortress, 16: fair, 24: train }[id];
  build(parts(group), group);
  return group;
}
