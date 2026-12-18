import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import { drawTileToCanvas } from '../src/three/board/tileCanvas.js';
import { hexToRgb } from '../src/three/board/tiles/canvasUtils.js';
import { gameState, matchSettings } from '../src/game/state.js';
import { BOARD_TILES, GROUP_META } from '../src/game/data.js';
import { setCurrentBulbMode } from '../src/three/core/lighting/state.js';

function createMockCtx(calls = []) {
  return {
    clearRect: () => {},
    fillRect(x, y, w, h) { calls.push({ type: 'fillRect', color: this.fillStyle, filter: this.filter, x, y, w, h }); },
    strokeRect: (x, y, w, h) => { calls.push({ type: 'strokeRect', x, y, w, h }); },
    scale: (x, y) => calls.push({ type: 'scale', x, y }),
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient(x0, y0, r0, x1, y1, r1) {
      const stops = [];
      calls.push({ type: 'radialGradient', x0, y0, r0, x1, y1, r1, stops });
      return { addColorStop: (offset, color) => stops.push({ offset, color }) };
    },
    save: () => {},
    restore: () => {},
    beginPath: () => {},
    stroke: () => {},
    fill: () => {},
    strokeText: () => {},
    fillText: text => calls.push({ type: 'text', text }),
    translate: () => {},
    rotate: () => {},
    arc: (x, y, radius) => calls.push({ type: 'arc', x, y, radius }),
    moveTo: () => {},
    lineTo: () => {},
    closePath: () => {},
    rect: () => {},
    roundRect: () => calls.push({ type: 'priceBox' })
  };
}

describe('Board Tile Owner Color', () => {
  beforeEach(() => {
    matchSettings.teamMode = false;
    gameState.players = [
      { id: 0, name: 'Player 1', colorHex: '#ef4444', charColor: 0xef4444 },
      { id: 1, name: 'Player 2', colorHex: '#3b82f6', charColor: 0x3b82f6 }
    ];
  });

  it('converts hex strings to valid RGB values', () => {
    assert.deepStrictEqual(hexToRgb('#ef4444'), { r: 239, g: 68, b: 68 });
    assert.deepStrictEqual(hexToRgb('#3b82f6'), { r: 59, g: 130, b: 246 });
    assert.deepStrictEqual(hexToRgb('#22c55e'), { r: 34, g: 197, b: 94 });
    assert.deepStrictEqual(hexToRgb(''), { r: 59, g: 130, b: 246 }); // fallback
  });


  it('preserves the city district bands and resort header with and without ownership', () => {
    for (const [tileId, district] of [[4, GROUP_META.lightblue.hex], [7, '#0ea5e9']]) {
      for (const owner of [0, null]) {
        const calls = [];
        drawTileToCanvas({ getContext: () => createMockCtx(calls) }, BOARD_TILES[tileId], { owner });
        const face = calls.find(call => call.type === 'fillRect' && call.w === 512 && call.h === 512);
        assert.deepEqual([face.x, face.y], [0, 0]);
        assert.equal(face.color, owner === null ? '#f6f1e6' : '#ef4444');
        if (owner !== null) assert.ok(!calls.some(call => call.type === 'strokeRect'));
        const bands = calls.filter(call => call.type === 'fillRect' && call.color === district);
        assert.equal(bands.length, tileId === 4 ? 2 : 1);
        assert.ok(bands.every(band => calls.indexOf(band) > calls.indexOf(face)));
        assert.ok(calls.some(call => call.type === 'text' && call.text === BOARD_TILES[tileId].name));
        assert.ok(!calls.some(call => call.type === 'text' && ['P1', 'PLAYER 1'].includes(call.text)));
      }
    }
  });

  it('feathers all edges of owned rent and keeps the unowned price box', () => {
    for (const owner of [0, null]) {
      const calls = [];
      drawTileToCanvas({ getContext: () => createMockCtx(calls) }, BOARD_TILES[4], { owner });
      const fade = calls.find(call => call.type === 'radialGradient');
      assert.equal(calls.some(call => call.type === 'priceBox'), owner === null);
      if (owner === null) assert.equal(fade, undefined);
      else {
        const { x0, y0, r0, x1, y1, r1, stops } = fade;
        assert.equal(x0, x1);
        assert.equal(y0, y1);
        assert.ok(r0 < r1);
        assert.equal(stops[0].color, 'rgba(255, 255, 255, 0.94)');
        assert.equal(stops.at(-1).color, 'rgba(255, 255, 255, 0)');
        assert.ok(calls.some(call => call.type === 'scale' && call.x > call.y));
        assert.ok(calls.some(call => call.type === 'arc' && call.radius === r1));
      }
    }
  });

  it('renders the same solid owner color in day, sunset, and night, including team colors', () => {
    matchSettings.teamMode = true;
    gameState.players[0].teamId = 1;
    try {
      for (const mode of ['day', 'sunset', 'night']) {
        setCurrentBulbMode(mode);
        const calls = [];
        drawTileToCanvas({ getContext: () => createMockCtx(calls) }, BOARD_TILES[4], { owner: 0 });
        assert.ok(calls.some(call => call.type === 'fillRect' && call.w === 512 && call.h === 512 && call.color === '#3b82f6'));
      }
    } finally {
      setCurrentBulbMode('day');
      matchSettings.teamMode = false;
    }
  });
});
