// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../storyHarness')).tauriEventModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId } from '@goodboy/types';
import type {
  MountId,
  ProjectId,
  SessionId,
  SessionProjectMount,
  WorktreeStatus,
} from '@goodboy/types';
import { aProject, aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../storyHarness';
import { PrPushFailedError } from '../PrPushFailedError';
import type { ScribeWork } from '../../scribe/types';
import type { OpenBranchRequestParams } from '.';

const SESSION_ID = brandId<SessionId>({ value: 'session-credit-once' });
const PROJECT_ID = brandId<ProjectId>({ value: 'project-payments-api' });
const MOUNT_ID = brandId<MountId>({ value: 'mount-payments-api' });
const HEAD = 'c9a2f5e0000000000000000000000000000000aa';

const MOUNT: SessionProjectMount = {
  mountId: MOUNT_ID,
  sessionId: SESSION_ID,
  projectId: PROJECT_ID,
  mountName: 'payments-api',
  worktreePath: '/w/payments-api',
  lastWorktreePath: null,
  repoRoot: '/repo/payments-api',
  branch: 'hl/credit-once',
  baseBranch: 'main',
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 1,
};

const STATUS: WorktreeStatus = {
  branch: MOUNT.branch,
  head: HEAD,
  headSubject: 'Store the event id',
  upstream: null,
  mainDistance: { kind: 'known', ahead: 3, behind: 2 },
  upstreamDistance: { kind: 'unknown', reason: 'no-upstream' },
  workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
  inProgress: null,
};

const TEXT: ScribeWork = {
  key: `pr:${MOUNT_ID}`,
  sessionId: SESSION_ID,
  mountId: MOUNT_ID,
  agentId: null,
  task: { kind: 'pr', closedPrNumber: null, references: [], isDraft: false, base: null },
  status: 'ready',
  output: {
    prTitle: 'Post one credit for each event',
    prBody: 'A retry carries a new delivery id.',
    commitMessages: [],
    changelogEntry: null,
  },
  error: null,
  pullRequest: null,
  updatedAt: 1,
};

const INPUT: OpenBranchRequestParams = {
  sessionId: SESSION_ID,
  mountId: MOUNT_ID,
  provider: 'github',
  seen: { branch: MOUNT.branch, headSha: HEAD },
};

type StoreState = ReturnType<StoryStore['getState']>;

let useAppStore: StoryStore;
let status: WorktreeStatus;

const createPrForSession = vi.fn<StoreState['createPrForSession']>();
const createMrForSession = vi.fn<StoreState['createMrForSession']>();
const pushBranch = vi.fn<StoreState['pushBranch']>();

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  status = STATUS;
  createPrForSession.mockReset();
  createPrForSession.mockResolvedValue({ number: 318, url: 'https://example.invalid/318' });
  createMrForSession.mockReset();
  createMrForSession.mockResolvedValue({ number: 57, url: 'https://example.invalid/57' });
  pushBranch.mockReset();
  pushBranch.mockResolvedValue({ ok: true });
  storySpies.tauriInvoke.mockImplementation(async (command) =>
    command === 'worktree_status' ? status : [],
  );
  useAppStore.setState({
    sessions: [aSession({ id: SESSION_ID })],
    projects: [aProject({ id: PROJECT_ID, name: 'payments-api', baseBranch: 'main' })],
    sessionProjectMounts: { [SESSION_ID]: [MOUNT] },
    sessionActiveMount: { [SESSION_ID]: MOUNT_ID },
    sessionActiveProject: { [SESSION_ID]: PROJECT_ID },
    scribeWork: { [TEXT.key]: TEXT },
    createPrForSession,
    createMrForSession,
    pushBranch,
  });
});

const open = (patch: Partial<OpenBranchRequestParams> = {}) =>
  useAppStore.getState().openBranchRequest({ ...INPUT, ...patch });

describe('openBranchRequest', () => {
  it('pushes the commit the person saw and opens with the text that waits', async () => {
    await expect(open()).resolves.toMatchObject({ kind: 'opened', number: 318 });

    expect(createPrForSession).toHaveBeenCalledTimes(1);
    expect(createPrForSession.mock.calls[0]?.[0]).toMatchObject({
      mountId: MOUNT_ID,
      title: 'Post one credit for each event',
      body: 'A retry carries a new delivery id.',
      draft: false,
      pushSha: HEAD,
    });
  });

  it('opens a draft when the caller asks for one, with one call', async () => {
    await open({ isDraft: true });

    expect(createPrForSession.mock.calls[0]?.[0]).toMatchObject({ draft: true });
  });

  it('takes the text of the caller before the one that waits, and does not sign it', async () => {
    await open({ text: { title: 'Said by voice', body: '' } });

    expect(createPrForSession.mock.calls[0]?.[0]).toMatchObject({
      title: 'Said by voice',
      isScribeBody: false,
    });
  });

  it.each([
    ['a new commit', { head: 'ffffffff' }],
    ['another branch', { branch: 'hl/other' }],
    ['a rebase that runs', { inProgress: 'rebase' as const }],
  ])('refuses and sends nothing after %s', async (_name, patch) => {
    status = { ...STATUS, ...patch };

    await expect(open()).rejects.toThrow('The branch changed since you were asked');

    expect(createPrForSession).not.toHaveBeenCalled();
    expect(pushBranch).not.toHaveBeenCalled();
  });

  it('sends nothing and asks for the form when no text waits', async () => {
    useAppStore.setState({ scribeWork: {} });

    await expect(open()).resolves.toEqual({ kind: 'needs-form', reason: 'no-text' });

    expect(createPrForSession).not.toHaveBeenCalled();
  });

  it('sends nothing when the copy online has other commits', async () => {
    status = {
      ...STATUS,
      upstream: 'origin/hl/credit-once',
      upstreamDistance: { kind: 'known', ahead: 1, behind: 1 },
    };

    await expect(open()).resolves.toEqual({ kind: 'needs-form', reason: 'online-differs' });

    expect(createPrForSession).not.toHaveBeenCalled();
  });

  it('runs once for a double press', async () => {
    const [first, second] = await Promise.all([open(), open()]);

    expect(first.kind).toBe('opened');
    expect(second).toEqual({ kind: 'running' });
    expect(createPrForSession).toHaveBeenCalledTimes(1);
  });

  it('can be pressed again after a failure', async () => {
    createPrForSession.mockRejectedValueOnce(new Error('HTTP 502'));

    await expect(open()).rejects.toThrow('HTTP 502');
    await expect(open()).resolves.toMatchObject({ kind: 'opened' });
  });

  it('pushes first on GitLab, and a refused push opens nothing', async () => {
    pushBranch.mockResolvedValueOnce({ ok: false, error: 'hook declined', reason: 'failed' });

    await expect(open({ provider: 'gitlab' })).rejects.toThrow('hook declined');
    expect(createMrForSession).not.toHaveBeenCalled();

    await expect(open({ provider: 'gitlab' })).resolves.toMatchObject({ number: 57 });
    expect(pushBranch).toHaveBeenLastCalledWith(
      expect.objectContaining({ sha: HEAD, expectedBranch: MOUNT.branch }),
    );
  });
});

describe('openBranchRequest while an agent works in the folder', () => {
  it('says who works there and never calls it a failed push', async () => {
    pushBranch.mockResolvedValue({
      ok: false,
      error: 'Add the retry cap works in this folder. Stop it or wait.',
      reason: 'busy',
    });

    const refusal = open({ provider: 'gitlab' });

    await expect(refusal).rejects.toThrow('Add the retry cap works in this folder');
    await expect(refusal).rejects.not.toBeInstanceOf(PrPushFailedError);
    expect(createMrForSession).not.toHaveBeenCalled();
  });
});
