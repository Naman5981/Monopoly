import { createRajasthanResort } from './rajasthanResorts.js';
import * as THREE from 'three';
import { createFlagFabric, createOwnershipFlag, ripple } from './ownershipFlag.js';
import { createResortModel } from './resortModel.js';
import { createClassicBuilding } from './propertyModels.js';

export const animatedFlags = [];
export const animatedChimneySmokes = [];
export const animatedSkyscraperBeacons = [];
export const animatedBuildingPopups = [];

// Shared Geometries Cache for maximum GPU reuse
const geomCache = {
  smoke1: new THREE.DodecahedronGeometry(0.044, 0),
  smoke2: new THREE.DodecahedronGeometry(0.032, 0)
};

// Static Shared Materials Cache
const staticMatCache = {
  foundation: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.1 }),
  stoop: new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5, metalness: 0.1 }),
  wall: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.05 }),
  timber: new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.1 }),
  ridge: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.2 }),
  windowGlow: new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.45, roughness: 0.1, metalness: 0.1 }),
  frame: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.2 }),
  chimney: new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.8, metalness: 0.05 }),
  smoke: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.9, transparent: true, opacity: 0.75 }),
  foliage: new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8, metalness: 0.05 }),
  flower: new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xf43f5e, emissiveIntensity: 0.2, roughness: 0.6 }),
  curtainWall: new THREE.MeshStandardMaterial({ color: 0x0284c7, emissive: 0x0369a1, emissiveIntensity: 0.12, roughness: 0.12, metalness: 0.88 }),
  spandrel: new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.75 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.1, metalness: 0.95 }),
  beacon: new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.6, roughness: 0.2 })
};

Object.values(geomCache).forEach(g => { g.userData = { isShared: true }; });
Object.values(staticMatCache).forEach(m => { m.userData = { isShared: true }; });

// Owner-color & building skin material pool
const colorMatPool = new Map();
function getOwnerMaterials(ownerColor, buildingSkin = 'bldg_classic') {
  const key = `${ownerColor}_${buildingSkin}`;
  if (!colorMatPool.has(key)) {
    if (buildingSkin === 'bldg_midas') {
      colorMatPool.set(key, {
        roof: new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x78350f, emissiveIntensity: 0.35, roughness: 0.18, metalness: 0.90 }),
        door: new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.2, metalness: 0.8 }),
        accent: new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.45, roughness: 0.15, metalness: 0.92 })
      });
    } else if (buildingSkin === 'bldg_cyber') {
      colorMatPool.set(key, {
        roof: new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x0284c7, emissiveIntensity: 0.55, roughness: 0.15, metalness: 0.65 }),
        door: new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x0891b2, emissiveIntensity: 0.35, roughness: 0.2, metalness: 0.7 }),
        accent: new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 0.55, roughness: 0.2, metalness: 0.8 })
      });
    } else if (buildingSkin === 'bldg_artdeco') {
      colorMatPool.set(key, {
        roof: new THREE.MeshStandardMaterial({ color: 0x065f46, emissive: 0x047857, emissiveIntensity: 0.25, roughness: 0.22, metalness: 0.4 }),
        door: new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.2, metalness: 0.75 }),
        accent: new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.3, roughness: 0.18, metalness: 0.85 })
      });
    } else if (buildingSkin === 'bldg_resort') {
      colorMatPool.set(key, {
        roof: new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.75, flatShading: true }),
        door: new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.6, metalness: 0.1 }),
        accent: new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.25, roughness: 0.3 })
      });
    } else {
      colorMatPool.set(key, {
        roof: new THREE.MeshStandardMaterial({ color: ownerColor, emissive: ownerColor, emissiveIntensity: 0.18, roughness: 0.35, metalness: 0.15, flatShading: true }),
        door: new THREE.MeshStandardMaterial({ color: ownerColor, roughness: 0.45, metalness: 0.15 }),
        accent: new THREE.MeshStandardMaterial({ color: ownerColor, emissive: ownerColor, emissiveIntensity: 0.25, roughness: 0.2, metalness: 0.6 })
      });
    }
  }
  return colorMatPool.get(key);
}

const flagTemplates = new Map();
const resortTemplates = new Map();
const windFabric = createFlagFabric();
windFabric.userData.isShared = true;

function cachedModel(cache, { key, create }) {
  if (cache.has(key)) return cache.get(key).clone();
  const model = create();
  if (cache.size < 9) {
    model.traverse(part => {
      if (part.isMesh) part.userData.isShared = true;
    });
    cache.set(key, model.clone());
  }
  return model;
}

export function createDetailedFlagMesh(ownerColor) {
  const flag = cachedModel(flagTemplates, {
    key: new THREE.Color(ownerColor).getHex(),
    create: () => createOwnershipFlag(ownerColor, windFabric)
  });
  animatedFlags.push(flag);
  return flag;
}

export function createDetailedResortMesh(ownerColor, isOwned, { boardEdition, id } = {}) {
  const regional = boardEdition === 'rajasthan' && (id === 7 || id === 27);
  const accent = isOwned ? new THREE.Color(ownerColor).getHex() : 'unowned';
  return cachedModel(resortTemplates, {
    key: (regional ? id : 'beach') + ':' + accent,
    create: () => regional
      ? createRajasthanResort({ tileId: id, ownerColor, owned: isOwned })
      : createResortModel({ ownerColor, owned: isOwned })
  });
}

/**
 * Builds Level 1 Cottage.
 * @param {object} mats
 * @param {THREE.Group} group
 */
function buildCottage(mats, group) {
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.08, 0.62), staticMatCache.foundation);
  foundation.position.y = 0.04;
  foundation.castShadow = true;

  const stoop = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.12), staticMatCache.stoop);
  stoop.position.set(0, 0.02, 0.34);

  const walls = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.44, 0.54), staticMatCache.wall);
  walls.position.y = 0.30;
  walls.castShadow = true;
  walls.receiveShadow = true;

  const door = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, 0.02), mats.door);
  door.position.set(0, 0.21, 0.272);

  const winGlass = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.024), staticMatCache.windowGlow);
  winGlass.position.set(0.20, 0.26, 0.272);

  // Pitched gable roof
  const roofSlopeL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.62), mats.roof);
  roofSlopeL.position.set(-0.16, 0.65, 0);
  roofSlopeL.rotation.z = Math.PI * 0.22;
  const roofSlopeR = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.62), mats.roof);
  roofSlopeR.position.set(0.16, 0.65, 0);
  roofSlopeR.rotation.z = -Math.PI * 0.22;

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.08), staticMatCache.chimney);
  chimney.position.set(0.16, 0.72, -0.12);
  chimney.castShadow = true;

  const smoke1 = new THREE.Mesh(geomCache.smoke1, staticMatCache.smoke);
  smoke1.position.set(0.16, 0.88, -0.12);
  smoke1.userData = { isSmoke: true, baseY: 0.88, phase: 0 };
  animatedChimneySmokes.push(smoke1);

  group.add(foundation, stoop, walls, door, winGlass, roofSlopeL, roofSlopeR, chimney, smoke1);
}

/**
 * Builds Level 2 Villa.
 * @param {object} mats
 * @param {THREE.Group} group
 */
function buildVilla(mats, group) {
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.09, 0.68), staticMatCache.foundation);
  foundation.position.y = 0.045;
  foundation.castShadow = true;

  const wallsF1 = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.38, 0.60), staticMatCache.wall);
  wallsF1.position.y = 0.28;
  wallsF1.castShadow = true;

  const wallsF2 = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.34, 0.54), staticMatCache.wall);
  wallsF2.position.y = 0.64;
  wallsF2.castShadow = true;

  const roofL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.66), mats.roof);
  roofL.position.set(-0.18, 0.94, 0);
  roofL.rotation.z = Math.PI * 0.23;
  const roofR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.66), mats.roof);
  roofR.position.set(0.18, 0.94, 0);
  roofR.rotation.z = -Math.PI * 0.23;

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.28, 0.09), staticMatCache.chimney);
  chimney.position.set(0.18, 0.98, -0.12);
  chimney.castShadow = true;

  const smoke1 = new THREE.Mesh(geomCache.smoke1, staticMatCache.smoke);
  smoke1.position.set(0.18, 1.19, -0.12);
  smoke1.userData = { isSmoke: true, baseY: 1.19, phase: 0.8 };
  animatedChimneySmokes.push(smoke1);

  group.add(foundation, wallsF1, wallsF2, roofL, roofR, chimney, smoke1);
}

/**
 * Builds Level 3 Manor.
 * @param {object} mats
 * @param {THREE.Group} group
 */
function buildManor(mats, group) {
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.10, 0.74), staticMatCache.foundation);
  foundation.position.y = 0.05;
  foundation.castShadow = true;

  const centralWalls = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.76, 0.64), staticMatCache.wall);
  centralWalls.position.y = 0.48;
  centralWalls.castShadow = true;

  const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.52, 0.58), staticMatCache.wall);
  wingL.position.set(-0.35, 0.36, 0);
  wingL.castShadow = true;

  const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.52, 0.58), staticMatCache.wall);
  wingR.position.set(0.35, 0.36, 0);
  wingR.castShadow = true;

  const cRoofL = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.70), mats.roof);
  cRoofL.position.set(-0.12, 1.01, 0);
  cRoofL.rotation.z = Math.PI * 0.22;
  const cRoofR = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.70), mats.roof);
  cRoofR.position.set(0.12, 1.01, 0);
  cRoofR.rotation.z = -Math.PI * 0.22;

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.32, 0.09), staticMatCache.chimney);
  chimney.position.set(0.32, 0.74, -0.14);
  chimney.castShadow = true;

  const smoke1 = new THREE.Mesh(geomCache.smoke1, staticMatCache.smoke);
  smoke1.position.set(0.32, 0.95, -0.14);
  smoke1.userData = { isSmoke: true, baseY: 0.95, phase: 1.2 };
  animatedChimneySmokes.push(smoke1);

  group.add(foundation, centralWalls, wingL, wingR, cRoofL, cRoofR, chimney, smoke1);
}

/**
 * Creates a cozy residential house mesh (Level 1: Cottage, Level 2: Villa, Level 3: Manor).
 * @param {number|string} ownerColor
 * @param {number} index - Upgrade level (0 to 2)
 * @returns {THREE.Group}
 */
export function createDetailedHouseMesh(ownerColor, index = 0, buildingSkin = 'bldg_classic') {
  const houseGroup = new THREE.Group();
  if (buildingSkin === 'bldg_classic') {
    houseGroup.add(createClassicBuilding({ level: index + 1, ownerColor }));
    if (index === 0) {
      const smoke = new THREE.Mesh(geomCache.smoke1, staticMatCache.smoke);
      smoke.position.set(0.27, 1.2, -0.125);
      smoke.userData = { isSmoke: true, baseY: smoke.position.y, phase: 0 };
      animatedChimneySmokes.push(smoke);
      houseGroup.add(smoke);
    }
    return houseGroup;
  }
  const mats = getOwnerMaterials(ownerColor, buildingSkin);

  if (index === 0) {
    buildCottage(mats, houseGroup);
  } else if (index === 1) {
    buildVilla(mats, houseGroup);
  } else {
    buildManor(mats, houseGroup);
  }

  return houseGroup;
}

/**
 * Creates a 5-tier modern contemporary skyscraper with glass curtain walls, terraces, and flashing beacon.
 * @param {number|string} ownerColor
 * @param {string} buildingSkin
 * @returns {THREE.Group}
 */
export function createDetailedSkyscraperMesh(ownerColor, buildingSkin = 'bldg_classic') {
  const towerGroup = new THREE.Group();
  if (buildingSkin === 'bldg_classic') {
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), staticMatCache.beacon);
    beacon.position.y = 3.239;
    beacon.userData = { isBeacon: true, phase: 0 };
    animatedSkyscraperBeacons.push(beacon);
    towerGroup.add(createClassicBuilding({ level: 4, ownerColor }), beacon);
    return towerGroup;
  }
  const mats = getOwnerMaterials(ownerColor, buildingSkin);

  // Podium Base
  const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.12, 0.88), staticMatCache.foundation);
  basePlinth.position.y = 0.06;
  basePlinth.castShadow = true;

  const lobby = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.44, 0.78), staticMatCache.curtainWall);
  lobby.position.y = 0.34;
  lobby.castShadow = true;

  // Tower Shaft
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.20, 0.66), staticMatCache.curtainWall);
  shaft.position.y = 1.16;
  shaft.castShadow = true;

  // Upper Penthouse
  const upperTier = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.52), mats.accent);
  upperTier.position.y = 2.12;
  upperTier.castShadow = true;

  // Spire & Aviation Beacon
  const spireBase = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.08, 8), staticMatCache.chrome);
  spireBase.position.y = 2.56;
  const spireNeedle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.032, 0.64, 8), staticMatCache.chrome);
  spireNeedle.position.y = 2.92;
  spireNeedle.castShadow = true;

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), staticMatCache.beacon);
  beacon.position.y = 3.26;
  beacon.userData = { isBeacon: true, phase: Math.random() * Math.PI * 2 };
  animatedSkyscraperBeacons.push(beacon);

  towerGroup.add(basePlinth, lobby, shaft, upperTier, spireBase, spireNeedle, beacon);
  return towerGroup;
}

/**
 * Updates dynamic flutter for cloth flags, bobbing chimney smoke, and pulsing skyscraper beacons.
 * @param {number} now - performance.now()
 * @param {number} t - time in seconds
 */
export function updateBuildingAnimations(now, t) {
  // Building elastic popup animation with squash & stretch
  for (let i = animatedBuildingPopups.length - 1; i >= 0; i--) {
    const item = animatedBuildingPopups[i];
    if (!item.mesh.parent) {
      animatedBuildingPopups.splice(i, 1);
      continue;
    }
    if (now < item.startTime) continue;
    const elapsed = now - item.startTime;
    const p = Math.min(1, elapsed / item.duration);
    const maxScale = item.targetScale || 1;

    if (p >= 1) {
      item.mesh.scale.set(maxScale, maxScale, maxScale);
      animatedBuildingPopups.splice(i, 1);
    } else {
      const elastic = 1 - Math.pow(2, -9 * p) * Math.cos((p * 10 - 0.75) * ((2 * Math.PI) / 3));
      const stretch = (p < 0.6) ? (1 + (0.6 - p) * 0.28) : 1.0;
      const scaleXZ = (maxScale * elastic) / Math.sqrt(stretch);
      const scaleY = (maxScale * elastic) * stretch;
      item.mesh.scale.set(scaleXZ, scaleY, scaleXZ);
    }
  }

  for (let i = animatedFlags.length - 1; i >= 0; i--) {
    if (!animatedFlags[i].parent) animatedFlags.splice(i, 1);
  }
  if (animatedFlags.length) ripple(windFabric, t);

  // Chimney smoke bobbing & breathing
  for (let i = animatedChimneySmokes.length - 1; i >= 0; i--) {
    const smk = animatedChimneySmokes[i];
    if (!smk.parent?.parent) {
      animatedChimneySmokes.splice(i, 1);
      continue;
    }
    const ud = smk.userData;
    smk.position.y = ud.baseY + Math.sin(t * 2.8 + ud.phase) * 0.025;
    const s = 1 + Math.sin(t * 3.4 + ud.phase) * 0.12;
    smk.scale.set(s, s, s);
  }

  // Skyscraper beacon flashing
  for (let i = animatedSkyscraperBeacons.length - 1; i >= 0; i--) {
    const bcn = animatedSkyscraperBeacons[i];
    if (!bcn.parent?.parent) {
      animatedSkyscraperBeacons.splice(i, 1);
      continue;
    }
    if (bcn.material) {
      bcn.material.emissiveIntensity = 1.0 + Math.sin(t * 5.0 + (bcn.userData?.phase || 0)) * 0.8;
    }
  }
}
