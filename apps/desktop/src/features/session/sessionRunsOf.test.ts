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
import type { AttachedRun } from '../workflows/activeWorkflowRuns';
import { NO_BRANCH_KEY, branchGroupsOf } from './branchGroupsOf';
import { liveGroupsOf } from './central/now/liveGroupsOf';
import {
  aNowAgent,
  aNowRun,
  aNowStepAgent,
  aNowWorkflow,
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
  readonly runs?: ReadonlyArray<AttachedRun>;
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
  runs = [],
  agents = [],
  autoViews = [],
  questions = [],
  turns = new Map(),
  mounts = [],
  touchedMountIds,
}: WorldParams) =>
  sessionRunsOf({
    attachedRuns: runs,
    agents,
    kindOverride: {},
    autoViews,
    orchestrating: {},
    questions,
    rootTurns: {},
    turnByAgentId: turns,
    revisingStarts: {},
    mounts,
    projects: [PAYMENTS_PROJECT, LEDGER_PROJECT],
    ...(touchedMountIds !== undefined && { touchedMountIds }),
  });

const presetRun = () =>
  aNowRun({
    key: 'preset',
    title: 'Center the profile page',
    workflow: aNowWorkflow({
      key: 'preset',
      name: 'Fix a layout',
      stepNames: ['Find', 'Center', 'Check'],
    }),
  });

const orchestratedRun = () =>
  aNowRun({
    key: 'plan',
    title: 'Center every member page',
    isDynamic: true,
    workflow: aNowWorkflow({
      key: 'plan',
      name: 'Orchestrated',
      stepNames: ['Find', 'Center'],
      origin: 'orchestrated',
    }),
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
  it('gives one row per request, never one per step or child', () => {
    const preset = presetRun();
    const plan = orchestratedRun();
    const agents = [
      aNowStepAgent({ attached: preset, stepIndex: 0, status: 'completed', name: 'Find' }),
      aNowStepAgent({ attached: preset, stepIndex: 1, status: 'running', name: 'Center' }),
      aNowStepAgent({ attached: plan, stepIndex: 0, status: 'running', name: 'Find' }),
      autoRoot({ status: 'running' }),
      autoChild(),
      handScout({ status: 'completed' }),
    ];
    const runs = runsOf({
      runs: [preset, plan],
      agents,
      autoViews: [aView({ phase: 'waiting' })],
    });

    expect(runs.map((run) => run.kind).sort()).toEqual(['agent', 'auto', 'orchestrated', 'preset']);
    expect(runs.find((run) => run.kind === 'preset')?.agentIds).toHaveLength(2);
    expect(runs.find((run) => run.kind === 'auto')?.agentIds).toEqual([
      FIXTURE_ROOT,
      'agent-fixer',
    ]);
  });

  it('reads old rows of the four kinds in place, with what they were', () => {
    const preset = presetRun();
    const plan = orchestratedRun();
    const runs = runsOf({
      runs: [preset, plan],
      agents: [autoRoot({ status: 'completed' }), handScout({ status: 'completed' })],
      autoViews: [aView({ phase: 'finished', rootAsk: 'Fix the team page header on mobile' })],
    });
    const byKind = new Map(runs.map((run) => [run.kind, run]));

    expect(byKind.get('preset')).toMatchObject({
      shape: 'plan',
      title: 'Center the profile page',
      origin: 'Workflow · Preset Fix a layout',
      open: { kind: 'run', runId: preset.run.id },
    });
    expect(byKind.get('preset')?.isOlderRun).toBe(false);
    expect(byKind.get('orchestrated')).toMatchObject({
      shape: 'plan',
      origin: 'Workflow · Orchestrated',
      isOlderRun: true,
      open: { kind: 'run', runId: plan.run.id },
    });
    expect(byKind.get('auto')).toMatchObject({
      shape: 'lead',
      origin: 'Lead',
      isOlderRun: false,
      stateWord: 'Done',
      open: { kind: 'auto', agentId: FIXTURE_ROOT },
    });
    expect(byKind.get('agent')).toMatchObject({
      shape: 'lead',
      origin: 'Agent · Scout',
      stateWord: 'Done',
      progress: '1 agent',
      open: { kind: 'agent', agentId: 'agent-scout' },
    });
  });

  it('names the preset a Lead follows from the saved route of its run', () => {
    const route = {
      shape: 'lead',
      row: 1,
      presetName: 'Fix flaky tests',
      closeness: 'adapt',
      role: null,
      choice: 'Lead',
      why: 'you picked it',
    } satisfies RunRoute;
    const routed = sessionRunsOf({
      attachedRuns: [],
      agents: [autoRoot({ status: 'running' })],
      kindOverride: {},
      autoViews: [aView({ phase: 'waiting' })],
      orchestrating: {},
      questions: [],
      rootTurns: {},
      turnByAgentId: new Map(),
      revisingStarts: {},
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
        attachedRuns: [],
        agents: [
          {
            ...autoRoot({ status: 'running' }),
            sourceKind: 'comment_run',
            sourceThreadIds: threadIds,
          },
        ],
        kindOverride: {},
        autoViews: [aView({ phase: 'waiting' })],
        orchestrating: {},
        questions: [],
        rootTurns: {},
        turnByAgentId: new Map(),
        revisingStarts: {},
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

  it('lists the newest request first', () => {
    const preset = presetRun();
    const later = aNowRun({
      key: 'later',
      title: 'Later',
      workflow: aNowWorkflow({ key: 'later', name: 'Fix a layout', stepNames: ['Find'] }),
      overrides: { createdAt: brandId<IsoDateTime>({ value: '2026-10-13T12:00:00.000Z' }) },
    });
    const runs = runsOf({ runs: [preset, later] });

    expect(runs.map((run) => run.title)).toEqual(['Later', 'Center the profile page']);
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

describe('the rail count, the Runs list and the Now card', () => {
  const preset = presetRun();
  const plan = orchestratedRun();
  type World = Required<Pick<WorldParams, 'runs' | 'agents'>> & WorldParams;
  const worlds: ReadonlyArray<readonly [string, World]> = [
    [
      'a running hand agent blocked on a permission and a running preset step',
      {
        runs: [preset],
        agents: [
          aNowStepAgent({ attached: preset, stepIndex: 0, status: 'running', name: 'Find' }),
          handScout({ status: 'running' }),
        ],
        turns: new Map([['agent-scout', BLOCKED]]),
      },
    ],
    [
      'a running preset run and a running hand agent',
      {
        runs: [preset],
        agents: [
          aNowStepAgent({ attached: preset, stepIndex: 0, status: 'running', name: 'Find' }),
          handScout({ status: 'running' }),
        ],
      },
    ],
    [
      'a running orchestrated run, a working Auto and a finished agent',
      {
        runs: [plan],
        agents: [
          aNowStepAgent({ attached: plan, stepIndex: 0, status: 'running', name: 'Find' }),
          autoRoot({ status: 'running' }),
          autoChild(),
          handScout({ status: 'completed' }),
        ],
        autoViews: [
          aView({
            phase: 'waiting',
            delegations: [aDelegation({ key: 'fixer', role: 'implementer', state: 'running' })],
          }),
        ],
      },
    ],
    [
      'a failed hand agent and a finished preset run',
      {
        runs: [preset],
        agents: [
          aNowStepAgent({ attached: preset, stepIndex: 0, status: 'completed', name: 'Find' }),
          aNowStepAgent({ attached: preset, stepIndex: 1, status: 'completed', name: 'Center' }),
          aNowStepAgent({ attached: preset, stepIndex: 2, status: 'completed', name: 'Check' }),
          handScout({ status: 'failed' }),
        ],
      },
    ],
  ];

  it.each(worlds)('agree on %s', (_name, world) => {
    const runs = runsOf(world);
    const counts = sessionRunCountsOf({ runs });
    const groups = liveGroupsOf({
      model: nowModelOf({
        agents: world.agents,
        runs: world.runs,
        autoTrees: world.autoViews ?? [],
        turnByAgentId: world.turns ?? new Map(),
      }),
      agents: world.agents,
      now: FIXTURE_NOW,
    });
    const listed = runs.filter((run) => !run.isArchived && run.isInProgress);
    const slot = pageSlotOf({
      page: 'runs',
      facts: {
        changedFiles: 0,
        runs: counts.runs,
        runningRuns: counts.runningRuns,
        waitingRuns: counts.waitingRuns,
        artifacts: 0,
      },
    });

    expect(counts.runningRuns + counts.waitingRuns).toBe(listed.length);
    expect(groups).toHaveLength(counts.runningRuns + counts.waitingRuns);
    expect(Number(slot.text ?? '0')).toBe(
      counts.waitingRuns > 0
        ? counts.waitingRuns
        : counts.runningRuns > 0
          ? counts.runningRuns
          : counts.runs,
    );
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
  const OPERATOR_STOP = { kind: 'operator', message: 'You stopped this run.' } as const;

  const rowOf = (world: WorldParams) => {
    const [row] = runsOf(world);
    return row;
  };

  it('continues the step an operator stop cut in a preset run', () => {
    const preset = aNowRun({
      key: 'preset',
      title: 'Center the profile page',
      workflow: aNowWorkflow({
        key: 'preset',
        name: 'Fix a layout',
        stepNames: ['Find', 'Center'],
      }),
      overrides: { orchestrationStop: OPERATOR_STOP },
    });
    const cut = aNowStepAgent({ attached: preset, stepIndex: 0, status: 'stopped', name: 'Find' });
    const next = aNowStepAgent({
      attached: preset,
      stepIndex: 1,
      status: 'pending',
      name: 'Center',
    });

    expect(rowOf({ runs: [preset], agents: [cut, next] })).toMatchObject({
      stateWord: 'Stopped',
      verb: { kind: 'continue', agentId: cut.id },
    });
  });

  it('continues the cut step of an orchestrated run, or the run when no step was cut', () => {
    const plan = aNowRun({
      key: 'plan',
      title: 'Center every member page',
      isDynamic: true,
      workflow: aNowWorkflow({
        key: 'plan',
        name: 'Orchestrated',
        stepNames: ['Find', 'Center'],
        origin: 'orchestrated',
      }),
      overrides: { orchestrationStop: OPERATOR_STOP },
    });
    const cut = aNowStepAgent({ attached: plan, stepIndex: 0, status: 'stopped', name: 'Find' });
    const done = aNowStepAgent({ attached: plan, stepIndex: 0, status: 'completed', name: 'Find' });

    expect(rowOf({ runs: [plan], agents: [cut] })?.verb).toEqual({
      kind: 'continue',
      agentId: cut.id,
    });
    expect(rowOf({ runs: [plan], agents: [done] })).toMatchObject({
      stateWord: 'Stopped',
      verb: { kind: 'continueRun', runId: plan.run.id },
    });
  });

  it('gives a run the person closed no verb', () => {
    const closed = aNowRun({
      key: 'closed',
      title: 'Center the profile page',
      workflow: aNowWorkflow({ key: 'closed', name: 'Fix a layout', stepNames: ['Find'] }),
      overrides: { orchestrationStop: { kind: 'closed', message: 'Closed.' } },
    });

    expect(rowOf({ runs: [closed] })).toMatchObject({ stateWord: 'Stopped', verb: null });
  });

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

  it('starts a queued manual run as a run, whether it is a preset or orchestrated', () => {
    const preset = aNowRun({
      key: 'preset',
      title: 'Center the profile page',
      workflow: aNowWorkflow({ key: 'preset', name: 'Fix a layout', stepNames: ['Find'] }),
      overrides: { triggerMode: 'manual' },
    });
    const plan = aNowRun({
      key: 'plan',
      title: 'Center every member page',
      isDynamic: true,
      workflow: aNowWorkflow({
        key: 'plan',
        name: 'Orchestrated',
        stepNames: ['Find'],
        origin: 'orchestrated',
      }),
      overrides: { triggerMode: 'manual' },
    });

    const rows = runsOf({ runs: [preset, plan] });

    expect(rows.map((row) => [row.kind, row.stateWord, row.verb])).toEqual(
      expect.arrayContaining([
        ['preset', 'Ready', { kind: 'startRun', runId: preset.run.id }],
        ['orchestrated', 'Ready', { kind: 'startRun', runId: plan.run.id }],
      ]),
    );
  });

  it('starts the next step of a started preset run, never the run', () => {
    const preset = aNowRun({
      key: 'preset',
      title: 'Center the profile page',
      workflow: aNowWorkflow({ key: 'preset', name: 'Fix a layout', stepNames: ['Find'] }),
      overrides: { triggerMode: 'manual' },
    });
    const pending = aNowStepAgent({
      attached: preset,
      stepIndex: 0,
      status: 'pending',
      name: 'Find',
    });

    expect(rowOf({ runs: [preset], agents: [pending] })?.verb).toEqual({
      kind: 'start',
      agentId: pending.id,
    });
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

    expect(before).toEqual(['failed', 'running', 'done', 'stopped', 'idle']);
    expect(dotsOf()).toEqual(before);
  });
});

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

  it('reads every kind of run through the same owner', () => {
    const plan = orchestratedRun();
    const agents = [
      aNowStepAgent({
        attached: plan,
        stepIndex: 0,
        status: 'completed',
        name: 'Find',
        mountId: NOW_MOUNT_API,
      }),
      aNowStepAgent({ attached: plan, stepIndex: 1, status: 'running', name: 'Center' }),
      { ...autoRoot({ status: 'running' }), mountId: NOW_MOUNT_LEDGER },
      handScout({ status: 'completed' }),
    ];
    const runs = runsOf({
      runs: [plan],
      agents,
      autoViews: [aView({ phase: 'waiting' })],
      mounts: [API, LEDGER],
    });
    const branchesOf = (kind: string) =>
      runs.find((run) => run.kind === kind)?.branches.map((branch) => branch.branch);

    expect(branchesOf('orchestrated')).toEqual(['fix/duplicate-credit']);
    expect(branchesOf('auto')).toEqual(['rec/2-backfill']);
    expect(branchesOf('agent')).toEqual([]);
  });

  it('keeps the branch of a removed worktree apart as a gone branch', () => {
    const agents = [{ ...autoRoot({ status: 'completed' }), mountId: NOW_MOUNT_LEDGER }];
    const runs = runsOf({ agents, mounts: [API, { ...LEDGER, isAttached: false }] });
    const auto = runs.find((run) => run.kind === 'auto');

    expect(auto?.branches).toEqual([]);
    expect(auto?.goneBranches.map((branch) => branch.branch)).toEqual(['rec/2-backfill']);
  });

  it('files runs that recorded no branch under No branch, even in a one mount session', () => {
    const plan = orchestratedRun();
    const agents = [
      autoRoot({ status: 'running' }),
      autoChild(),
      aNowStepAgent({ attached: plan, stepIndex: 0, status: 'running', name: 'Find' }),
      handScout({ status: 'completed' }),
    ];
    const runs = runsOf({ runs: [plan], agents, mounts: [API] });
    const groups = branchGroupsOf({ runs, mounts: [] });
    const unplaced = groups.find((group) => group.key === NO_BRANCH_KEY);

    expect(groups.map((group) => group.key)).toEqual([NO_BRANCH_KEY]);
    expect(unplaced?.runs.map((run) => run.kind).sort()).toEqual(['agent', 'auto', 'orchestrated']);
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

  it('reads a Lead from its tree and a child from its delegation when two mounts share a session', () => {
    const fixer = aDelegation({ key: 'fixer', role: 'implementer', state: 'running' });
    const view = aView({
      phase: 'waiting',
      delegations: [{ ...fixer, target: { mountId: LEDGER.id } }],
    });
    const agents = [autoRoot({ status: 'running' }), autoChild()];
    const runs = runsOf({ agents, autoViews: [view], mounts: [API, LEDGER] });
    const auto = runs.find((run) => run.kind === 'auto');

    expect(auto?.branches.map((branch) => branch.branch)).toEqual([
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
