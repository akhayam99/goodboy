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
import { runObjectActionWithOutcome } from './registry';
import type { ActionEnv, ObjectTarget } from './types';

vi.mock('@goodboy/db', async () => (await import('../../store/storyHarness')).dbModuleMock());
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);

type StoreState = ReturnType<StoryStore['getState']>;

const WORKSPACE = aWorkspace();
const PROJECT = aProject({ workspaceId: WORKSPACE.id, name: 'payments-api' });
const SESSION = aSession({ workspaceId: WORKSPACE.id });
const REOPEN = 'pullRequest.reopen';
const KEY = `pullRequest:${SESSION.id}:`;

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
    refreshSessionPrDetail: vi.fn<StoreState['refreshSessionPrDetail']>(async () => undefined),
    loadPullRequestView: vi.fn<StoreState['loadPullRequestView']>(async () => undefined),
  });
});

const envOf = (overrides: Partial<ActionEnv> = {}): ActionEnv => ({
  getState: store.getState,
  showToast: vi.fn(),
  copyText: async () => undefined,
  origin: 'menu',
  anchorKey: null,
  viewing: null,
  ...overrides,
});

type Gate = {
  readonly promise: Promise<void>;
  readonly resolve: () => void;
  readonly reject: (error: Error) => void;
};

const gateOf = (): Gate => {
  let resolve: () => void = () => undefined;
  let reject: (error: Error) => void = () => undefined;
  const promise = new Promise<void>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
};

describe('the run funnel claims a run for a menu', () => {
  it('holds the run of the object while the action waits, then lets it go', async () => {
    const gate = gateOf();
    store.setState({ reopenPr: vi.fn<StoreState['reopenPr']>(() => gate.promise) });

    const running = runObjectActionWithOutcome({ target: TARGET, actionId: REOPEN, env: envOf() });

    expect(store.getState().actionRuns[KEY]?.phase).toBe('pending');
    expect(store.getState().actionRuns[KEY]?.actionId).toBe(REOPEN);
    gate.resolve();
    expect(await running).toBe('done');
    expect(store.getState().actionRuns[KEY]).toBeUndefined();
  });

  it('refuses a second press while the first waits', async () => {
    const gate = gateOf();
    const reopenPr = vi.fn<StoreState['reopenPr']>(() => gate.promise);
    store.setState({ reopenPr });

    const first = runObjectActionWithOutcome({ target: TARGET, actionId: REOPEN, env: envOf() });
    const second = await runObjectActionWithOutcome({
      target: TARGET,
      actionId: REOPEN,
      env: envOf(),
    });

    expect(second).toBe('unchanged');
    gate.resolve();
    await first;
    expect(reopenPr).toHaveBeenCalledTimes(1);
  });

  it('says another action is running when a different action meets the held object', async () => {
    const gate = gateOf();
    const reopenPr = vi.fn<StoreState['reopenPr']>(() => gate.promise);
    store.setState({ reopenPr });

    const first = runObjectActionWithOutcome({ target: TARGET, actionId: REOPEN, env: envOf() });

    await expect(
      runObjectActionWithOutcome({ target: TARGET, actionId: 'pullRequest.close', env: envOf() }),
    ).rejects.toThrow('Another action is running here.');
    gate.resolve();
    await first;
    expect(reopenPr).toHaveBeenCalledTimes(1);
  });

  it('throws the failure back to the menu and keeps no run', async () => {
    store.setState({
      reopenPr: vi.fn<StoreState['reopenPr']>(async () => {
        throw new Error('GitHub said no');
      }),
    });

    await expect(
      runObjectActionWithOutcome({ target: TARGET, actionId: REOPEN, env: envOf() }),
    ).rejects.toThrow('GitHub said no');
    expect(store.getState().actionRuns[KEY]).toBeUndefined();
  });

  it('throws the failure to the menu even when a surface of the object is drawn', async () => {
    store.getState().attachActionRunSurface({ key: KEY });
    store.setState({
      reopenPr: vi.fn<StoreState['reopenPr']>(async () => {
        throw new Error('GitHub said no');
      }),
    });

    await expect(
      runObjectActionWithOutcome({ target: TARGET, actionId: REOPEN, env: envOf() }),
    ).rejects.toThrow('GitHub said no');
    expect(store.getState().actionRuns[KEY]).toBeUndefined();
  });

  it('claims nothing when the caller already holds the run', async () => {
    const gate = gateOf();
    store.setState({ reopenPr: vi.fn<StoreState['reopenPr']>(() => gate.promise) });

    const running = runObjectActionWithOutcome({
      target: TARGET,
      actionId: REOPEN,
      env: envOf({ isRunClaimed: true }),
    });

    expect(store.getState().actionRuns[KEY]).toBeUndefined();
    gate.resolve();
    await running;
  });
});
