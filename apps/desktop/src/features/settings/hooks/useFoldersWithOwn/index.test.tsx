// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { EMPTY_OVERRIDES, aProject, aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { useFoldersWithOwn } from './index';

const WORKSPACE = aWorkspace({ name: 'Harborline' });

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    projects: [
      aProject({
        workspaceId: WORKSPACE.id,
        name: 'ledger-core',
        overrides: { ...EMPTY_OVERRIDES, defaultBranchPrefix: 'ledger', afterMerge: 'ask' },
      }),
    ],
  });
});

describe('the count of folders with a value of their own', () => {
  it('shows where a folder can be opened and changed', () => {
    const { result } = renderHook(() =>
      useFoldersWithOwn({ workspaceId: WORKSPACE.id, field: 'afterMerge' }),
    );

    expect(result.current).toBe('1 folder uses its own');
  });

  it('stays away where no screen shows or changes that value', () => {
    const { result } = renderHook(() =>
      useFoldersWithOwn({ workspaceId: WORKSPACE.id, field: 'branchPrefix' }),
    );

    expect(result.current).toBeNull();
  });
});
