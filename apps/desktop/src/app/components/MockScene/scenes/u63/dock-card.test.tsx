// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../../../../test/sceneInvoke';
import { MOCK_SCENES } from '../../registry';
import { U63_DOCK_CARD_SCENES } from './dock-card';

beforeAll(async () => {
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
  clearSceneInvoke();
});

const PATCH = [
  'diff --git a/src/ledger/postings.ts b/src/ledger/postings.ts',
  '--- a/src/ledger/postings.ts',
  '+++ b/src/ledger/postings.ts',
  '@@ -3 +3 @@',
  '-const key = batchId;',
  '+const key = `${batchId}:${attempt}`;',
  '',
].join('\n');

const FILES = [
  {
    path: 'src/ledger/postings.ts',
    oldPath: null,
    status: 'modified',
    additions: 1,
    deletions: 1,
    isBinary: false,
    isUntracked: false,
  },
];

describe('the dock card scene', () => {
  it('registers with the mock scene registry', () => {
    for (const name of Object.keys(U63_DOCK_CARD_SCENES)) {
      expect(MOCK_SCENES[name], name).toBeDefined();
    }
  });

  it('shows the pull request page in the dock beside the overview', async () => {
    const Scene = U63_DOCK_CARD_SCENES['dock-card-pull-request'];
    if (Scene === undefined) {
      throw new Error('the dock card scene is registered');
    }
    const { container } = render(<Scene />);

    await waitFor(() =>
      expect(container.querySelector('[data-dock-focus="pull-request"]')).not.toBeNull(),
    );
    expect(container.querySelector('[data-drawer-main]')).not.toBeNull();
    expect(container.querySelectorAll('[data-dock-pane]')).toHaveLength(1);
    const head = container.querySelector('[data-dock-pane] [data-drawer-header]');
    expect(head?.textContent ?? '').toContain('#418 Make ledger postings idempotent');
    const text = container.querySelector('[data-dock-pane]')?.textContent ?? '';
    for (const section of ['Checks', 'Files', 'Conversation']) {
      expect(text, section).toContain(section);
    }
  });

  it('opens the diff inside the pull request page and comes back', async () => {
    storySpies.tauriInvoke.mockImplementation((command, args) => {
      if (command === 'worktree_diff_files') {
        return Promise.resolve(FILES);
      }
      if (command === 'worktree_diff') {
        return Promise.resolve(PATCH);
      }
      if (typeof command !== 'string') {
        throw new Error('The scene command must be a string.');
      }
      return sceneInvoke({ command, args });
    });
    const Scene = U63_DOCK_CARD_SCENES['dock-card-pull-request'];
    if (Scene === undefined) {
      throw new Error('the dock card scene is registered');
    }
    const { container, findByRole, queryByRole } = render(<Scene />);

    fireEvent.click(await findByRole('button', { name: 'Open src/ledger/postings.ts' }));
    const back = await findByRole('button', { name: 'Back to the pull request' });
    expect(container.querySelector('[data-pr-dock-files]')).toBeNull();

    fireEvent.click(back);
    await waitFor(() => expect(container.querySelector('[data-pr-dock-files]')).not.toBeNull());
    expect(queryByRole('button', { name: 'Back to the pull request' })).toBeNull();
  });
});
