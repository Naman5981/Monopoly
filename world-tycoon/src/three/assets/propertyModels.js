import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DodecahedronGeometry,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const ivory = '#fff0ca',
  stone = '#ce9d70',
  trim = '#fff9e9',
  wood = '#784330';
const gold = '#ffb635',
  glass = '#193e5e',
  sky = '#64c8dc',
  ink = '#1d3246';

function masonry(ownerColor) {
  const parts = [];
  const accent = new Color(ownerColor);
  const shade = accent.clone().multiplyScalar(0.48);
  const highlight = accent.clone().lerp(new Color('white'), 0.19);

  function place(geometry, { at, color, rotation = 0, pitch = 0 }) {
    const part = geometry.index ? geometry.toNonIndexed() : geometry;
    part.deleteAttribute('uv');
    part.rotateX(pitch);
    part.rotateY(rotation);
    part.translate(...at);
    const tint = new Color(color);
    const colors = new Float32Array(part.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
    part.setAttribute('color', new Float32BufferAttribute(colors, 3));
    parts.push(part);
  }

  function block(color, { at, size, edge = 0, rotation, pitch }) {
    const shape = edge ? new RoundedBoxGeometry(...size, 1, edge) : new BoxGeometry(...size);
    place(shape, { at, color, rotation, pitch });
  }

  function column(color, { at, radius, height, top = radius, sides = 12, pitch }) {
    place(new CylinderGeometry(top, radius, height, sides), { at, color, pitch });
  }

  function roof({ x, y, z, width, depth, rise, ridge = 0.6 }) {
    const bottom = width / 2,
      end = depth / 2,
      top = bottom * ridge;
    const corners = [
      [-bottom, 0, end],
      [bottom, 0, end],
      [bottom, 0, -end],
      [-bottom, 0, -end],
    ];
    const left = [-top, rise, 0],
      right = [top, rise, 0];
    const [a, b, c, d] = corners;
    const geo = new BufferGeometry();
    geo.setAttribute(
      'position',
      new Float32BufferAttribute(
        [a, b, right, a, right, left, b, c, right, c, d, left, c, left, right, d, a, left].flat(),
        3,
      ),
    );
    geo.computeVertexNormals();
    place(geo, { at: [x, y, z], color: accent });
    if (width > 1)
      for (const side of [-1, 1])
        for (const step of [0.24, 0.49, 0.74]) {
          const length = width * (1 - step * (1 - ridge));
          block(shade, { at: [x, y + rise * step, z + side * end * (1 - step)], size: [length, 0.009, 0.009] });
        }
    block(shade, { at: [x, y - 0.025, z], size: [width, 0.055, depth], edge: 0.018 });
    block(highlight, { at: [x, y + rise, z], size: [top * 2 + 0.04, 0.047, 0.057], edge: 0.017 });
    block(trim, { at: [x, y - 0.068, z], size: [width - 0.065, 0.04, depth - 0.07] });
  }

  function tree({ x, z, height }) {
    column(wood, { at: [x, height * 0.26, z], radius: 0.028, height: height * 0.5 });
    for (const [offset, tint, radius] of [
      [0.56, '#27795a', 0.25],
      [0.73, '#4ca459', 0.225],
      [0.86, '#95c950', 0.155],
    ]) {
      place(new DodecahedronGeometry(height * radius), { at: [x, height * offset, z], color: tint });
    }
  }

  function finish() {
    const geometry = mergeGeometries(parts);
    const model = new Mesh(geometry, new MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }));
    model.castShadow = model.receiveShadow = true;
    return model;
  }
  return { block, column, roof, tree, finish, accent, shade, highlight };
}

function grounds(kit, level) {
  const { block, tree, accent } = kit;
  const width = [0, 1.53, 1.88, 2.26, 1.82][level];
  block(accent, { at: [0, 0.045, 0], size: [width, 0.09, 0.96], edge: 0.038 });
  block(level === 4 ? '#b5c5c4' : '#95bc65', { at: [0, 0.097, 0], size: [width - 0.04, 0.05, 0.92], edge: 0.024 });
  for (const side of [-1, 1]) {
    tree({ x: side * (width / 2 - 0.182), z: -0.12, height: side === 1 ? 0.57 : 0.76 });
    for (let i = 0; i < 3; i++) {
      block(i % 2 ? '#76b552' : '#42914d', {
        at: [side * (width / 2 - 0.13 - i * 0.117), 0.203, 0.32],
        size: [0.156, 0.16 + i * 0.025, 0.18],
        edge: 0.073,
      });
    }
  }
  block(stone, { at: [0, 0.14, 0.35], size: [0.47, 0.055, 0.25], edge: 0.018 });
  block(trim, { at: [0, 0.174, 0.335], size: [0.4, 0.045, 0.17], edge: 0.013 });
}

function windowBay(kit, { x, y, z, side = 0 }) {
  const { block, shade } = kit;
  function pane(color, { offset = 0, lift = 0, out = 0, size }) {
    block(color, {
      at: [
        x + offset * Math.cos(side) + out * Math.sin(side),
        y + lift,
        z + out * Math.cos(side) - offset * Math.sin(side),
      ],
      size,
      rotation: side,
    });
  }
  pane(trim, { size: [0.201, 0.238, 0.03] });
  pane(glass, { size: [0.155, 0.194, 0.024], out: 0.016 });
  pane(sky, { size: [0.146, 0.056, 0.012], lift: 0.059, out: 0.026 });
  pane(ivory, { size: [0.018, 0.195, 0.012], out: 0.032 });
  pane(shade, { size: [0.227, 0.034, 0.063], lift: -0.124, out: 0.014 });
}

function entrance({ block, column, accent }) {
  block(wood, { at: [0, 0.33, 0.329], size: [0.215, 0.32, 0.055], edge: 0.021 });
  block(glass, { at: [0, 0.403, 0.358], size: [0.146, 0.098, 0.012] });
  block(gold, { at: [0.068, 0.298, 0.369], size: [0.031, 0.031, 0.028], edge: 0.012 });
  for (const x of [-0.157, 0.157]) column(trim, { at: [x, 0.35, 0.388], height: 0.344, radius: 0.025 });
  block(accent, { at: [0, 0.529, 0.362], size: [0.417, 0.055, 0.222], edge: 0.021 });
  block(gold, { at: [0, 0.51, 0.474], size: [0.4, 0.021, 0.012] });
}

function residence(kit, level) {
  if (level === 2) return villa(kit);
  const { block, roof } = kit;
  const width = level === 1 ? 0.93 : 1.27;
  const floors = level === 1 ? 1 : 2;
  const eave = 0.24 + 0.415 * floors;
  block(ivory, { at: [0, (eave + 0.12) / 2, 0], size: [width, eave - 0.12, 0.63], edge: 0.027 });
  block(stone, { at: [0, 0.164, 0], size: [width + 0.038, 0.09, 0.664], edge: 0.016 });
  for (let floor = 0; floor < floors; floor++) {
    const y = 0.373 + floor * 0.415;
    for (const side of [-1, 1]) {
      windowBay(kit, { x: side * (level === 3 ? 0.34 : width / 2 - 0.158), y, z: 0.315 });
      if (level !== 3) windowBay(kit, { x: (side * width) / 2, y, z: 0, side: (side * Math.PI) / 2 });
    }
    for (const x of [-0.28, 0, 0.28]) windowBay(kit, { x, y, z: -0.315, side: Math.PI });
  }
  entrance(kit);

  roof({ x: 0, y: eave, z: 0, width: width + 0.14, depth: 0.778, rise: 0.32 });
  if (level === 3) manor(kit);
  else {
    const x = width * 0.29;
    block('#ad5941', { at: [x, eave + 0.24, -0.125], size: [0.119, 0.405, 0.136] });
    block(trim, { at: [x, eave + 0.445, -0.125], size: [0.155, 0.057, 0.166], edge: 0.011 });
    block(ink, { at: [x, eave + 0.474, -0.125], size: [0.09, 0.008, 0.105] });
  }
}

function villa(kit) {
  const { block, accent, shade } = kit;
  block(ivory, { at: [0, 0.363, 0], size: [1.33, 0.49, 0.63], edge: 0.025 });
  entrance(kit);
  for (const side of [-1, 1]) {
    windowBay(kit, { x: 0.411 * side, y: 0.39, z: 0.315 });
    windowBay(kit, { x: 0.665 * side, y: 0.39, z: 0, side: (side * Math.PI) / 2 });
  }
  block(accent, { at: [0, 0.612, 0], size: [1.51, 0.105, 0.786], edge: 0.021 });
  block(trim, { at: [0, 0.681, 0], size: [1.475, 0.044, 0.77], edge: 0.015 });
  block(ivory, { at: [-0.224, 0.92, -0.04], size: [0.857, 0.446, 0.58], edge: 0.02 });
  for (const z of [0.255, -0.335]) {
    block(glass, { at: [-0.222, 0.93, z], size: [0.718, 0.317, 0.026] });
    for (const x of [-0.472, -0.221, 0.03]) block(sky, { at: [x, 0.953, z * 1.05], size: [0.193, 0.221, 0.022] });
  }
  for (const x of [-0.662, 0.212]) {
    for (let i = -2; i <= 2; i++) block(wood, { at: [x, 0.922, i * 0.09 - 0.04], size: [0.046, 0.411, 0.043] });
  }
  block(shade, { at: [-0.222, 1.135, -0.007], size: [1.024, 0.051, 0.773] });
  block(accent, { at: [-0.222, 1.217, -0.007], size: [1.058, 0.125, 0.809], edge: 0.025 });
  block(trim, { at: [-0.222, 1.283, -0.007], size: [0.812, 0.018, 0.591], edge: 0.009 });
  block(accent, { at: [-0.222, 1.294, -0.007], size: [0.75, 0.012, 0.53] });
  villaTerrace(kit);
}

function villaTerrace({ block, accent, column }) {
  for (const z of [-0.334, 0.334]) {
    for (const x of [-0.661, -0.233, 0.21, 0.658])
      column(ink, { at: [x, 0.782, z], radius: 0.016, height: 0.167 });
    block(accent, { at: [0, 0.865, z], size: [1.364, 0.046, 0.055], edge: 0.012 });
  }
  block(accent, { at: [0.658, 0.865, 0], size: [0.055, 0.046, 0.688] });
  block(wood, { at: [0.478, 0.761, -0.169], size: [0.285, 0.133, 0.194], edge: 0.016 });
  for (const x of [0.412, 0.545])
    block('#43924f', { at: [x, 0.877, -0.169], size: [0.168, 0.187, 0.159], edge: 0.075 });
}

function clockTower({ block, column, accent, shade, roof }) {
  block(ivory, { at: [0, 1.312, 0], size: [0.487, 0.741, 0.706], edge: 0.023 });
  block(stone, { at: [0, 1.173, 0], size: [0.528, 0.08, 0.738] });
  for (const side of [-1, 1]) {
    const pitch = (side * Math.PI) / 2;
    column(gold, { at: [0, 1.419, side * 0.36], radius: 0.189, height: 0.042, pitch, sides: 24 });
    column(trim, { at: [0, 1.419, side * 0.388], radius: 0.149, height: 0.021, pitch, sides: 24 });
    block(ink, { at: [0, 1.471, side * 0.401], size: [0.024, 0.125, 0.013] });
    block(ink, { at: [0.041, 1.419, side * 0.401], size: [0.106, 0.024, 0.013] });
    column(trim, { at: [side * 0.173, 0.659, 0.388], height: 0.98, radius: 0.044 });
  }
  block(shade, { at: [0, 1.075, 0.354], size: [0.538, 0.098, 0.167] });
  block(gold, { at: [0, 1.125, 0.354], size: [0.564, 0.036, 0.174] });
  roof({ x: 0, y: 1.702, z: 0, width: 0.694, depth: 0.823, rise: 0.495, ridge: 0.08 });
  column(gold, { at: [0, 2.332, 0], radius: 0.018, height: 0.357 });
  block(accent, { at: [0.168, 2.41, 0], size: [0.333, 0.185, 0.039], edge: 0.012 });
  block(gold, { at: [0.171, 2.41, 0.02], size: [0.078, 0.079, 0.012] });
}

function manor(kit) {
  const { column, accent, shade } = kit;
  const pitch = Math.PI / 2;
  clockTower(kit);
  for (const x of [-0.67, 0.67]) {
    column(ivory, { at: [x, 0.673, 0.06], radius: 0.233, height: 1.104, sides: 8 });
    for (const y of [0.2, 0.594, 1.166])
      column(stone, { at: [x, y, 0.06], radius: 0.245, height: 0.069, sides: 8 });
    for (const y of [0.389, 0.853]) {
      windowBay(kit, { x, y, z: 0.285 });
      windowBay(kit, { x: x + Math.sign(x) * 0.225, y, z: 0.06, side: Math.sign(x) * pitch });
    }
    column(shade, { at: [x, 1.225, 0.06], radius: 0.309, height: 0.057, sides: 8 });
    column(accent, { at: [x, 1.467, 0.06], radius: 0.31, top: 0.033, height: 0.437, sides: 8 });
    column(gold, { at: [x, 1.717, 0.06], radius: 0.041, top: 0.008, height: 0.139 });
  }
}

function towerTier(kit, { base, width, height, rows }) {
  const { block, accent, shade } = kit;
  const middle = base + height / 2;
  block(glass, { at: [0, middle, 0], size: [width, height, width], edge: 0.025 });
  for (let row = 0; row < rows; row++) {
    const y = base + ((row + 0.5) * height) / rows;
    block(row % 3 === 0 ? '#5dc1db' : '#3884aa', {
      at: [0, y, 0],
      size: [width + 0.008, (height / rows) * 0.66, width + 0.008],
    });
  }
  for (const side of [-1, 1]) {
    for (const x of [-0.42, -0.195, 0.195, 0.42]) {
      const color = Math.abs(x) > 0.3 ? ivory : accent;
      block(color, { at: [width * x, middle, (side * width) / 2], size: [0.045, height, 0.046] });
      block(color, { at: [(side * width) / 2, middle, width * x], size: [0.046, height, 0.045] });
    }
  }
  block(shade, { at: [0, base + height - 0.068, 0], size: [width + 0.086, 0.096, width + 0.086], edge: 0.021 });
  block(gold, { at: [0, base + height, 0], size: [width + 0.095, 0.038, width + 0.095], edge: 0.014 });
}

function skyscraper(kit) {
  const { block, column, accent } = kit;
  towerTier(kit, { base: 0.12, width: 0.807, height: 0.49, rows: 3 });
  towerTier(kit, { base: 0.617, width: 0.647, height: 1.171, rows: 8 });
  towerTier(kit, { base: 1.799, width: 0.462, height: 0.641, rows: 4 });
  block(accent, { at: [0, 0.474, 0.424], size: [0.611, 0.091, 0.099], edge: 0.017 });
  block(gold, { at: [0, 0.309, 0.415], size: [0.321, 0.258, 0.039] });
  block(ink, { at: [0, 0.294, 0.436], size: [0.253, 0.221, 0.022] });
  for (const side of [-1, 1]) {
    const x = 0.514 * side;
    block(ivory, { at: [x, 0.69, 0], size: [0.154, 1.14, 0.478], edge: 0.028 });
    block(accent, { at: [x, 0.716, 0], size: [0.087, 1.183, 0.517], edge: 0.014 });
    for (const z of [-0.148, 0, 0.148]) {
      block(glass, { at: [x + side * 0.078, 0.74, z], size: [0.018, 0.924, 0.094] });
      block(gold, { at: [x + side * 0.089, 0.74, z], size: [0.009, 0.89, 0.018] });
    }
    block(gold, { at: [x, 1.325, 0], size: [0.135, 0.061, 0.53] });
  }
  for (let i = 0; i < 3; i++)
    block(i === 1 ? gold : accent, {
      at: [0, 2.528 + i * 0.124, 0],
      size: [0.417 - i * 0.089, 0.139, 0.417 - i * 0.089],
      edge: 0.021,
    });
  column(gold, { at: [0, 3.018, 0], height: 0.43, radius: 0.047, top: 0.012 });
  column('#ff5546', { at: [0, 3.239, 0], height: 0.063, radius: 0.032 });
}

export function createPropertyModel({ level, ownerColor }) {
  if (!Number.isInteger(level) || level < 1 || level > 4) throw new RangeError('Property level must be 1–4');
  const kit = masonry(ownerColor);
  grounds(kit, level);
  if (level === 4) skyscraper(kit);
  else residence(kit, level);
  return kit.finish();
}

// Share the standard eight player palettes across repeated board and inspector refreshes.
const templates = new Map();

export function createClassicBuilding({ level, ownerColor }) {
  const key = level + ':' + new Color(ownerColor).getHexString();
  const template = templates.get(key);
  if (template) return template.clone();
  const model = createPropertyModel({ level, ownerColor });
  if (templates.size < 32) {
    model.geometry.userData.isShared = true;
    model.material.userData.isShared = true;
    templates.set(key, model.clone());
  }
  return model;
}
