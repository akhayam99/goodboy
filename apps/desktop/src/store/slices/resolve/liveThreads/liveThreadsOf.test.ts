// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  brandId,
  type MountId,
  type MountPullRequestLink,
  type ProjectId,
  type ResolveThread,
  type SessionId,
  type SessionMountView,
} from '@goodboy/types';
import { at } from '../../../../features/workspace/testing/sessionColumn';
import { liveThreadsOf, type LiveThread, type LiveThreadsState } from './liveThreadsOf';

const SESSION = brandId<SessionId>({ value: 'session-harborline' });
const PAYMENTS = brandId<ProjectId>({ value: 'project-payments-api' });
const LEDGER = brandId<ProjectId>({ value: 'project-ledger-core' });
const DATE = at('2026-10-07T09:00:00.000Z');

type ParityMount = {
  readonly isAttached: boolean;
  readonly request: {
    readonly state: MountPullRequestLink['state'];
    readonly prNumber: number;
  } | null;
};

type ParityCase = {
  readonly name: string;
  readonly mounts: ReadonlyArray<ParityMount>;
  readonly thread: {
    readonly prNumber: number | null;
    readonly originKind: ResolveThread['originKind'];
  };
  readonly isLive: boolean;
};

const parity: { readonly liveThreads: ReadonlyArray<ParityCase> } = JSON.parse(
  readFileSync(
    new URL('../../../../../src-tauri/src/attention/parity.json', import.meta.url),
    'utf8',
  ),
);

type MountParams = {
  readonly index: number;
  readonly projectId: ProjectId;
  readonly isAttached: boolean;
};

const viewOf = ({ index, projectId, isAttached }: MountParams): SessionMountView => ({
  id: brandId<MountId>({ value: `mount-${index}` }),
  sessionId: SESSION,
  projectId,
  worktreePath: isAttached ? `/tmp/payments-api/${index}` : null,
  lastWorktreePath: `/tmp/payments-api/${index}`,
  branch: `harborline/${index}`,
  baseBranch: 'main',
  parallelIndex: 0,
  mountName: 'payments-api',
  repoSlug: null,
  repoRoot: '/tmp/payments-api',
  isAttached,
  diskState: isAttached ? 'present' : 'removed',
  revision: 1,
  createdAt: DATE,
  updatedAt: DATE,
});

type LinkParams = {
  readonly index: number;
  readonly state: MountPullRequestLink['state'];
  readonly prNumber: number;
};

const linkOf = ({ index, state, prNumber }: LinkParams): MountPullRequestLink => ({
  id: `link-${index}`,
  mountId: brandId<MountId>({ value: `mount-${index}` }),
  provider: 'github',
  host: 'github.com',
  repoSlug: 'harborline/payments-api',
  prNumber,
  headBranch: `harborline/${index}`,
  baseBranch: 'main',
  url: `https://example.test/pull/${prNumber}`,
  state,
  snapshot: null,
  mergedAt: null,
  lastObservedAt: DATE,
  createdAt: DATE,
  updatedAt: DATE,
});

type StateParams = {
  readonly views: ReadonlyArray<SessionMountView>;
  readonly links: ReadonlyArray<MountPullRequestLink>;
};

const stateOf = ({ views, links }: StateParams): LiveThreadsState => ({
  sessionMounts: { [SESSION]: views },
  sessionProjectMounts: {},
  mountGithub: {},
  mountRequests: {},
  mountPrLinks: Object.fromEntries(links.map((link) => [link.mountId, link])),
});

const threadOf = ({
  prNumber,
  projectId = null,
  originKind = 'review_comment',
}: Partial<LiveThread>): LiveThread => ({
  prNumber: prNumber ?? null,
  projectId,
  originKind,
});

describe('liveThreadsOf', () => {
  it.each(parity.liveThreads)('$name', ({ mounts, thread, isLive }) => {
    const state = stateOf({
      views: mounts.map((mount, index) =>
        viewOf({ index, projectId: PAYMENTS, isAttached: mount.isAttached }),
      ),
      links: mounts.flatMap((mount, index) =>
        mount.request === null ? [] : [linkOf({ index, ...mount.request })],
      ),
    });

    const live = liveThreadsOf({
      state,
      sessionId: SESSION,
      threads: [{ ...thread, projectId: null }],
    });

    expect(live).toHaveLength(isLive ? 1 : 0);
  });

  it('keeps a thread of the project whose attached branch holds the open request', () => {
    const state = stateOf({
      views: [
        viewOf({ index: 0, projectId: PAYMENTS, isAttached: true }),
        viewOf({ index: 1, projectId: LEDGER, isAttached: true }),
      ],
      links: [
        linkOf({ index: 0, state: 'merged', prNumber: 7 }),
        linkOf({ index: 1, state: 'open', prNumber: 7 }),
      ],
    });
    const threads = [
      threadOf({ prNumber: 7, projectId: PAYMENTS }),
      threadOf({ prNumber: 7, projectId: LEDGER }),
    ];

    const live = liveThreadsOf({ state, sessionId: SESSION, threads });

    expect(live).toEqual([threads[1]]);
  });

  it('brings a thread back when its closed request reopens', () => {
    const views = [viewOf({ index: 0, projectId: PAYMENTS, isAttached: true })];
    const threads = [threadOf({ prNumber: 7, projectId: PAYMENTS })];

    const closed = stateOf({ views, links: [linkOf({ index: 0, state: 'closed', prNumber: 7 })] });
    const reopened = stateOf({ views, links: [linkOf({ index: 0, state: 'open', prNumber: 7 })] });

    expect(liveThreadsOf({ state: closed, sessionId: SESSION, threads })).toEqual([]);
    expect(liveThreadsOf({ state: reopened, sessionId: SESSION, threads })).toEqual(threads);
  });
});
