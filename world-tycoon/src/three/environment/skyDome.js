/**
 * three/environment/skyDome.js
 * Lightweight WebGL 3D Sky Dome & Parallax Starfield designed for OrthographicCamera.
 * Renders behind the diorama (renderOrder -1000 / -999, depthTest/depthWrite disabled)
 * so it stays full-bleed at every zoom/pan level while reacting with directional parallax
 * when the player orbits the board.
 */

import * as THREE from 'three';

const SKY_PALETTES = {
  'wood:day': {
    zenith: 0x38bdf8,
    mid: 0xbae6fd,
    horizon: 0xf0f9ff,
    glow: 0xffffff,
    glowStrength: 0.36,
    horizonGlow: 0x7dd3fc,
    horizonStrength: 0.14
  },
  'wood:sunset': {
    zenith: 0x2d1b2e,
    mid: 0x9a3412,
    horizon: 0xfb923c,
    glow: 0xfff7ed,
    glowStrength: 0.44,
    horizonGlow: 0xfdba74,
    horizonStrength: 0.32
  },
  'wood:night': {
    zenith: 0x040813,
    mid: 0x0c1733,
    horizon: 0x192b56,
    glow: 0xa5b4fc,
    glowStrength: 0.22,
    horizonGlow: 0x1e3a8a,
    horizonStrength: 0.16
  },
  'elegant:day': {
    zenith: 0xddd0ba,
    mid: 0xefe6d5,
    horizon: 0xfdfbf7,
    glow: 0xffffff,
    glowStrength: 0.38,
    horizonGlow: 0xfef3c7,
    horizonStrength: 0.16
  },
  'elegant:sunset': {
    zenith: 0x2e1829,
    mid: 0xb45309,
    horizon: 0xfbbf24,
    glow: 0xfffbeb,
    glowStrength: 0.45,
    horizonGlow: 0xfde68a,
    horizonStrength: 0.30
  },
  'elegant:night': {
    zenith: 0x040712,
    mid: 0x111936,
    horizon: 0x232059,
    glow: 0xe0e7ff,
    glowStrength: 0.22,
    horizonGlow: 0x312e81,
    horizonStrength: 0.18
  },
  'sakura:day': {
    zenith: 0xe8bfd0,
    mid: 0xf5d8e2,
    horizon: 0xfff6f8,
    glow: 0xfda4af,
    glowStrength: 0.24,
    horizonGlow: 0xfef3c7,
    horizonStrength: 0.20
  },
  'sakura:sunset': {
    zenith: 0x6e304e,
    mid: 0xf5a7b8,
    horizon: 0xffe9d6,
    glow: 0xfdba74,
    glowStrength: 0.36,
    horizonGlow: 0xf472b6,
    horizonStrength: 0.30
  },
  'sakura:night': {
    zenith: 0x060612,
    mid: 0x16122d,
    horizon: 0x311b3b,
    glow: 0xf5d0fe,
    glowStrength: 0.24,
    horizonGlow: 0x86198f,
    horizonStrength: 0.20
  }
};

let skyMesh = null;
let skyUniforms = null;
let starsPoints = null;
let starsUniforms = null;
let currentShowStars = false;

function prefersReducedMotion() {
  return typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Creates the clip-space Sky Dome shader quad and 3D parallax starfield Points
 * and attaches both to the main Three.js scene.
 * @param {THREE.Scene} scene
 */
export function buildSkyDome3D(scene) {
  if (!scene || skyMesh) return;

  const initPal = SKY_PALETTES['wood:day'];

  skyUniforms = {
    uZenith: { value: new THREE.Color(initPal.zenith) },
    uMid: { value: new THREE.Color(initPal.mid) },
    uHorizon: { value: new THREE.Color(initPal.horizon) },
    uGlowColor: { value: new THREE.Color(initPal.glow) },
    uGlowStrength: { value: initPal.glowStrength },
    uHorizonGlowColor: { value: new THREE.Color(initPal.horizonGlow) },
    uHorizonStrength: { value: initPal.horizonStrength },
    uGlowPos: { value: new THREE.Vector2(0.5, 0.68) },
    uAspect: { value: typeof window !== 'undefined' ? window.innerWidth / Math.max(1, window.innerHeight) : 1.77 },
    uTime: { value: 0 }
  };

  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.9999, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uGlowColor;
      uniform float uGlowStrength;
      uniform vec3 uHorizonGlowColor;
      uniform float uHorizonStrength;
      uniform vec2 uGlowPos;
      uniform float uAspect;
      uniform float uTime;
      varying vec2 vUv;

      float hash12(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }

      void main() {
        float y = clamp(vUv.y, 0.0, 1.0);

        // Smooth 3-stop atmospheric sky gradient
        vec3 col = y < 0.48
          ? mix(uHorizon, uMid, smoothstep(0.0, 0.48, y))
          : mix(uMid, uZenith, smoothstep(0.48, 1.0, y));

        // Directional solar/lunar corona with aspect-corrected distance
        vec2 delta = vUv - uGlowPos;
        delta.x *= uAspect;
        float dist = length(delta);
        float glow = exp(-dist * 2.35) * uGlowStrength;
        col = mix(col, uGlowColor, clamp(glow, 0.0, 0.72));

        // Subtle atmospheric horizon band
        float horizonBand = exp(-pow((y - 0.14) * 3.8, 2.0)) * uHorizonStrength;
        col += uHorizonGlowColor * horizonBand;

        // Subtle anti-banding film grain
        float grain = (hash12(gl_FragCoord.xy) - 0.5) * 0.016;
        col = clamp(col + grain, 0.0, 1.0);

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  skyMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), skyMat);
  skyMesh.name = 'SkyDome3D';
  skyMesh.renderOrder = -1000;
  skyMesh.frustumCulled = false;
  scene.add(skyMesh);

  // 3D Parallax Starfield (Night mode)
  const starCount = 680;
  const starSphere = new Float32Array(starCount * 3); // x: azimuth [0..2PI], y: elevation [0.05..1.0], z: depthLayer [0.6..1.35]
  const starColors = new Float32Array(starCount * 3);
  const starSizes = new Float32Array(starCount);
  const starPhases = new Float32Array(starCount);

  const palette = [
    new THREE.Color(0xffffff),
    new THREE.Color(0xbae6fd),
    new THREE.Color(0xfef08a),
    new THREE.Color(0xe0e7ff)
  ];

  for (let i = 0; i < starCount; i++) {
    starSphere[i * 3] = Math.random() * Math.PI * 2;
    starSphere[i * 3 + 1] = Math.random(); // vertical screen spread across sky
    starSphere[i * 3 + 2] = 0.65 + Math.random() * 0.7; // parallax layer weight

    const c = palette[i % palette.length];
    starColors[i * 3] = c.r;
    starColors[i * 3 + 1] = c.g;
    starColors[i * 3 + 2] = c.b;

    starSizes[i] = 1.6 + Math.pow(Math.random(), 2.2) * 3.2;
    starPhases[i] = Math.random() * Math.PI * 2;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starSphere, 3));
  starGeo.setAttribute('aColor', new THREE.BufferAttribute(starColors, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1));

  starsUniforms = {
    uAzimuth: { value: Math.PI / 4 },
    uPanX: { value: 0 },
    uTime: { value: 0 },
    uPixelRatio: { value: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1 },
    uTwinkle: { value: prefersReducedMotion() ? 0.0 : 1.0 }
  };

  const starMat = new THREE.ShaderMaterial({
    uniforms: starsUniforms,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aPhase;
      uniform float uAzimuth;
      uniform float uPanX;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uTwinkle;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float theta = position.x;
        float elev = position.y;
        float layer = position.z;

        // 3D cylindrical-dome parallax as the camera orbits + gentle celestial drift
        float drift = uTwinkle * uTime * 0.008 * layer;
        float angle = theta - (uAzimuth * 0.85 * layer) + drift;
        // Wrap angle to [-PI, PI]
        float wrapped = mod(angle + 3.14159265, 6.2831853) - 3.14159265;
        float ndcX = (wrapped / 1.85) - uPanX * 0.004 * layer;
        float ndcY = (elev * 1.92) - 0.92;

        // Cull stars behind the 180-degree hemisphere cleanly off-screen
        float inFront = step(abs(ndcX), 1.05);
        gl_Position = vec4(ndcX, ndcY + (1.0 - inFront) * 4.0, 0.9998, 1.0);

        float twinkle = 1.0 - uTwinkle * (0.28 * (0.5 + 0.5 * sin(uTime * 1.7 + aPhase)));
        vColor = aColor;
        vAlpha = twinkle * (0.45 + 0.55 * smoothstep(0.0, 0.75, elev));
        gl_PointSize = aSize * uPixelRatio * (0.75 + 0.25 * layer);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec2 cxy = 2.0 * gl_PointCoord - 1.0;
        float r2 = dot(cxy, cxy);
        if (r2 > 1.0) discard;
        float soft = exp(-r2 * 2.8);
        gl_FragColor = vec4(vColor, soft * vAlpha);
      }
    `
  });

  starsPoints = new THREE.Points(starGeo, starMat);
  starsPoints.name = 'Starfield3D';
  starsPoints.renderOrder = -999;
  starsPoints.frustumCulled = false;
  starsPoints.visible = currentShowStars;
  scene.add(starsPoints);
}

/**
 * Updates the 3D Sky Dome palette and Night starfield visibility for the active theme.
 * @param {'day'|'sunset'|'night'} lightingKey
 * @param {'wood'|'sakura'|'elegant'} boardStyle
 */
export function setSkyDomeTheme(lightingKey, boardStyle = 'wood') {
  const effectiveKey = lightingKey || 'day';
  const combo = `${boardStyle}:${effectiveKey}`;
  const pal = SKY_PALETTES[combo] || SKY_PALETTES[`wood:${effectiveKey}`] || SKY_PALETTES['wood:day'];

  currentShowStars = effectiveKey === 'night';

  if (skyUniforms) {
    skyUniforms.uZenith.value.setHex(pal.zenith);
    skyUniforms.uMid.value.setHex(pal.mid);
    skyUniforms.uHorizon.value.setHex(pal.horizon);
    skyUniforms.uGlowColor.value.setHex(pal.glow);
    skyUniforms.uGlowStrength.value = pal.glowStrength;
    skyUniforms.uHorizonGlowColor.value.setHex(pal.horizonGlow);
    skyUniforms.uHorizonStrength.value = pal.horizonStrength;
  }

  if (starsPoints) {
    starsPoints.visible = currentShowStars;
  }

  if (typeof document !== 'undefined' && document.body) {
    document.body.classList.toggle('has-3d-skydome', Boolean(skyMesh));
  }
}

/**
 * Updates directional sky parallax and star twinkle every active frame.
 * @param {number} t - Elapsed time in seconds
 * @param {THREE.Camera} camera
 * @param {object} cameraState
 */
export function updateSkyDome3D(t, camera, cameraState) {
  if (!skyUniforms || !cameraState) return;

  const az = cameraState.cameraAzimuth || 0;
  const panX = cameraState.cameraTarget ? cameraState.cameraTarget.x : 0;
  const panZ = cameraState.cameraTarget ? cameraState.cameraTarget.z : 0;

  // Directional solar/lunar glow shifts smoothly as the player orbits or pans the board
  const glowX = 0.5 + Math.sin(az - Math.PI / 4) * 0.24 - panX * 0.0025;
  const glowY = 0.66 + Math.cos(az - Math.PI / 4) * 0.06 - panZ * 0.0015;
  skyUniforms.uGlowPos.value.set(glowX, glowY);
  skyUniforms.uTime.value = t;

  if (typeof window !== 'undefined' && window.innerHeight > 0) {
    skyUniforms.uAspect.value = window.innerWidth / window.innerHeight;
  }

  if (starsUniforms && starsPoints && starsPoints.visible) {
    starsUniforms.uAzimuth.value = az;
    starsUniforms.uPanX.value = panX;
    starsUniforms.uTime.value = t;
    starsUniforms.uTwinkle.value = prefersReducedMotion() ? 0.0 : 1.0;
  }
}
