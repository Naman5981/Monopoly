import * as THREE from 'three';
import { BOARD_TILES } from '../../game/data.js';
import { isReducedMotion } from '../../ui/anim/common.js';
import { BASE_BUILDING_Y, getPawnTileOffset } from '../board/coords.js';
import { routePoints } from '../board/forwardRoute.js';
import { triggerTileButtonPress } from '../board/tilePress.js';
import { context } from '../core/context.js';
import { disposeHierarchy } from '../core/dispose.js';
import { flightStepDuration } from './movement.js';
import { updateSpeechBubbleScreenPosition } from './speech.js';

const headingBetween = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);

export function sampleAirportJet(route, distance) {
  const last = route.length - 1;
  const step = Math.min(last - 1, Math.floor(distance));
  const phase = distance - step;
  const a = route[step];
  const b = route[step + 1];
  const heading = headingBetween(a, b);
  const nextHeading = step + 1 < last ? headingBetween(b, route[step + 2]) : heading;
  const change = nextHeading - heading;
  const turn = Math.atan2(Math.sin(change), Math.cos(change));
  const bank = THREE.MathUtils.smoothstep(phase, .65, 1);
  const blend = (1 - Math.cos(Math.PI * phase)) / 2;
  const climb = Math.min(1, distance, last - distance);
  return {
    x: THREE.MathUtils.lerp(a.x, b.x, blend),
    y: BASE_BUILDING_Y + 2.1 * Math.sin(climb * Math.PI / 2),
    z: THREE.MathUtils.lerp(a.z, b.z, blend),
    heading: heading + turn * bank,
    roll: turn * Math.sin(Math.PI * bank) * .32
  };
}

function createAirportEffects(parent) {
  const effects = new THREE.Group();
  const jet = new THREE.Group();
  const hull = new THREE.MeshStandardMaterial({ color: 0xeef7ff });
  const wings = new THREE.MeshStandardMaterial({ color: 0x7fceff });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.2, 1.55, 5, 10), hull);
  body.rotation.x = Math.PI / 2;
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.9, .09, .55), wings);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(.8, .07, .3), wings);
  wing.position.z = -.1;
  tail.position.set(0, .06, -.68);
  jet.add(body, wing, tail);
  const mist = new THREE.MeshBasicMaterial({ color: 0xbddfff, transparent: true, opacity: .62, depthWrite: false });
  const plume = new THREE.SphereGeometry(.17, 8, 5);
  const trail = Array.from({ length: 10 }, () => new THREE.Mesh(plume, mist));
  effects.add(jet, ...trail);
  parent.add(effects);
  return { effects, jet, trail };
}

function drawAirportJet({ pawn, jet, trail, route, distance, stepMs }) {
  const pose = sampleAirportJet(route, distance);
  const lift = Math.min(1, distance * 3, (route.length - 1 - distance) * 3);
  jet.position.set(pose.x, pose.y + .28 * lift, pose.z);
  jet.rotation.set(0, pose.heading, pose.roll);
  jet.visible = lift > 0;
  jet.scale.setScalar(lift);
  pawn.position.set(pose.x, pose.y + .49 * lift, pose.z);
  pawn.rotation.y = pose.heading;
  trail.forEach((puff, index) => {
    const previous = distance - (index + 1) * 40 / stepMs;
    puff.visible = previous > 0 && lift > 0;
    if (!puff.visible) return;
    const point = sampleAirportJet(route, previous);
    puff.position.set(point.x, point.y + .25, point.z);
    puff.scale.setScalar((1 - index * .075) * lift);
  });
  updateSpeechBubbleScreenPosition();
}

export async function animateWorldTourJet({ playerIdx, origin, destination, active, onPassStart }) {
  const pawn = context.playerMeshes[playerIdx];
  if (globalThis.__WT_TEST__ || !pawn?.parent || origin === destination || isReducedMotion()) return;
  const route = routePoints({
    origin, destination, tileCount: BOARD_TILES.length,
    getOffset: tile => getPawnTileOffset(tile, playerIdx)
  });
  const steps = route.length - 1;
  const stepMs = flightStepDuration(steps);
  const startStep = route.findIndex(point => point.tile === 0);
  let passedStart = false;
  const { effects, jet, trail } = createAirportEffects(pawn.parent);
  const start = performance.now();
  try {
    while (active() && pawn === context.playerMeshes[playerIdx]) {
      const now = await new Promise(resolve => requestAnimationFrame(resolve));
      if (!active() || pawn !== context.playerMeshes[playerIdx]) return;
      const distance = THREE.MathUtils.clamp((now - start) / stepMs, 0, steps);
      drawAirportJet({ pawn, jet, trail, route, distance, stepMs });
      if (!passedStart && startStep > 0 && startStep < steps && distance >= startStep) {
        passedStart = true;
        onPassStart();
      }
      if (distance >= steps) {
        triggerTileButtonPress(destination);
        return;
      }
    }
  } finally {
    effects.removeFromParent();
    disposeHierarchy(effects);
  }
}
