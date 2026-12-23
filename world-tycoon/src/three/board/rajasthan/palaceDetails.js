import * as THREE from 'three';

export function addPalaceDetails(model) {
  const stone = 0x9e4e27,
    enamel = 0x154454;
  function block(color, [x, y, z], [w, h, d]) {
    const part = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color }));
    part.position.set(x, y, z);
    model.add(part);
  }
  function arch(x, y, z, w, side = false) {
    const group = new THREE.Group();
    const dark = new THREE.MeshStandardMaterial({ color: enamel });
    const opening = new THREE.Mesh(new THREE.BoxGeometry(w, w * 1.2, 0.05), dark);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.5, w * 0.5, 0.05, 12), dark);
    crown.rotation.x = Math.PI / 2;
    crown.position.y = w * 0.6;
    group.add(opening, crown);
    group.position.set(x, y, z);
    if (side) group.rotation.y = Math.PI / 2;
    model.add(group);
  }
  block(stone, [-0.15, 2.63, 0], [2.97, 0.13, 2.03]);
  block(stone, [-0.35, 3.34, -0.1], [1.79, 0.12, 1.42]);
  block(stone, [0, 1.69, 0], [3.85, 0.09, 2.82]);
  for (const x of [-1.19, -0.69, -0.18, 0.32, 0.82]) arch(x, 2.09, 0.921, 0.26);
  for (const z of [-0.61, 0, 0.61]) arch(1.219, 2.09, z, 0.28, true);
  for (const x of [-0.84, -0.35, 0.14]) arch(x, 2.97, 0.52, 0.22);
  for (const z of [-0.46, 0.21]) arch(0.462, 2.97, z, 0.22, true);
  for (const z of [-0.51, 0, 0.51]) arch(1.82, 1.03, z, 0.27, true);
  for (const x of [-1.75, 1.75])
    for (const z of [-1.25, 1.25]) {
      for (const h of [0.6, 1.82]) {
        const band = new THREE.Mesh(
          new THREE.CylinderGeometry(h < 1 ? 0.714 : 0.62, h < 1 ? 0.73 : 0.65, 0.135, 10),
          new THREE.MeshStandardMaterial({ color: stone }),
        );
        band.position.set(x, h, z);
        model.add(band);
      }
    }
  block(0xb65b36, [0, 0.515, 2.08], [1.15, 0.13, 1.32]);
  for (let i = 0; i < 5; i++) block(0xd99855, [0, 0.46 - i * 0.085, 2.78 + i * 0.18], [1.16, 0.13, 0.21]);
}
