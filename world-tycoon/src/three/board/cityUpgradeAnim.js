/**
 * three/board/cityUpgradeAnim.js
 * Three.js AnimationMixer keyframe animation + camera focus for Chance free city upgrades.
 */

import * as THREE from 'three';
import { context } from '../core/context.js';
import { cameraState } from '../core/camera.js';
import { getTileWorldPosition } from './coords.js';

const activeUpgradeAnimations = [];

/**
 * Advances all active city upgrade AnimationMixers from the main 60FPS render loop.
 * @param {number} dt - Delta time in seconds
 */
export function updateCityUpgradeAnimations(dt) {
  for (let i = activeUpgradeAnimations.length - 1; i >= 0; i--) {
    const entry = activeUpgradeAnimations[i];
    entry.elapsed += dt;
    entry.mixer.update(dt);
    if (entry.buildingMixer) {
      entry.buildingMixer.update(dt);
    }
    if (entry.elapsed >= entry.durationSec) {
      cleanupEntry(entry);
      activeUpgradeAnimations.splice(i, 1);
    }
  }
}

function cleanupEntry(entry) {
  try {
    entry.mixer.stopAllAction();
    entry.mixer.uncacheRoot(entry.group);
    if (entry.buildingMixer && entry.bGroup) {
      entry.buildingMixer.stopAllAction();
      entry.buildingMixer.uncacheRoot(entry.bGroup);
      entry.bGroup.position.y = entry.baseBuildingY;
    }
    if (entry.group.parent) {
      entry.group.parent.remove(entry.group);
    }
    entry.disposables.forEach(d => {
      if (d && typeof d.dispose === 'function') d.dispose();
    });
  } catch (_) {}
  if (entry.resolve) {
    entry.resolve();
  }
}

/**
 * Plays a celebratory Three.js keyframe animation (rising golden beacon, expanding ring,
 * spiraling sparkles, and building bounce) while focusing the camera on the upgraded city.
 * Resolves immediately in headless/test environments.
 *
 * @param {number} tileId
 * @param {string} [ownerColorHex='#f59e0b']
 * @param {number} [durationMs=1450]
 * @returns {Promise<void>}
 */
export function playCityFreeUpgradeAnimation(tileId, ownerColorHex = '#f59e0b', durationMs = 1450) {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !context.scene || !context.camera || !cameraState) {
      resolve();
      return;
    }

    const reducedMotion = Boolean(
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)')?.matches
    );
    if (reducedMotion) {
      resolve();
      return;
    }

    const tilePos = getTileWorldPosition(tileId);
    if (!tilePos) {
      resolve();
      return;
    }

    const durationSec = Math.max(0.6, durationMs / 1000);
    const effectGroup = new THREE.Group();
    effectGroup.position.set(tilePos.x, (tilePos.y || 0) + 0.08, tilePos.z);

    const disposables = [];
    const tracks = [];

    // 1. Expanding golden halo ring
    const ringGeo = new THREE.RingGeometry(0.85, 1.25, 36);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.name = 'upgradeRing';
    ringMesh.rotation.x = -Math.PI / 2;
    effectGroup.add(ringMesh);
    disposables.push(ringGeo, ringMat);

    tracks.push(
      new THREE.VectorKeyframeTrack(
        'upgradeRing.scale',
        [0, durationSec * 0.6, durationSec],
        [0.5, 0.5, 1, 2.35, 2.35, 1, 2.8, 2.8, 1]
      ),
      new THREE.NumberKeyframeTrack(
        'upgradeRing.material.opacity',
        [0, durationSec * 0.25, durationSec],
        [0.95, 0.7, 0]
      )
    );

    // 2. Rising light beacon pillar
    const accentColor = new THREE.Color(ownerColorHex || '#f59e0b');
    const beaconGeo = new THREE.CylinderGeometry(0.55, 0.95, 2.8, 24, 1, true);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: accentColor.clone().lerp(new THREE.Color(0xfde047), 0.65),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const beaconMesh = new THREE.Mesh(beaconGeo, beaconMat);
    beaconMesh.name = 'upgradeBeacon';
    beaconMesh.position.y = 1.4;
    effectGroup.add(beaconMesh);
    disposables.push(beaconGeo, beaconMat);

    tracks.push(
      new THREE.VectorKeyframeTrack(
        'upgradeBeacon.scale',
        [0, durationSec * 0.35, durationSec],
        [0.55, 0.15, 0.55, 1.1, 1.15, 1.1, 1.35, 1.4, 1.35]
      ),
      new THREE.NumberKeyframeTrack(
        'upgradeBeacon.material.opacity',
        [0, durationSec * 0.2, durationSec * 0.7, durationSec],
        [0, 0.52, 0.24, 0]
      )
    );

    // 3. Spiraling golden sparkle particles
    const sparkleGeo = new THREE.OctahedronGeometry(0.16, 0);
    disposables.push(sparkleGeo);
    const sparkleCount = 6;
    for (let i = 0; i < sparkleCount; i++) {
      const spMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xfde047 : 0xf59e0b,
        transparent: true,
        opacity: 0,
        depthWrite: false
      });
      disposables.push(spMat);
      const spMesh = new THREE.Mesh(sparkleGeo, spMat);
      spMesh.name = `sparkle_${i}`;
      effectGroup.add(spMesh);

      const baseAngle = (i / sparkleCount) * Math.PI * 2;
      const r0 = 0.75;
      const r1 = 1.15;
      const r2 = 0.45;
      tracks.push(
        new THREE.VectorKeyframeTrack(
          `sparkle_${i}.position`,
          [0, durationSec * 0.5, durationSec],
          [
            Math.cos(baseAngle) * r0, 0.25, Math.sin(baseAngle) * r0,
            Math.cos(baseAngle + Math.PI * 0.85) * r1, 1.9, Math.sin(baseAngle + Math.PI * 0.85) * r1,
            Math.cos(baseAngle + Math.PI * 1.6) * r2, 3.25, Math.sin(baseAngle + Math.PI * 1.6) * r2
          ]
        ),
        new THREE.NumberKeyframeTrack(
          `sparkle_${i}.material.opacity`,
          [0, durationSec * 0.2, durationSec * 0.75, durationSec],
          [0, 1, 0.85, 0]
        )
      );
    }

    context.scene.add(effectGroup);

    const clip = new THREE.AnimationClip('CityFreeUpgradeEffect', durationSec, tracks);
    const mixer = new THREE.AnimationMixer(effectGroup);
    const action = mixer.clipAction(clip);
    action.setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.play();

    // 4. Celebratory building group bounce on the upgraded city (preserving BASE_BUILDING_Y)
    const bGroup = context.tileBuildingGroups?.[tileId] || null;
    const baseBuildingY = bGroup ? bGroup.position.y : 0;
    let buildingMixer = null;
    if (bGroup) {
      const bounceTrack = new THREE.NumberKeyframeTrack(
        '.position[y]',
        [0, durationSec * 0.22, durationSec * 0.48, durationSec * 0.72],
        [baseBuildingY, baseBuildingY + 0.42, baseBuildingY + 0.1, baseBuildingY]
      );
      const bounceClip = new THREE.AnimationClip('CityBuildingBounce', durationSec, [bounceTrack]);
      buildingMixer = new THREE.AnimationMixer(bGroup);
      const bAction = buildingMixer.clipAction(bounceClip);
      bAction.setLoop(THREE.LoopOnce, 1);
      bAction.clampWhenFinished = true;
      bAction.play();
    }

    // 5. Smooth camera focus onto the upgraded city, then restore framing
    const prevTarget = cameraState.targetCameraTarget.clone();
    const prevZoom = cameraState.targetCameraZoom;
    cameraState.targetCameraTarget.set(tilePos.x, (tilePos.y || 0) + 0.6, tilePos.z);
    cameraState.targetCameraZoom = 1.95;

    let settled = false;
    const finishAll = () => {
      if (settled) return;
      settled = true;
      cameraState.targetCameraTarget.copy(prevTarget);
      cameraState.targetCameraZoom = prevZoom;
      resolve();
    };

    activeUpgradeAnimations.push({
      group: effectGroup,
      mixer,
      buildingMixer,
      bGroup,
      baseBuildingY,
      disposables,
      elapsed: 0,
      durationSec,
      resolve: finishAll
    });

    // Safety timeout in case tab is backgrounded / RAF paused
    setTimeout(() => {
      const idx = activeUpgradeAnimations.findIndex(e => e.group === effectGroup);
      if (idx !== -1) {
        const [entry] = activeUpgradeAnimations.splice(idx, 1);
        cleanupEntry(entry);
      } else {
        finishAll();
      }
    }, durationMs + 350);
  });
}
