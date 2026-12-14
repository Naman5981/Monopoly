import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  Shape,
  Vector3
} from 'three';
function mesh(parent, geometry, color, x = 0, y = 0, z = 0) {
  const object = new Mesh(geometry, new MeshStandardMaterial({ color, roughness: 0.8, side: DoubleSide }));
  object.position.set(x, y, z);
  object.castShadow = true;
  object.receiveShadow = true;
  parent.add(object);
  return object;
}
function box(parent, color, x, y, z, w, h, d) {
  return mesh(parent, new BoxGeometry(w, h, d), color, x, y, z);
}
function cone(parent, color, x, y, z, top, bottom, height, sides = 12) {
  return mesh(parent, new CylinderGeometry(top, bottom, height, sides, 1), color, x, y, z);
}
function segment(parent, color, start, end, radius, tip = radius) {
  const a = new Vector3(...start),
    b = new Vector3(...end),
    delta = b.clone().sub(a);
  const object = cone(parent, color, 0, 0, 0, tip, radius, delta.length(), 8);
  object.position.copy(a).addScaledVector(delta, 0.5);
  object.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), delta.normalize());
  return object;
}
function solid(parent, color, points, depth, x = 0, y = 0, z = 0) {
  const shape = new Shape();
  points.forEach(([a, b], i) => (i ? shape.lineTo(a, -b) : shape.moveTo(a, -b)));
  shape.closePath();
  const object = mesh(parent, new ExtrudeGeometry(shape, { depth, bevelEnabled: false }), color, x, y, z);
  object.rotation.x = -Math.PI / 2;
  return object;
}
function startingGate(g) {
  box(g, 0xe1ce9e, 0, 0.29, 0.32, 1.31, 0.025, 1.7);
  for (let row = 0; row < 2; row++)
    for (let col = 0; col < 6; col++) {
      box(
        g,
        (row + col) % 2 ? 0x376656 : 0xffefc9,
        (col - 2.5) * 0.207,
        0.31,
        0.63 + row * 0.2,
        0.207,
        0.012,
        0.2
      );
    }
  for (const x of [-0.76, 0.76]) {
    box(g, 0xe2bd74, x, 0.36, -0.27, 0.37, 0.15, 0.42);
    box(g, 0xffe2a4, x, 0.78, -0.27, 0.27, 0.8, 0.3);
    box(g, 0xaed0aa, x, 0.77, -0.108, 0.11, 0.54, 0.035);
  }
  box(g, 0xd35e41, 0, 1.27, -0.27, 1.94, 0.27, 0.42);
  box(g, 0xf88858, 0, 1.427, -0.27, 2.07, 0.065, 0.55);
  box(g, 0xffe3a3, 0, 1.29, -0.044, 0.36, 0.054, 0.012);
  const arrow = cone(g, 0xffe3a3, 0.22, 1.29, -0.035, 0, 0.072, 0.16, 3);
  arrow.rotation.z = -Math.PI / 2;
  segment(g, 0x356453, [-0.35, 1.46, -0.23], [-0.35, 1.99, -0.23], 0.019);
  const flag = box(g, 0xeb6751, -0.16, 1.88, -0.23, 0.37, 0.185, 0.028);
  flag.rotation.z = 0.11;
  for (const [x, z] of [
    [-1.13, -0.65],
    [1.13, -0.63],
    [-1.05, 0.65],
    [1.08, 0.51]
  ]) {
    cone(g, 0x4e8e68, x, 0.42, z, 0.075, 0.16, 0.23, 6);
    cone(g, 0x75ab72, x + 0.1, 0.37, z + 0.11, 0.035, 0.12, 0.14, 6);
  }
}
function palm(g, x, z, scale, tilt) {
  const y = 0.37;
  const mid = [x + tilt * 0.42, y + 0.45 * scale, z],
    crown = [x + tilt, y + 0.87 * scale, z - 0.03];
  segment(g, 0xa9764c, [x, y, z], mid, 0.065 * scale, 0.045 * scale);
  segment(g, 0xd0995d, mid, crown, 0.045 * scale, 0.031 * scale);
  for (let index = 0; index < 6; index++) {
    const angle = (index * Math.PI) / 3;
    const dx = Math.cos(angle),
      dz = Math.sin(angle);
    const reach = (index % 2 ? 0.46 : 0.55) * scale;
    const [a, b, c] = crown;
    const positions = [
      a,
      b,
      c,
      a + dx * reach * 0.49 - dz * 0.11 * scale,
      b + 0.12 * scale,
      c + dz * reach * 0.49 + dx * 0.11 * scale,
      a + dx * reach,
      b - 0.11 * scale,
      c + dz * reach,
      a + dx * reach * 0.46 + dz * 0.11 * scale,
      b + 0.09 * scale,
      c + dz * reach * 0.46 - dx * 0.11 * scale
    ];
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.computeVertexNormals();
    mesh(g, geometry, index % 2 ? 0x3c9e65 : 0x177d61);
  }
}
function islandHut(g) {
  const shore = [
    [-1.18, -0.57],
    [-0.76, -1.03],
    [0.14, -1.21],
    [0.92, -0.92],
    [1.23, -0.4],
    [1.1, 0.35],
    [0.64, 0.72],
    [-0.26, 0.86],
    [-1.04, 0.45],
    [-1.26, 0.05]
  ];
  solid(
    g,
    0x8bd9cf,
    shore.map(([x, z]) => [x * 1.1, z * 1.07]),
    0.027,
    0,
    0.285
  );
  solid(g, 0xe1ab67, shore, 0.12, 0, 0.3);
  solid(
    g,
    0xffd995,
    shore.map(([x, z]) => [x * 0.92, z * 0.9]),
    0.035,
    0,
    0.416
  );
  box(g, 0xe5a65d, 0.045, 0.72, -0.47, 0.7, 0.53, 0.63);
  box(g, 0x583d36, 0.045, 0.68, -0.147, 0.31, 0.4, 0.04);
  for (const x of [-0.048, 0.045, 0.138]) box(g, 0xf1c78c, x, 0.68, -0.12, 0.029, 0.36, 0.029);
  const roof = cone(g, 0xbb633d, 0.045, 1.15, -0.47, 0, 0.63, 0.41, 4);
  roof.rotation.y = Math.PI / 4;
  palm(g, -0.86, -0.15, 1.1, -0.08);
  palm(g, 0.81, -0.84, 0.92, 0.16);
  for (const [x, z, rot] of [
    [0.63, 0.29, 0.18],
    [0.88, 0.48, -0.29]
  ]) {
    const die = new Group();
    die.position.set(x, 0.54, z);
    die.rotation.y = rot;
    g.add(die);
    box(die, 0xfff1ca, 0, 0, 0, 0.21, 0.21, 0.21);
    for (const offset of [-0.045, 0.045]) cone(die, 0x225764, offset, 0.108, offset, 0.018, 0.018, 0.008, 9);
  }
}
function airportTerminal(airport) {
  const g = new Group();
  g.position.z = 0.34;
  airport.add(g);
  box(g, 0xd5e3e3, -0.91, 0.52, -0.55, 0.55, 0.46, 0.77);
  box(g, 0xf4f0dc, -0.91, 0.76, -0.55, 0.64, 0.07, 0.86);
  for (const z of [-0.8, -0.55, -0.3]) box(g, 0x6497ad, -0.624, 0.56, z, 0.022, 0.18, 0.15);
  box(g, 0xbbd9dc, -0.97, 0.97, -0.84, 0.19, 0.48, 0.2);
  box(g, 0x496992, -0.97, 1.24, -0.84, 0.39, 0.21, 0.36);
  box(g, 0x88c4ce, -0.97, 1.27, -0.65, 0.3, 0.08, 0.024);
  segment(g, 0x52688a, [-0.97, 1.34, -0.84], [-0.97, 1.56, -0.84], 0.014);
  cone(g, 0xef785d, -0.97, 1.56, -0.84, 0.023, 0.023, 0.036, 8);
}

function airportJet(airport) {
  const jet = new Group();
  // Line up with the painted centerline and lift just above the takeoff end.
  jet.position.set(0.27, 0.38, 0.47);
  jet.rotation.set(0.06, 0.45, 0);
  jet.scale.setScalar(0.9);
  airport.add(jet);
  const plane = [
    [-0.08, -0.67],
    [0, -0.77],
    [0.08, -0.67],
    [0.1, -0.21],
    [0.55, 0.19],
    [0.55, 0.3],
    [0.1, 0.14],
    [0.065, 0.49],
    [0.23, 0.63],
    [0.23, 0.7],
    [0, 0.61],
    [-0.23, 0.7],
    [-0.23, 0.63],
    [-0.065, 0.49],
    [-0.1, 0.14],
    [-0.55, 0.3],
    [-0.55, 0.19],
    [-0.1, -0.21]
  ];
  solid(jet, 0xa4c8e6, plane, 0.07);
  const fuselage = cone(jet, 0xfff1d6, 0, 0.083, -0.07, 0.075, 0.106, 1.12, 10);
  fuselage.rotation.x = Math.PI / 2;
  const nose = cone(jet, 0xfff1d6, 0, 0.083, -0.7, 0, 0.1, 0.19, 10);
  nose.rotation.x = -Math.PI / 2;
  box(jet, 0x2e4666, 0, 0.155, -0.54, 0.12, 0.025, 0.12);
  for (const x of [-0.2, 0.2]) {
    const engine = cone(jet, 0x6b8fb5, x, -0.016, 0.14, 0.062, 0.062, 0.27, 10);
    engine.rotation.x = Math.PI / 2;
  }
  solid(
    jet,
    0x476b9e,
    [
      [-0.022, 0.42],
      [0.022, 0.42],
      [0.022, 0.67],
      [-0.022, 0.67]
    ],
    0.22
  );
}

function airport(group) {
  airportTerminal(group);
  airportJet(group);
}

function stripedTent(g) {
  const cx = 0,
    cz = -0.2,
    ground = 0.3,
    radius = 0.96,
    edge = 1.02,
    peak = 1.98;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6,
      b = ((i + 1) * Math.PI) / 6,
      m = (a + b) / 2;
    const at = (angle, r, y) => [cx + Math.sin(angle) * r, y, cz + Math.cos(angle) * r];
    const color = i % 2 ? 0xfab96f : 0xda5265;
    // The two entrance panels face the board center and the painted approach.
    const isEntrance = i === 2 || i === 3;
    const wall = isEntrance ? 0x54263e : color;
    const roof = [at(a, radius, edge), at(b, radius, edge), at(b, 0.41, 1.53), at(a, 0.41, 1.53), at(m, 0, peak)];
    const wallPoints = [at(a, radius, ground), at(b, radius, ground), at(b, radius, edge), at(a, radius, edge)];
    for (const [verts, indices, paint] of [
      [roof, [0, 1, 2, 0, 2, 3, 3, 2, 4], color],
      [wallPoints, [0, 1, 2, 0, 2, 3], wall]
    ]) {
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new Float32BufferAttribute(verts.flat(), 3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      mesh(g, geometry, paint);
    }
    segment(g, 0x82445f, at(a, radius, edge), at(b, radius, edge), 0.023);
    const bulb = at(m, radius * 0.986, edge - 0.08);
    cone(g, 0xffe8ae, ...bulb, 0.032, 0.035, 0.06, 8);
  }
  segment(g, 0x704364, [0, 1.92, cz], [0, 2.3, cz], 0.022);
  const flag = box(g, 0xed6e80, 0.17, 2.22, cz, 0.34, 0.17, 0.028);
  flag.rotation.z = 0.14;
  for (const [x, z] of [
    [-1.2, 0.6],
    [0.80, -0.74]
  ]) {
    cone(g, 0x6a405f, x, 0.46, z, 0.15, 0.18, 0.29, 10);
    cone(g, 0xffce81, x, 0.65, z, 0.047, 0.075, 0.1, 8);
  }
}

const buildLandmark = {
  0: startingGate,
  8: islandHut,
  16: stripedTent,
  24: airport
};

export function buildWorldCornerLandmark(tileId) {
  const landmark = new Group();
  // Keep the tall models along the shoulder, clear of the central pawn positions.
  landmark.position.set(0, -0.2175, -1.02);
  landmark.scale.set(0.96, 0.75, 0.52);
  buildLandmark[tileId](landmark);
  return landmark;
}
