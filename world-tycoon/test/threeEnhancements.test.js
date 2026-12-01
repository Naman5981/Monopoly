/**
 * test/threeEnhancements.test.js
 * Verifies GLSL fountain water & energy ring shaders, uTime updates,
 * color compatibility, and anisotropic/sRGB tile texture settings.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { setupBrowserMocks } from './setup.js';

setupBrowserMocks();

import {
  createFountainWaterShaderMaterial,
  createEnergyRingShaderMaterial,
  updateRegisteredShaders,
  unregisterAnimatedShader
} from '../src/three/core/shaders.js';
import { createTileTexture } from '../src/three/board/tiles.js';
import { BOARD_TILES } from '../src/game/data.js';

describe('Zero-Overhead Three.js Enhancements', () => {
  it('creates fountain water ShaderMaterial and updates uTime via registry', () => {
    const waterMat = createFountainWaterShaderMaterial();
    assert.ok(waterMat instanceof THREE.ShaderMaterial);
    assert.equal(waterMat.uniforms.uTime.value, 0);

    updateRegisteredShaders(4.25);
    assert.equal(waterMat.uniforms.uTime.value, 4.25);

    unregisterAnimatedShader(waterMat);
    waterMat.dispose();
  });

  it('creates energy ring ShaderMaterial with .color alias for dynamic player coloring', () => {
    const ringMat = createEnergyRingShaderMaterial(0x6c5ce7);
    assert.ok(ringMat instanceof THREE.ShaderMaterial);
    assert.ok(ringMat.color instanceof THREE.Color);

    ringMat.color.setHex(0xef4444);
    assert.equal(ringMat.uniforms.uColor.value.getHex(), 0xef4444);

    updateRegisteredShaders(9.5);
    assert.equal(ringMat.uniforms.uTime.value, 9.5);

    unregisterAnimatedShader(ringMat);
    ringMat.dispose();
  });

  it('configures SRGBColorSpace and hardware anisotropy on tile CanvasTextures', () => {
    const tex = createTileTexture(BOARD_TILES[1], { owner: null, level: 0 });
    assert.equal(tex.colorSpace, THREE.SRGBColorSpace);
    assert.ok(tex.anisotropy >= 1);
    tex.dispose();
  });
});
