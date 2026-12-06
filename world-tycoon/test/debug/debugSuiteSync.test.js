import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { get } from 'svelte/store';
import { setupBrowserMocks } from '../setup.js';
setupBrowserMocks();

import { debugStore, updateDebugStore, toggleDebugStoreVisible, setDebugStoreTab } from '../../src/svelte/stores/debugStore.js';
import { applyBoardEdition, BOARD_EDITIONS } from '../../src/game/data.js';
import { matchSettings } from '../../src/game/state.js';
import { getActiveEditionChancePrizes } from '../../src/game/debug/actions.js';

describe('Debug Suite Current-Game Sync', () => {
  beforeEach(() => {
    applyBoardEdition('world');
    matchSettings.boardEdition = 'world';
  });

  it('increments rev monotonically on debugStore updates and tab/visibility changes', () => {
    const startRev = get(debugStore).rev;
    updateDebugStore({});
    assert.equal(get(debugStore).rev, startRev + 1);

    setDebugStoreTab('scenarios');
    assert.equal(get(debugStore).activeTab, 'scenarios');
    assert.equal(get(debugStore).rev, startRev + 2);

    toggleDebugStoreVisible(true);
    assert.equal(get(debugStore).visible, true);
    assert.equal(get(debugStore).rev, startRev + 3);
  });

  it('returns active edition Chance prizes for both World and Rajasthan editions', () => {
    matchSettings.boardEdition = 'world';
    assert.deepEqual(getActiveEditionChancePrizes(), BOARD_EDITIONS.world.chancePrizes);

    applyBoardEdition('rajasthan');
    matchSettings.boardEdition = 'rajasthan';
    assert.deepEqual(getActiveEditionChancePrizes(), BOARD_EDITIONS.rajasthan.chancePrizes);
  });

  it('ensures every scenario key in DebugDrawer.svelte is implemented in scenarios.js', () => {
    const drawerSrc = fs.readFileSync(path.resolve('src/svelte/debug/DebugDrawer.svelte'), 'utf8');
    const scenariosSrc = fs.readFileSync(path.resolve('src/game/debug/scenarios.js'), 'utf8');

    const buttonKeys = [...drawerSrc.matchAll(/key:\s*'([^']+)'/g)].map(m => m[1]);
    assert.ok(buttonKeys.length >= 8, `Expected at least 8 scenario buttons, found ${buttonKeys.length}`);

    for (const key of buttonKeys) {
      assert.ok(
        scenariosSrc.includes(`case '${key}':`),
        `Scenario key '${key}' in DebugDrawer.svelte is missing in scenarios.js`
      );
    }
  });
});
