// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { brandId, type ProjectId, type WorkspaceId } from '@goodboy/types';
import { aProject } from '@goodboy/types/testing';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { HomeFacts } from '../../hooks/useHomeFacts';
import { BranchesToClean } from '.';

const WS = brandId<WorkspaceId>({ value: 'ws-harborline' });
const LEDGER = brandId<ProjectId>({ value: 'project-ledger-core' });

const FACTS: HomeFacts = {
  isLoading: false,
  workspaceId: WS,
  hasSessions: true,
  needsYou: [],
  running: [],
  counts: { needsYou: 0, open: 0, running: 0, review: 0 },
  toFinish: 0,
};

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    projects: [aProject({ id: LEDGER, workspaceId: WS, kind: 'repo' })],
  });
});

afterEach(cleanup);

describe('BranchesToClean', () => {
  it('names the verb and the object on its action', () => {
    store.setState({
      loadProjectBranches: vi.fn().mockResolvedValue(undefined),
      branchScans: {
        [LEDGER]: {
          status: 'ready',
          scan: {
            userEmail: 'dev@harborline.test',
            branches: [
              {
                name: 'goodboy/ledger-close',
                sha: 'abc',
                authorEmail: 'dev@harborline.test',
                lastCommitAt: Date.now() / 1000 - 86400,
                location: 'on-origin',
                mergeState: { kind: 'merged-via-pr' },
                isSafeToDelete: true,
                behind: null,
              },
            ],
          },
          goodboy: [],
        },
      },
    });
    render(<BranchesToClean facts={FACTS} size="M" />);

    screen.getByRole('button', { name: 'Review branches' });
    expect(screen.queryByRole('button', { name: 'Review' })).toBeNull();
  });

  it('shows the retry as busy while it scans again, and starts one scan for a double click', async () => {
    let finish: () => void = () => undefined;
    const load = vi.fn().mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    store.setState({
      loadProjectBranches: load,
      branchScans: { [LEDGER]: { status: 'failed', message: 'offline' } },
    });
    render(<BranchesToClean facts={FACTS} size="M" />);

    const retry = await screen.findByRole('button', { name: 'Try again' });
    fireEvent.click(retry);
    fireEvent.click(retry);

    await waitFor(() => expect(retry.getAttribute('aria-busy')).toBe('true'));
    expect(load).toHaveBeenCalledTimes(1);

    finish();
    await waitFor(() => expect(retry.getAttribute('aria-busy')).not.toBe('true'));
  });
});
