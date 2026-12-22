import type { AutoDelegation } from '@goodboy/db';
import {
  brandId,
  type Agent,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
} from '@goodboy/types';
import { sceneClock } from '../../../sceneClock';
import { agentsCardFactsOf, type AgentsCardFacts } from './agentsCardFactsSeed';
import { agentsCardRouteOf } from './agentsCardRoutes';
import type { AgentsCardCount, AgentsCardPhase, AgentsCardStateName } from './agentsCardTypes';
import {
  AUTO_ROOT_ID,
  AUTO_SESSION,
  autoSceneOf,
  type AutoSceneData,
} from '../../u24/autoSceneSeed';

const clock = sceneClock({ anchor: '2026-10-13T12:21:00.000Z' });

type AtParams = {
  readonly time: string;
};

const at = ({ time }: AtParams): IsoDateTime => clock.iso({ at: `2026-10-13T${time}.000Z` });
const ms = ({ time }: AtParams): number => clock.ms({ at: `2026-10-13T${time}.000Z` });

type Spec = Readonly<{
  role: 'implementer' | 'tester' | 'reviewer' | 'ci-fixer' | 'docs';
  task: string;
  summary: string;
}>;

const SPECS: ReadonlyArray<Spec> = [
  {
    role: 'implementer',
    task: 'Round ledger totals once, at the end',
    summary: 'Totals now round once. 4 files, checks pass.',
  },
  {
    role: 'tester',
    task: 'Cover rounding in ledger-core tests',
    summary: 'Added 6 tests for rounding. All pass.',
  },
  {
    role: 'ci-fixer',
    task: 'Rerun the payments-api checks',
    summary: 'Checks rerun green on the new commit.',
  },
  {
    role: 'reviewer',
    task: 'Review the rounding diff',
    summary: 'The diff matches the plan. No findings.',
  },
  {
    role: 'implementer',
    task: 'Send each notify-relay message once',
    summary: 'Sends are keyed by message id. 3 files.',
  },
  {
    role: 'tester',
    task: 'Test the notify-relay retry path',
    summary: 'A repeated send posts once. 5 tests pass.',
  },
  {
    role: 'docs',
    task: 'Update the retry notes in ledger-core',
    summary: 'Retry notes now describe the single rounding step.',
  },
  {
    role: 'reviewer',
    task: 'Review the notify-relay change',
    summary: 'github.com not reachable',
  },
  {
    role: 'implementer',
    task: 'Drop the unused rounding helper',
    summary: 'Removed the helper and its two imports.',
  },
  {
    role: 'tester',
    task: 'Run the full payments-api suite',
    summary: 'The suite passes: 212 tests.',
  },
];

type StateName = AgentsCardStateName;

const RUNNING_STATES: Readonly<Record<AgentsCardCount, ReadonlyArray<StateName>>> = {
  1: ['running'],
  3: ['done', 'running', 'asking'],
  10: [
    'done',
    'done',
    'done',
    'done',
    'running',
    'running',
    'running',
    'asking',
    'queued',
    'queued',
  ],
};

const FINISHED_STATES: Readonly<Record<AgentsCardCount, ReadonlyArray<StateName>>> = {
  1: ['done'],
  3: ['done', 'done', 'done'],
  10: ['done', 'done', 'done', 'done', 'done', 'done', 'done', 'failed', 'done', 'done'],
};

const FAILED_STATES: ReadonlyArray<StateName> = ['done', 'done', 'failed'];

const LEAD_STATES: ReadonlyArray<StateName> = ['done', 'running', 'queued'];

const ASKING_STATES: ReadonlyArray<StateName> = ['done', 'asking', 'queued'];

type StatesParams = {
  readonly count: AgentsCardCount;
  readonly phase: AgentsCardPhase;
};

const statesOf = ({ count, phase }: StatesParams): ReadonlyArray<StateName> => {
  if (phase === 'failed') {
    return FAILED_STATES;
  }
  if (phase === 'lead') {
    return LEAD_STATES;
  }
  if (phase === 'asking') {
    return ASKING_STATES;
  }
  return (phase === 'running' ? RUNNING_STATES : FINISHED_STATES)[count];
};

type IndexParams = {
  readonly index: number;
};

const idOf = ({ index }: IndexParams): AgentId =>
  brandId<AgentId>({ value: `mock-agents-card-${index}` });

const runOf = ({ index }: IndexParams): ProviderRunId =>
  brandId<ProviderRunId>({ value: `mock-agents-card-run-${index}` });

type AgentParams = IndexParams & {
  readonly spec: Spec;
  readonly state: StateName;
};

type ParamsOf = AgentParams & {
  readonly template: AutoDelegation;
  readonly isPushed: boolean;
};

const PUSHED_BRANCHES: ReadonlyArray<string> = ['ak/ledger-export', 'ak/notify-relay-retry'];

const PUSHED_SHAS: ReadonlyArray<string> = ['460f4c2', 'a2440c4'];

const publishOf = ({ index }: IndexParams) => {
  const branch = PUSHED_BRANCHES[index];
  const sha = PUSHED_SHAS[index];
  return branch === undefined || sha === undefined
    ? {}
    : { publish: { mode: 'push', state: 'pushed', branch, sha, isConfirmed: true } };
};

type SecondsParams = {
  readonly seconds: number;
};

const SECONDS_BETWEEN_SPAWNS = 8;

const clockOf = ({ seconds }: SecondsParams): string =>
  `12:${String(4 + Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

const delegationOf = ({ spec, state, index, template, isPushed }: ParamsOf): AutoDelegation => {
  const spawnedAt = clockOf({ seconds: 24 + index * SECONDS_BETWEEN_SPAWNS });
  const isSettled = state === 'done' || state === 'failed';
  const isFailed = state === 'failed';
  return {
    ...template,
    id: brandId({ value: `mock-agents-card-delegation-${index}` }),
    childAgentId: idOf({ index }),
    batchId: brandId({ value: `mock-agents-card-batch-${index}` }),
    requestId: brandId({ value: `mock-agents-card-request-${index}` }),
    requestHash: `mock-agents-card-${index}`,
    firstAttemptId: brandId({ value: `mock-agents-card-attempt-${index}` }),
    slot: 0,
    role: spec.role,
    request: { task: spec.task, reason: 'Part of the rounding fix in ledger-core.' },
    routing: { ...agentsCardRouteOf({ role: spec.role }), reason: 'chosen for the role' },
    state: isSettled
      ? 'settled'
      : state === 'asking'
        ? 'awaiting_confirm'
        : state === 'queued'
          ? 'accepted'
          : 'running',
    outcome: isSettled ? (isFailed ? 'failed' : 'completed') : null,
    result: isSettled
      ? {
          schemaVersion: 1,
          declared: { completion: isFailed ? 'failed' : 'done', summary: spec.summary },
          verified: { changedFiles: [], checks: [], ...(isPushed ? publishOf({ index }) : {}) },
          artifacts: [],
          openQuestions: [],
          reason: null,
        }
      : null,
    isStopping: false,
    reviseOf: null,
    baseRevision: null,
    createdAt: ms({ time: spawnedAt }),
    settledAt: isSettled
      ? ms({ time: clockOf({ seconds: 24 + index * SECONDS_BETWEEN_SPAWNS + 70 }) })
      : null,
  };
};

const agentOf = ({ spec, state, index }: AgentParams): Agent => {
  const isSettled = state === 'done' || state === 'failed';
  const startTime = clockOf({ seconds: 24 + index * SECONDS_BETWEEN_SPAWNS });
  const endTime = clockOf({ seconds: 24 + index * SECONDS_BETWEEN_SPAWNS + 70 });
  return {
    id: idOf({ index }),
    sessionId: AUTO_SESSION.id,
    ordinal: index,
    name: spec.task,
    status: isSettled ? 'completed' : 'running',
    kind: spec.role === 'ci-fixer' || spec.role === 'docs' ? 'implementer' : spec.role,
    startedAt: at({ time: startTime }),
    runId: runOf({ index }),
    ...(isSettled && {
      completedAt: at({ time: endTime }),
      lastFinishedAt: at({ time: endTime }),
    }),
    parentAgentId: AUTO_ROOT_ID,
    lastViewedAt: at({ time: '12:20:00' }),
  };
};

export type AgentsCardScene = Readonly<{
  base: AutoSceneData;
  view: AutoSceneData['view'];
  agents: ReadonlyArray<Agent>;
  facts: AgentsCardFacts;
}>;

type SceneParams = {
  readonly count: AgentsCardCount;
  readonly phase: AgentsCardPhase;
};

export const agentsCardSceneOf = ({ count, phase }: SceneParams): AgentsCardScene => {
  const base = autoSceneOf({ state: 'working' });
  const template = base.view.delegations[0];
  const states = statesOf({ count, phase });
  const isPushed = phase === 'pushed';
  const picks = states.map((state, index) => ({ spec: SPECS[index] ?? SPECS[0], state, index }));
  const delegations =
    template === undefined
      ? []
      : picks.map(({ spec, state, index }) =>
          spec === undefined ? template : delegationOf({ spec, state, index, template, isPushed }),
        );
  const children = picks.flatMap(({ spec, state, index }) =>
    spec === undefined ? [] : [agentOf({ spec, state, index })],
  );
  const root = base.agents.find((agent) => agent.id === AUTO_ROOT_ID);
  return {
    base,
    view: {
      ...base.view,
      tree: states.includes('failed') ? { ...base.view.tree, phase: 'answering' } : base.view.tree,
      delegations,
      artifacts: [],
      askTimes: [ms({ time: '12:04:00' })],
    },
    agents: root === undefined ? children : [root, ...children],
    facts: agentsCardFactsOf({
      phase,
      template,
      picks: picks.map(({ state, index }) => ({ state, index })),
    }),
  };
};
