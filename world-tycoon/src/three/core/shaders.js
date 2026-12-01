/**
 * three/core/shaders.js
 * Lightweight analytical GLSL ShaderMaterials (fountain water ripples & active turn energy ring)
 * with zero extra texture lookups or multi-pass overhead.
 */

import * as THREE from 'three';

const registeredShaders = new Set();

/**
 * Registers a ShaderMaterial for automatic uTime updates in the main render loop.
 * @param {THREE.ShaderMaterial} mat
 */
export function registerAnimatedShader(mat) {
  if (mat && mat.uniforms && 'uTime' in mat.uniforms) {
    registeredShaders.add(mat);
  }
  return mat;
}

/**
 * Updates uTime across all active registered ShaderMaterials.
 * @param {number} t - Elapsed time in seconds
 */
export function updateRegisteredShaders(t) {
  registeredShaders.forEach(mat => {
    if (!mat || !mat.uniforms || !mat.uniforms.uTime) {
      registeredShaders.delete(mat);
      return;
    }
    mat.uniforms.uTime.value = t;
  });
}

/**
 * Unregisters a ShaderMaterial (e.g. during disposal).
 * @param {THREE.ShaderMaterial} mat
 */
export function unregisterAnimatedShader(mat) {
  registeredShaders.delete(mat);
}

/**
 * Analytical GLSL water shader with concentric fountain ripples and caustic shimmer.
 * @returns {THREE.ShaderMaterial}
 */
export function createFountainWaterShaderMaterial() {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }
    },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float wave = sin(r * 26.0 - uTime * 3.4) * 0.5 + 0.5;
        float wave2 = sin(r * 14.0 - uTime * 2.1 + atan(p.y, p.x) * 3.0) * 0.5 + 0.5;
        float caustic = smoothstep(0.65, 0.98, wave * 0.65 + wave2 * 0.35);
        vec3 deepCol = vec3(0.02, 0.42, 0.68);
        vec3 brightCol = vec3(0.45, 0.92, 1.0);
        vec3 col = mix(deepCol, brightCol, caustic * 0.72 + smoothstep(0.55, 1.0, r) * 0.35);
        float alpha = 0.88 * (1.0 - smoothstep(0.95, 1.0, r));
        gl_FragColor = vec4(col, alpha);
      }
    `
  });
  return registerAnimatedShader(mat);
}

/**
 * Analytical GLSL energy ring shader with rotating radar sweep and radial pulse.
 * @param {number|string} [colorHex=0x38bdf8]
 * @returns {THREE.ShaderMaterial}
 */
export function createEnergyRingShaderMaterial(colorHex = 0x38bdf8) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) }
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float ring = smoothstep(0.58, 0.74, r) * (1.0 - smoothstep(0.84, 0.98, r));
        float angle = atan(p.y, p.x);
        float sweep = 0.55 + 0.45 * sin(angle * 2.0 - uTime * 4.2);
        float pulse = 0.78 + 0.22 * sin(uTime * 3.0);
        float alpha = ring * sweep * pulse * 0.92;
        gl_FragColor = vec4(uColor * (1.15 + sweep * 0.45), alpha);
      }
    `
  });
  mat.color = mat.uniforms.uColor.value;
  return registerAnimatedShader(mat);
}
