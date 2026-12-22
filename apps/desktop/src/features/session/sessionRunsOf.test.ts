// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type Agent,
  type AgentId,
  type IsoDateTime,
  type OpenQuestion,
  type SessionMountView,
  type ProviderRunId,
  type RunRoute,
  type TurnState,
} from '@goodboy/types';
import { aProject, anAgent } from '@goodboy/types/testing';
import type { AutoTreeView } from '../../store/slices/auto-view/state';
import { aDelegation, aView, FIXTURE_NOW, FIXTURE_ROOT } from '../auto/testing/autoViewFixtures';
import { branchGroupsOf } from './branchGroupsOf';
import { liveGroupsOf } from './central/now/liveGroupsOf';
import {
  aNowAgent,
  NOW_MOUNT_API,
  NOW_MOUNT_LEDGER,
  NOW_SESSION,
  NOW_STARTED_AT,
  nowModelOf,
} from './central/now/testing/nowModelOf';
import { pageSlotOf } from './pageSlot';
import { sessionRunCountsOf } from './sessionRunCountsOf';
import { sessionRunsOf } from './sessionRunsOf';
import { aMountView } from './testing/aMountView';
import type { TouchedMountIds } from './touchedMountIdsOf';

const PAYMENTS_PROJECT = aProject({ name: 'payments-api' });

const LEDGER_PROJECT = aProject({ name: 'ledger-core' });

const words = vi.hoisted(() => ({ isRenamed: false }));

vi.mock('../auto/autoTreeWordOf', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../auto/autoTreeWordOf')>();
  return {
    ...actual,
    autoTreeWordOf: (params: Parameters<typeof actual.autoTreeWordOf>[0]) => {
      const tree = actual.autoTreeWordOf(params);
      return words.isRenamed ? { ...tree, word: `Renamed ${tree.word}` } : tree;
    },
  };
});

afterEach(() => {
  words.isRenamed = false;
});

type WorldParams = {
  readonly agents?: ReadonlyArray<Agent>;
  readonly autoViews?: ReadonlyArray<AutoTreeView>;
  readonly questions?: ReadonlyArray<OpenQuestion>;
  readonly turns?: ReadonlyMap<string, TurnState>;
  readonly mounts?: ReadonlyArray<SessionMountView>;
  readonly touchedMountIds?: TouchedMountIds;
};

const BLOCKED: TurnState = {
  kind: 'blocked',
  runId: brandId<ProviderRunId>({ value: 'run-harborline' }),
  blockedAt: NOW_STARTED_AT,
};

const runsOf = ({
  agents = [],
  autoViews = [],
  questions = [],
  turns = new Map(),
  mounts = [],
  touchedMountIds,
}: WorldParams) =>
  sessionRunsOf({
    agents,
    kindOverride: {},
    autoViews,
    questions,
    rootTurns: {},
    turnByAgentId: turns,
    mounts,
    projects: [PAYMENTS_PROJECT, LEDGER_PROJECT],
    ...(touchedMountIds !== undefined && { touchedMountIds }),
  });

type StatusParams = {
  readonly status: Agent['status'];
};

const autoRoot = ({ status }: StatusParams): Agent =>
  anAgent({
    id: FIXTURE_ROOT,
    sessionId: NOW_SESSION,
    kind: 'auto',
    name: 'Fix the team page header on mobile',
    status,
    startedAt: NOW_STARTED_AT,
  });

type ThreadParams = {
  readonly threadIds: ReadonlyArray<string>;
};

const autoChild = (): Agent =>
  anAgent({
    id: brandId<AgentId>({ value: 'agent-fixer' }),
    sessionId: NOW_SESSION,
    parentAgentId: FIXTURE_ROOT,
    name: 'Fixer',
    status: 'running',
  });

const handScout = ({ status }: StatusParams): Agent =>
  aNowAgent({
    key: 'scout',
    name: 'Which member pages still use the old wrapper?',
    status,
    kind: 'scout',
  });

describe('sessionRunsOf', () => {
  it('names the preset a Lead follows from the saved route of its run', () => {
    const route = {
      shape: 'lead',
      row: 1,
      presetName: 'Fix flaky tests',
      closeness: 'adapt',
      choice: 'Lead',
      why: 'you picked it',
    } satisfies RunRoute;
    const routed = sessionRunsOf({
      agents: [autoRoot({ status: 'running' })],
      kindOverride: {},
      autoViews: [aView({ phase: 'waiting' })],
      questions: [],
      rootTurns: {},
      turnByAgentId: new Map(),
      mounts: [],
      projects: [],
      routes: { [FIXTURE_ROOT]: route, 'agent-elsewhere': { ...route, presetName: 'Other' } },
    });
    const plain = runsOf({
      agents: [autoRoot({ status: 'running' })],
      autoViews: [aView({ phase: 'waiting' })],
    });

    expect(routed.map((run) => run.origin)).toEqual(['Lead · plan Fix flaky tests']);
    expect(plain.map((run) => run.origin)).toEqual(['Lead']);
  });

  it('says a run started from comments comes from them, with the place when there is one', () => {
    const fromComments = ({ threadIds }: ThreadParams) =>
      sessionRunsOf({
        agents: [
          {
            ...autoRoot({ status: 'running' }),
            sourceKind: 'comment_run',
            sourceThreadIds: threadIds,
          },
        ],
        kindOverride: {},
        autoViews: [aView({ phase: 'waiting' })],
        questions: [],
        rootTurns: {},
        turnByAgentId: new Map(),
        mounts: [],
        projects: [],
        commentPlaces: { 'note:ledger-header': 'LedgerPage.tsx:24' },
      }).map((run) => run.origin);

    expect(fromComments({ threadIds: ['note:ledger-header'] })).toEqual([
      'From comment LedgerPage.tsx:24',
    ]);
    expect(fromComments({ threadIds: ['PRRT_harborline_import_order'] })).toEqual(['From comment']);
    expect(
      fromComments({ threadIds: ['note:ledger-header', 'PRRT_harborline_import_order'] }),
    ).toEqual(['From 2 comments']);
  });

  it('marks a hand agent with an open question as needing you', () => {
    const scout = handScout({ status: 'completed' });
    const question = {
      id: brandId({ value: 'question-1' }),
      sessionId: NOW_SESSION,
      createdByAgentId: scout.id,
      text: 'Which width matters most?',
      suggestedAnswers: [],
      isBlocking: true,
      userAnswer: null,
      status: 'open',
      createdAt: NOW_STARTED_AT,
    } satisfies OpenQuestion;
    const [row] = runsOf({ agents: [scout], questions: [question] });

    expect(row).toMatchObject({ dot: 'needsYou', stateWord: 'Needs you', isWaiting: true });
  });
});

describe('a permission-blocked agent', () => {
  const scout = () => handScout({ status: 'running' });
  const turns = new Map([['agent-scout', BLOCKED]]);

  it('reads the same word on the Runs grid, the page count and the Running card', () => {
    const runs = runsOf({ agents: [scout()], turns });
    const counts = sessionRunCountsOf({ runs });
    const model = nowModelOf({ agents: [scout()], turnByAgentId: turns });
    const [group] = liveGroupsOf({ model, agents: [scout()], now: FIXTURE_NOW });

    expect(runs[0]).toMatchObject({
      dot: 'needsYou',
      stateWord: 'Needs permission',
      isWaiting: true,
    });
    expect(counts).toMatchObject({ runningRuns: 0, waitingRuns: 1 });
    expect(
      pageSlotOf({
        page: 'runs',
        facts: {
          changedFiles: 0,
          runs: counts.runs,
          runningRuns: counts.runningRuns,
          waitingRuns: counts.waitingRuns,
          artifacts: 0,
        },
      }).tone,
    ).toBe('warning');
    expect(group?.state).toBe('waiting');
  });

  it('is running again once the turn is no longer blocked', () => {
    const [row] = runsOf({ agents: [scout()] });

    expect(row).toMatchObject({ dot: 'running', stateWord: 'Running', isWaiting: false });
  });
});

describe('the Runs grid order and the states it files', () => {
  it('puts what needs you first, then running, then the rest, newest first inside each', () => {
    const early = aNowAgent({ key: 'early', name: 'Early runner', status: 'running' });
    const late = {
      ...aNowAgent({ key: 'late', name: 'Late runner', status: 'running' }),
      startedAt: brandId<IsoDateTime>({ value: '2026-10-13T11:58:00.000Z' }),
    };
    const asker = aNowAgent({ key: 'asker', name: 'Asker', status: 'running' });
    const failed = aNowAgent({ key: 'failed', name: 'Failed agent', status: 'failed' });
    const idle = aNowAgent({ key: 'idle', name: 'Idle agent', status: 'pending' });
    const turns = new Map([['agent-asker', BLOCKED]]);

    const titles = runsOf({ agents: [early, late, asker, failed, idle], turns }).map(
      (run) => run.title,
    );

    expect(titles).toEqual(['Asker', 'Failed agent', 'Late runner', 'Early runner', 'Idle agent']);
  });

  it('lifts a finished agent with an unread reply above the ones already read', () => {
    const read = {
      ...aNowAgent({ key: 'read', name: 'Read reviewer', status: 'completed' }),
      lastFinishedAt: brandId<IsoDateTime>({ value: '2026-10-13T12:00:00.000Z' }),
      lastViewedAt: brandId<IsoDateTime>({ value: '2026-10-13T12:05:00.000Z' }),
    };
    const unread = {
      ...aNowAgent({ key: 'unread', name: 'Unread reviewer', status: 'completed' }),
      startedAt: brandId<IsoDateTime>({ value: '2026-10-13T11:40:00.000Z' }),
      lastFinishedAt: brandId<IsoDateTime>({ value: '2026-10-13T12:10:00.000Z' }),
    };

    const runs = runsOf({ agents: [read, unread] });

    expect(runs.map((run) => [run.title, run.isUnread])).toEqual([
      ['Unread reviewer', true],
      ['Read reviewer', false],
    ]);
  });

  it('keeps an agent a restart stopped as Stopped, with Continue as its verb', () => {
    const stopped = aNowAgent({
      key: 'stopped',
      name: 'Stopped by restart',
      status: 'stopped',
      stoppedBy: 'app',
    });

    const [row] = runsOf({ agents: [stopped] });

    expect(row).toMatchObject({
      dot: 'stopped',
      stateWord: 'Stopped',
      isFinished: false,
      isInProgress: false,
      isRestartStopped: true,
      verb: { kind: 'continue', agentId: stopped.id },
    });
  });

  it('files a stopped agent the person closed under Finished', () => {
    const closed = {
      ...aNowAgent({ key: 'closed', name: 'Closed agent', status: 'stopped' }),
      doneAt: NOW_STARTED_AT,
    };

    const [row] = runsOf({ agents: [closed] });

    expect(row).toMatchObject({ dot: 'stopped', stateWord: 'Stopped', isFinished: true });
  });

  it('reads a blocked agent as a warning, not a failure', () => {
    const [row] = runsOf({
      agents: [aNowAgent({ key: 'blocked', name: 'Blocked agent', status: 'blocked' })],
    });

    expect(row).toMatchObject({ dot: 'needsYou', stateWord: 'Needs you', isWaiting: true });
  });
});

describe('the verb on a stopped or ready run', () => {
  it('continues a stopped Auto through its root, and gives a closed one nothing', () => {
    const view = aView({ phase: 'stopped' });

    expect(
      runsOf({ agents: [autoRoot({ status: 'stopped' })], autoViews: [view] }).find(
        (run) => run.kind === 'auto',
      ),
    ).toMatchObject({ stateWord: 'Stopped', verb: { kind: 'continue', agentId: FIXTURE_ROOT } });
    expect(
      runsOf({
        agents: [{ ...autoRoot({ status: 'stopped' }), doneAt: NOW_STARTED_AT }],
        autoViews: [view],
      }).find((run) => run.kind === 'auto')?.verb,
    ).toBeNull();
  });
});

describe('the verb on a stopped run that is over', () => {
  const endedRunsOf = ({ agents, autoViews }: Pick<WorldParams, 'agents' | 'autoViews'>) =>
    sessionRunsOf({
      agents: agents ?? [],
      kindOverride: {},
      autoViews: autoViews ?? [],
      questions: [],
      rootTurns: {},
      turnByAgentId: new Map(),
      mounts: [],
      projects: [PAYMENTS_PROJECT, LEDGER_PROJECT],
      endedAgentIds: new Set((agents ?? []).map((agent) => agent.id)),
    });

  it('keeps Continue on a stopped Lead that was settled or replaced', () => {
    const [row] = endedRunsOf({
      agents: [autoRoot({ status: 'stopped' })],
      autoViews: [aView({ phase: 'stopped' })],
    });

    expect(row).toMatchObject({
      run: 'over',
      stateWord: 'Done',
      verb: { kind: 'continue', agentId: FIXTURE_ROOT },
    });
  });

  it('keeps Continue on a stopped agent that was settled or replaced', () => {
    const stopped = aNowAgent({ key: 'stopped', name: 'Stopped agent', status: 'stopped' });
    const [row] = endedRunsOf({ agents: [stopped] });

    expect(row).toMatchObject({
      run: 'over',
      stateWord: 'Done',
      verb: { kind: 'continue', agentId: stopped.id },
    });
  });

  it('gives a failed agent that was replaced no Continue', () => {
    const [row] = endedRunsOf({
      agents: [aNowAgent({ key: 'failed', name: 'Failed agent', status: 'failed' })],
    });

    expect(row?.verb).toBeNull();
  });
});

describe('sessionRunsOf auto dot', () => {
  const dotsOf = () =>
    (['blocked', 'deciding', 'finished', 'stopped', 'done'] as const).map(
      (phase) =>
        runsOf({ agents: [autoRoot({ status: 'running' })], autoViews: [aView({ phase })] }).find(
          (run) => run.kind === 'auto',
        )?.dot,
    );

  it('keeps every dot when the Auto words are renamed', () => {
    const before = dotsOf();

    words.isRenamed = true;

    expect(before).toEqual(['failed', 'running', 'done', 'stopped', 'done']);
    expect(dotsOf()).toEqual(before);
  });
});

type ChildOnParams = {
  readonly mountId: string;
  readonly key?: string;
  readonly generation?: number;
};

describe('the branches a run works on', () => {
  const API = aMountView({
    key: 'payments-api',
    sessionId: NOW_SESSION,
    projectId: PAYMENTS_PROJECT.id,
    projectName: 'payments-api',
    branch: 'fix/duplicate-credit',
  });
  const LEDGER = aMountView({
    key: 'ledger-core',
    sessionId: NOW_SESSION,
    projectId: LEDGER_PROJECT.id,
    projectName: 'ledger-core',
    branch: 'rec/2-backfill',
  });

  it('keeps the branch of a removed worktree apart as a gone branch', () => {
    const agents = [{ ...autoRoot({ status: 'completed' }), mountId: NOW_MOUNT_LEDGER }];
    const runs = runsOf({ agents, mounts: [API, { ...LEDGER, isAttached: false }] });
    const auto = runs.find((run) => run.kind === 'auto');

    expect(auto?.branches).toEqual([]);
    expect(auto?.goneBranches.map((branch) => branch.branch)).toEqual(['rec/2-backfill']);
  });

  it('keeps the old runs on the old branch after the mount moves to another branch', () => {
    const scout = {
      ...handScout({ status: 'completed' }),
      mountId: API.id,
      branch: 'fix/duplicate-credit',
      projectId: API.projectId,
    };
    const switched = { ...API, branch: 'fix/credit-v2' };
    const runs = runsOf({ agents: [scout], mounts: [switched] });

    expect(runs[0]?.branches).toEqual([]);
    expect(runs[0]?.goneBranches.map((branch) => branch.branch)).toEqual(['fix/duplicate-credit']);
  });

  const childOn = ({ mountId, key = 'fixer', generation = 1 }: ChildOnParams) => ({
    ...aDelegation({ key, role: 'implementer', state: 'running' }),
    generation,
    target: { mountId },
  });

  const secondChild = (): Agent =>
    anAgent({
      id: brandId<AgentId>({ value: 'agent-checker' }),
      sessionId: NOW_SESSION,
      parentAgentId: FIXTURE_ROOT,
      name: 'Checker',
      status: 'running',
    });

  const autoOf = (runs: ReturnType<typeof runsOf>) => runs.find((run) => run.kind === 'auto');

  it('shows the branch of a child and no guessed one when the Lead had no folder', () => {
    const view = aView({ phase: 'waiting', delegations: [childOn({ mountId: LEDGER.id })] });
    const runs = runsOf({
      agents: [autoRoot({ status: 'running' }), autoChild()],
      autoViews: [view],
      mounts: [API, LEDGER],
    });

    expect(autoOf(runs)?.branches.map((branch) => branch.branch)).toEqual(['rec/2-backfill']);
  });

  it('shows the branch of a project attached after the Lead started', () => {
    const view = aView({ phase: 'waiting', delegations: [childOn({ mountId: LEDGER.id })] });
    const lateView = { ...view, tree: { ...view.tree, primaryMountId: null } };
    const runs = runsOf({
      agents: [autoRoot({ status: 'running' }), autoChild()],
      autoViews: [lateView],
      mounts: [LEDGER],
    });

    expect(autoOf(runs)?.branches.map((branch) => branch.branch)).toEqual(['rec/2-backfill']);
  });

  it('shows both branches when the Lead recorded one and a child worked on another', () => {
    const lead = {
      ...autoRoot({ status: 'running' }),
      mountId: API.id,
      branch: 'fix/duplicate-credit',
      projectId: API.projectId,
    };
    const view = aView({ phase: 'waiting', delegations: [childOn({ mountId: LEDGER.id })] });
    const runs = runsOf({ agents: [lead, autoChild()], autoViews: [view], mounts: [API, LEDGER] });

    expect(autoOf(runs)?.branches.map((branch) => branch.branch)).toEqual([
      'fix/duplicate-credit',
      'rec/2-backfill',
    ]);
  });

  it('shows two branches in the order the agents first used them', () => {
    const view = aView({
      phase: 'waiting',
      delegations: [childOn({ mountId: LEDGER.id }), childOn({ mountId: API.id, key: 'checker' })],
    });
    const runs = runsOf({
      agents: [autoRoot({ status: 'running' }), autoChild(), secondChild()],
      autoViews: [view],
      mounts: [API, LEDGER],
    });

    expect(autoOf(runs)?.branches.map((branch) => branch.branch)).toEqual([
      'rec/2-backfill',
      'fix/duplicate-credit',
    ]);
  });

  it('keeps a removed branch on the run next to the one still attached', () => {
    const lead = {
      ...autoRoot({ status: 'running' }),
      mountId: API.id,
      branch: 'fix/duplicate-credit',
      projectId: API.projectId,
    };
    const view = aView({ phase: 'waiting', delegations: [childOn({ mountId: LEDGER.id })] });
    const runs = runsOf({
      agents: [lead, autoChild()],
      autoViews: [view],
      mounts: [API, { ...LEDGER, isAttached: false }],
    });

    expect(autoOf(runs)?.branches.map((branch) => branch.branch)).toEqual(['fix/duplicate-credit']);
    expect(autoOf(runs)?.goneBranches.map((branch) => branch.branch)).toEqual(['rec/2-backfill']);
  });

  it('keeps the branch of an earlier generation on the run', () => {
    const view = aView({
      phase: 'waiting',
      delegations: [
        childOn({ mountId: API.id }),
        childOn({ mountId: LEDGER.id, key: 'checker', generation: 2 }),
      ],
    });
    const runs = runsOf({
      agents: [autoRoot({ status: 'running' }), autoChild(), secondChild()],
      autoViews: [view],
      mounts: [API, LEDGER],
    });

    expect(autoOf(runs)?.branches.map((branch) => branch.branch)).toEqual([
      'fix/duplicate-credit',
      'rec/2-backfill',
    ]);
  });

  it('keeps each run on its own branch when two mounts share a session', () => {
    const scout = { ...handScout({ status: 'completed' }), mountId: NOW_MOUNT_LEDGER };
    const lead = { ...autoRoot({ status: 'running' }), mountId: NOW_MOUNT_API };
    const runs = runsOf({ agents: [lead, scout], mounts: [API, LEDGER] });
    const branchesOf = (kind: string) =>
      runs.find((run) => run.kind === kind)?.branches.map((branch) => branch.branch);

    expect(branchesOf('auto')).toEqual(['fix/duplicate-credit']);
    expect(branchesOf('agent')).toEqual(['rec/2-backfill']);
  });

  it('leaves an older row without a mount unfiled when two mounts share a session', () => {
    const runs = runsOf({ agents: [handScout({ status: 'completed' })], mounts: [API, LEDGER] });

    expect(runs[0]?.branches).toEqual([]);
  });

  it('files a run with no recorded mount under the worktree its turns touched', () => {
    const scout = handScout({ status: 'completed' });
    const touchedMountIds: TouchedMountIds = new Map([[scout.id, [LEDGER.id]]]);
    const runs = runsOf({ agents: [scout], mounts: [API, LEDGER], touchedMountIds });
    const groups = branchGroupsOf({ runs, mounts: [] });

    expect(runs[0]?.branches.map((branch) => branch.branch)).toEqual(['rec/2-backfill']);
    expect(groups.find((group) => group.key === `mount:${LEDGER.id}`)?.runs).toHaveLength(1);
    expect(groups.find((group) => group.key === `mount:${API.id}`)).toBeUndefined();
  });

  it('files a run under every worktree its turns touched', () => {
    const scout = { ...handScout({ status: 'completed' }), mountId: NOW_MOUNT_API };
    const touchedMountIds: TouchedMountIds = new Map([[scout.id, [API.id, LEDGER.id]]]);
    const runs = runsOf({ agents: [scout], mounts: [API, LEDGER], touchedMountIds });

    expect(runs[0]?.branches.map((branch) => branch.branch)).toEqual([
      'fix/duplicate-credit',
      'rec/2-backfill',
    ]);
  });
});
