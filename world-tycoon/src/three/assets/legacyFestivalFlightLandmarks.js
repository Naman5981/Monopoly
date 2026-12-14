import * as THREE from 'three';
import { BASE_BUILDING_Y } from '../board/coords.js';

export function buildFlightTerminalLandmark3D(pos, boardGroup) {
  const g = new THREE.Group();
  g.position.set(pos.x, BASE_BUILDING_Y, pos.z);

  // 1. Full-Tile Square International Runway & Tarmac (Spans 2.92x2.92 cleanly to tile edge)
  const asphaltMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.70,
    metalness: 0.06
  });
  const taxiwayTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.30,
    metalness: 0.82
  });
  const runwayConcreteMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.58
  });

  const tarmacBase = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.05, 2.92), asphaltMat);
  tarmacBase.position.y = 0.025;
  tarmacBase.receiveShadow = true;

  const taxiwayTrim = new THREE.Mesh(new THREE.BoxGeometry(2.78, 0.02, 2.78), taxiwayTrimMat);
  taxiwayTrim.position.y = 0.05;

  const runwayApron = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.02, 2.45), runwayConcreteMat);
  runwayApron.position.y = 0.065;
  runwayApron.receiveShadow = true;
  g.add(tarmacBase, taxiwayTrim, runwayApron);

  // Runway centerline dashes
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  for (let i = 0; i < 4; i++) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.015, 0.06), stripeMat);
    dash.position.set(-0.75 + i * 0.50, 0.078, 0.30);
    g.add(dash);
  }

  // Runway threshold markings
  const threshMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  for (let j = 0; j < 3; j++) {
    const thL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.015, 0.05), threshMat);
    thL.position.set(-1.05, 0.078, 0.12 + j * 0.18);
    const thR = thL.clone();
    thR.position.x = 0.75;
    g.add(thL, thR);
  }

  // Runway green / red boundary beacons
  const greenLightMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const redLightMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  [-1.15, 0.85].forEach((lx, lidx) => {
    [-0.20, 0.85].forEach(lz => {
      const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.07, 6), lidx === 0 ? greenLightMat : redLightMat);
      beacon.position.set(lx, 0.10, lz);
      g.add(beacon);
    });
  });

  // 2. Sleek Modern Airport Control Tower in outer corner (x: 0.85, z: -0.85 - ZERO pawn occlusion)
  const towerGroup = new THREE.Group();
  towerGroup.position.set(0.85, 0.08, -0.85);
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 });
  const towerPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.20, 12), pillarMat);
  towerPillar.position.y = 0.60;
  towerPillar.castShadow = true;

  const cabGlassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.75,
    roughness: 0.10,
    metalness: 0.20
  });
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.32, 8), cabGlassMat);
  cab.position.y = 1.30;
  const cabRoof = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.28, 0.08, 8), pillarMat);
  cabRoof.position.y = 1.50;
  const radarDish = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.10, 10), new THREE.MeshLambertMaterial({ color: 0x94a3b8 }));
  radarDish.rotation.x = Math.PI / 4;
  radarDish.position.set(0, 1.64, 0);
  towerGroup.add(towerPillar, cab, cabRoof, radarDish);
  g.add(towerGroup);

  // Slender windsock on perimeter
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.75, 6), new THREE.MeshLambertMaterial({ color: 0x94a3b8 }));
  pole.position.set(-0.95, 0.38, -0.85);
  const sock = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.32, 8), new THREE.MeshLambertMaterial({ color: 0xf97316 }));
  sock.rotation.z = Math.PI / 2 + 0.15;
  sock.position.set(-0.82, 0.72, -0.85);
  g.add(pole, sock);

  // 3. Compact Executive Jet Parked on Taxiway Apron in Outer Margin (ZERO pawn occlusion)
  const planeGroup = new THREE.Group();
  planeGroup.position.set(0.15, 0.18, -0.58);
  planeGroup.rotation.y = -0.22;
  planeGroup.scale.set(0.68, 0.68, 0.68);

  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.15 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.20, metalness: 0.80 });
  const engineMat = new THREE.MeshLambertMaterial({ color: 0x475569 });

  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 1.40, 12), whiteMat);
  fuselage.rotation.z = Math.PI / 2;
  fuselage.position.y = 0.20;
  fuselage.castShadow = true;

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 12), whiteMat);
  nose.rotation.z = -Math.PI / 2;
  nose.position.set(0.86, 0.20, 0);
  nose.castShadow = true;

  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.22), glassMat);
  cockpit.position.set(0.68, 0.27, 0);

  const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.80), whiteMat);
  wingL.position.set(0.04, 0.18, -0.48);
  wingL.rotation.y = -0.20;
  wingL.castShadow = true;
  const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.80), whiteMat);
  wingR.position.set(0.04, 0.18, 0.48);
  wingR.rotation.y = 0.20;
  wingR.castShadow = true;

  const wletL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.14, 0.035), blueMat);
  wletL.position.set(-0.05, 0.25, -0.88);
  const wletR = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.14, 0.035), blueMat);
  wletR.position.set(-0.05, 0.25, 0.88);

  [-0.36, 0.36].forEach(ez => {
    const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.30, 8), engineMat);
    eng.rotation.z = Math.PI / 2;
    eng.position.set(0.08, 0.10, ez);
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.035), engineMat);
    pylon.position.set(0.08, 0.15, ez);
    planeGroup.add(eng, pylon);
  });

  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.42, 0.055), blueMat);
  tailFin.position.set(-0.56, 0.42, 0);
  tailFin.castShadow = true;
  const hStab = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.035, 0.55), whiteMat);
  hStab.position.set(-0.60, 0.58, 0);

  const wheelMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  [{ x: 0.48, z: 0 }, { x: -0.12, z: -0.20 }, { x: -0.12, z: 0.20 }].forEach(gw => {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 6), engineMat);
    strut.position.set(gw.x, 0.07, gw.z);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.035, 8), wheelMat);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(gw.x, 0.045, gw.z);
    planeGroup.add(strut, wheel);
  });

  planeGroup.add(fuselage, nose, cockpit, wingL, wingR, wletL, wletR, tailFin, hStab);
  g.add(planeGroup);

  boardGroup.add(g);
  return g;
}

export function buildFestivalPlazaLandmark3D(pos, boardGroup) {
  const g = new THREE.Group();
  g.position.set(pos.x, BASE_BUILDING_Y, pos.z);

  // 1. Full-Tile Square Celebration Plaza Base (Spans 2.92x2.92 cleanly to tile edge)
  const marbleBaseMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.22,
    metalness: 0.08
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.25,
    metalness: 0.88
  });
  const indigoCarpetMat = new THREE.MeshStandardMaterial({
    color: 0x312e81,
    roughness: 0.50
  });
  const goldMotifMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.22,
    metalness: 0.85
  });

  const plazaBase = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.05, 2.92), marbleBaseMat);
  plazaBase.position.y = 0.025;
  plazaBase.receiveShadow = true;

  const plazaTrim = new THREE.Mesh(new THREE.BoxGeometry(2.78, 0.02, 2.78), goldTrimMat);
  plazaTrim.position.y = 0.05;

  const plazaCarpet = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.02, 2.45), indigoCarpetMat);
  plazaCarpet.position.y = 0.065;
  plazaCarpet.receiveShadow = true;

  const centerRosette = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.015, 1.65), goldMotifMat);
  centerRosette.position.y = 0.078;
  centerRosette.rotation.y = Math.PI / 4;
  g.add(plazaBase, plazaTrim, plazaCarpet, centerRosette);

  // 2. Prestigious Expo Armillary Monument in outer corner (x: -0.75, z: -0.75 - ZERO pawn occlusion)
  const expoMonumentGroup = new THREE.Group();
  expoMonumentGroup.position.set(-0.75, 0.08, -0.75);

  const pedestalBase = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.56), marbleBaseMat);
  pedestalBase.position.y = 0.06;
  pedestalBase.castShadow = true;

  const pedestalPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.36, 12), marbleBaseMat);
  pedestalPillar.position.y = 0.28;
  pedestalPillar.castShadow = true;

  const capitalTrim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 0.48), goldTrimMat);
  capitalTrim.position.y = 0.48;

  // Celestial Armillary Sphere
  const coreGlobe = new THREE.Mesh(new THREE.SphereGeometry(0.20, 16, 16), goldTrimMat);
  coreGlobe.position.y = 0.72;
  coreGlobe.castShadow = true;

  const equatorRing = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.020, 8, 24), goldTrimMat);
  equatorRing.rotation.x = Math.PI / 2;
  equatorRing.position.y = 0.72;

  const meridianRing = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.020, 8, 24), goldTrimMat);
  meridianRing.rotation.y = Math.PI / 4;
  meridianRing.position.y = 0.72;

  const starFinial = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 6), goldTrimMat);
  starFinial.position.y = 1.02;

  expoMonumentGroup.add(pedestalBase, pedestalPillar, capitalTrim, coreGlobe, equatorRing, meridianRing, starFinial);
  g.add(expoMonumentGroup);

  // 3. Two Festive Celebration Flagpoles on outer perimeter
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3, metalness: 0.8 });
  const redFlagMat = new THREE.MeshLambertMaterial({ color: 0xef4444 });
  const cyanFlagMat = new THREE.MeshLambertMaterial({ color: 0x06b6d4 });

  [
    { x: -1.15, z: -0.35, mat: redFlagMat },
    { x: -0.35, z: -1.15, mat: cyanFlagMat }
  ].forEach(fp => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.95, 8), poleMat);
    pole.position.set(fp.x, 0.52, fp.z);
    pole.castShadow = true;

    const pennant = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.38, 3), fp.mat);
    pennant.rotation.z = -Math.PI / 2;
    pennant.rotation.y = Math.PI / 4;
    pennant.position.set(fp.x + 0.12, 0.88, fp.z);
    g.add(pole, pennant);
  });

  // 4. Subtle Perimeter Festival Lanterns
  const lanternBodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.85
  });

  [
    [-1.25, 0.35],
    [0.35, -1.25]
  ].forEach(([lx, lz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.42, 6), lanternBodyMat);
    post.position.set(lx, 0.26, lz);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), bulbMat);
    bulb.position.set(lx, 0.50, lz);
    g.add(post, bulb);
  });

  boardGroup.add(g);
  return g;
}
