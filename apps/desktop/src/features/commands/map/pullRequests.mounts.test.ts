vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type IsoDateTime,
  type MountId,
  type ProjectId,
  type PullRequestState,
  type SessionMountView,
  type SessionProjectMount,
} from '@goodboy/types';
import { aProject, aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import type { MountGithubState, SessionGithubState } from '../../../store/types';
import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';

const FIXTURE_NOW = '2026-12-15T10:00:00.000Z';
const STAMP = brandId<IsoDateTime>({ value: FIXTURE_NOW });
const session = aSession({ goal: 'Ship the Harborline payout fix' });
const PAYMENTS_PROJECT = brandId<ProjectId>({ value: 'project-payments-api' });
const LEDGER_PROJECT = brandId<ProjectId>({ value: 'project-ledger-core' });
const PAYMENTS_MOUNT = brandId<MountId>({ value: 'mount-payments-api' });
const LEDGER_MOUNT = brandId<MountId>({ value: 'mount-ledger-core' });
const LEDGER_REF = { repo: 'northwind/ledger-core', number: 42 };

type MountSeed = {
  readonly mountId: MountId;
  readonly projectId: ProjectId;
  readonly name: string;
  readonly slug: string;
  readonly branch: string;
  readonly parallelIndex: number;
};

const PAYMENTS: MountSeed = {
  mountId: PAYMENTS_MOUNT,
  projectId: PAYMENTS_PROJECT,
  name: 'payments-api',
  slug: 'harborline/payments-api',
  branch: 'hl/retry-payouts',
  parallelIndex: 0,
};

const LEDGER: MountSeed = {
  mountId: LEDGER_MOUNT,
  projectId: LEDGER_PROJECT,
  name: 'ledger-core',
  slug: 'northwind/ledger-core',
  branch: 'nw/rounding-drift',
  parallelIndex: 1,
};

type SeedParams = {
  readonly seed: MountSeed;
};

const projectMountOf = ({ seed }: SeedParams): SessionProjectMount => ({
  mountId: seed.mountId,
  sessionId: session.id,
  projectId: seed.projectId,
  mountName: seed.name,
  worktreePath: `/worktrees/${seed.branch}`,
  lastWorktreePath: `/worktrees/${seed.branch}`,
  repoRoot: `/repos/${seed.name}`,
  branch: seed.branch,
  baseBranch: 'main',
  parallelIndex: seed.parallelIndex,
  isAttached: true,
  diskState: 'present',
  revision: 1,
});

const mountViewOf = ({ seed }: SeedParams): SessionMountView => ({
  id: seed.mountId,
  sessionId: session.id,
  projectId: seed.projectId,
  worktreePath: `/worktrees/${seed.branch}`,
  lastWorktreePath: `/worktrees/${seed.branch}`,
  branch: seed.branch,
  baseBranch: 'main',
  parallelIndex: seed.parallelIndex,
  mountName: seed.name,
  repoSlug: seed.slug,
  isAttached: true,
  diskState: 'present',
  revision: 1,
  createdAt: STAMP,
  updatedAt: STAMP,
  repoRoot: `/repos/${seed.name}`,
});

type PrParams = {
  readonly seed: MountSeed;
  readonly title: string;
  readonly headSha: string;
};

const prOf = ({ seed, title, headSha }: PrParams): PullRequestState => ({
  number: 42,
  title,
  url: `https://github.com/${seed.slug}/pull/42`,
  state: 'open',
  mergeable: true,
  checks: 'success',
  baseBranch: 'main',
  headBranch: seed.branch,
  isDraft: false,
  reviewDecision: null,
  body: '',
  updatedAt: FIXTURE_NOW,
  headSha,
  author: { login: 'robin-hale', avatarUrl: null },
});

type GithubParams = {
  readonly pr: PullRequestState;
};

const githubOf = ({ pr }: GithubParams): SessionGithubState => ({
  pr,
  linkedIssues: [],
  fetchedAt: STAMP,
  failedAt: null,
  loading: false,
  error: null,
  detail: null,
  detailFetchedAt: null,
  detailLoading: false,
  detailError: null,
});

type MountGithubParams = SeedParams & GithubParams;

const mountGithubOf = ({ seed, pr }: MountGithubParams): MountGithubState => ({
  ...githubOf({ pr }),
  mountId: seed.mountId,
  projectId: seed.projectId,
  revision: 1,
  repository: seed.slug,
  host: 'github.com',
  branch: seed.branch,
  prs: [pr],
  links: [],
});

const PAYMENTS_PR = prOf({ seed: PAYMENTS, title: 'Retry payouts', headSha: 'sha-payments' });
const LEDGER_PR = prOf({ seed: LEDGER, title: 'Fix rounding drift', headSha: 'sha-ledger' });

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ gh_run: () => ({ stdout: '[]', stderr: '', exitCode: 0 }) });
  store.setState({
    sessions: [session],
    currentSessionId: session.id,
    currentWorkspaceId: session.workspaceId,
    githubStatus: { mode: 'gh-cli', available: true, user: 'robin-hale' },
    projects: [
      aProject({ id: PAYMENTS_PROJECT, name: 'payments-api', workspaceId: session.workspaceId }),
      aProject({ id: LEDGER_PROJECT, name: 'ledger-core', workspaceId: session.workspaceId }),
    ],
    sessionActiveMount: { [session.id]: PAYMENTS_MOUNT },
    sessionActiveProject: { [session.id]: PAYMENTS_PROJECT },
    sessionProjectMounts: {
      [session.id]: [projectMountOf({ seed: PAYMENTS }), projectMountOf({ seed: LEDGER })],
    },
    sessionMounts: {
      [session.id]: [mountViewOf({ seed: PAYMENTS }), mountViewOf({ seed: LEDGER })],
    },
    sessionGithub: { [session.id]: githubOf({ pr: PAYMENTS_PR }) },
    sessionProjectPrs: {
      [session.id]: { [PAYMENTS_PROJECT]: [PAYMENTS_PR], [LEDGER_PROJECT]: [LEDGER_PR] },
    },
    mountGithub: {
      [PAYMENTS_MOUNT]: mountGithubOf({ seed: PAYMENTS, pr: PAYMENTS_PR }),
      [LEDGER_MOUNT]: mountGithubOf({ seed: LEDGER, pr: LEDGER_PR }),
    },
  });
});

type RunParams = {
  readonly step: PlanInputStep;
};

const runStep = async ({ step }: RunParams) => {
  const kit = voiceTestKit({ store, extra: commandMap, names: { 'ledger-core 42': LEDGER_REF } });
  await store.getState().startPlan({ utterance: 'test', ports: kit.ports, steps: [step] });
  return store.getState().voicePlan?.steps[0];
};

const livePlanId = (): string => store.getState().voicePlan?.id ?? '';

const confirm = async (): Promise<void> => {
  await store.getState().confirmStep({ planId: livePlanId(), stepIndex: 0 });
};

const spyWrites = () => {
  const writes = {
    mergePr: vi.fn(async () => undefined),
    closePr: vi.fn(async () => undefined),
    refreshSessionPrDetail: vi.fn(async () => undefined),
    loadPullRequestView: vi.fn(async () => undefined),
  };
  store.setState(writes);
  return writes;
};

const MERGE_LEDGER: PlanInputStep = {
  commandId: 'pullRequest.merge',
  args: { pullRequest: { spoken: 'ledger-core 42' }, method: 'squash' },
};

describe('a pull request in a mounted repository that is not the active one', () => {
  it('reads the head of the ledger-core pull request on the card, not the active one with the same number', async () => {
    spyWrites();

    const step = await runStep({ step: MERGE_LEDGER });

    expect(step?.pending?.kind).toBe('confirm');
    expect(step?.describe).toBe('Merge ledger-core#42 Fix rounding drift');
    expect(step?.seen).toEqual({ headSha: 'sha-ledger' });
  });

  it('merges the ledger-core pull request through its own mount after the yes', async () => {
    const writes = spyWrites();
    await runStep({ step: MERGE_LEDGER });

    await confirm();

    expect(writes.mergePr).toHaveBeenCalledTimes(1);
    expect(writes.mergePr).toHaveBeenCalledWith(
      session.id,
      42,
      'squash',
      expect.objectContaining({ mountId: LEDGER_MOUNT, expectedHeadSha: 'sha-ledger' }),
    );
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
  });

  it('keeps the ledger-core mount on the retry after the host refused', async () => {
    store.setState({
      mergePr: vi.fn(async () => {
        throw new Error('host is down');
      }),
      refreshSessionPrDetail: vi.fn(async () => undefined),
      loadPullRequestView: vi.fn(async () => undefined),
    });
    await runStep({ step: MERGE_LEDGER });
    await confirm();
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');

    const writes = spyWrites();
    await store.getState().retryStep({ planId: livePlanId(), stepIndex: 0 });
    expect(writes.mergePr).not.toHaveBeenCalled();
    await confirm();

    expect(writes.mergePr).toHaveBeenCalledTimes(1);
    expect(writes.mergePr).toHaveBeenCalledWith(
      session.id,
      42,
      'squash',
      expect.objectContaining({ mountId: LEDGER_MOUNT, expectedHeadSha: 'sha-ledger' }),
    );
  });

  it('closes the ledger-core pull request through its own mount', async () => {
    const writes = spyWrites();
    await runStep({
      step: { commandId: 'pullRequest.close', args: { pullRequest: { spoken: 'ledger-core 42' } } },
    });

    await confirm();

    expect(writes.closePr).toHaveBeenCalledWith(
      session.id,
      42,
      expect.objectContaining({ mountId: LEDGER_MOUNT }),
    );
  });
});
