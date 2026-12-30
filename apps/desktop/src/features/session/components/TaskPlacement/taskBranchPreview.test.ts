import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionExternalTask } from '@goodboy/types';
import { aProject, aSession } from '@goodboy/types/testing';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import { taskBranchPreview } from './taskBranchPreview';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

const SESSION = aSession({ goal: 'Reconcile the ledger export' });
const PROJECT = aProject({ name: 'ledger-core', workspaceId: SESSION.workspaceId });
const TALK = {
  sessionId: SESSION.id,
  provider: 'slack',
  externalId: 'D0:0',
  identifier: 'Ada Moretti',
  title: 'Slack messages',
  url: '',
  createdAt: SESSION.createdAt,
} satisfies SessionExternalTask;
const TICKET = {
  ...TALK,
  provider: 'linear',
  identifier: 'HBL-412',
  title: 'Duplicate credit',
} satisfies SessionExternalTask;

let useAppStore: StoryStore;

type PreviewParams = {
  readonly task: SessionExternalTask;
};

const previewOf = ({ task }: PreviewParams) =>
  taskBranchPreview({
    state: useAppStore.getState(),
    sessionId: SESSION.id,
    projectId: PROJECT.id,
    task,
  });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({ sessions: [SESSION], projects: [PROJECT] });
});

describe('taskBranchPreview', () => {
  it('names no branch after the person of a direct message', () => {
    const branch = previewOf({ task: TALK });

    expect(branch).toContain('reconcile-ledger-export');
    expect(branch).not.toContain('ada');
  });

  it('names the branch after the key of a tracker', () => {
    expect(previewOf({ task: TICKET })).toContain('hbl-412');
  });
});
