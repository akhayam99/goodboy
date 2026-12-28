import type { AutoArtifactLedgerRow, AutoDelegation, AutoOutcome } from '@goodboy/db';
import { brandId, type Agent, type AgentId, type AutoDelegationId } from '@goodboy/types';
import { sceneClock } from '../../../sceneClock';
import { aPlanRow } from '../../../../../../features/auto/testing/autoViewFixtures';
import { AUTO_PLAN_ID, AUTO_ROOT_ID, type AutoSceneData } from '../../u24/autoSceneSeed';

export type RunPlan = 'blocked' | 'failed' | 'done' | 'changed';

type PlanStepState = 'done' | 'running' | 'blocked' | 'failed' | 'waiting';

type Params = {
  readonly scene: AutoSceneData;
  readonly plan: RunPlan;
};

const clock = sceneClock({ anchor: '2026-10-13T12:40:00.000Z' });

const STEPS: ReadonlyArray<string> = [
  'Move the payout and refund rows of the Northwind settlement to the new ledger',
  'Drop the old rounding rule',
  'Move the flow text areas to the shared field',
  'Rename the batch and receipt columns',
  'Fill the gaps the preview shows',
  'Cover the retry form with tests in payments-api',
  'Round the totals once in ledger-core',
  'Send each alert once from notify-relay',
  'Update the notes on retries',
  'Run every check on the four branches',
  'Review the whole change',
  'Open four draft pull requests',
];

const STATES = {
  blocked: ['running', 'blocked', 'running', 'running', 'waiting', 'waiting'],
  failed: [
    'done',
    'done',
    'done',
    'failed',
    'running',
    'waiting',
    'waiting',
    'waiting',
    'waiting',
    'waiting',
    'waiting',
    'waiting',
  ],
  done: ['done', 'done', 'done', 'done', 'done', 'done'],
  changed: ['done', 'running', 'waiting', 'waiting'],
} as const satisfies Readonly<Record<RunPlan, ReadonlyArray<PlanStepState>>>;

const OUTCOME = {
  done: 'completed',
  running: null,
  blocked: 'blocked',
  failed: 'completed',
  waiting: null,
} as const satisfies Readonly<Record<PlanStepState, AutoOutcome | null>>;

const SAID = {
  done: 'Every field reads the same in the preview.',
  running: '',
  blocked: 'No code changed, this step needs a worktree on notify-relay.',
  failed: 'Two tests of the retry form fail.',
  waiting: '',
} as const satisfies Readonly<Record<PlanStepState, string>>;

const VERDICT = {
  done: 'ok',
  running: 'ok',
  blocked: 'blocked',
  failed: 'not_ok',
  waiting: 'ok',
} as const satisfies Readonly<Record<PlanStepState, string>>;

const DROPPED_LINES: ReadonlyArray<string> = [
  '',
  '## Dropped',
  '',
  '- 9 Fix the client: not needed after the change in payments-api',
];

type AtParams = {
  readonly minute: number;
};

const atOf = ({ minute }: AtParams): string =>
  `2026-10-13T12:${String(minute).padStart(2, '0')}:00.000Z`;

type PlanRowParams = {
  readonly plan: RunPlan;
  readonly count: number;
};

const planRowOf = ({ plan, count }: PlanRowParams): AutoArtifactLedgerRow => {
  const base = aPlanRow({
    approvalState: 'approved',
    revision: 1,
    approvedRevision: 1,
    title: 'Move the old ledger rows',
  });
  return {
    ...base,
    artifact: {
      ...base.artifact,
      artifactId: AUTO_PLAN_ID,
      ownerDelegationId: brandId<AutoDelegationId>({ value: 'lead-plan-artifact-plan' }),
    },
    sourceText: [
      '## Steps',
      '',
      ...STEPS.slice(0, count).map((title, index) => `- ${index + 1} ${title}: ${title}`),
      ...(plan === 'changed' ? DROPPED_LINES : []),
    ].join('\n'),
  };
};

export const runPlanSceneOf = ({ scene, plan }: Params): AutoSceneData => {
  const [template] = scene.view.delegations;
  const [rootAgent] = scene.agents;
  if (template === undefined || rootAgent === undefined) {
    return scene;
  }
  const states: ReadonlyArray<PlanStepState> = STATES[plan];
  const started = states.flatMap((state, index) =>
    state === 'waiting' ? [] : [{ state, index, title: STEPS[index] ?? '' }],
  );
  const delegations = started.map(({ state, index, title }): AutoDelegation => ({
    ...template,
    id: brandId<AutoDelegationId>({ value: `mock-plan-delegation-${index}` }),
    childAgentId: brandId<AgentId>({ value: `mock-plan-agent-${index}` }),
    role: 'implementer',
    request: { task: title, reason: title, step: String(index + 1), planRevision: 1 },
    state: state === 'running' ? 'running' : 'settled',
    outcome: OUTCOME[state],
    retryOf: null,
    reviseOf: null,
    createdAt: clock.ms({ at: atOf({ minute: 12 + index }) }),
    settledAt: state === 'running' ? null : clock.ms({ at: atOf({ minute: 20 + index }) }),
    result:
      state === 'running'
        ? null
        : {
            outcome: OUTCOME[state],
            declared: {
              summary: SAID[state],
              envelope: { verdict: VERDICT[state], said: SAID[state], needs: '', notes: [] },
            },
            verified: { changedFiles: [] },
          },
  }));
  const agents = started.map(({ state, index }): Agent => ({
    ...rootAgent,
    id: brandId<AgentId>({ value: `mock-plan-agent-${index}` }),
    name: 'Implementer',
    kind: 'implementer',
    status: state === 'running' ? 'running' : 'completed',
    startedAt: clock.iso({ at: atOf({ minute: 12 + index }) }),
    parentAgentId: AUTO_ROOT_ID,
  }));
  return {
    ...scene,
    view: {
      ...scene.view,
      delegations,
      artifacts: [planRowOf({ plan, count: states.length })],
    },
    agents: [rootAgent, ...agents],
  };
};
