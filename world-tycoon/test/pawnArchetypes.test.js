/**
 * test/pawnArchetypes.test.js
 * Verifies the 7 new high-silhouette pawn archetypes, cycling wrap-around,
 * and Three.js 3D avatar mesh generation for every hatStyle 0..6 (plus out-of-range clamping).
 */

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { setupBrowserMocks } from './setup.js';

setupBrowserMocks();

import {
  ARCHETYPES,
  cycleAvatarNext,
  cycleAvatarPrev,
  setPlayerArchetype,
  setSelectedSetupPlayerIdx
} from '../src/ui/setup/playerCustomization.js';
import {
  matchSettings,
  getSavedPlayerPawnStyle,
  savePlayerPawnStyle,
  PLAYER_PAWN_STORAGE_KEY
} from '../src/game/state.js';
import { createDetailed3DAvatarMesh } from '../src/three/assets/avatars.js';

describe('Pawn Styles & 3D Archetype Redesign', () => {
  beforeEach(() => {
    setSelectedSetupPlayerIdx(0);
    if (matchSettings.customPlayers[0]) {
      matchSettings.customPlayers[0].hatStyle = 0;
    }
  });

  it('defines 7 unique sequential archetypes replacing legacy styles', () => {
    assert.equal(ARCHETYPES.length, 7);
    const names = ARCHETYPES.map(a => a.name);
    assert.deepEqual(names, [
      'Maharaja',
      'Astro-Tycoon',
      'Shogun',
      'Alchemist',
      'Beat Mogul',
      'Pharaoh',
      'Viking Jarl'
    ]);
    ARCHETYPES.forEach((a, idx) => {
      assert.equal(a.id, idx);
      assert.equal(typeof a.hatColor, 'number');
      assert.ok(a.icon && a.desc);
    });
  });

  it('cycles forward and backward cleanly across all 7 archetypes', () => {
    cycleAvatarPrev();
    assert.equal(matchSettings.customPlayers[0].hatStyle, 6);
    cycleAvatarNext();
    assert.equal(matchSettings.customPlayers[0].hatStyle, 0);
  });

  it('builds 3D avatar meshes for all 7 hatStyles and clamps out-of-range indices', () => {
    for (let style = 0; style < ARCHETYPES.length; style++) {
      const mesh = createDetailed3DAvatarMesh(0, false, style, null, 0x3b82f6);
      assert.ok(mesh && mesh.children.length > 0, `hatStyle ${style} must build 3D mesh`);
    }
    const clamped = createDetailed3DAvatarMesh(0, false, 99, null, 0x3b82f6);
    assert.ok(clamped && clamped.children.length > 0, 'Out-of-range hatStyle must clamp safely');
  });

  it('persists and restores player pawn style via localStorage', () => {
    assert.equal(savePlayerPawnStyle(4, ARCHETYPES.length), 4);
    assert.equal(getSavedPlayerPawnStyle(ARCHETYPES.length), 4);

    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PLAYER_PAWN_STORAGE_KEY, 'invalid');
      assert.equal(getSavedPlayerPawnStyle(ARCHETYPES.length), 0);
    }

    setPlayerArchetype(0, 5);
    assert.equal(getSavedPlayerPawnStyle(ARCHETYPES.length), 5);
  });
});
