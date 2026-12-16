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
  type Session,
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
import type { MountGithubState } from '../../../store/types';
import type { AnyVoiceCommand } from '../voiceCommand';
import { pullRequestSessionOf } from '../map/pullRequestSessionOf';
import { pullRequestEntries } from './entries/pullRequestEntries';
import { resolveSpokenArgs } from './resolveSpokenArgs';

const FIXTURE_NOW = '2026-12-15T10:00:00.000Z';
const STAMP = brandId<IsoDateTime>({ value: FIXTURE_NOW });

type Owner = {
  readonly session: Session;
  readonly projectId: ProjectId;
  readonly mountId: MountId;
  readonly slug: string;
  readonly branch: string;
  readonly title: string;
  readonly headSha: string;
};

const NORTHWIND: Owner = {
  session: aSession({ goal: 'Fix the Northwind rounding drift' }),
  projectId: brandId<ProjectId>({ value: 'project-northwind-ledger-core' }),
  mountId: brandId<MountId>({ value: 'mount-northwind-ledger-core' }),
  slug: 'northwind/ledger-core',
  branch: 'nw/rounding-drift',
  title: 'Fix rounding drift',
  headSha: 'sha-northwind',
};

const ACME: Owner = {
  session: aSession({ goal: 'Add Acme ledger exports' }),
  projectId: brandId<ProjectId>({ value: 'project-acme-ledger-core' }),
  mountId: brandId<MountId>({ value: 'mount-acme-ledger-core' }),
  slug: 'acme/ledger-core',
  branch: 'acme/ledger-exports',
  title: 'Add ledger exports',
  headSha: 'sha-acme',
};

type OwnerParams = {
  readonly owner: Owner;
};

const projectMountOf = ({ owner }: OwnerParams): SessionProjectMount => ({
  mountId: owner.mountId,
  sessionId: owner.session.id,
  projectId: owner.projectId,
  mountName: 'ledger-core',
  worktreePath: `/worktrees/${owner.branch}`,
  lastWorktreePath: `/worktrees/${owner.branch}`,
  repoRoot: `/repos/${owner.slug}`,
  branch: owner.branch,
  baseBranch: 'main',
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 1,
});

const mountViewOf = ({ owner }: OwnerParams): SessionMountView => ({
  id: owner.mountId,
  sessionId: owner.session.id,
  projectId: owner.projectId,
  worktreePath: `/worktrees/${owner.branch}`,
  lastWorktreePath: `/worktrees/${owner.branch}`,
  branch: owner.branch,
  baseBranch: 'main',
  parallelIndex: 0,
  mountName: 'ledger-core',
  repoSlug: owner.slug,
  isAttached: true,
  diskState: 'present',
  revision: 1,
  createdAt: STAMP,
  updatedAt: STAMP,
  repoRoot: `/repos/${owner.slug}`,
});

const prOf = ({ owner }: OwnerParams): PullRequestState => ({
  number: 42,
  title: owner.title,
  url: `https://github.com/${owner.slug}/pull/42`,
  state: 'open',
  mergeable: true,
  checks: 'success',
  baseBranch: 'main',
  headBranch: owner.branch,
  isDraft: false,
  reviewDecision: null,
  body: '',
  updatedAt: FIXTURE_NOW,
  headSha: owner.headSha,
  author: { login: 'robin-hale', avatarUrl: null },
});

const mountGithubOf = ({ owner }: OwnerParams): MountGithubState => ({
  pr: prOf({ owner }),
  linkedIssues: [],
  fetchedAt: STAMP,
  failedAt: null,
  loading: false,
  error: null,
  detail: null,
  detailFetchedAt: null,
  detailLoading: false,
  detailError: null,
  mountId: owner.mountId,
  projectId: owner.projectId,
  revision: 1,
  repository: owner.slug,
  host: 'github.com',
  branch: owner.branch,
  prs: [prOf({ owner })],
  links: [],
});

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('../map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ gh_run: () => ({ stdout: '[]', stderr: '', exitCode: 0 }) });
  const owners = [NORTHWIND, ACME];
  store.setState({
    sessions: owners.map(({ session }) => session),
    currentSessionId: NORTHWIND.session.id,
    githubStatus: { mode: 'gh-cli', available: true, user: 'robin-hale' },
    projects: owners.map((owner) =>
      aProject({
        id: owner.projectId,
        name: 'ledger-core',
        workspaceId: owner.session.workspaceId,
      }),
    ),
    sessionProjectMounts: Object.fromEntries(
      owners.map((owner) => [owner.session.id, [projectMountOf({ owner })]]),
    ),
    sessionMounts: Object.fromEntries(
      owners.map((owner) => [owner.session.id, [mountViewOf({ owner })]]),
    ),
    mountGithub: Object.fromEntries(
      owners.map((owner) => [owner.mountId, mountGithubOf({ owner })]),
    ),
  });
});

const livePlanId = (): string => store.getState().voicePlan?.id ?? '';

const spyMerge = () => {
  const writes = {
    mergePr: vi.fn(async () => undefined),
    refreshSessionPrDetail: vi.fn(async () => undefined),
    loadPullRequestView: vi.fn(async () => undefined),
  };
  store.setState(writes);
  return writes;
};

const sayMerge = async (): Promise<void> => {
  const kit = voiceTestKit({ store, extra: commandMap });
  await store.getState().startPlan({
    utterance: 'merge ledger-core 42',
    ports: { ...kit.ports, resolveArgs: resolveSpokenArgs },
    steps: [
      {
        commandId: 'pullRequest.merge',
        args: { pullRequest: { spoken: 'ledger-core 42' }, method: 'squash' },
      },
    ],
  });
};

const candidateRepos = (): ReadonlyArray<string> => {
  const pending = store.getState().voicePlan?.steps[0]?.pending;
  if (pending?.kind !== 'clarify') {
    return [];
  }
  return pending.candidates.map((candidate) =>
    typeof candidate.value === 'object' ? candidate.value.repo : String(candidate.value),
  );
};

describe('two pull requests with the same name and number under different owners', () => {
  it('stay two entries, each keyed by owner and name', () => {
    const values = pullRequestEntries({ state: store.getState() }).map((entry) => entry.value);

    expect(values).toHaveLength(2);
    expect(values).toEqual(
      expect.arrayContaining([
        { repo: 'northwind/ledger-core', number: 42 },
        { repo: 'acme/ledger-core', number: 42 },
      ]),
    );
  });

  it('hand each reference to the session that holds it', () => {
    const state = store.getState();

    expect(
      pullRequestSessionOf({ state, pr: { repo: 'acme/ledger-core', number: 42 } })?.sessionId,
    ).toBe(ACME.session.id);
    expect(
      pullRequestSessionOf({ state, pr: { repo: 'northwind/ledger-core', number: 42 } })?.sessionId,
    ).toBe(NORTHWIND.session.id);
  });

  it('ask which one for a spoken "ledger-core 42" and merge nothing before the pick', async () => {
    const writes = spyMerge();

    await sayMerge();

    expect([...candidateRepos()].sort()).toEqual(['acme/ledger-core', 'northwind/ledger-core']);
    expect(writes.mergePr).not.toHaveBeenCalled();
  });

  it.each([NORTHWIND, ACME])(
    'merge the picked $slug pull request in its own session',
    async (owner) => {
      const writes = spyMerge();
      await sayMerge();
      const index = candidateRepos().indexOf(owner.slug);
      expect(index).toBeGreaterThanOrEqual(0);

      await store
        .getState()
        .pickCandidate({ planId: livePlanId(), stepIndex: 0, candidateIndex: index });
      expect(store.getState().voicePlan?.steps[0]?.pending?.kind).toBe('confirm');
      expect(store.getState().voicePlan?.steps[0]?.describe).toBe(
        `Merge ${owner.slug}#42 ${owner.title}`,
      );
      await store.getState().confirmStep({ planId: livePlanId(), stepIndex: 0 });

      expect(writes.mergePr).toHaveBeenCalledTimes(1);
      expect(writes.mergePr).toHaveBeenCalledWith(
        owner.session.id,
        42,
        'squash',
        expect.objectContaining({ mountId: owner.mountId, expectedHeadSha: owner.headSha }),
      );
    },
  );
});
