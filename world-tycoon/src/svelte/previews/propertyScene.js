import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createPropertyModel } from '../../three/assets/propertyModels.js';
import { BOARD_EDITIONS } from '../../game/data.js';
import { BOARD_FLAG_SCALE, createOwnershipFlag } from '../../three/assets/ownershipFlag.js';
import { createResortModel } from '../../three/assets/resortModel.js';

function sampleTile({ level, ownerColor, resort, owned }) {
  const city = BOARD_EDITIONS.world.tiles[resort ? 7 : 1];
  const trim = owned ? ownerColor : '#168c91';
  const group = new T.Group();
  for (const [width, y, tint] of [
    [2.94, -0.32, '#734e38'],
    [2.96, -0.233, '#f7c26b'],
    [2.96, -0.135, trim],
    [2.88, -0.066, '#ffefca'],
  ]) {
    const layer = new T.Mesh(
      new RoundedBoxGeometry(width, 0.13, width + 0.64, 3, 0.051),
      new T.MeshStandardMaterial({ color: tint }),
    );
    layer.position.y = y;
    layer.castShadow = layer.receiveShadow = true;
    group.add(layer);
  }
  const surface = new OffscreenCanvas(768, 960);
  const ctx = surface.getContext('2d');
  ctx.fillStyle = '#fff1cf';
  ctx.fillRect(0, 0, 768, 960);
  ctx.fillStyle = trim;
  ctx.fillRect(0, 0, 768, 225);
  ctx.fillRect(0, 872, 768, 88);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#243c42';
  ctx.font = '900 106px system-ui';
  ctx.fillText(city.name, 384, 464);
  ctx.font = '900 152px system-ui';
  ctx.fillText('$' + (owned ? city.rent[level] : city.price) / 1000 + 'K', 384, 690);
  ctx.font = '800 48px system-ui';
  ctx.fillText(owned ? 'RENT' : 'PRICE', 384, 795);
  const texture = new T.CanvasTexture(surface);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 8;
  const face = new T.Mesh(new T.PlaneGeometry(2.77, 3.405), new T.MeshStandardMaterial({ map: texture }));
  face.rotation.x = -Math.PI / 2;
  face.receiveShadow = true;
  group.add(face);
  return group;
}

function assemble(params) {
  const root = new T.Group();
  const flag = !params.resort && params.level === 0;
  const model = params.resort
    ? createResortModel(params)
    : flag
      ? createOwnershipFlag(params.ownerColor)
      : createPropertyModel(params);
  if (flag) {
    model.position.x = -0.48;
    root.updateWind = model.updateWind;
  }
  if (params.tile) {
    root.add(sampleTile(params));
    model.position.z = -1.35;
    model.scale.setScalar(params.resort ? 1 : flag ? BOARD_FLAG_SCALE : params.level === 4 ? 0.85 : 0.92);
  }
  root.add(model);
  return root;
}

function dispose(root) {
  root.traverse((item) => {
    item.geometry?.dispose();
    item.material?.map?.dispose();
    item.material?.dispose();
  });
  root.removeFromParent();
}

function lighting(scene) {
  const key = new T.DirectionalLight(0xffedce, 2.17);
  key.position.set(-3, 8, 3);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -3, right: 3, bottom: -3, top: 3, near: 0.1, far: 18 });
  key.shadow.normalBias = 0.008;
  key.shadow.bias = -0.0002;
  const rim = new T.DirectionalLight(0xc6edff, 1.24);
  rim.position.set(2, 3, -5);
  scene.add(key, rim, new T.HemisphereLight(0xfffcff, 0xe2c7ae, 1.78));
  return key;
}

function frame(camera, { angle, tilt, tile, level, aspect, root, resort }) {
  const yaw = T.MathUtils.degToRad(angle);
  const pitch = T.MathUtils.degToRad(tilt);
  const center = tile ? 0.32 : (resort ? 0.64 : [1.1, 0.47, 0.62, 1.12, 1.36][level]) * Math.cos(pitch);
  camera.position.setFromSphericalCoords(12, Math.PI / 2 - pitch, yaw);
  camera.position.y += center;
  camera.lookAt(0, center, 0);
  camera.updateMatrixWorld();
  const bounds = new T.Box3();
  const vertex = new T.Vector3();
  root.updateMatrixWorld();
  root.traverse((item) => {
    if (!item.isMesh) return;
    const points = item.geometry.attributes.position;
    const transform = new T.Matrix4().multiplyMatrices(camera.matrixWorldInverse, item.matrixWorld);
    for (let i = 0; i < points.count; i++)
      bounds.expandByPoint(vertex.fromBufferAttribute(points, i).applyMatrix4(transform));
  });
  const span = tile ? 5.35 : resort ? 2.95 : [2.57, 2.11, 2.42, 2.83, 2.57][level];
  const height = Math.max(
    span / aspect,
    tile ? 5.7 : resort ? 1.94 : level === 4 ? 4.15 : span,
    2.22 * bounds.max.y,
    -2.22 * bounds.min.y,
  );
  camera.top = height / 2;
  camera.bottom = -camera.top;
  camera.right = camera.top * aspect;
  camera.left = -camera.right;
  camera.updateProjectionMatrix();
}

export function propertyScene(canvas, params) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 35);
  const scene = new T.Scene();
  const sun = lighting(scene);
  const floor = new T.Mesh(new T.PlaneGeometry(20, 20), new T.ShadowMaterial({ opacity: 0.155, color: 0x152526 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  let root;
  let previousTime = 0;
  function animate(now) {
    if (now - previousTime < 1000 / 30) return;
    previousTime = now;
    root.updateWind(now / 1000);
    renderer.render(scene, camera);
  }
  function draw() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(2.5, window.devicePixelRatio * 1.65));
    renderer.setSize(width, height, false);
    frame(camera, { ...params, root, aspect: width / height });
    renderer.render(scene, camera);
  }
  function update(next) {
    if (!root || ['ownerColor', 'tile', 'resort', 'owned', 'level'].some((key) => next[key] !== params[key])) {
      if (root) dispose(root);
      root = assemble(next);
      scene.add(root);
      floor.position.y = next.tile ? -0.39 : -0.002;
    }
    params = next;
    draw();
    renderer.setAnimationLoop(root.updateWind && next.wind ? animate : null);
  }
  const observer = new ResizeObserver(draw);
  observer.observe(canvas);
  update(params);
  return {
    update,
    destroy() {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      dispose(root);
      dispose(floor);
      sun.shadow.dispose();
      renderer.dispose();
    },
  };
}
