// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../../store/storyHarness')).dbModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { aWorkspace } from '@goodboy/types/testing';
import {
  importStore,
  resetStoryStore,
  stubStoryInvoke,
} from '../../../../../../store/storyHarness';
import { useEnglishPreviewSlug } from './index';

const WORKSPACE = aWorkspace({ name: 'Harborline', slug: 'harborline' });

beforeAll(async () => {
  await importStore();
});

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({
    summarize_session: () => ({
      stdout: JSON.stringify({ result: 'move-harborline-orders-panel' }),
      stderr: '',
      exitCode: 0,
    }),
  });
});

describe('useEnglishPreviewSlug', () => {
  it('is not settled again when only the linked task changes', async () => {
    const goal = 'Spostare il pannello degli ordini di Harborline';
    const { result, rerender } = renderHook(
      ({ taskId }) => useEnglishPreviewSlug({ workspaceId: WORKSPACE.id, goal, taskId }),
      { initialProps: { taskId: 'HAR-1' } },
    );
    await waitFor(() => expect(result.current).toBe(true));

    rerender({ taskId: 'HAR-2' });

    expect(result.current).toBe(false);
    await waitFor(() => expect(result.current).toBe(true));
  });
});
