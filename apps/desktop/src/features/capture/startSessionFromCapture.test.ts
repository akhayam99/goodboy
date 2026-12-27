import { beforeAll, describe, expect, it, vi } from 'vitest';
import { brandId } from '@goodboy/types';
import type { ReminderEntry, ReminderId, WorkspaceId } from '@goodboy/types';
import { STORE_IMPORT_TIMEOUT_MS, importStore, type StoryStore } from '../../store/storyHarness';
import { selectSessionDraft } from '../../store/slices/sessionDraft/selectSessionDraft';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).dbLibModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../store/storyHarness')).dbModuleMock());

const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-capture' });

const ENTRY: ReminderEntry = {
  id: brandId<ReminderId>({ value: 'reminder-1' }),
  workspaceId: WORKSPACE_ID,
  kind: 'todo',
  text: 'Fix the retry in notify-relay',
  body: '',
  trigger: 'none',
  dueAt: null,
  offsetMs: null,
  target: null,
  meetingId: null,
  repoPath: null,
  snoozedUntil: null,
  doneAt: null,
  repeatRule: null,
  createdAt: 1,
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

describe('startSessionFromCapture', () => {
  it('puts the captured text in the start box goal', async () => {
    const { startSessionFromCapture } = await import('./startSessionFromCapture');

    startSessionFromCapture({ entry: ENTRY });

    const draft = selectSessionDraft({ state: useAppStore.getState(), workspaceId: WORKSPACE_ID });
    expect(draft.workflowGoal).toBe('Fix the retry in notify-relay');
  });
});
