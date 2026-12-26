// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import {
  importStore,
  resetStoryStore,
  storySpies,
  STORE_IMPORT_TIMEOUT_MS,
} from '../../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../../test/fakeResizeObserver';
import { sceneInvoke, clearSceneInvoke } from '../../../../../test/sceneInvoke';
import { U50_BRANCH_ROWS_SCENES } from './branchRows';

beforeAll(async () => {
  installFakeResizeObserver();
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);
beforeEach(async () => {
  await resetStoryStore();
  clearSceneInvoke();
  storySpies.tauriInvoke.mockImplementation((command, args) => {
    if (typeof command !== 'string') {
      throw new Error('The scene command must be a string.');
    }
    return sceneInvoke({ command, args });
  });
});
afterEach(() => {
  cleanup();
});

describe('the u50 branch rows scene', () => {
  it('says one state per branch, on any host, and holds no step', () => {
    const Scene = U50_BRANCH_ROWS_SCENES['u50-branch-rows-light'];
    if (Scene === undefined) {
      throw new Error('The scene must exist.');
    }
    render(<Scene />);

    const states = [...document.querySelectorAll('[data-branch-row] [data-branch-state]')].map(
      (state) => state.textContent,
    );
    expect(states).toEqual([
      '#412 · Checks failed',
      '!41 · Changes requested',
      '#412 · Conflicts · 3 behind main',
      'Rebase stopped',
      '#412 · Checks run',
      '!44 · Ready to merge',
      '2 commits ahead',
      '',
      'Not read',
      '#412 · Closed, folder kept',
      '#198 · Merged',
    ]);
    expect(document.querySelector('[data-branch-row] [data-variant="primary"]')).toBeNull();
    expect(document.querySelectorAll('[data-read-retry]')).toHaveLength(1);
  });
});
