/**
 * three/assets/avatars.js
 * Executive High-Poly 3D Tycoon Character Generator:
 * Smooth 48-segment sculpted figurines with tailored double-breasted suits,
 * beveled ExtrudeGeometry peak lapels, shoulder caps, wrist cuffs, tailored shoes,
 * gold-rimmed sunglasses, and bespoke sculpted headgear for all 7 archetypes.
 */

import * as THREE from 'three';
import { PLAYER_THEMES } from '../../game/data.js';
import { matchSettings, gameState } from '../../game/state.js';
import { currentBulbMode, getSoftBloomTexture } from '../core/lighting.js';

function createBeveledLapelGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0.08, 0.30);
  shape.lineTo(0.01, 0.33);
  shape.lineTo(-0.02, 0.03);
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 3
  });
}

function createShogunHornGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.22, 0.12, 0.36, 0.44);
  shape.quadraticCurveTo(0.18, 0.24, 0.05, 0.08);
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 3
  });
}

function createPharaohWingGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.20);
  shape.lineTo(0.22, 0.12);
  shape.lineTo(0.16, -0.32);
  shape.lineTo(0.02, -0.32);
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.018,
    bevelSegments: 3
  });
}

// Reusable high-segment geometries
const avatarGeoms = {
  torso: new THREE.CylinderGeometry(0.28, 0.33, 0.56, 48),
  collarRing: new THREE.TorusGeometry(0.21, 0.036, 14, 36),
  lapel: createBeveledLapelGeometry(),
  shirt: new THREE.CylinderGeometry(0.11, 0.05, 0.28, 24),
  tie: new THREE.ConeGeometry(0.042, 0.26, 16),
  tieBar: new THREE.BoxGeometry(0.07, 0.018, 0.025),
  button: new THREE.CylinderGeometry(0.018, 0.018, 0.02, 18),
  shoulder: new THREE.SphereGeometry(0.095, 24, 18),
  arm: new THREE.CylinderGeometry(0.078, 0.068, 0.34, 24),
  cuff: new THREE.CylinderGeometry(0.068, 0.068, 0.04, 24),
  hand: new THREE.SphereGeometry(0.066, 22, 18),
  leg: new THREE.CylinderGeometry(0.092, 0.082, 0.33, 24),
  shoe: new THREE.CapsuleGeometry(0.072, 0.10, 12, 20),
  head: new THREE.SphereGeometry(0.35, 48, 36),
  nose: new THREE.CapsuleGeometry(0.028, 0.045, 10, 16),
  ear: new THREE.SphereGeometry(0.068, 20, 16),
  sunglassRim: new THREE.TorusGeometry(0.068, 0.014, 12, 28),
  sunglassLens: new THREE.CylinderGeometry(0.064, 0.064, 0.014, 28),
  sunglassBridge: new THREE.CylinderGeometry(0.012, 0.012, 0.09, 12),
  sunglassStem: new THREE.CylinderGeometry(0.01, 0.01, 0.30, 12),
  shogunHorn: createShogunHornGeometry(),
  pharaohWing: createPharaohWingGeometry()
};

Object.values(avatarGeoms).forEach(g => { g.userData = { isShared: true }; });

function buildMaharajaTurban(group, goldMat, whiteMat) {
  const silkMat = new THREE.MeshPhysicalMaterial({
    color: 0xbe123c,
    roughness: 0.36,
    metalness: 0.08,
    sheen: 0.7,
    sheenColor: 0xfda4af
  });

  const folds = [
    { r: 0.29, t: 0.125, y: 0.22, rx: Math.PI / 2 - 0.12, rz: 0.14 },
    { r: 0.26, t: 0.115, y: 0.31, rx: Math.PI / 2 + 0.14, rz: -0.15 },
    { r: 0.21, t: 0.10, y: 0.39, rx: Math.PI / 2 - 0.06, rz: 0.08 }
  ];
  folds.forEach(f => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(f.r, f.t, 24, 56), silkMat);
    m.rotation.set(f.rx, 0, f.rz);
    m.position.y = f.y;
    group.add(m);
  });

  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.24, 36, 24), silkMat);
  dome.position.y = 0.36;

  const kalgiGold = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.035, 24), goldMat);
  kalgiGold.rotation.x = Math.PI / 2;
  kalgiGold.position.set(0, 0.34, 0.37);

  const ruby = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.055, 1),
    new THREE.MeshPhysicalMaterial({ color: 0xf43f5e, roughness: 0.05, metalness: 0.1, clearcoat: 1 })
  );
  ruby.position.set(0, 0.34, 0.39);

  const plumeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.36, 0.34),
    new THREE.Vector3(0.02, 0.54, 0.30),
    new THREE.Vector3(0.05, 0.70, 0.16),
    new THREE.Vector3(0.04, 0.78, 0.02)
  ]);
  const plume = new THREE.Mesh(new THREE.TubeGeometry(plumeCurve, 28, 0.045, 16, false), whiteMat);

  group.add(dome, kalgiGold, ruby, plume);
}

function buildAstroHelmet(group, goldMat) {
  const domeMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    roughness: 0.05,
    metalness: 0.05,
    transparent: true,
    opacity: 0.36,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.49, 48, 36), domeMat);
  dome.position.y = 0.04;

  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.39, 0.055, 20, 48),
    new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.88, roughness: 0.18 })
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = -0.25;

  const accentRing = new THREE.Mesh(new THREE.TorusGeometry(0.40, 0.015, 12, 48), goldMat);
  accentRing.rotation.x = Math.PI / 2;
  accentRing.position.y = -0.22;

  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.28, 18), goldMat);
  stalk.position.set(0, 0.64, 0);

  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(0.065, 24, 20),
    new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 1.1 })
  );
  orb.position.set(0, 0.80, 0);

  group.add(dome, collar, accentRing, stalk, orb);
}

function buildShogunKabuto(group, goldMat) {
  const kMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.18,
    metalness: 0.72,
    clearcoat: 0.8
  });
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.385, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.58), kMat);
  bowl.position.y = 0.08;

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.025, 14, 48), goldMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.11;

  const neckGuard = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.51, 0.18, 48, 1, true, Math.PI * 0.65, Math.PI * 1.7),
    kMat
  );
  neckGuard.position.y = 0.01;

  [-1, 1].forEach(dir => {
    const horn = new THREE.Mesh(avatarGeoms.shogunHorn, goldMat);
    horn.position.set(dir * 0.02, 0.28, 0.35);
    horn.scale.x = dir;
    group.add(horn);
  });

  const crestGem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.065, 1),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.5 })
  );
  crestGem.position.set(0, 0.29, 0.37);

  group.add(bowl, rim, neckGuard, crestGem);
}

function buildAlchemistHat(group, goldMat) {
  const wizMat = new THREE.MeshPhysicalMaterial({
    color: 0x312e81,
    roughness: 0.38,
    metalness: 0.12,
    sheen: 0.5,
    sheenColor: 0x818cf8
  });

  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.60, 0.04, 56), wizMat);
  brim.position.y = 0.23;

  const brimRim = new THREE.Mesh(new THREE.TorusGeometry(0.59, 0.016, 12, 56), goldMat);
  brimRim.rotation.x = Math.PI / 2;
  brimRim.position.y = 0.23;

  const coneLower = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.33, 0.36, 48), wizMat);
  coneLower.position.set(0.01, 0.41, 0);

  const coneTip = new THREE.Mesh(new THREE.ConeGeometry(0.195, 0.42, 48), wizMat);
  coneTip.position.set(0.08, 0.72, -0.04);
  coneTip.rotation.z = -0.34;

  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.328, 0.338, 0.075, 48), goldMat);
  band.position.y = 0.28;

  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.072, 1),
    new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.95 })
  );
  gem.position.set(0, 0.29, 0.355);

  group.add(brim, brimRim, coneLower, coneTip, band, gem);
}

function buildBeatMogulHeadphones(group, darkMat) {
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.395, 0.045, 20, 48, Math.PI), darkMat);
  band.position.y = 0.06;

  const shellMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.2 });
  const neonMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.0,
    roughness: 0.15
  });

  [-0.38, 0.38].forEach(ex => {
    const pad = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.04, 16, 36), darkMat);
    pad.rotation.y = Math.PI / 2;
    pad.position.set(ex < 0 ? ex + 0.03 : ex - 0.03, 0.04, 0);

    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.10, 36), shellMat);
    cup.rotation.z = Math.PI / 2;
    cup.position.set(ex, 0.04, 0);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.018, 14, 36), neonMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(ex < 0 ? ex - 0.052 : ex + 0.052, 0.04, 0);

    group.add(pad, cup, ring);
  });

  group.add(band);
}

function buildPharaohNemes(group, goldMat) {
  const lapisMat = new THREE.MeshPhysicalMaterial({
    color: 0x1d4ed8,
    roughness: 0.22,
    metalness: 0.55,
    clearcoat: 0.6
  });

  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.375, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.56), goldMat);
  crown.position.y = 0.06;

  const headband = new THREE.Mesh(new THREE.TorusGeometry(0.378, 0.04, 16, 48), lapisMat);
  headband.rotation.x = Math.PI / 2;
  headband.position.y = 0.18;

  [-1, 1].forEach(dir => {
    const wing = new THREE.Mesh(avatarGeoms.pharaohWing, goldMat);
    wing.position.set(dir * 0.26, 0.04, -0.10);
    wing.scale.x = dir;
    group.add(wing);
  });

  const uraeus = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.22, 20), goldMat);
  uraeus.position.set(0, 0.32, 0.35);
  uraeus.rotation.x = 0.24;

  group.add(crown, headband, uraeus);
}

function buildVikingHelm(group, goldMat, whiteMat) {
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.24, metalness: 0.86 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.375, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.55), ironMat);
  dome.position.y = 0.08;

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.388, 0.394, 0.072, 48), goldMat);
  rim.position.y = 0.14;

  const nasal = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.18, 0.045), goldMat);
  nasal.position.set(0, 0.07, 0.365);

  [-1, 1].forEach(dir => {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.07, 24), goldMat);
    collar.rotation.z = dir * -0.9;
    collar.position.set(dir * 0.36, 0.24, 0);

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(dir * 0.36, 0.24, 0),
      new THREE.Vector3(dir * 0.56, 0.32, 0.04),
      new THREE.Vector3(dir * 0.62, 0.52, 0.06),
      new THREE.Vector3(dir * 0.50, 0.66, 0.04)
    ]);
    const horn = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.055, 18, false), whiteMat);
    group.add(collar, horn);
  });

  group.add(dome, rim, nasal);
}

function buildEyewear(eyesGroup, effectiveHat, idx, darkMat, glassMat, goldMat, whiteMat) {
  const wantsSunglasses = (effectiveHat === 4 || effectiveHat === 0 || idx % 4 === 0);

  if (wantsSunglasses) {
    [-0.125, 0.125].forEach(lx => {
      const rim = new THREE.Mesh(avatarGeoms.sunglassRim, goldMat);
      rim.scale.set(1.22, 0.85, 1);
      rim.position.set(lx, 0.07, 0.345);

      const lens = new THREE.Mesh(avatarGeoms.sunglassLens, glassMat);
      lens.rotation.x = Math.PI / 2;
      lens.scale.set(1.18, 1, 0.82);
      lens.position.set(lx, 0.07, 0.344);

      eyesGroup.add(rim, lens);
    });

    const bridge = new THREE.Mesh(avatarGeoms.sunglassBridge, goldMat);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, 0.08, 0.35);
    eyesGroup.add(bridge);

    [-0.24, 0.24].forEach(tx => {
      const stem = new THREE.Mesh(avatarGeoms.sunglassStem, goldMat);
      stem.rotation.x = Math.PI / 2;
      stem.position.set(tx, 0.07, 0.19);
      eyesGroup.add(stem);
    });
  } else {
    [-0.12, 0.12].forEach(ex => {
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.056, 20, 16), whiteMat);
      sclera.scale.set(1.0, 0.9, 0.55);
      sclera.position.set(ex, 0.07, 0.325);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.036, 18, 14), darkMat);
      pupil.position.set(ex, 0.07, 0.348);

      eyesGroup.add(sclera, pupil);
    });
  }
}

/**
 * Creates a high-poly procedural 3D tycoon figurine mesh.
 * @param {number} idx - Player index
 * @param {boolean} isPortrait - Whether generating for miniature HUD portrait
 * @param {number|null} customHatStyle
 * @param {string|null} customPedestal
 * @param {number|null} customCharColor
 * @returns {THREE.Group}
 */
export function createDetailed3DAvatarMesh(idx, isPortrait = false, customHatStyle = null, customPedestal = null, customCharColor = null) {
  const customP = matchSettings?.customPlayers?.[idx] || null;
  const p = gameState?.players?.[idx] || null;
  const theme = PLAYER_THEMES[idx % PLAYER_THEMES.length];
  const isTeam = Boolean(matchSettings?.teamMode);
  const teamId = (p?.teamId !== undefined) ? p.teamId : ((customP?.teamId !== undefined) ? customP.teamId : (idx % 2));
  const teamCharColor = teamId === 0 ? 0xef4444 : 0x3b82f6;

  let charColor = (customCharColor !== null && customCharColor !== undefined)
    ? customCharColor
    : (p?.charColor ?? (p?.colorHex ? parseInt(p.colorHex.replace('#', '0x'), 16) : null) ?? customP?.charColor ?? (customP?.colorHex ? parseInt(customP.colorHex.replace('#', '0x'), 16) : null) ?? theme?.charColor ?? 0x3b82f6);

  if (isTeam) {
    charColor = teamCharColor;
  }

  const root = new THREE.Group();
  const skinTones = [0xf2c68a, 0xdfa166, 0xb87b40, 0xf5d6b4];
  const skinColor = skinTones[idx % skinTones.length];

  const suitMat = new THREE.MeshPhysicalMaterial({ color: charColor, roughness: 0.38, metalness: 0.14, clearcoat: 0.18, clearcoatRoughness: 0.4 });
  const lapelMat = new THREE.MeshPhysicalMaterial({ color: charColor, roughness: 0.28, metalness: 0.24, clearcoat: 0.35 });
  const skinMat = new THREE.MeshPhysicalMaterial({ color: skinColor, roughness: 0.48, metalness: 0.02, sheen: 0.25 });
  const darkMat = new THREE.MeshPhysicalMaterial({ color: 0x0b1120, roughness: 0.22, metalness: 0.45, clearcoat: 0.5 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.26, metalness: 0.05 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.14, metalness: 0.94 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x090d16, roughness: 0.06, metalness: 0.85, clearcoat: 1.0, clearcoatRoughness: 0.06 });

  // 1. Beveled Pedestal Base
  if (!isPortrait) {
    const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.412, 0.11, 48), suitMat);
    pedBase.position.y = 0.055;
    pedBase.castShadow = true;
    root.add(pedBase);

    const pedRingMat = isTeam
      ? new THREE.MeshStandardMaterial({
          color: teamCharColor,
          emissive: teamId === 0 ? 0x7f1d1d : 0x1e3a8a,
          emissiveIntensity: 0.35,
          roughness: 0.20,
          metalness: 0.80
        })
      : goldMat;
    const pedRing = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.024, 16, 48), pedRingMat);
    pedRing.rotation.x = Math.PI / 2;
    pedRing.position.y = 0.115;
    root.add(pedRing);
  }

  // 2. Legs + Tailored Shoes
  const legGroupL = new THREE.Group();
  const legGroupR = new THREE.Group();
  if (!isPortrait) {
    const legL = new THREE.Mesh(avatarGeoms.leg, darkMat);
    legL.position.y = -0.16;
    const shoeL = new THREE.Mesh(avatarGeoms.shoe, darkMat);
    shoeL.rotation.x = Math.PI / 2;
    shoeL.position.set(0, -0.325, 0.045);
    legGroupL.add(legL, shoeL);
    legGroupL.position.set(-0.13, 0.48, 0);

    const legR = new THREE.Mesh(avatarGeoms.leg, darkMat);
    legR.position.y = -0.16;
    const shoeR = new THREE.Mesh(avatarGeoms.shoe, darkMat);
    shoeR.rotation.x = Math.PI / 2;
    shoeR.position.set(0, -0.325, 0.045);
    legGroupR.add(legR, shoeR);
    legGroupR.position.set(0.13, 0.48, 0);

    root.add(legGroupL, legGroupR);
  }

  // 3. Body & Tailored Suit
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = isPortrait ? 0 : 0.44;
  root.add(bodyGroup);

  const torso = new THREE.Mesh(avatarGeoms.torso, suitMat);
  torso.scale.set(1.06, 1.0, 0.88);
  torso.position.y = 0.28;
  torso.castShadow = true;
  bodyGroup.add(torso);

  const collarRing = new THREE.Mesh(avatarGeoms.collarRing, whiteMat);
  collarRing.rotation.x = Math.PI / 2;
  collarRing.position.y = 0.55;
  bodyGroup.add(collarRing);

  const shirt = new THREE.Mesh(avatarGeoms.shirt, whiteMat);
  shirt.scale.set(1, 1, 0.38);
  shirt.position.set(0, 0.39, 0.255);

  const tie = new THREE.Mesh(avatarGeoms.tie, goldMat);
  tie.scale.set(1, 1, 0.45);
  tie.rotation.z = Math.PI;
  tie.position.set(0, 0.34, 0.285);

  const tieBar = new THREE.Mesh(avatarGeoms.tieBar, goldMat);
  tieBar.position.set(0, 0.36, 0.30);
  bodyGroup.add(shirt, tie, tieBar);

  [-1, 1].forEach(dir => {
    const lapel = new THREE.Mesh(avatarGeoms.lapel, lapelMat);
    lapel.position.set(dir * 0.06, 0.22, 0.275);
    lapel.scale.x = dir;
    lapel.rotation.y = dir * -0.18;
    bodyGroup.add(lapel);
  });

  [-0.065, 0.065].forEach(bx => {
    [0.14, 0.24].forEach(by => {
      const btn = new THREE.Mesh(avatarGeoms.button, goldMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(bx, by, 0.292);
      bodyGroup.add(btn);
    });
  });

  // 4. Sculpted Arms + Shoulders + White Cuffs + Hands
  const armGroupL = new THREE.Group();
  const armGroupR = new THREE.Group();
  [
    { group: armGroupL, dir: -1 },
    { group: armGroupR, dir: 1 }
  ].forEach(({ group, dir }) => {
    group.position.set(dir * 0.33, 0.48, 0);
    const sh = new THREE.Mesh(avatarGeoms.shoulder, suitMat);
    const arm = new THREE.Mesh(avatarGeoms.arm, suitMat);
    arm.position.set(dir * 0.03, -0.18, 0);
    arm.rotation.z = dir * -0.08;
    const cuff = new THREE.Mesh(avatarGeoms.cuff, whiteMat);
    cuff.position.set(dir * 0.045, -0.35, 0);
    const hand = new THREE.Mesh(avatarGeoms.hand, skinMat);
    hand.position.set(dir * 0.05, -0.40, 0.01);
    group.add(sh, arm, cuff, hand);
  });
  bodyGroup.add(armGroupL, armGroupR);

  // 5. Head + Ears + Nose
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.70;
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(avatarGeoms.head, skinMat);
  head.castShadow = true;
  headGroup.add(head);

  [-0.34, 0.34].forEach(ex => {
    const ear = new THREE.Mesh(avatarGeoms.ear, skinMat);
    ear.scale.set(0.65, 1, 0.85);
    ear.position.set(ex, 0.01, -0.02);
    headGroup.add(ear);
  });

  const nose = new THREE.Mesh(avatarGeoms.nose, skinMat);
  nose.position.set(0, 0.0, 0.345);
  headGroup.add(nose);

  // 6. Eyewear
  const eyesGroup = new THREE.Group();
  headGroup.add(eyesGroup);
  const rawHat = (customHatStyle !== null && customHatStyle !== undefined)
    ? customHatStyle
    : (typeof customP?.hatStyle === 'number' ? customP.hatStyle : (idx % 7));
  const effectiveHat = ((Number(rawHat) || 0) % 7 + 7) % 7;
  buildEyewear(eyesGroup, effectiveHat, idx, darkMat, glassMat, goldMat, whiteMat);

  // 7. Hats
  const hatGroup = new THREE.Group();
  headGroup.add(hatGroup);
  switch (effectiveHat) {
    case 0: buildMaharajaTurban(hatGroup, goldMat, whiteMat); break;
    case 1: buildAstroHelmet(hatGroup, goldMat); break;
    case 2: buildShogunKabuto(hatGroup, goldMat); break;
    case 3: buildAlchemistHat(hatGroup, goldMat); break;
    case 4: buildBeatMogulHeadphones(hatGroup, darkMat); break;
    case 5: buildPharaohNemes(hatGroup, goldMat); break;
    default: buildVikingHelm(hatGroup, goldMat, whiteMat); break;
  }

  // 8. Ground Aura (Pawns Only)
  let avatarLight = null;
  let groundAura = null;
  if (!isPortrait) {
    const initIntensity = (currentBulbMode === 'night' ? 1.4 : currentBulbMode === 'sunset' ? 0.65 : 0);
    avatarLight = new THREE.PointLight(charColor, initIntensity, 5.5, 1.8);
    avatarLight.position.set(0, 0.95, 0);
    root.add(avatarLight);

    const auraGeo = new THREE.CircleGeometry(0.72, 32);
    const auraMat = new THREE.MeshBasicMaterial({
      map: getSoftBloomTexture(),
      color: charColor,
      transparent: true,
      opacity: (currentBulbMode === 'night' ? 0.45 : currentBulbMode === 'sunset' ? 0.22 : 0),
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    groundAura = new THREE.Mesh(auraGeo, auraMat);
    groundAura.rotation.x = -Math.PI / 2;
    groundAura.position.y = 0.02;
    root.add(groundAura);
  }

  root.userData = {
    headGroup,
    eyesGroup,
    armGroupL,
    armGroupR,
    legGroupL,
    legGroupR,
    bodyGroup,
    phaseOffset: idx * 1.7,
    avatarLight,
    groundAura,
    suitMat,
    charColor,
    themeColor: theme.charColor,
    playerIdx: idx
  };

  return root;
}
