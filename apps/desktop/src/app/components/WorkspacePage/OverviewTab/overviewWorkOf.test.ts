// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  brandId,
  type MountId,
  type ProjectId,
  type PullRequestState,
  type SessionProjectMount,
  type SessionStageInfo,
} from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import { overviewWorkOf } from './overviewWorkOf';

const LEDGER = brandId<ProjectId>({ value: 'project-ledger' });
const PAYMENTS = brandId<ProjectId>({ value: 'project-payments' });

const prOf = (overrides: Partial<PullRequestState>): PullRequestState => ({
  number: 1,
  title: 'Speed up the payout export',
  url: 'https://example.com/harborline/pull/1',
  state: 'open',
  mergeable: true,
  checks: 'success',
  baseBranch: 'main',
  headBranch: 'hb/payout-export',
  isDraft: false,
  reviewDecision: null,
  body: '',
  updatedAt: '2026-12-19T10:00:00.000Z',
  ...overrides,
});

const infoOf = ({ stage }: { readonly stage: SessionStageInfo['stage'] }): SessionStageInfo => ({
  stage,
  reason: '',
  addsFact: false,
  attention: null,
  prState: null,
});

const mountOf = ({
  projectId,
  name,
}: {
  readonly projectId: ProjectId;
  readonly name: string;
}): SessionProjectMount => ({
  mountId: brandId<MountId>({ value: `mount-${name}` }),
  sessionId: aSession().id,
  projectId,
  mountName: name,
  worktreePath: `/mock/${name}`,
  lastWorktreePath: null,
  repoRoot: `/mock/${name}`,
  branch: 'hb/x',
  baseBranch: 'main',
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 1,
});

describe('overviewWorkOf', () => {
  it('lists an open pull request with its repo and state word', () => {
    const session = aSession({ goal: 'Speed up the payout export' });
    const work = overviewWorkOf({
      sessions: [session],
      infos: { [session.id]: infoOf({ stage: 'review' }) },
      requests: [prOf({ title: 'Speed up the payout export', checks: 'pending' })],
      mounts: [[mountOf({ projectId: PAYMENTS, name: 'payments-api' })]],
    });
    expect(work.pullRequests).toHaveLength(1);
    expect(work.pullRequests[0]).toMatchObject({
      title: 'Speed up the payout export',
      repo: 'payments-api',
      word: 'Checks running',
    });
    expect(work.byProject[PAYMENTS]).toEqual({ sessions: 1, pullRequests: 1 });
  });

  it('counts open work for a project without a pull request', () => {
    const session = aSession();
    const work = overviewWorkOf({
      sessions: [session],
      infos: { [session.id]: infoOf({ stage: 'building' }) },
      requests: [null],
      mounts: [[mountOf({ projectId: LEDGER, name: 'ledger-core' })]],
    });
    expect(work.pullRequests).toEqual([]);
    expect(work.byProject[LEDGER]).toEqual({ sessions: 1, pullRequests: 0 });
  });

  it('skips done sessions and merged or closed pull requests', () => {
    const done = aSession();
    const merged = aSession();
    const work = overviewWorkOf({
      sessions: [done, merged],
      infos: {
        [done.id]: infoOf({ stage: 'done' }),
        [merged.id]: infoOf({ stage: 'review' }),
      },
      requests: [prOf({}), prOf({ state: 'merged' })],
      mounts: [
        [mountOf({ projectId: LEDGER, name: 'ledger-core' })],
        [mountOf({ projectId: LEDGER, name: 'ledger-core' })],
      ],
    });
    expect(work.pullRequests).toEqual([]);
    expect(work.byProject[LEDGER]).toEqual({ sessions: 1, pullRequests: 0 });
  });

  it('puts the most recently updated pull request first', () => {
    const older = aSession();
    const newer = aSession();
    const work = overviewWorkOf({
      sessions: [older, newer],
      infos: {
        [older.id]: infoOf({ stage: 'review' }),
        [newer.id]: infoOf({ stage: 'review' }),
      },
      requests: [
        prOf({ title: 'Older', updatedAt: '2026-12-10T10:00:00.000Z' }),
        prOf({ title: 'Newer', updatedAt: '2026-12-18T10:00:00.000Z' }),
      ],
      mounts: [[], []],
    });
    expect(work.pullRequests.map((request) => request.title)).toEqual(['Newer', 'Older']);
  });
});
