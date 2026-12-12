import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFramePacer } from '../src/three/core/framePacer.js';

test('uses a steady number of display refreshes per rendered frame', () => {
  for (const [hz, stride] of [[60, 1], [90, 1], [120, 2], [144, 2], [165, 2], [240, 3]]) {
    const shouldRender = createFramePacer();
    const rendered = [];

    for (let frame = 0; frame < 54; frame++) {
      const jitter = frame % 2 === 0 ? 0 : 0.1;
      if (shouldRender(frame * 1000 / hz + jitter) && frame >= 18) rendered.push(frame);
    }

    assert.ok(rendered.length > 5);
    assert.ok(rendered.slice(1).every((frame, index) => frame - rendered[index] === stride), `${hz} Hz`);
  }
});

test('renders immediately after a suspended frame loop', () => {
  const shouldRender = createFramePacer();
  for (let frame = 0; frame < 20; frame++) shouldRender(frame * 1000 / 144);
  assert.equal(shouldRender(1500), true);
});
