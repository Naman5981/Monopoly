/**
 * three/assets/avatars.js
 * Executive 3D Tycoon Character Generator with Clean Code architecture:
 * Stylized figurines with tailored double-breasted suits, peak lapels,
 * luxury eyewear (sunglasses, monocle, visor), and architecturally sculpted executive headwear.
 * Refactored under Clean Code (Uncle Bob): small single-responsibility builder functions.
 */

import * as THREE from 'three';
import { PLAYER_THEMES } from '../../game/data.js';
import { matchSettings, gameState } from '../../game/state.js';
import { currentBulbMode, getSoftBloomTexture } from '../core/lighting.js';

// Reusable standard geometries
const avatarGeoms = {
  torso: new THREE.CylinderGeometry(0.27, 0.33, 0.56, 18),
  lapel: new THREE.BoxGeometry(0.09, 0.33, 0.045),
  shirt: new THREE.BoxGeometry(0.12, 0.26, 0.04),
  collar: new THREE.BoxGeometry(0.075, 0.05, 0.035),
  tie: new THREE.BoxGeometry(0.06, 0.27, 0.04),
  tieBar: new THREE.BoxGeometry(0.07, 0.02, 0.03),
  button: new THREE.CylinderGeometry(0.018, 0.018, 0.025, 12),
  cufflink: new THREE.CylinderGeometry(0.02, 0.02, 0.025, 10),
  head: new THREE.SphereGeometry(0.35, 24, 20),
  nose: new THREE.ConeGeometry(0.038, 0.09, 8),
  ear: new THREE.SphereGeometry(0.072, 12, 10),
  sunglassRim: new THREE.BoxGeometry(0.15, 0.095, 0.03),
  sunglassLens: new THREE.BoxGeometry(0.13, 0.078, 0.035),
  sunglassBridge: new THREE.BoxGeometry(0.09, 0.02, 0.025),
  sunglassStem: new THREE.BoxGeometry(0.02, 0.02, 0.32)
};

Object.values(avatarGeoms).forEach(g => { g.userData = { isShared: true }; });

function buildMaharajaTurban(group, goldMat, whiteMat) {
  const turbanMat = new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.42, metalness: 0.15 });
  const wrap1 = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.14, 14, 28), turbanMat);
  wrap1.rotation.x = Math.PI / 2;
  wrap1.position.y = 0.24;
  const wrap2 = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.12, 14, 28), turbanMat);
  wrap2.rotation.set(Math.PI / 2 - 0.18, 0, 0.12);
  wrap2.position.y = 0.36;
  const topDome = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 14), turbanMat);
  topDome.position.y = 0.34;
  const brooch = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), goldMat);
  brooch.position.set(0, 0.33, 0.36);
  const plume = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.42, 10), whiteMat);
  plume.position.set(0.03, 0.58, 0.25);
  plume.rotation.set(-0.22, 0, -0.18);
  group.add(wrap1, wrap2, topDome, brooch, plume);
}

function buildAstroHelmet(group, goldMat) {
  const domeMat = new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.38 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.50, 26, 20), domeMat);
  dome.position.y = 0.04;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.055, 12, 26), new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.85, roughness: 0.22 }));
  collar.rotation.x = Math.PI / 2;
  collar.position.y = -0.26;
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.28, 10), goldMat);
  stalk.position.set(0, 0.64, 0);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 12), new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.9 }));
  orb.position.set(0, 0.80, 0);
  group.add(dome, collar, stalk, orb);
}

function buildShogunKabuto(group, goldMat) {
  const kMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.28, metalness: 0.65 });
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.38, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.58), kMat);
  bowl.position.y = 0.08;
  const neckGuard = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.50, 0.18, 22, 1, true, Math.PI * 0.65, Math.PI * 1.7), kMat);
  neckGuard.position.y = 0.02;
  const crestL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.44, 0.03), goldMat);
  crestL.position.set(-0.18, 0.48, 0.26);
  crestL.rotation.z = 0.58;
  const crestR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.44, 0.03), goldMat);
  crestR.position.set(0.18, 0.48, 0.26);
  crestR.rotation.z = -0.58;
  const crestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), goldMat);
  crestGem.position.set(0, 0.30, 0.33);
  group.add(bowl, neckGuard, crestL, crestR, crestGem);
}

function buildAlchemistHat(group, goldMat) {
  const wizMat = new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.45, metalness: 0.15 });
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.58, 0.045, 26), wizMat);
  brim.position.y = 0.23;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.33, 0.72, 24), wizMat);
  cone.position.set(0.04, 0.58, -0.02);
  cone.rotation.z = -0.14;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.34, 0.075, 24), goldMat);
  band.position.y = 0.28;
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.8 }));
  gem.position.set(0, 0.29, 0.35);
  group.add(brim, cone, band, gem);
}

function buildBeatMogulHeadphones(group, darkMat) {
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.045, 12, 26, Math.PI), darkMat);
  band.position.y = 0.06;
  const neonMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.85, roughness: 0.2 });
  [-0.38, 0.38].forEach(ex => {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.11, 20), darkMat);
    cup.rotation.z = Math.PI / 2;
    cup.position.set(ex, 0.04, 0);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.022, 10, 20), neonMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(ex < 0 ? ex - 0.055 : ex + 0.055, 0.04, 0);
    group.add(cup, ring);
  });
  group.add(band);
}

function buildPharaohNemes(group, goldMat) {
  const lapisMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.32, metalness: 0.45 });
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.37, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), goldMat);
  crown.position.y = 0.06;
  const headband = new THREE.Mesh(new THREE.TorusGeometry(0.375, 0.04, 10, 24), lapisMat);
  headband.rotation.x = Math.PI / 2;
  headband.position.y = 0.18;
  [-0.36, 0.36].forEach(wx => {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.26), goldMat);
    wing.position.set(wx, -0.02, -0.04);
    wing.rotation.z = wx < 0 ? 0.22 : -0.22;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 0.27), lapisMat);
    stripe.position.set(wx, 0.02, -0.04);
    stripe.rotation.z = wx < 0 ? 0.22 : -0.22;
    group.add(wing, stripe);
  });
  const uraeus = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 8), goldMat);
  uraeus.position.set(0, 0.32, 0.34);
  uraeus.rotation.x = 0.25;
  group.add(crown, headband, uraeus);
}

function buildVikingHelm(group, goldMat, whiteMat) {
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.32, metalness: 0.78 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.37, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), ironMat);
  dome.position.y = 0.08;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.385, 0.39, 0.07, 24), goldMat);
  rim.position.y = 0.14;
  const nasal = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.05), goldMat);
  nasal.position.set(0, 0.07, 0.36);
  [-1, 1].forEach(dir => {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.44, 12), whiteMat);
    horn.position.set(dir * 0.42, 0.34, 0);
    horn.rotation.z = dir * -0.68;
    group.add(horn);
  });
  group.add(dome, rim, nasal);
}

function buildEyewear(eyesGroup, effectiveHat, idx, darkMat, glassMat, goldMat, whiteMat) {
  const wantsSunglasses = (effectiveHat === 4 || effectiveHat === 0 || idx % 4 === 0);
  const wantsMonocle = false;
  const wantsCyberVisor = false;

  if (wantsSunglasses && !wantsCyberVisor) {
    [-0.12, 0.12].forEach(lx => {
      const rim = new THREE.Mesh(avatarGeoms.sunglassRim, darkMat);
      rim.position.set(lx, 0.06, 0.345);
      const lens = new THREE.Mesh(avatarGeoms.sunglassLens, glassMat);
      lens.position.set(lx, 0.06, 0.348);
      eyesGroup.add(rim, lens);
    });
    const bridge = new THREE.Mesh(avatarGeoms.sunglassBridge, goldMat);
    bridge.position.set(0, 0.085, 0.35);
    eyesGroup.add(bridge);
    [-0.24, 0.24].forEach(tx => {
      const stem = new THREE.Mesh(avatarGeoms.sunglassStem, darkMat);
      stem.position.set(tx, 0.06, 0.19);
      eyesGroup.add(stem);
    });
  } else if (wantsMonocle) {
    const monocleRim = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.016, 12, 24), goldMat);
    monocleRim.position.set(0.13, 0.06, 0.345);
    const monocleGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.015, 18), new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      roughness: 0.1,
      metalness: 0.8,
      transparent: true,
      opacity: 0.45
    }));
    monocleGlass.rotation.x = Math.PI / 2;
    monocleGlass.position.set(0.13, 0.06, 0.345);
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.01, 8, 16, Math.PI * 0.4), goldMat);
    chain.position.set(0.24, -0.04, 0.28);
    chain.rotation.z = Math.PI * 0.4;
    eyesGroup.add(monocleRim, monocleGlass, chain);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 12), whiteMat);
    sclera.scale.set(1.0, 0.9, 0.6);
    sclera.position.set(-0.13, 0.06, 0.325);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), darkMat);
    pupil.position.set(-0.13, 0.06, 0.355);
    eyesGroup.add(sclera, pupil);
  } else {
    [-0.12, 0.12].forEach(ex => {
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), darkMat);
      pupil.position.set(ex, 0.06, 0.34);
      eyesGroup.add(pupil);
    });
  }
}

/**
 * Creates an executive procedural 3D tycoon figurine mesh.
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

  const hatColor = isTeam
    ? (teamId === 0 ? 0xb91c1c : 0x1d4ed8)
    : (p?.hatColor ?? customP?.hatColor ?? theme?.hatColor ?? 0x334155);

  const root = new THREE.Group();
  const skinTones = [0xf1c27d, 0xdfa166, 0xb87b40, 0xf5d6b4];
  const skinColor = skinTones[idx % skinTones.length];

  const suitMat = new THREE.MeshStandardMaterial({ color: charColor, roughness: 0.52, metalness: 0.12 });
  const lapelMat = new THREE.MeshStandardMaterial({ color: charColor, roughness: 0.40, metalness: 0.20 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.58, metalness: 0.02 });
  const hatMat = new THREE.MeshStandardMaterial({ color: hatColor, roughness: 0.38, metalness: 0.22 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.25, metalness: 0.35 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.30, metalness: 0.05 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.20, metalness: 0.88 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.10, metalness: 0.90, transparent: true, opacity: 0.92 });

  // 1. Pedestal Base
  if (!isPortrait) {
    const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.49, 0.12, 24), darkMat);
    pedBase.position.y = 0.06;
    pedBase.castShadow = true;
    root.add(pedBase);

    const pedRingMat = isTeam
      ? new THREE.MeshStandardMaterial({
          color: teamCharColor,
          emissive: teamId === 0 ? 0x7f1d1d : 0x1e3a8a,
          emissiveIntensity: 0.35,
          roughness: 0.25,
          metalness: 0.75
        })
      : goldMat;
    const pedRing = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.43, 0.04, 24), pedRingMat);
    pedRing.position.y = 0.13;
    root.add(pedRing);
  }

  // 2. Legs
  const legGroupL = new THREE.Group();
  const legGroupR = new THREE.Group();
  if (!isPortrait) {
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.088, 0.34, 12), darkMat);
    legL.position.y = -0.15;
    legGroupL.add(legL);
    legGroupL.position.set(-0.13, 0.48, 0);

    const legR = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.088, 0.34, 12), darkMat);
    legR.position.y = -0.15;
    legGroupR.add(legR);
    legGroupR.position.set(0.13, 0.48, 0);
    root.add(legGroupL, legGroupR);
  }

  // 3. Body & Suit
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = isPortrait ? 0 : 0.44;
  root.add(bodyGroup);

  const torso = new THREE.Mesh(avatarGeoms.torso, suitMat);
  torso.scale.set(1.06, 1.0, 0.88);
  torso.position.y = 0.28;
  torso.castShadow = true;
  bodyGroup.add(torso);

  const lapelL = new THREE.Mesh(avatarGeoms.lapel, lapelMat);
  lapelL.position.set(-0.12, 0.34, 0.28);
  lapelL.rotation.set(-0.08, 0.08, -0.22);
  const lapelR = new THREE.Mesh(avatarGeoms.lapel, lapelMat);
  lapelR.position.set(0.12, 0.34, 0.28);
  lapelR.rotation.set(-0.08, -0.08, 0.22);
  bodyGroup.add(lapelL, lapelR);

  const shirt = new THREE.Mesh(avatarGeoms.shirt, whiteMat);
  shirt.position.set(0, 0.38, 0.265);
  const tie = new THREE.Mesh(avatarGeoms.tie, goldMat);
  tie.position.set(0, 0.32, 0.295);
  bodyGroup.add(shirt, tie);

  // 4. Arms
  const armGroupL = new THREE.Group();
  const armGroupR = new THREE.Group();
  const armMat = suitMat;
  const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.42, 12), armMat);
  armL.position.y = -0.18;
  armGroupL.add(armL);
  armGroupL.position.set(-0.35, 0.48, 0);

  const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.42, 12), armMat);
  armR.position.y = -0.18;
  armGroupR.add(armR);
  armGroupR.position.set(0.35, 0.48, 0);
  bodyGroup.add(armGroupL, armGroupR);

  // 5. Head
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.70;
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(avatarGeoms.head, skinMat);
  head.castShadow = true;
  headGroup.add(head);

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

    const auraGeo = new THREE.CircleGeometry(0.72, 24);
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
