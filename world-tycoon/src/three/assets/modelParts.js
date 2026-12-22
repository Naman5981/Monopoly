import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export const honey = 0xf2a934,
  gold = 0xffcf59,
  cream = 0xffefc8,
  white = 0xfffaf0,
  teak = 0x88472b,
  deep = 0x192d42,
  green = 0x176348;
export const group = () => new T.Group();
export function add(g, { geo, color, pos, texture, shiny = false }) {
  const m = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({
      color,
      map: texture ?? null,
      roughness: shiny ? 0.34 : 0.82,
      metalness: shiny ? 0.24 : 0,
    }),
  );
  m.position.set(...pos);
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  return m;
}
export function box(g, [c, x, y, z, w, h, d, r = 0]) {
  return add(g, {
    geo: r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d),
    color: c,
    pos: [x, y, z],
  });
}
export function round(g, [c, x, y, z, r, h, top = r, sides = 24]) {
  return add(g, {
    geo: new T.CylinderGeometry(top, r, h, sides),
    color: c,
    pos: [x, y, z],
    shiny: c === gold || c === honey,
  });
}
export function gem(g, [c, x, y, z, r]) {
  return add(g, { geo: new T.DodecahedronGeometry(r), color: c, pos: [x, y, z] });
}
export function fir(g, [x, y, z, h]) {
  round(g, [teak, x, y + h * 0.25, z, h * 0.065, h * 0.5]);
  for (let i = 0; i < 3; i++)
    round(g, [
      [0x196048, 0x288459, 0x65a855][i],
      x,
      y + h * (0.41 + i * 0.208),
      z,
      h * (0.255 - 0.042 * i),
      h * 0.427,
      0.01,
      8,
    ]);
}

export function mergePaintedParts(root) {
  const parts = [];
  root.updateMatrixWorld();
  root.traverse((mesh) => {
    if (!mesh.isMesh || mesh.material.map) return;
    const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    geometry.deleteAttribute('uv');
    geometry.applyMatrix4(mesh.matrixWorld);
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) mesh.material.color.toArray(colors, i);
    geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
    parts.push(geometry);
  });
  const model = new T.Mesh(
    mergeGeometries(parts),
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.76 }),
  );
  model.castShadow = model.receiveShadow = true;
  return model;
}
