import { parseAutoDelegationRole } from '@goodboy/core/auto';
import { MODEL_CATALOGS } from '@goodboy/core/providers';
import type { AutoDelegation } from '@goodboy/db';
import {
  brandId,
  type Agent,
  type AgentId,
  type AutoDelegationId,
  type IsoDateTime,
  type MeasuredTurnSpan,
  type ProviderRunId,
} from '@goodboy/types';
import {
  FIXTURE_NOW,
  aDelegation,
  aView,
} from '../../../../../../features/auto/testing/autoViewFixtures';
import type {
  AutoDeliveredResult,
  AutoReadMessage,
  AutoRefusal,
} from '../../../../../../store/slices/auto-view/state';
import { AUTO_ROOT_ID, AUTO_SESSION, type AutoSceneData } from '../../u24/autoSceneSeed';

export type RunGraphSceneVariant = 'tree' | 'long' | 'refused' | 'retry';

type Spec = {
  readonly key: string;
  readonly role: string;
  readonly minute: number;
  readonly parent?: string;
  readonly state?: AutoDelegation['state'];
  readonly outcome?: AutoDelegation['outcome'];
  readonly status?: Agent['status'];
  readonly verdict?: 'ok' | 'not_ok';
  readonly retryOf?: string;
  readonly agentKey?: string;
  readonly model?: string;
  readonly provider?: 'codex';
};

type KeyParams = {
  readonly key: string;
};

type VariantParams = {
  readonly variant: RunGraphSceneVariant;
};

type MinuteParams = {
  readonly minute: number;
};

type SpecParams = {
  readonly spec: Spec;
};

type SpanParams = SpecParams & {
  readonly index: number;
};

type ModelParams = {
  readonly label: string;
};

const MINUTE_MS = 60_000;

const modelKeyOf = ({ label }: ModelParams): string =>
  MODEL_CATALOGS.anthropic.find((model) => model.label === label)?.key ?? label;

const OPUS = modelKeyOf({ label: 'Opus 5.5' });
const SONNET = modelKeyOf({ label: 'Sonnet 5.5' });
const CODEX = MODEL_CATALOGS.codex[0]?.key ?? 'codex';

const msOf = ({ minute }: MinuteParams): number => FIXTURE_NOW + minute * MINUTE_MS;

const isoOf = ({ minute }: MinuteParams): IsoDateTime =>
  brandId<IsoDateTime>({ value: new Date(msOf({ minute })).toISOString() });

const agentIdOf = ({ key }: KeyParams): AgentId => brandId<AgentId>({ value: `mock-rg-${key}` });

const TASK_BY_KEY: Readonly<Record<string, string>> = {
  scout: 'Trace where a retried webhook posts',
  'scout-a': 'Read the posting path in ledger-core',
  'scout-b': 'Read the webhook handler in payments-api',
  planner: 'Agree where the dedupe belongs',
  impl: 'Dedupe on the event id in payments-api',
  'impl-two': 'Record the attempts on each delivery in notify-relay',
  review: 'Check the attempt counter against the spec',
  debug: 'Pick the retry limit',
  test: 'Replay one event three times',
  'impl-again': 'Dedupe on the event id again in payments-api',
};

const SUMMARY_BY_ROLE: Readonly<Record<string, string>> = {
  scout: 'Mapped where the credit is posted in ledger-core.',
  planner: 'A three part plan: the key, the dedupe check and the retry test.',
  implementer: 'The key is built once per credit, before the retry loop.',
  tester: 'Three tests added in payments-api, all pass.',
  reviewer: 'One blocking issue: the key is rebuilt inside the loop.',
  debugger: 'The second credit comes from a retry after a timeout.',
};

const resultOf = ({ spec }: SpecParams): unknown => {
  const said = SUMMARY_BY_ROLE[spec.role] ?? 'Done.';
  return {
    outcome: 'completed',
    declared: {
      summary: said,
      envelope: { verdict: spec.verdict ?? 'ok', said, needs: '', notes: [] },
    },
    verified: {
      changedFiles:
        spec.role === 'implementer'
          ? [
              { path: 'postCredit.ts', ownership: 'attempt' },
              { path: 'applyCredit.ts', ownership: 'attempt' },
            ]
          : [],
      checks: [],
    },
    cost: { usd: 0.06 + spec.minute * 0.0005, basis: 'reported' },
  };
};

const delegationOf = ({ spec }: SpecParams): AutoDelegation => {
  const state = spec.state ?? 'settled';
  const base = aDelegation({
    key: `rg-${spec.key}`,
    role: spec.role,
    state,
    outcome: state === 'settled' ? (spec.outcome ?? 'completed') : null,
    model: spec.model ?? (spec.role === 'planner' ? OPUS : SONNET),
    effort: spec.role === 'planner' ? 'high' : 'medium',
    ...(spec.provider === undefined ? {} : { routing: { provider: spec.provider } }),
    result: state === 'settled' ? resultOf({ spec }) : null,
    settledAt: state === 'settled' ? msOf({ minute: spec.minute }) + MINUTE_MS : null,
  });
  return {
    ...base,
    childAgentId: agentIdOf({ key: spec.agentKey ?? spec.key }),
    request: {
      ...base.request,
      task: TASK_BY_KEY[spec.key] ?? `${spec.role} work on the Harborline credit retry`,
    },
    createdAt: msOf({ minute: spec.minute }),
    retryOf:
      spec.retryOf === undefined
        ? null
        : brandId<AutoDelegationId>({ value: `delegation-rg-${spec.retryOf}` }),
    spawnedByRunId: spec.parent === undefined ? null : `run-${spec.parent}`,
  };
};

const agentOf = ({ spec }: SpecParams): Agent => {
  const status = spec.status ?? 'completed';
  const isFinished = status !== 'running' && status !== 'pending';
  return {
    id: agentIdOf({ key: spec.key }),
    sessionId: AUTO_SESSION.id,
    ordinal: 0,
    name: spec.role,
    status,
    kind: spec.role,
    startedAt: isoOf({ minute: spec.minute }),
    ...(isFinished && {
      completedAt: isoOf({ minute: spec.minute + 1 }),
      lastFinishedAt: isoOf({ minute: spec.minute + 1 }),
    }),
    parentAgentId: AUTO_ROOT_ID,
    lastViewedAt: isoOf({ minute: spec.minute + 1 }),
  };
};

const resultRowOf = ({ spec }: SpecParams): AutoDeliveredResult => ({
  runId: brandId<ProviderRunId>({ value: `run-${spec.key}` }),
  delegationId: `delegation-rg-${spec.key}`,
  childAgentId: agentIdOf({ key: spec.key }),
  role: spec.role,
  provider: spec.provider ?? 'anthropic',
  model: spec.model ?? SONNET,
  outcome: 'completed',
  summary: null,
  outcomeLine: null,
  artifacts: [],
});

const TREE_SPECS: ReadonlyArray<Spec> = [
  { key: 'scout', role: 'scout', minute: 1 },
  { key: 'scout-a', role: 'scout', minute: 2, parent: 'scout' },
  { key: 'scout-b', role: 'scout', minute: 2, parent: 'scout' },
  { key: 'planner', role: 'planner', minute: 4 },
  { key: 'impl', role: 'implementer', minute: 7, parent: 'planner' },
  {
    key: 'impl-two',
    role: 'implementer',
    minute: 12,
    parent: 'planner',
    state: 'running',
    status: 'running',
  },
  {
    key: 'review',
    role: 'reviewer',
    minute: 13,
    parent: 'impl-two',
    outcome: 'completed',
    verdict: 'not_ok',
    model: CODEX,
    provider: 'codex',
  },
  {
    key: 'debug',
    role: 'debugger',
    minute: 14,
    parent: 'impl-two',
    state: 'running',
    status: 'running',
  },
  { key: 'test', role: 'tester', minute: 15, state: 'accepted', status: 'pending' },
];

const RETRY_SPECS: ReadonlyArray<Spec> = [
  { key: 'planner', role: 'planner', minute: 1 },
  { key: 'impl', role: 'implementer', minute: 4, outcome: 'failed', status: 'running' },
  {
    key: 'impl-again',
    role: 'implementer',
    minute: 8,
    retryOf: 'impl',
    agentKey: 'impl',
    state: 'running',
    status: 'running',
  },
];

const REFUSED_SPECS: ReadonlyArray<Spec> = [
  { key: 'planner', role: 'planner', minute: 1 },
  { key: 'impl', role: 'implementer', minute: 4, parent: 'planner' },
  { key: 'test', role: 'tester', minute: 7, state: 'accepted', status: 'pending' },
];

const LONG_REQUESTS = 4;
const LONG_PER_REQUEST = 26;
const LONG_ROLES = ['scout', 'planner', 'implementer', 'tester', 'reviewer'] as const;

const longSpecs = (): ReadonlyArray<Spec> => {
  const specs: Spec[] = [];
  const total = LONG_REQUESTS * LONG_PER_REQUEST;
  for (let index = 0; index < total; index += 1) {
    const request = Math.floor(index / LONG_PER_REQUEST);
    const within = index % LONG_PER_REQUEST;
    const head = index - (within % 4);
    const isLast = index === total - 1;
    specs.push({
      key: `n${index}`,
      role: LONG_ROLES[index % LONG_ROLES.length] ?? 'scout',
      minute: request * 40 + within,
      ...(within % 4 === 0 ? {} : { parent: `n${head}` }),
      ...(isLast ? { state: 'running' as const, status: 'running' as const } : {}),
    });
  }
  return specs;
};

const SPECS_BY_VARIANT: Readonly<Record<RunGraphSceneVariant, () => ReadonlyArray<Spec>>> = {
  tree: () => TREE_SPECS,
  long: longSpecs,
  refused: () => REFUSED_SPECS,
  retry: () => RETRY_SPECS,
};

const refusalsOf = ({ variant }: VariantParams): ReadonlyArray<AutoRefusal> => {
  if (variant === 'refused') {
    return [
      {
        rowId: 'refusal-tester',
        createdAt: msOf({ minute: 6 }),
        runId: 'run-planner',
        readByRunId: null,
        action: 'delegate',
        code: 'same_brief_relaunch',
        roles: ['tester'],
      },
    ];
  }
  if (variant === 'tree') {
    return [
      {
        rowId: 'refusal-tester',
        createdAt: msOf({ minute: 9 }),
        runId: 'run-impl',
        readByRunId: null,
        action: 'delegate',
        code: 'same_brief_relaunch',
        roles: ['tester'],
      },
    ];
  }
  return [];
};

const messagesOf = ({ variant }: VariantParams): ReadonlyArray<AutoReadMessage> => {
  if (variant !== 'long') {
    return [];
  }
  const messages: AutoReadMessage[] = [];
  for (let index = 0; index < LONG_REQUESTS - 1; index += 1) {
    messages.push({
      rowId: `message-${index}`,
      createdAt: msOf({ minute: (index + 1) * 40 - 2 }),
      text: 'Please look at the duplicate credit in Harborline',
      turn: index + 1,
    });
  }
  return messages;
};

type SceneParams = {
  readonly variant: RunGraphSceneVariant;
  readonly scene: AutoSceneData;
};

export const runGraphSceneOf = ({ variant, scene }: SceneParams): AutoSceneData => {
  const specs = SPECS_BY_VARIANT[variant]();
  const parentKeys = new Set(
    specs.flatMap((spec) => (spec.parent === undefined ? [] : [spec.parent])),
  );
  const root = scene.agents.find((agent) => agent.id === AUTO_ROOT_ID);
  const view = {
    ...aView({
      delegations: specs.map((spec) => delegationOf({ spec })),
      deliveredResults: specs
        .filter((spec) => parentKeys.has(spec.key))
        .map((spec) => resultRowOf({ spec })),
    }),
    tree: scene.view.tree,
    refusals: refusalsOf({ variant }),
    readMessages: messagesOf({ variant }),
    requests: messagesOf({ variant }),
  };
  return {
    ...scene,
    view,
    agents: [
      ...(root === undefined ? [] : [root]),
      ...specs.filter((spec) => spec.agentKey === undefined).map((spec) => agentOf({ spec })),
    ],
  };
};

const MIN_WORK_MINUTES = 1;
const WORK_MINUTE_SPREAD = 9;

const spanOf = ({ spec, index }: SpanParams): MeasuredTurnSpan[] => {
  const role = parseAutoDelegationRole({ role: spec.role });
  const isRunning = spec.state === 'running' || spec.state === 'accepted';
  if (role === null || isRunning) {
    return [];
  }
  const start = msOf({ minute: spec.minute });
  const minutes = MIN_WORK_MINUTES + ((index * 5) % WORK_MINUTE_SPREAD);
  return [
    {
      agentId: agentIdOf({ key: spec.key }),
      parentAgentId: AUTO_ROOT_ID,
      agentStatus: spec.status ?? 'completed',
      workflowRunId: null,
      isOrchestratedRunDone: false,
      stepRole: role,
      provider: spec.provider ?? 'anthropic',
      model: spec.model ?? SONNET,
      effort: 'medium',
      startedAtMs: start,
      endedAtMs: start + minutes * MINUTE_MS,
      endReason: spec.outcome === 'failed' ? 'failed' : 'succeeded',
      costUsd: null,
      touchedMountIds: null,
    },
  ];
};

export const runGraphSpansOf = ({ variant }: VariantParams): ReadonlyArray<MeasuredTurnSpan> =>
  SPECS_BY_VARIANT[variant]().flatMap((spec, index) => spanOf({ spec, index }));
