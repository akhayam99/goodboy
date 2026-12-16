// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { anAgent } from '@goodboy/types/testing';
import {
  brandId,
  type MountId,
  type MountPullRequestLink,
  type Session,
  type SessionMountView,
  type SessionProjectMount,
} from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../storyHarness';
import {
  at,
  ledgerCore,
  seedColumn,
  sessionOf,
} from '../../../features/workspace/testing/sessionColumn';
import { FIXTURE_ROOT, FIXTURE_SESSION } from '../../../features/auto/testing/autoViewFixtures';
import { cachedStageInfoOf } from './cachedStageInfoOf';
import { stageInfoOf } from './stageInfoOf';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

const DATE = at('2026-12-01T09:00:00.000Z');

type LinkState = MountPullRequestLink['state'];

type BranchSeed = {
  readonly slug: string;
  readonly number: number | null;
  readonly state?: LinkState;
  readonly isDeleted?: boolean;
};

type SeedParams = {
  readonly branches: ReadonlyArray<BranchSeed>;
  readonly isRunning?: boolean;
};

const mountIdOf = ({ slug }: Pick<BranchSeed, 'slug'>): MountId =>
  brandId<MountId>({ value: `mount-${slug}` });

const projectMountOf = ({ slug }: Pick<BranchSeed, 'slug'>): SessionProjectMount => ({
  mountId: mountIdOf({ slug }),
  sessionId: FIXTURE_SESSION,
  projectId: ledgerCore.id,
  mountName: 'ledger-core',
  worktreePath: `/tmp/ledger-core/${slug}`,
  lastWorktreePath: null,
  repoRoot: '/tmp/ledger-core',
  branch: slug,
  baseBranch: 'main',
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 1,
});

const deletedViewOf = ({ slug }: Pick<BranchSeed, 'slug'>): SessionMountView => ({
  id: mountIdOf({ slug }),
  sessionId: FIXTURE_SESSION,
  projectId: ledgerCore.id,
  worktreePath: null,
  lastWorktreePath: `/tmp/ledger-core/${slug}`,
  branch: slug,
  baseBranch: 'main',
  parallelIndex: 0,
  mountName: 'ledger-core',
  repoSlug: null,
  repoRoot: '/tmp/ledger-core',
  isAttached: false,
  diskState: 'removed',
  revision: 1,
  createdAt: DATE,
  updatedAt: DATE,
});

const linkOf = ({ slug, number, state = 'open' }: BranchSeed): MountPullRequestLink[] =>
  number === null
    ? []
    : [
        {
          id: `link-${slug}`,
          mountId: mountIdOf({ slug }),
          provider: 'github',
          host: 'github.com',
          repoSlug: 'acme/ledger-core',
          prNumber: number,
          headBranch: slug,
          baseBranch: 'main',
          url: `https://github.com/acme/ledger-core/pull/${number}`,
          state,
          snapshot: null,
          mergedAt: state === 'merged' ? DATE : null,
          lastObservedAt: DATE,
          createdAt: DATE,
          updatedAt: DATE,
        },
      ];

const seed = ({ branches, isRunning = false }: SeedParams): Session => {
  const seeded = { ...sessionOf({ goal: 'Acme appointment card' }), id: FIXTURE_SESSION };
  seedColumn({ store: useAppStore, sessions: [seeded], currentSessionId: null });
  const live = branches.filter((branch) => branch.isDeleted !== true);
  const deleted = branches.filter((branch) => branch.isDeleted === true);
  useAppStore.setState({
    sessionProjectMounts: { [seeded.id]: live.map(projectMountOf) },
    sessionMounts:
      deleted.length === 0
        ? {}
        : {
            [seeded.id]: [
              ...live.map((branch) => ({
                ...deletedViewOf(branch),
                worktreePath: `/tmp/ledger-core/${branch.slug}`,
                isAttached: true,
                diskState: 'present' as const,
              })),
              ...deleted.map(deletedViewOf),
            ],
          },
    sessionBranches: {},
    sessionGithub: {},
    mountGithub: {},
    mountPrLinks: Object.fromEntries(branches.flatMap(linkOf).map((link) => [link.mountId, link])),
    ...(isRunning
      ? {
          sessionPhaseRuns: {
            [seeded.id]: [
              anAgent({ id: FIXTURE_ROOT, sessionId: seeded.id, kind: 'auto', status: 'running' }),
            ],
          },
        }
      : {}),
  });
  return seeded;
};

const infoOf = ({ branches, isRunning }: SeedParams) => {
  const seeded = seed({ branches, ...(isRunning === true && { isRunning }) });
  return stageInfoOf(useAppStore.getState(), seeded);
};

const CARD: BranchSeed = { slug: 'feat/acme-card', number: 63, state: 'draft' };
const FLAG: BranchSeed = { slug: 'ak/acme-card-flag', number: 92, state: 'merged' };

describe('a session with several branches on the board', () => {
  it('is done once every request merged', () => {
    const info = infoOf({ branches: [{ ...CARD, state: 'merged' }, FLAG] });

    expect(info.stage).toBe('done');
    expect(info.reason).toBe('2 merged');
    expect(info.requests?.map(({ number, state }) => ({ number, state }))).toEqual([
      { number: 63, state: 'merged' },
      { number: 92, state: 'merged' },
    ]);
  });

  it('stays in review with one of two merged while a draft is still open', () => {
    const info = infoOf({ branches: [FLAG, CARD] });

    expect(info.stage).toBe('review');
    expect(info.reason).toBe('1 of 2 pull requests merged');
    expect(info.requests?.map(({ number, state }) => ({ number, state }))).toEqual([
      { number: 63, state: 'draft' },
      { number: 92, state: 'merged' },
    ]);
  });

  it('is done when one request merged and the other closed', () => {
    const info = infoOf({ branches: [FLAG, { ...CARD, state: 'closed' }] });

    expect(info.stage).toBe('done');
    expect(info.reason).toBe('1 merged, 1 closed');
    expect(info.prState).toBe('merged');
  });

  it('goes back to open while a branch has no request yet', () => {
    const info = infoOf({ branches: [FLAG, { ...CARD, number: null }] });

    expect(info.stage).toBe('building');
    expect(info.reason).toBe('PR #92 merged, 1 branch has no PR');
  });

  it('goes back to open while a branch has no request next to a merged and a draft one', () => {
    const info = infoOf({
      branches: [FLAG, CARD, { slug: 'feat/acme-card-copy', number: null }],
    });

    expect(info.stage).toBe('building');
    expect(info.reason).toBe('1 of 2 pull requests merged, 1 branch has no PR');
  });

  it('does not reuse the merged request of the branch a mount switched away from', () => {
    const seeded = seed({ branches: [FLAG] });
    useAppStore.setState((state) => ({
      mountPrLinks: Object.fromEntries(
        Object.entries(state.mountPrLinks).map(([mountId, link]) => [
          mountId,
          { ...link, headBranch: 'ak/acme-card-old' },
        ]),
      ),
    }));
    const info = stageInfoOf(useAppStore.getState(), seeded);

    expect(info.stage).toBe('building');
    expect(info.requests).toEqual([]);
  });

  it('stays done on the merged request of a deleted branch', () => {
    const info = infoOf({ branches: [{ ...FLAG, isDeleted: true }] });

    expect(info.stage).toBe('done');
    expect(info.reason).toBe('PR #92 merged');
  });

  it('stays in review when the merged branch was deleted and another request is open', () => {
    const info = infoOf({ branches: [{ ...FLAG, isDeleted: true }, CARD] });

    expect(info.stage).toBe('review');
    expect(info.reason).toBe('1 of 2 pull requests merged');
  });

  it('is open with no request at all', () => {
    const info = infoOf({ branches: [{ ...CARD, number: null }] });

    expect(info.stage).toBe('building');
    expect(info.requests).toEqual([]);
  });

  it('runs with its merged count while an agent works on the open branch', () => {
    const info = infoOf({ branches: [FLAG, CARD], isRunning: true });

    expect(info.stage).toBe('running');
    expect(info.reason).toBe('1 of 2 pull requests merged');
    expect(info.addsFact).toBe(true);
  });
});

describe('the merged share of a session', () => {
  it('counts the merged and the open requests', () => {
    const info = infoOf({ branches: [FLAG, CARD] });

    expect([info.mergedRequests, info.countedRequests]).toEqual([1, 2]);
    expect(info.shareWords).toBe('1 of 2 pull requests merged');
  });

  it('leaves a closed request out of the share', () => {
    const closed: BranchSeed = { slug: 'feat/acme-card-old', number: 51, state: 'closed' };
    const info = infoOf({ branches: [FLAG, closed, CARD] });

    expect([info.mergedRequests, info.countedRequests]).toEqual([1, 2]);
    expect(info.stage).toBe('review');
  });

  it('leaves the open request of a deleted branch out of the share', () => {
    const dropped: BranchSeed = {
      slug: 'feat/acme-card-spike',
      number: 47,
      state: 'open',
      isDeleted: true,
    };
    const info = infoOf({ branches: [FLAG, dropped, CARD] });

    expect([info.mergedRequests, info.countedRequests]).toEqual([1, 2]);
  });

  it('is done when the only other request is on a deleted branch', () => {
    const dropped: BranchSeed = {
      slug: 'feat/acme-card-spike',
      number: 47,
      state: 'open',
      isDeleted: true,
    };
    const info = infoOf({ branches: [FLAG, dropped] });

    expect(info.stage).toBe('done');
    expect([info.mergedRequests, info.countedRequests]).toEqual([1, 1]);
    expect(info.shareWords).toBeNull();
  });

  it('keeps the merged request of a deleted branch in the share', () => {
    const info = infoOf({ branches: [{ ...FLAG, isDeleted: true }, CARD] });

    expect([info.mergedRequests, info.countedRequests]).toEqual([1, 2]);
  });
});

describe('the cached stage of a half-merged session', () => {
  it('keeps its stage on an agent write and moves to done once the draft merges', () => {
    const seeded = seed({ branches: [FLAG, CARD] });
    const first = cachedStageInfoOf({ state: useAppStore.getState(), session: seeded });

    useAppStore.setState({ agentTurnState: {} });

    expect(cachedStageInfoOf({ state: useAppStore.getState(), session: seeded })).toBe(first);
    expect(first.reason).toBe('1 of 2 pull requests merged');

    const merged = linkOf({ ...CARD, state: 'merged' });
    useAppStore.setState((state) => ({
      mountPrLinks: {
        ...state.mountPrLinks,
        ...Object.fromEntries(merged.map((link) => [link.mountId, link])),
      },
    }));
    const next = cachedStageInfoOf({ state: useAppStore.getState(), session: seeded });

    expect(next.stage).toBe('done');
    expect(next.reason).toBe('2 merged');
  });
});
