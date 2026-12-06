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

const FILES = ['postings.ts', 'settlement.ts', 'postings.test.ts'].map((name) => ({
  path: `src/ledger/${name}`,
  oldPath: null,
  status: 'modified',
  additions: 4,
  deletions: 1,
  isBinary: false,
  isUntracked: false,
}));

const STATUS = {
  branch: 'fix/ledger-reconciliation-idempotent-postings',
  head: null,
  headSubject: 'Make ledger postings idempotent',
  upstreamDistance: { kind: 'known', ahead: 0, behind: 0 },
  mainDistance: { kind: 'known', ahead: 3, behind: 0 },
  workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
  upstream: 'origin/fix/ledger-reconciliation-idempotent-postings',
  inProgress: null,
};

type FilesParams = {
  readonly isFailing: boolean;
  readonly status?: 'ready' | 'failed' | 'empty' | 'partial';
};

const mockFiles = ({ isFailing, status = 'ready' }: FilesParams): void => {
  storySpies.tauriInvoke.mockImplementation((command, args) => {
    if (typeof command !== 'string') {
      throw new Error('The scene command must be a string.');
    }
    if (command === 'worktree_diff_files') {
      return isFailing
        ? Promise.reject(new Error('git could not read the folder'))
        : Promise.resolve(FILES);
    }
    if (command === 'worktree_diff' && isFailing) {
      return Promise.reject(new Error('git could not read the folder'));
    }
    if (command === 'worktree_status') {
      if (status === 'failed') {
        return Promise.reject(new Error('git status failed'));
      }
      if (status === 'partial') {
        return Promise.resolve({});
      }
      return Promise.resolve(status === 'empty' ? null : STATUS);
    }
    if (command === 'worktree_diff') {
      return Promise.resolve('');
    }
    return sceneInvoke({ command, args });
  });
};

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
    expect(text.split('Make ledger postings idempotent')).toHaveLength(2);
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

  it('shows the seeded checks and three changed files', async () => {
    mockFiles({ isFailing: false });
    const Scene = U63_DOCK_CARD_SCENES['dock-card-pull-request'];
    if (Scene === undefined) {
      throw new Error('the dock card scene is registered');
    }
    const { findAllByRole, findByText } = render(<Scene />);

    expect(await findAllByRole('button', { name: /^Open src/ })).toHaveLength(3);
    expect(await findByText('integration tests')).toBeDefined();
  });

  it('says the files failed to load and retries, never "No changed files"', async () => {
    mockFiles({ isFailing: true });
    const Scene = U63_DOCK_CARD_SCENES['dock-card-pull-request'];
    if (Scene === undefined) {
      throw new Error('the dock card scene is registered');
    }
    const { container, findByRole, findAllByRole } = render(<Scene />);

    const retry = await findByRole('button', { name: /retry/i });
    expect(container.textContent).not.toContain('No changed files.');
    mockFiles({ isFailing: false });
    fireEvent.click(retry);
    expect(await findAllByRole('button', { name: /^Open src/ })).toHaveLength(3);
  });

  it.each(['failed', 'empty', 'partial'] as const)(
    'renders the page with failing files and a %s worktree status',
    async (status) => {
      mockFiles({ isFailing: true, status });
      const Scene = U63_DOCK_CARD_SCENES['dock-card-pull-request'];
      if (Scene === undefined) {
        throw new Error('the dock card scene is registered');
      }
      const { container, findByRole } = render(<Scene />);

      await findByRole('button', { name: /retry/i });
      expect(container.querySelector('[data-pr-dock]')).not.toBeNull();
      expect(container.textContent).not.toContain('No changed files.');
    },
  );
});
