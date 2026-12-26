// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  brandId,
  type IsoDateTime,
  type ProjectId,
  type PullRequestState,
  type SessionExternalTask,
  type SessionId,
} from '@goodboy/types';
import { buildWorkItems } from './workItems';

const SESSION_ID = 'session-1' as SessionId;
const DATE = '2026-07-22T10:00:00.000Z' as IsoDateTime;
const LEDGER = brandId<ProjectId>({ value: 'project-ledger-core' });
const NOTIFY = brandId<ProjectId>({ value: 'project-notify-relay' });

type TaskParams = {
  readonly overrides?: Partial<SessionExternalTask>;
};

const makeTask = ({ overrides = {} }: TaskParams): SessionExternalTask => ({
  sessionId: SESSION_ID,
  provider: 'linear',
  externalId: 'GB-1',
  identifier: 'GB-1',
  url: 'https://linear.app/goodboy/issue/GB-1',
  title: 'Ship the work item',
  createdAt: DATE,
  ...overrides,
});

type PrParams = {
  readonly overrides?: Partial<PullRequestState>;
};

const makePr = ({ overrides = {} }: PrParams): PullRequestState => ({
  number: 42,
  title: 'Ship the work item',
  url: 'https://github.com/acme/goodboy/pull/42',
  state: 'open',
  mergeable: true,
  checks: 'success',
  baseBranch: 'main',
  headBranch: 'ak/current',
  isDraft: false,
  reviewDecision: null,
  body: '',
  updatedAt: DATE,
  ...overrides,
});

describe('buildWorkItems', () => {
  it('projects an issue on the current branch with the pull requests of that branch', () => {
    const task = makeTask({ overrides: { branch: 'ak/current' } });

    const { current, history } = buildWorkItems({
      tasks: [task],
      currentProjectId: null,
      currentBranch: 'ak/current',
      branchPrs: [makePr({})],
    });

    expect(history).toEqual([]);
    expect(current).toHaveLength(1);
    expect(current[0]?.branch).toBe('ak/current');
    expect(current[0]?.prs.map((pr) => pr.number)).toEqual([42]);
    expect(current[0]?.isCompleted).toBe(false);
  });

  it('moves an issue stamped on another branch to the history with no pull requests', () => {
    const outgoing = makeTask({ overrides: { branch: 'ak/outgoing' } });

    const { current, history } = buildWorkItems({
      tasks: [outgoing],
      currentProjectId: null,
      currentBranch: 'ak/current',
      branchPrs: [makePr({})],
    });

    expect(current).toEqual([]);
    expect(history).toHaveLength(1);
    expect(history[0]?.isOnCurrentBranch).toBe(false);
    expect(history[0]?.prs).toEqual([]);
  });

  it('reads a merged work item as completed instead of current work', () => {
    const task = makeTask({ overrides: { branch: 'ak/current' } });

    const { current, history } = buildWorkItems({
      tasks: [task],
      currentProjectId: null,
      currentBranch: 'ak/current',
      branchPrs: [makePr({ overrides: { state: 'merged' } })],
    });

    expect(current).toEqual([]);
    expect(history[0]?.isCompleted).toBe(true);
  });

  it('keeps an issue stamped on another branch of the session among the current work', () => {
    const onOtherMount = makeTask({ overrides: { branch: 'ak/second-mount' } });

    const { current, history } = buildWorkItems({
      tasks: [onOtherMount],
      currentProjectId: null,
      currentBranch: 'ak/current',
      branchPrs: [makePr({})],
      mountBranches: [
        { branch: 'ak/current', projectId: LEDGER, state: 'open' },
        { branch: 'ak/second-mount', projectId: LEDGER, state: 'open' },
      ],
    });

    expect(history).toEqual([]);
    expect(current[0]?.isOnCurrentBranch).toBe(true);
    expect(current[0]?.prs).toEqual([]);
  });

  it('moves an issue to the history once the pull request of its own mount merged', () => {
    const onOtherMount = makeTask({ overrides: { branch: 'ak/second-mount' } });

    const { current, history } = buildWorkItems({
      tasks: [onOtherMount],
      currentProjectId: null,
      currentBranch: 'ak/current',
      branchPrs: [makePr({})],
      mountBranches: [
        { branch: 'ak/current', projectId: LEDGER, state: 'open' },
        { branch: 'ak/second-mount', projectId: LEDGER, state: 'merged' },
      ],
    });

    expect(current).toEqual([]);
    expect(history[0]?.isCompleted).toBe(true);
  });

  it('matches a stamped link to the branch of its own project, not its namesake', () => {
    const onLedger = makeTask({ overrides: { branch: 'hl/retry', projectId: LEDGER } });

    const { current, history } = buildWorkItems({
      tasks: [onLedger],
      currentProjectId: null,
      currentBranch: 'ak/current',
      branchPrs: [],
      mountBranches: [{ branch: 'hl/retry', projectId: NOTIFY, state: 'merged' }],
    });

    expect(current).toEqual([]);
    expect(history[0]?.isOnCurrentBranch).toBe(false);
    expect(history[0]?.isCompleted).toBe(false);
  });

  it('keeps an unstamped link on the current branch instead of hiding it', () => {
    const { current, history } = buildWorkItems({
      tasks: [makeTask({})],
      currentProjectId: null,
      currentBranch: 'ak/current',
      branchPrs: [],
    });

    expect(history).toEqual([]);
    expect(current[0]?.branch).toBeNull();
  });

  it('gives no pull request of this project to a task on the same branch name of another', () => {
    const { current } = buildWorkItems({
      tasks: [makeTask({ overrides: { branch: 'ak/current', projectId: NOTIFY } })],
      currentProjectId: LEDGER,
      currentBranch: 'ak/current',
      branchPrs: [makePr({ overrides: { state: 'merged' } })],
      mountBranches: [
        { branch: 'ak/current', projectId: LEDGER, state: 'merged' },
        { branch: 'ak/current', projectId: NOTIFY, state: 'open' },
      ],
    });

    expect(current[0]?.prs).toEqual([]);
    expect(current[0]?.isCompleted).toBe(false);
  });
});
