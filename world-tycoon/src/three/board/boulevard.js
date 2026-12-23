import * as T from 'three';
import { mergePaintedParts } from '../assets/modelParts.js';
import { boulevardTexture } from './boulevardTexture.js';
import { buildRajasthanCenterpiece3D } from './rajasthan/assembly.js';
import { TRAY_Z } from './diceLayout.js';

export function createBoulevard({ marble, rajasthan }) {
  const stage = new T.Group();
  const gold = 0xe0ab48,
    ivory = 0xfff2d6,
    navy = 0x15365a,
    walnut = 0x45231b;
  function part(parent, geo, color, x, y, z) {
    const mesh = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({
        color,
        roughness: color === gold ? 0.3 : 0.7,
        metalness: color === gold ? 0.51 : 0.03,
        flatShading: true,
      }),
    );
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  const box = (c, x, y, z, w, h, d, p = stage) => part(p, new T.BoxGeometry(w, h, d), c, x, y, z);
  const disc = (c, x, y, z, r, h, t = r, n = 32, p = stage) =>
    part(p, new T.CylinderGeometry(t, r, h, n), c, x, y, z);
  const rock = (c, x, y, z, r, p = stage) => part(p, new T.DodecahedronGeometry(r), c, x, y, z);
  const group = (x, z, a = 0) => {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = a;
    stage.add(g);
    return g;
  };
  function frame(size, y, w, col) {
    for (let i = 0; i < 4; i++) {
      const g = group(0, 0, (i * Math.PI) / 2);
      box(col, 0, y, size / 2, size + w, 0.045, w, g);
    }
  }

  function ring(parent, r, y, thickness, color) {
    const mesh = part(parent, new T.TorusGeometry(r, thickness, 6, 96), color, 0, y, 0);
    mesh.rotation.x = Math.PI / 2;
  }
  function pine(g, x, z, h) {
    disc(0x654029, x, 0.64, z, 0.12, 0.88, 0.12, 9, g);
    for (let i = 0; i < 3; i++)
      disc(
        [0x225c43, 0x388059, 0x72a362][i],
        x,
        0.44 + h * (0.36 + i * 0.208),
        z,
        h * (0.28 - 0.049 * i),
        h * 0.5,
        0.01,
        8,
        g,
      );
  }
  function grove(g) {
    disc(walnut, 0, 0.21, 0, 1.94, 0.26, 1.91, 16, g);
    disc(0xb58849, 0, 0.37, 0, 1.88, 0.08, 1.88, 16, g);
    disc(0x71924c, 0, 0.45, 0, 1.78, 0.11, 1.76, 16, g);
    pine(g, -0.6, -0.33, 3.41);
    pine(g, 0.82, -0.42, 2.41);
    pine(g, 0.22, 0.91, 1.72);
    for (const [x, z, r] of [
      [-1, 0.81, 0.38],
      [-0.58, 1.24, 0.28],
      [1.14, 0.48, 0.32],
      [1, 0.95, 0.19],
    ])
      rock(0xc5b892, x, 0.57, z, r, g);
  }
  function lantern(g) {
    ring(g, 1.4, 0.081, 0.028, 0xa78e55);
    disc(walnut, 0, 0.22, 0, 1, 0.26, 0.95, 8, g);
    disc(gold, 0, 0.4, 0, 0.91, 0.11, 0.84, 8, g);
    disc(0x372e24, 0, 0.57, 0, 0.66, 0.22, 0.58, 8, g);
    const pane = box(0xffcd72, 0, 1.21, 0, 0.76, 1.16, 0.76, g);
    pane.material.emissive.setHex(0xffb837);
    pane.material.emissiveIntensity = 0.64;
    for (const x of [-0.41, 0.41]) for (const z of [-0.41, 0.41]) box(0x372e24, x, 1.2, z, 0.09, 1.2, 0.09, g);
    disc(0x48392b, 0, 2.01, 0, 0.98, 0.54, 0.25, 4, g).rotation.y = Math.PI / 4;
    rock(gold, 0, 2.38, 0, 0.145, g);
  }
  function fountain(g) {
    disc(navy, 0, 0.18, 0, 1.79, 0.2, 1.74, 32, g);
    disc(gold, 0, 0.32, 0, 1.7, 0.1, 1.7, 32, g);
    disc(ivory, 0, 0.45, 0, 1.6, 0.2, 1.63, 32, g);
    disc(0x389db4, 0, 0.56, 0, 1.43, 0.05, 1.43, 32, g);
    ring(g, 1.04, 0.597, 0.025, 0x96e4ea);
    disc(ivory, 0, 0.91, 0, 0.37, 0.76, 0.22, 16, g);
    disc(gold, 0, 1.33, 0, 0.31, 0.25, 0.71, 24, g);
    disc(0x55c6da, 0, 1.48, 0, 0.64, 0.07, 0.64, 24, g);
    for (let i = 0; i < 6; i++) {
      const path = new T.QuadraticBezierCurve3(
        new T.Vector3(0.41, 1.5, 0),
        new T.Vector3(0.95, 1.95, 0),
        new T.Vector3(1.1, 0.58, 0),
      );
      part(g, new T.TubeGeometry(path, 12, 0.038, 6), 0x88e4f1, 0, 0, 0).rotation.y = (i * Math.PI) / 3;
    }
    rock(gold, 0, 1.7, 0, 0.18, g);
  }
  function compass() {
    for (let i = 0; i < 8; i++) {
      const g = group(0, -1.62, (i * Math.PI) / 4);
      const r = i % 2 ? 2.85 : 4.23;
      for (const s of [-1, 1]) {
        const shape = new T.Shape();
        shape.moveTo(0, 0);
        shape.lineTo(0.54 * s, -1.32);
        shape.lineTo(0, -r);
        shape.closePath();
        const inlay = part(g, new T.ShapeGeometry(shape), s > 0 ? 0xb99355 : 0x405e77, 0, 0.096, 0);
        inlay.rotation.x = -Math.PI / 2;
        inlay.material.side = T.DoubleSide;
      }
      if (i % 2 === 0) box(0xa17f46, 0, 0.1, 4.55, 0.24, 0.03, 0.34, g).rotation.y = Math.PI / 4;
    }
  }
  function ridge(g) {
    const points = [
      [-4, 0],
      [-2.9, 0.1],
      [-1.87, 1.12],
      [-1.35, 0.6],
      [0, 2.14],
      [1.56, 0.48],
      [2.13, 1.09],
      [3.05, 0.18],
      [4, 0],
    ];
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1],
        [u, v] = points[i];
      box(
        0xbb9c5b,
        (x + u) / 2,
        0.098,
        -(z + v) / 2,
        Math.hypot(x - u, z - v) + 0.04,
        0.022,
        0.068,
        g,
      ).rotation.y = Math.atan2(v - z, u - x);
    }
    disc(0xd1a658, 1.7, 0.1, -1.86, 0.37, 0.03, 0.37, 28, g);
  }

  function buildTray() {
    const tray = group(0, TRAY_Z);
    tray.scale.set(0.74, 1, marble ? 0.65 : 0.74);
    if (marble) {
      disc(0x394e66, 0, 0.21, 0, 3.72, 0.28, 3.72, 64, tray);
      disc(0xc5a673, 0, 0.36, 0, 3.69, 0.05, 3.69, 64, tray);
      disc(rajasthan ? 0x136060 : 0x243b58, 0, 0.394, 0, 3.51, 0.046, 3.51, 64, tray);
      const lip = part(tray, new T.TorusGeometry(3.59, 0.109, 8, 80), 0x455975, 0, 0.45, 0);
      lip.rotation.x = Math.PI / 2;
    } else {
      box(walnut, 0, 0.235, 0, 7.9, 0.31, 5.72, tray);
      box(rajasthan ? 0x752b29 : 0x113d35, 0, 0.4, 0, 7.54, 0.04, 5.35, tray);
      for (const s of [-1, 1]) {
        box(0x71412c, 0, 0.425, s * 2.736, 7.92, 0.3, 0.265, tray);
        box(0x71412c, s * 3.83, 0.425, 0, 0.27, 0.3, 5.28, tray);
        box(0xc08c4d, 0, 0.583, s * 2.736, 7.88, 0.017, 0.034, tray);
        box(0xc08c4d, s * 3.83, 0.583, 0, 0.034, 0.017, 5.48, tray);
      }
    }
  }
  function decorate() {
    frame(19.89, 0.07, 0.065, marble ? 0x8299ab : 0xc59956);
    if (rajasthan) {
      buildRajasthanCenterpiece3D(stage);
      return;
    }
    if (marble) {
      for (const r of [3.29, 3.42]) {
        const ring = part(stage, new T.TorusGeometry(r, 0.015, 5, 100), 0x7d92a3, 0, 0.082, -1.62);
        ring.rotation.x = Math.PI / 2;
      }
    } else {
      frame(16.05, 0.079, 0.028, 0x859568);
      for (const i of [-1, 1])
        for (const j of [-1, 1])
          box(0xc39855, i * 7.82, 0.094, j * 7.82, 0.23, 0.018, 0.23).rotation.y = Math.PI / 4;
    }
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const g = group(sx * 6.04, sz * 6.04);
        if (marble) fountain(g);
        else if (sx === sz) grove(g);
        else lantern(g);
      }
    if (marble) {
      compass();
      disc(navy, 0, 0.13, -1.62, 0.54, 0.06);
      disc(gold, 0, 0.18, -1.62, 0.36, 0.045);
    } else {
      const crest = group(0, -0.4);
      crest.scale.set(1.21, 1, 1.38);
      ridge(crest);
      for (const s of [-1, 1]) box(0xb79350, 0, 0.094, s * 0.27, 4.6 + s * 0.72, 0.023, 0.05, crest);
      const arc = part(crest, new T.TorusGeometry(3.05, 0.028, 5, 72, Math.PI), 0xbc9756, 0, 0.1, 0);
      arc.rotation.x = -Math.PI / 2;
    }
  }
  buildTray();
  decorate();
  const root = new T.Group();
  root.name = rajasthan ? 'rajasthan-court' : marble ? 'palazzo' : 'alpine-club';
  root.position.y = 0.36;
  const model = mergePaintedParts(stage);
  model.material.side = T.DoubleSide;
  root.add(model);
  const field = part(root, new T.BoxGeometry(19.84, 0.07, 19.84), 0xffffff, 0, 0.035, 0);
  field.material.map = boulevardTexture({ marble, rajasthan });
  field.material.map.colorSpace = T.SRGBColorSpace;
  field.material.roughness = marble ? 0.26 : 0.96;
  part(root, new T.BoxGeometry(20.6, 0.05, 20.6), marble ? 0x1a384e : 0x593021, 0, 0.002, 0);
  return root;
}
