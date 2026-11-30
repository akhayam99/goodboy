// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { insertWorkspace } from '@goodboy/db';
import {
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../store/storyHarness';
import { runActionRetry } from '../../store/slices/notifications/actionRetries';
import { CALENDAR_SPAN_KEY } from './calendarSpanKey';
import { saveCalendarSpan } from './saveCalendarSpan';

const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await insertWorkspace({
    db: await openStorySqlite(),
    workspace: buildStoryWorkspace({ id: WORKSPACE_ID }),
  });
});

const failureRows = () =>
  useAppStore
    .getState()
    .notifications.filter((row) => row.title === "Couldn't remember the calendar view");

const retryIdOf = (): string => {
  const [row] = failureRows();
  if (row?.action?.kind !== 'retry-action') {
    throw new Error('the failure row carries no Retry');
  }
  return row.action.retryId;
};

describe('saveCalendarSpan', () => {
  it('keeps the Retry when the save fails again and clears it once the save lands', async () => {
    const saveWorkspaceValue = vi
      .fn()
      .mockRejectedValueOnce(new Error('the database is locked'))
      .mockRejectedValueOnce(new Error('the database is locked'))
      .mockResolvedValueOnce(undefined);
    useAppStore.setState({ saveWorkspaceValue });

    await saveCalendarSpan({ workspaceId: WORKSPACE_ID, span: 'day' });
    await vi.waitFor(() => expect(failureRows()).toHaveLength(1));
    const firstRetryId = retryIdOf();

    expect(await runActionRetry({ retryId: firstRetryId })).toBe(false);
    await vi.waitFor(() => expect(failureRows()).toHaveLength(1));
    expect(failureRows()).toHaveLength(1);

    expect(await runActionRetry({ retryId: retryIdOf() })).toBe(true);
    expect(saveWorkspaceValue).toHaveBeenLastCalledWith({
      workspaceId: WORKSPACE_ID,
      key: CALENDAR_SPAN_KEY,
      value: 'day',
    });
  });
});
