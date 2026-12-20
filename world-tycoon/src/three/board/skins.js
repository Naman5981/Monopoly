/**
 * three/board/skins.js
 * Board Style / Skin System:
 * - Wood: Authentic mahogany wood diorama, brass brackets, classic asphalt road & green park.
 * - Sakura Court: plum lacquer, gold trim and a garden around a lily pond.
 * - Elegant: Italian Carrara white marble with gold veining, 24K gold leaf brackets, royal pearl promenade & emerald parterre garden.
 * 
 * Clean Code Architecture:
 * - Procedural Texture Generators: ./skinTextures.js
 * - 3D Material & Mesh State Switcher: skins.js
 */

import * as THREE from 'three';
import { matchSettings } from '../../game/state.js';
import { dioramaMeshes, createProceduralWoodTexture, updateDioramaCenterForEdition } from './diorama.js';
import { refreshAllTileTexturesAndMaterials } from './tiles.js';
import { applyLightingMode } from '../effects.js';
import { getSceneLighting } from '../core/lighting.js';

import {
  createProceduralMarbleBaseTexture,
  createWoodParkTexture,
  createElegantParkTexture,
  createWoodReliefTexture,
  createMarbleReliefTexture,
  createInlaidRimTexture
} from './skinTextures.js';

export * from './skinTextures.js';

export const BOARD_STYLES = ['wood', 'sakura', 'elegant'];

export function resolveBoardStyle(style) {
  if (style === 'cyberpunk') return 'sakura';
  return BOARD_STYLES.find(value => value === style);
}

const lacquer = new THREE.MeshStandardMaterial({ color: 0x5c223e, roughness: 0.32 });
const trim = new THREE.MeshStandardMaterial({ color: 0xf5b36a, metalness: 0.45, roughness: 0.35 });
const lawn = new THREE.MeshStandardMaterial({ color: 0x88b671, roughness: 0.8 });
const sakuraBlossomMat = new THREE.MeshStandardMaterial({ color: 0xff9fb9, roughness: 0.72, flatShading: true });
const sakuraTrunkMat = new THREE.MeshStandardMaterial({ color: 0x86442a, roughness: 0.78, flatShading: true });
const sakuraWaterMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.08, metalness: 0.45, transparent: true, opacity: 0.88 });

const cachedMaterials = {
  marble: null,
  goldCorner: null,
  marbleRim: null,
  marblePark: null,
  marbleCone: null,
  marbleTrunk: null,
  marbleWater: null,
  wood: null,
  brassCorner: null,
  woodRim: null,
  woodPark: null,
  woodCone: null,
  woodTrunk: null,
  woodWater: null
};

function applyTreeAndFountainMaterials(coneMat, trunkMat, waterMat) {
  dioramaMeshes.treeClusters.forEach(cluster => {
    cluster.traverse(child => {
      if (child.isMesh && child.geometry?.type === 'ConeGeometry') child.material = coneMat;
      else if (child.isMesh && child.geometry?.type === 'CylinderGeometry') child.material = trunkMat;
    });
  });
  if (dioramaMeshes.fountain) {
    dioramaMeshes.fountain.traverse(child => {
      if (child.isMesh && child.material?.transparent) child.material = waterMat;
    });
  }
}

function applySakuraMaterials() {
  const { plinthMesh, earthMesh, lipMesh, rimMesh, innerMesh, cornerGroups } = dioramaMeshes;
  for (const mesh of [plinthMesh, earthMesh, rimMesh]) if (mesh) mesh.material = lacquer;
  if (lipMesh) lipMesh.material = trim;
  if (innerMesh) innerMesh.material = lawn;
  for (const corner of cornerGroups) {
    for (const child of corner.children) child.material = trim;
  }
  applyTreeAndFountainMaterials(sakuraBlossomMat, sakuraTrunkMat, sakuraWaterMat);
}

let cachedTextures = {
  woodBase: null,
  woodRelief: null,
  woodRim: null,
  woodPark: null,
  marbleBase: null,
  marbleRelief: null,
  marbleRim: null,
  marblePark: null
};

/**
 * Applies the selected board skin (wood, sakura, elegant) to all 3D meshes.
 * @param {'wood'|'sakura'|'elegant'} styleName
 */
export function applyBoardStyle(styleName = 'wood') {
  const style = resolveBoardStyle(styleName) ?? 'wood';
  matchSettings.boardStyle = style;

  // 1. Base plinth & body materials
  if (style === 'sakura') {
    applySakuraMaterials();
  } else if (style === 'elegant') {
    if (!cachedTextures.marbleBase) cachedTextures.marbleBase = createProceduralMarbleBaseTexture();
    if (!cachedTextures.marbleRelief) cachedTextures.marbleRelief = createMarbleReliefTexture();
    if (!cachedTextures.marbleRim) cachedTextures.marbleRim = createInlaidRimTexture('elegant');
    if (!cachedTextures.marblePark) cachedTextures.marblePark = createElegantParkTexture();

    if (!cachedMaterials.marble) {
      cachedMaterials.marble = new THREE.MeshStandardMaterial({
        map: cachedTextures.marbleBase,
        bumpMap: cachedTextures.marbleRelief,
        bumpScale: 0.018,
        roughness: 0.15,
        metalness: 0.15
      });
      cachedMaterials.goldCorner = new THREE.MeshStandardMaterial({ color: 0xffd700, roughness: 0.12, metalness: 0.95 });
      cachedMaterials.marbleRim = new THREE.MeshStandardMaterial({ map: cachedTextures.marbleRim, roughness: 0.18, metalness: 0.35 });
      cachedMaterials.marblePark = new THREE.MeshStandardMaterial({ map: cachedTextures.marblePark, roughness: 0.28, metalness: 0.15 });
      cachedMaterials.marbleCone = new THREE.MeshStandardMaterial({ color: 0x047857, roughness: 0.35, metalness: 0.15 });
      cachedMaterials.marbleTrunk = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0.1 });
      cachedMaterials.marbleWater = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.05, metalness: 0.55, transparent: true, opacity: 0.90 });
    }

    if (dioramaMeshes.plinthMesh) dioramaMeshes.plinthMesh.material = cachedMaterials.marble;
    if (dioramaMeshes.earthMesh) dioramaMeshes.earthMesh.material = cachedMaterials.marble;
    if (dioramaMeshes.lipMesh) dioramaMeshes.lipMesh.material = cachedMaterials.marble;
    dioramaMeshes.cornerGroups.forEach(cg => {
      cg.children.forEach(child => { child.material = cachedMaterials.goldCorner; });
    });
    if (dioramaMeshes.rimMesh) dioramaMeshes.rimMesh.material = cachedMaterials.marbleRim;
    if (dioramaMeshes.innerMesh) dioramaMeshes.innerMesh.material = cachedMaterials.marblePark;
    applyTreeAndFountainMaterials(cachedMaterials.marbleCone, cachedMaterials.marbleTrunk, cachedMaterials.marbleWater);

  } else {
    // Default: 'wood' (Mahogany & Brass)
    if (!cachedTextures.woodBase) cachedTextures.woodBase = createProceduralWoodTexture();
    if (!cachedTextures.woodRelief) cachedTextures.woodRelief = createWoodReliefTexture();
    if (!cachedTextures.woodRim) cachedTextures.woodRim = createInlaidRimTexture('wood');
    if (!cachedTextures.woodPark) cachedTextures.woodPark = createWoodParkTexture();

    if (!cachedMaterials.wood) {
      cachedMaterials.wood = new THREE.MeshStandardMaterial({
        map: cachedTextures.woodBase,
        bumpMap: cachedTextures.woodRelief,
        bumpScale: 0.035,
        roughnessMap: cachedTextures.woodRelief,
        roughness: 0.34,
        metalness: 0.06
      });
      cachedMaterials.brassCorner = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.22, metalness: 0.85 });
      cachedMaterials.woodRim = new THREE.MeshStandardMaterial({ map: cachedTextures.woodRim, roughness: 0.42, metalness: 0.08 });
      cachedMaterials.woodPark = new THREE.MeshStandardMaterial({ map: cachedTextures.woodPark, roughness: 0.65, metalness: 0.05 });
      cachedMaterials.woodCone = new THREE.MeshLambertMaterial({ color: 0x16a34a, flatShading: true });
      cachedMaterials.woodTrunk = new THREE.MeshLambertMaterial({ color: 0x78350f, flatShading: true });
      cachedMaterials.woodWater = new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.08, metalness: 0.45, transparent: true, opacity: 0.88 });
    }

    if (dioramaMeshes.plinthMesh) dioramaMeshes.plinthMesh.material = cachedMaterials.wood;
    if (dioramaMeshes.earthMesh) dioramaMeshes.earthMesh.material = cachedMaterials.wood;
    if (dioramaMeshes.lipMesh) dioramaMeshes.lipMesh.material = cachedMaterials.wood;
    dioramaMeshes.cornerGroups.forEach(cg => {
      cg.children.forEach(child => { child.material = cachedMaterials.brassCorner; });
    });
    if (dioramaMeshes.rimMesh) dioramaMeshes.rimMesh.material = cachedMaterials.woodRim;
    if (dioramaMeshes.innerMesh) dioramaMeshes.innerMesh.material = cachedMaterials.woodPark;
    applyTreeAndFountainMaterials(cachedMaterials.woodCone, cachedMaterials.woodTrunk, cachedMaterials.woodWater);
  }

  // 2. Refresh all 32 tiles with new textures and block side styling
  refreshAllTileTexturesAndMaterials();

  // 2B. Re-apply active edition centerpiece & texture (preserves Rajasthan desert vs World park)
  updateDioramaCenterForEdition(matchSettings?.boardEdition || 'world');

  // 3. Re-apply composite lighting and atmosphere matching the new board style
  const lighting = getSceneLighting();
  applyLightingMode(matchSettings.lightingTheme || 'day', lighting);
}
