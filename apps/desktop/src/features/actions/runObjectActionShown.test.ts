import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { aProject, aSession, aWorkspace } from '@goodboy/types/testing';
import { brandId, type MountId, type PullRequestState } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import { aMountGithub } from '../../store/slices/github/testing/aMountGithub';
import { runObjectActionShown } from './runObjectActionShown';
import type { ActionEnv, ObjectTarget } from './types';

vi.mock('@goodboy/db', async () => (await import('../../store/storyHarness')).dbModuleMock());
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);

const WORKSPACE = aWorkspace();
const PROJECT = aProject({ workspaceId: WORKSPACE.id, name: 'payments-api' });
const SESSION = aSession({ workspaceId: WORKSPACE.id });

const PR: PullRequestState = {
  number: 318,
  title: 'Ledger export',
  url: 'https://github.com/harborline/payments-api/pull/318',
  state: 'closed',
  mergeable: true,
  checks: 'success',
  baseBranch: 'main',
  headBranch: 'feat/export',
  isDraft: false,
  reviewDecision: null,
  body: '',
  updatedAt: '2026-10-07T08:00:00Z',
};

const TARGET: ObjectTarget = { kind: 'pullRequest', sessionId: SESSION.id, prNumber: PR.number };

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    workspaces: [WORKSPACE],
    projects: [PROJECT],
    sessions: [SESSION],
    sessionGithub: {
      [SESSION.id]: {
        ...aMountGithub({
          mountId: brandId<MountId>({ value: 'mount-payments-api' }),
          projectId: PROJECT.id,
        }),
        pr: PR,
      },
    },
  });
});

describe('runObjectActionShown', () => {
  it('shows the sentence in a toast when another action holds the object', async () => {
    store.getState().claimActionRun({
      key: `pullRequest:${SESSION.id}:`,
      sessionId: SESSION.id,
      actionId: 'pullRequest.markReady',
      choice: null,
      word: 'Marking ready…',
    });
    const showToast = vi.fn();
    const env: ActionEnv = {
      getState: store.getState,
      showToast,
      copyText: async () => undefined,
      origin: 'menu',
      anchorKey: null,
      viewing: null,
    };

    await runObjectActionShown({ target: TARGET, actionId: 'pullRequest.reopen', env });

    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Another action is running here.' }),
    );
  });
});
