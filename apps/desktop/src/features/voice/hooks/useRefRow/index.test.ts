// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import { act, renderHook } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type IsoDateTime,
  type MountId,
  type ProjectId,
  type PullRequestState,
  type SessionMountView,
  type VoiceFocusRef,
} from '@goodboy/types';
import { aProject, aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { MountGitlabMrState } from '../../../../store/slices/mount-request/state';
import type { MountGithubState } from '../../../../store/types';
import { refRowOf } from '../../refRowOf';
import { useRefRow } from '.';

const FIXTURE_NOW = '2026-12-15T10:00:00.000Z';
const NOW = Date.parse(FIXTURE_NOW);
const STAMP = brandId<IsoDateTime>({ value: FIXTURE_NOW });
const session = aSession({ goal: 'Ship the Harborline payout fix' });
const PAYMENTS_PROJECT = brandId<ProjectId>({ value: 'project-payments-api' });
const LEDGER_PROJECT = brandId<ProjectId>({ value: 'project-ledger-core' });
const RELAY_PROJECT = brandId<ProjectId>({ value: 'project-notify-relay' });

type MountSeed = {
  readonly mountId: MountId;
  readonly projectId: ProjectId;
  readonly name: string;
  readonly slug: string;
  readonly branch: string;
  readonly parallelIndex: number;
};

const PAYMENTS: MountSeed = {
  mountId: brandId<MountId>({ value: 'mount-payments-api' }),
  projectId: PAYMENTS_PROJECT,
  name: 'payments-api',
  slug: 'harborline/payments-api',
  branch: 'hl/retry-payouts',
  parallelIndex: 0,
};

const LEDGER: MountSeed = {
  mountId: brandId<MountId>({ value: 'mount-ledger-core' }),
  projectId: LEDGER_PROJECT,
  name: 'ledger-core',
  slug: 'northwind/ledger-core',
  branch: 'nw/rounding-drift',
  parallelIndex: 1,
};

const RELAY: MountSeed = {
  mountId: brandId<MountId>({ value: 'mount-notify-relay' }),
  projectId: RELAY_PROJECT,
  name: 'notify-relay',
  slug: 'cascadia/notify-relay',
  branch: 'ca/quiet-hours',
  parallelIndex: 2,
};

const LEDGER_REF: VoiceFocusRef = {
  kind: 'pullRequest',
  id: 'northwind/ledger-core#42',
  label: 'ledger-core#42',
};

const PAYMENTS_REF: VoiceFocusRef = {
  kind: 'pullRequest',
  id: 'harborline/payments-api#42',
  label: 'payments-api#42',
};

type SeedParams = {
  readonly seed: MountSeed;
};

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

type PrParams = SeedParams & {
  readonly state: PullRequestState['state'];
};

const prOf = ({ seed, state }: PrParams): PullRequestState => ({
  number: 42,
  title: `Change ${seed.name}`,
  url: `https://github.com/${seed.slug}/pull/42`,
  state,
  mergeable: true,
  checks: 'success',
  baseBranch: 'main',
  headBranch: seed.branch,
  isDraft: false,
  reviewDecision: null,
  body: '',
  updatedAt: FIXTURE_NOW,
  headSha: `sha-${seed.name}`,
  author: { login: 'robin-hale', avatarUrl: null },
});

type GithubParams = PrParams & {
  readonly host?: string;
};

const mountGithubOf = ({ seed, state, host = 'github.com' }: GithubParams): MountGithubState => {
  const pr = prOf({ seed, state });
  return {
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
    mountId: seed.mountId,
    projectId: seed.projectId,
    revision: 1,
    repository: seed.slug,
    host,
    branch: seed.branch,
    prs: [pr],
    links: [],
  };
};

const gitlabOf = ({ seed }: SeedParams): MountGitlabMrState => ({
  kind: 'gitlab',
  mountId: seed.mountId,
  projectId: seed.projectId,
  revision: 1,
  host: 'gitlab.com',
  branch: seed.branch,
  links: [],
  projectPath: seed.slug,
  mr: null,
  mrs: [],
  fetchedAt: STAMP,
  loading: false,
  error: null,
});

type RowParams = {
  readonly ref: VoiceFocusRef;
};

let store: StoryStore;

const rowOf = ({ ref }: RowParams) => refRowOf({ ref, state: store.getState(), now: NOW });

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    sessions: [session],
    currentSessionId: session.id,
    currentWorkspaceId: session.workspaceId,
    projects: [
      aProject({ id: PAYMENTS_PROJECT, name: 'payments-api', workspaceId: session.workspaceId }),
      aProject({ id: LEDGER_PROJECT, name: 'ledger-core', workspaceId: session.workspaceId }),
      aProject({ id: RELAY_PROJECT, name: 'notify-relay', workspaceId: session.workspaceId }),
    ],
    sessionActiveMount: { [session.id]: PAYMENTS.mountId },
    sessionActiveProject: { [session.id]: PAYMENTS_PROJECT },
    sessionMounts: {
      [session.id]: [mountViewOf({ seed: PAYMENTS }), mountViewOf({ seed: LEDGER })],
    },
    sessionGithub: { [session.id]: mountGithubOf({ seed: PAYMENTS, state: 'open' }) },
    mountGithub: {
      [PAYMENTS.mountId]: mountGithubOf({ seed: PAYMENTS, state: 'open' }),
      [LEDGER.mountId]: mountGithubOf({ seed: LEDGER, state: 'merged' }),
    },
  });
});

describe('the state on a pull request row', () => {
  it('is the state of the referenced repository, not of the active one with the same number', () => {
    expect(rowOf({ ref: LEDGER_REF })).toMatchObject({ tone: 'merged', word: 'Merged' });
    expect(rowOf({ ref: PAYMENTS_REF })).toMatchObject({ tone: 'success', word: 'Open' });
  });

  it('shows no state when the same repository name lives on two hosts', () => {
    const twin = { ...LEDGER, slug: PAYMENTS.slug };
    store.setState({
      sessionMounts: {
        [session.id]: [mountViewOf({ seed: PAYMENTS }), mountViewOf({ seed: twin })],
      },
      mountGithub: { [PAYMENTS.mountId]: mountGithubOf({ seed: PAYMENTS, state: 'open' }) },
      mountRequests: { [twin.mountId]: gitlabOf({ seed: twin }) },
    });

    const row = rowOf({ ref: PAYMENTS_REF });

    expect(row).toMatchObject({ tone: null, word: '' });
    expect(row.age).not.toBe('');
  });

  it('shows no state when the same repository name lives on two hosts of one provider', () => {
    const twin = { ...LEDGER, slug: PAYMENTS.slug };
    store.setState({
      sessionMounts: {
        [session.id]: [mountViewOf({ seed: PAYMENTS }), mountViewOf({ seed: twin })],
      },
      mountGithub: {
        [PAYMENTS.mountId]: mountGithubOf({ seed: PAYMENTS, state: 'open' }),
        [twin.mountId]: mountGithubOf({ seed: twin, state: 'merged', host: 'git.acme.dev' }),
      },
    });

    expect(rowOf({ ref: PAYMENTS_REF })).toMatchObject({ tone: null, word: '' });
  });

  it('shows the row with no state for a pull request no mount holds', () => {
    expect(
      rowOf({
        ref: { kind: 'pullRequest', id: 'cascadia/notify-relay#7', label: 'notify-relay#7' },
      }),
    ).toEqual({ tone: null, word: '', age: '' });
  });
});

describe('what a pull request row reads', () => {
  it('walks the sessions once for all the rows of one store state', () => {
    const walks = { count: 0 };
    const sessions = new Proxy([session], {
      get: (target, key, receiver) => {
        if (key === Symbol.iterator) {
          walks.count += 1;
        }
        return Reflect.get(target, key, receiver);
      },
    });
    store.setState({ sessions });
    rowOf({ ref: LEDGER_REF });
    const afterFirst = walks.count;

    rowOf({ ref: PAYMENTS_REF });
    rowOf({ ref: LEDGER_REF });

    expect(afterFirst).toBeGreaterThan(0);
    expect(walks.count).toBe(afterFirst);
  });

  it('does not render again when another mount changes, and does when its own does', () => {
    const renders = { count: 0 };
    const { result } = renderHook(() => {
      renders.count += 1;
      return useRefRow({ ref: LEDGER_REF });
    });
    expect(result.current.word).toBe('Merged');
    const before = renders.count;

    act(() =>
      store.setState((state) => ({
        mountGithub: {
          ...state.mountGithub,
          [RELAY.mountId]: mountGithubOf({ seed: RELAY, state: 'draft' }),
        },
      })),
    );
    expect(renders.count).toBe(before);

    act(() =>
      store.setState((state) => ({
        mountGithub: {
          ...state.mountGithub,
          [LEDGER.mountId]: mountGithubOf({ seed: LEDGER, state: 'closed' }),
        },
      })),
    );
    expect(result.current.word).toBe('Closed');
  });
});
