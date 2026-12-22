import * as T from 'three';

export const BOARD_FLAG_SCALE = 0.89;

const gold = 0xf9b640;
const brass = 0xb5611d;
const navy = 0x18334c;
const cream = 0xfff3ce;

function bannerTexture(ownerColor) {
  const canvas = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(768, 480) : T.createCanvasElement();
  canvas.width = 768;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#' + new T.Color(ownerColor).getHexString();
  ctx.fillRect(0, 0, 768, 480);
  ctx.fillStyle = '#071e5044';
  ctx.fillRect(0, 0, 38, 480);
  for (const y of [15, 454]) {
    ctx.fillStyle = '#ffedb9';
    ctx.fillRect(0, y, 768, 11);
  }
  ctx.fillStyle = '#ffbc37';
  ctx.fillRect(36, 0, 14, 480);
  ctx.translate(344, 236);
  const crown = new Path2D(
    'M-161 -81 L-67 -19 L0 -123 L67 -19 L161 -81 L125 61 L-125 61 Z M-125 83 H125 V116 H-125 Z',
  );
  ctx.shadowColor = '#14294599';
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = '#fff6d9';
  ctx.fill(crown);
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = '#ffb326';
  ctx.fill(new Path2D('M0 -60 L30 -12 L0 32 L-30 -12 Z M-125 83 H125 V116 H-125 Z'));
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

export function ripple(geometry, time) {
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i),
      v = uv.getY(i);
    const notch = Math.max(0, u - 0.75) * (1 - Math.abs(2 * v - 1));
    const x = u - notch * 0.84;
    const phase = x * 7.8 - time * 2.6 + v * 0.44;
    position.setXYZ(
      i,
      0.036 + x * 1.29,
      1.014 + v * 0.827 + x * (0.065 * Math.cos(phase) - 0.068),
      0.117 * Math.sin(phase) * Math.min(1, x * 4) + 0.036 * x * Math.sin(phase * 1.8),
    );
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
}

function mast(group, ownerColor) {
  function lathe(color, { y, radius, height, top = radius, sides = 12 }) {
    const material = new T.MeshStandardMaterial({
      color,
      metalness: color === gold || color === brass ? 0.28 : 0.06,
      roughness: 0.41,
    });
    const mesh = new T.Mesh(new T.CylinderGeometry(top, radius, height, sides), material);
    mesh.position.y = y;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  lathe(navy, { y: 0.047, radius: 0.376, top: 0.351, height: 0.094, sides: 8 });
  lathe(gold, { y: 0.108, radius: 0.353, height: 0.036, sides: 8 });
  lathe(ownerColor, { y: 0.17, radius: 0.335, top: 0.273, height: 0.09, sides: 8 });
  lathe(cream, { y: 0.23, radius: 0.254, height: 0.034, sides: 8 });
  lathe(brass, { y: 0.283, radius: 0.158, top: 0.107, height: 0.085 });
  lathe(gold, { y: 0.351, radius: 0.115, height: 0.056 });
  lathe(navy, { y: 1.164, radius: 0.055, top: 0.039, height: 1.588 });
  lathe(ownerColor, { y: 0.515, radius: 0.075, top: 0.062, height: 0.28 });
  lathe(gold, { y: 0.655, radius: 0.076, height: 0.044 });
  for (const y of [1.035, 1.82, 1.947]) lathe(gold, { y, radius: 0.073, height: 0.062 });
  lathe(brass, { y: 2.011, radius: 0.041, top: 0.117, height: 0.078, sides: 6 });
  lathe(gold, { y: 2.142, radius: 0.117, top: 0.001, height: 0.186, sides: 6 });
}

export function createFlagFabric() {
  const fabric = new T.PlaneGeometry(1, 1, 36, 12);
  fabric.attributes.position.setUsage(T.DynamicDrawUsage);
  fabric.attributes.normal.setUsage(T.DynamicDrawUsage);
  ripple(fabric, 0);
  return fabric;
}

export function createOwnershipFlag(ownerColor, fabric = createFlagFabric()) {
  const flag = new T.Group();
  mast(flag, ownerColor);
  const cloth = new T.Mesh(
    fabric,
    new T.MeshStandardMaterial({
      map: bannerTexture(ownerColor),
      side: T.DoubleSide,
      roughness: 0.94,
    }),
  );
  cloth.castShadow = true;
  flag.add(cloth);
  flag.updateWind = (time) => ripple(fabric, time);
  return flag;
}
