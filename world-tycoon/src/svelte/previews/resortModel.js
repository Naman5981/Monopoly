import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const ivory = '#fff5d8',
  timber = '#985330',
  honey = '#f2ad48';

function resortKit() {
  const parts = [];
  function add(color, { geometry, at, tilt = 0, yaw = 0, depthScale = 1 }) {
    const part = geometry.index ? geometry.toNonIndexed() : geometry;
    part.deleteAttribute('uv');
    part.rotateX(tilt);
    part.rotateY(yaw);
    part.scale(1, 1, depthScale);
    part.translate(...at);
    const tint = new T.Color(color);
    const values = new Float32Array(part.attributes.position.count * 3);
    for (let i = 0; i < values.length; i += 3) tint.toArray(values, i);
    part.setAttribute('color', new T.BufferAttribute(values, 3));
    parts.push(part);
  }
  function box(color, { size, round = 0, ...pose }) {
    add(color, {
      ...pose,
      geometry: round ? new RoundedBoxGeometry(...size, 1, round) : new T.BoxGeometry(...size),
    });
  }
  function pole(color, { radius, top = radius, height, sides = 10, ...pose }) {
    add(color, { ...pose, geometry: new T.CylinderGeometry(top, radius, height, sides) });
  }
  function surface(color, { points, ...pose }) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(points.flat(), 3));
    geometry.computeVertexNormals();
    add(color, { geometry, ...pose });
  }
  function finish() {
    const result = new T.Mesh(
      mergeGeometries(parts),
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, side: T.DoubleSide }),
    );
    result.castShadow = result.receiveShadow = true;
    return result;
  }
  return { add, box, pole, surface, finish };
}

function shoreline({ box }, accent) {
  box('#147a8e', { at: [0, 0.049, 0], size: [2.35, 0.098, 0.843], round: 0.048 });
  box('#36d6db', { at: [0, 0.096, 0], size: [2.33, 0.039, 0.823], round: 0.019 });
  box('#ffe0a0', { at: [0, 0.132, -0.077], size: [2.27, 0.066, 0.616], round: 0.032 });
  for (let i = 0; i < 10; i++) {
    box(i % 2 ? '#cf8346' : '#e29f57', { at: [-0.89 + i * 0.087, 0.183, -0.004], size: [0.082, 0.051, 0.701] });
  }
  for (const x of [-0.85, -0.18]) poleFoot(box, x);
  box(accent, { at: [-0.508, 0.16, 0.349], size: [0.598, 0.075, 0.036] });
  for (const [x, z, w] of [
    [0.16, 0.31, 0.18],
    [0.4, 0.355, 0.104],
    [0.84, 0.308, 0.225],
    [1.015, 0.256, 0.086],
    [-1.025, 0.282, 0.106],
  ]) {
    box('#beffff', { at: [x, 0.118, z], size: [w, 0.007, 0.019] });
  }
}

function poleFoot(box, x) {
  box(timber, { at: [x, 0.184, 0.343], size: [0.067, 0.145, 0.061], round: 0.008 });
  box(ivory, { at: [x, 0.241, 0.343], size: [0.069, 0.022, 0.063] });
}

function pavilion({ box, pole }, accent) {
  const x = -0.5;
  for (const side of [-1, 1]) {
    for (const z of [-0.242, 0.236])
      pole(timber, { at: [x + side * 0.316, 0.47, z], radius: 0.032, height: 0.54 });
    for (const [y, top, radius] of [
      [0.354, 0.035, 0.08],
      [0.588, 0.091, 0.035],
    ]) {
      pole(ivory, { at: [x + side * 0.301, y, 0.241], height: 0.245, top, radius, sides: 7 });
    }
    pole(accent, { at: [x + side * 0.301, 0.475, 0.241], radius: 0.049, height: 0.053 });
  }
  box(timber, { at: [x, 0.286, -0.026], size: [0.536, 0.103, 0.337], round: 0.022 });
  box(ivory, { at: [x, 0.355, -0.026], size: [0.546, 0.081, 0.342], round: 0.029 });
  for (const dx of [-0.127, 0.127])
    box(accent, { at: [x + dx, 0.432, -0.116], size: [0.182, 0.125, 0.076], round: 0.032, tilt: -0.27 });
  box(accent, { at: [x, 0.714, 0], size: [0.803, 0.098, 0.694], round: 0.017 });
  for (const [y, r, top, color] of [
    [0.825, 0.592, 0.414, '#cd7734'],
    [0.936, 0.461, 0.251, '#eea43e'],
    [1.059, 0.307, 0.02, '#ffc85b'],
  ]) {
    pole(color, { at: [x, y, 0], radius: r, top, height: 0.148, sides: 4, yaw: Math.PI / 4 });
  }
}

function pennant({ pole, surface }, accent) {
  pole(timber, { at: [-0.5, 1.224, 0], height: 0.272, radius: 0.014 });
  pole(honey, { at: [-0.5, 1.364, 0], height: 0.043, radius: 0.025, top: 0.012 });
  surface(accent, {
    at: [-0.489, 1.32, 0],
    points: [
      [0, 0, 0],
      [0, -0.16, 0],
      [0.323, -0.078, 0.014],
    ],
  });
}

function palm({ add, pole, surface }) {
  for (let i = 0; i < 8; i++) {
    pole(i % 2 ? '#9c532a' : '#bd7337', {
      at: [0.186 + i * 0.027, 0.232 + i * 0.116, -0.17],
      height: 0.135,
      radius: 0.075 - i * 0.004,
      top: 0.064 - i * 0.004,
      sides: 8,
    });
  }
  const colors = ['#269356', '#6dc441', '#127a56', '#a2d846'];
  for (let i = 0; i < 10; i++) {
    const length = i % 2 ? 0.419 : 0.514;
    const yaw = (i * Math.PI) / 5;
    const points = [];
    for (const side of [-1, 1]) {
      let ridge = [0, 0, 0],
        edge = ridge;
      for (let j = 1; j <= 6; j++) {
        const t = j / 6;
        const width = Math.sin(Math.PI * t) * 0.099;
        const y = 0.156 * Math.sin(Math.PI * t) + (i % 2 ? 0.043 : -0.178) * t;
        const next = [length * t, y, 0];
        const fringe = [length * t, y - width * 0.65, width * side];
        if (j > 1) points.push(ridge, edge, next);
        if (j < 6) points.push(next, edge, fringe);
        ridge = next;
        edge = fringe;
      }
    }
    surface(colors[i % 4], { at: [0.383, 1.093, -0.087], yaw, depthScale: 0.71, points });
  }
  for (const x of [0.316, 0.425])
    add('#89421f', { geometry: new T.DodecahedronGeometry(0.069), at: [x, 1.01, -0.068] });
}

function beach({ add, box, pole }, accent) {
  const x = 0.841;
  pole(timber, { at: [x, 0.394, -0.058], radius: 0.019, height: 0.467 });
  for (let i = 0; i < 10; i++) {
    const geometry = new T.CylinderGeometry(0.009, 0.326, 0.148, 1, 1, true, (i * Math.PI) / 5, Math.PI / 5);
    add(i % 2 ? ivory : accent, { geometry, at: [x, 0.665, -0.058] });
  }
  pole(honey, { at: [x, 0.746, -0.058], radius: 0.029, top: 0.016, height: 0.065 });
  for (const center of [0.677, 0.987]) {
    for (const z of [-0.03, 0.248]) box(timber, { at: [center, 0.18, z], size: [0.158, 0.061, 0.043] });
    box(timber, { at: [center, 0.21, 0.105], size: [0.194, 0.049, 0.389], round: 0.014 });
    box(ivory, { at: [center, 0.248, 0.127], size: [0.187, 0.042, 0.333], round: 0.013 });
    box(ivory, { at: [center, 0.34, -0.03], size: [0.185, 0.046, 0.226], tilt: 0.91, round: 0.013 });
    box(accent, { at: [center, 0.273, 0.207], size: [0.188, 0.017, 0.099] });
  }
}

function flowers({ add, surface }) {
  for (const x of [-1.013, 0.152]) {
    for (let i = 0; i < 7; i++) {
      surface(i % 2 ? '#439b47' : '#79bd38', {
        at: [x, 0.154, 0.035],
        yaw: i * 0.91,
        points: [
          [0, 0, 0],
          [0.073, 0.04, -0.052],
          [0.134, i % 2 ? 0.134 : 0.082, 0],
          [0, 0, 0],
          [0.134, i % 2 ? 0.134 : 0.082, 0],
          [0.073, 0.04, 0.052],
        ],
      });
    }
    for (const offset of [-0.038, 0.038]) {
      add(offset < 0 ? '#f54944' : '#ff9035', {
        geometry: new T.DodecahedronGeometry(0.042),
        at: [x + offset, 0.253, 0.047],
      });
    }
  }
}

export function createResortModel({ ownerColor, owned }) {
  const kit = resortKit();
  const accent = owned ? ownerColor : '#168c91';
  shoreline(kit, accent);
  pavilion(kit, accent);
  if (owned) pennant(kit, accent);
  palm(kit);
  beach(kit, accent);
  flowers(kit);
  return kit.finish();
}
