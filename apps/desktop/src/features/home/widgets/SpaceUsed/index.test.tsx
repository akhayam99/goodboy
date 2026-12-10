// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { brandId, type WorkspaceId } from '@goodboy/types';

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
import { SpaceUsed } from '.';

const WS = brandId<WorkspaceId>({ value: 'ws-harborline' });

const FACTS: HomeFacts = {
  isLoading: false,
  workspaceId: WS,
  hasSessions: true,
  needsYou: [],
  running: [],
  counts: { needsYou: 0, open: 0, running: 0, review: 0 },
  toFinish: 0,
};

const EMPTY_TEXT = 'No worktree to measure yet.';

let store: StoryStore;
const loadStorage = vi.fn();

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  loadStorage.mockReset();
  loadStorage.mockResolvedValue(undefined);
  store.setState({ loadStorage });
});

afterEach(cleanup);

describe('SpaceUsed', () => {
  it('shows loading and asks for one measure while nothing was measured yet', () => {
    render(<SpaceUsed facts={FACTS} size="M" />);

    screen.getByRole('status', { name: 'Measuring your workspace' });
    expect(screen.queryByText(EMPTY_TEXT)).toBeNull();
    expect(loadStorage).toHaveBeenCalledTimes(1);
  });

  it('asks for no second scan while one is running', () => {
    store.setState({ storageStatsLoading: true });
    render(<SpaceUsed facts={FACTS} size="M" />);

    screen.getByRole('status', { name: 'Measuring your workspace' });
    expect(loadStorage).not.toHaveBeenCalled();
  });

  it('says there is nothing to measure only after a measure came back empty', () => {
    store.setState({
      storageStats: {
        databaseBytes: 0,
        archivedSessionCount: 0,
        archivedTranscriptRows: 0,
        archivedTranscriptBytes: 0,
        snapshotBytes: 0,
        snapshotCount: 0,
        savedVersionsBytes: 0,
        appDataFolder: null,
        diskFreeBytes: null,
        checkedAt: 1,
      },
    });
    render(<SpaceUsed facts={FACTS} size="M" />);

    screen.getByText(EMPTY_TEXT);
    expect(loadStorage).not.toHaveBeenCalled();
  });

  it('shows the failure with a retry that measures again', () => {
    store.setState({ storageStatsError: 'disk offline' });
    render(<SpaceUsed facts={FACTS} size="M" />);

    screen.getByText("Couldn't measure your worktrees.");
    expect(screen.queryByText(EMPTY_TEXT)).toBeNull();
    expect(loadStorage).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(loadStorage).toHaveBeenCalledTimes(1);
  });
});
