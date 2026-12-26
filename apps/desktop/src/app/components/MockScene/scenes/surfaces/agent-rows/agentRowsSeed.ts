import type { AutoDelegation, AutoPhase } from '@goodboy/db';
import {
  brandId,
  type Agent,
  type AgentId,
  type AutoDelegationId,
  type IsoDateTime,
  type MeasuredTurnSpan,
  type OpenQuestion,
  type OpenQuestionId,
  type ProviderRunId,
  type TurnEvent,
  type TurnState,
} from '@goodboy/types';
import { autoSceneOf, AUTO_ROOT_ID, AUTO_SESSION } from '../../u24/autoSceneSeed';
import type { AutoTreeView } from '../../../../../../store/slices/auto-view/state';

const MINUTE_MS = 60_000;
const NOW = Date.now();

export type AgentRowSpec = Readonly<{
  key: string;
  role: string;
  task: string;
  project?: string;
  provider?: 'anthropic' | 'codex' | 'cursor';
  model?: string;
  state?: AutoDelegation['state'];
  outcome?: AutoDelegation['outcome'];
  said?: string;
  startedMin: number;
  ranMin?: number;
  tool?: Readonly<{ name: string; input: Readonly<Record<string, unknown>> }>;
  failovers?: ReadonlyArray<string>;
  stoppedBy?: Agent['stoppedBy'];
  helpers?: number;
  publish?: Readonly<Record<string, unknown>>;
  request?: Readonly<Record<string, unknown>>;
  command?: string;
  question?: Readonly<{ text: string; answers: ReadonlyArray<string> }>;
}>;

export type LeadSpeech = Readonly<{
  from: 'you' | 'lead';
  text: string;
  atMin: number;
}>;

export type AgentRowsSeed = Readonly<{
  view: AutoTreeView;
  agents: ReadonlyArray<Agent>;
  transcripts: Readonly<Record<AgentId, ReadonlyArray<TurnEvent>>>;
  spans: ReadonlyArray<MeasuredTurnSpan>;
  turns: Readonly<Record<AgentId, TurnState>>;
  questions: ReadonlyArray<OpenQuestion>;
}>;

type MinuteParams = {
  readonly minute: number;
};

type SpecParams = {
  readonly spec: AgentRowSpec;
};

type SpeechParams = {
  readonly speech: ReadonlyArray<LeadSpeech>;
};

type Params = SpeechParams & {
  readonly phase: AutoPhase;
  readonly specs: ReadonlyArray<AgentRowSpec>;
};

const msOf = ({ minute }: MinuteParams): number => NOW - minute * MINUTE_MS;

const isoOf = ({ minute }: MinuteParams): IsoDateTime =>
  brandId<IsoDateTime>({ value: new Date(msOf({ minute })).toISOString() });

export const agentRowIdOf = ({ key }: Pick<AgentRowSpec, 'key'>): AgentId =>
  brandId<AgentId>({ value: `mock-agent-rows-${key}` });

const runIdOf = ({ key }: Pick<AgentRowSpec, 'key'>): ProviderRunId =>
  brandId<ProviderRunId>({ value: `mock-agent-rows-run-${key}` });

const providerOf = ({ spec }: SpecParams) => spec.provider ?? 'anthropic';
const modelOf = ({ spec }: SpecParams) => spec.model ?? 'sonnet-5.5';
const isOverOf = ({ spec }: SpecParams) => spec.state === 'settled';
const endMinuteOf = ({ spec }: SpecParams) => Math.max(0, spec.startedMin - (spec.ranMin ?? 0));

type DelegationParams = SpecParams & {
  readonly template: AutoDelegation;
};

const delegationOf = ({ spec, template }: DelegationParams): AutoDelegation => ({
  ...template,
  id: brandId<AutoDelegationId>({ value: `mock-agent-rows-delegation-${spec.key}` }),
  childAgentId: agentRowIdOf({ key: spec.key }),
  role: spec.role,
  slot: 0,
  request: { title: spec.task, task: spec.task, reason: spec.task, ...spec.request },
  target: {
    mountName: spec.project ?? 'payments-api',
    mountId: `mock-${spec.project ?? 'payments-api'}`,
  },
  routing: {
    provider: providerOf({ spec }),
    model: modelOf({ spec }),
    effort: 'medium',
    ...(spec.failovers !== undefined && { failovers: spec.failovers }),
  },
  state: spec.state ?? 'running',
  outcome: isOverOf({ spec }) ? (spec.outcome ?? 'completed') : null,
  reason: null,
  isStopping: false,
  retryOf: null,
  reviseOf: null,
  baseRevision: null,
  result: isOverOf({ spec })
    ? {
        schemaVersion: 1,
        declared: { envelope: { verdict: 'ok', said: spec.said ?? '', needs: '', notes: [] } },
        verified: { changedFiles: [], checks: [], publish: spec.publish },
        artifacts: [],
        openQuestions: [],
      }
    : null,
  createdAt: msOf({ minute: spec.startedMin }),
  settledAt: isOverOf({ spec }) ? msOf({ minute: endMinuteOf({ spec }) }) : null,
});

type AgentParams = SpecParams & {
  readonly template: Agent;
};

const agentOf = ({ spec, template }: AgentParams): Agent => ({
  ...template,
  id: agentRowIdOf({ key: spec.key }),
  name: spec.task,
  kind: spec.role,
  status: isOverOf({ spec }) ? (spec.outcome === 'stopped' ? 'stopped' : 'completed') : 'running',
  startedAt: isoOf({ minute: spec.startedMin }),
  parentAgentId: AUTO_ROOT_ID,
  ...(spec.stoppedBy !== undefined && { stoppedBy: spec.stoppedBy }),
});

const helpersOf = ({ spec, template }: AgentParams): ReadonlyArray<Agent> =>
  Array.from({ length: spec.helpers ?? 0 }, (_, index) => ({
    ...template,
    id: brandId<AgentId>({ value: `mock-agent-rows-${spec.key}-helper-${index}` }),
    name: 'Helper',
    kind: 'scout',
    status: 'running' as const,
    parentAgentId: agentRowIdOf({ key: spec.key }),
  }));

const spanOf = ({ spec }: SpecParams): MeasuredTurnSpan => ({
  agentId: agentRowIdOf({ key: spec.key }),
  parentAgentId: AUTO_ROOT_ID,
  agentStatus: isOverOf({ spec }) ? 'completed' : 'running',
  workflowRunId: null,
  isOrchestratedRunDone: false,
  stepRole: 'implementer',
  provider: providerOf({ spec }),
  model: modelOf({ spec }),
  effort: 'medium',
  startedAtMs: msOf({ minute: spec.startedMin }),
  endedAtMs: msOf({ minute: endMinuteOf({ spec }) }),
  endReason: 'succeeded',
  costUsd: 0.2,
  touchedMountIds: null,
});

const askEventsOf = ({ spec }: SpecParams): ReadonlyArray<TurnEvent> =>
  spec.command === undefined
    ? []
    : [
        {
          kind: 'permission_request',
          runId: runIdOf({ key: spec.key }),
          toolUseId: `mock-agent-rows-ask-${spec.key}`,
          toolName: 'Bash',
          input: { command: spec.command },
          at: isoOf({ minute: 1 }),
        },
      ];

const questionsOf = ({ spec }: SpecParams): ReadonlyArray<OpenQuestion> =>
  spec.question === undefined
    ? []
    : [
        {
          id: brandId<OpenQuestionId>({ value: `mock-agent-rows-question-${spec.key}` }),
          sessionId: AUTO_SESSION.id,
          createdByAgentId: agentRowIdOf({ key: spec.key }),
          text: spec.question.text,
          suggestedAnswers: [...spec.question.answers],
          recommendedAnswer: spec.question.answers[0],
          selectMode: 'one',
          isBlocking: true,
          status: 'open',
          userAnswer: null,
          createdAt: isoOf({ minute: 0.5 }),
        },
      ];

const childEventsOf = ({ spec }: SpecParams): ReadonlyArray<TurnEvent> =>
  spec.tool === undefined
    ? []
    : [
        {
          kind: 'tool_call_start',
          runId: runIdOf({ key: spec.key }),
          toolUseId: `mock-agent-rows-tool-${spec.key}`,
          toolName: spec.tool.name,
          input: spec.tool.input,
          at: isoOf({ minute: 0 }),
        },
      ];

const leadEventsOf = ({ speech }: SpeechParams): ReadonlyArray<TurnEvent> =>
  speech.flatMap((line, index): ReadonlyArray<TurnEvent> => {
    const runId = brandId<ProviderRunId>({ value: `mock-agent-rows-lead-${index}` });
    const at = isoOf({ minute: line.atMin });
    return line.from === 'you'
      ? [{ kind: 'user_text', runId, text: line.text, at }]
      : [
          { kind: 'user_text', runId, text: 'The agents are done.', deliveredBy: 'auto', at },
          { kind: 'assistant_text', runId, delta: line.text, at },
          { kind: 'done', runId, at },
        ];
  });

export const agentRowsSeedOf = ({ phase, specs, speech }: Params): AgentRowsSeed => {
  const base = autoSceneOf({ state: 'working' });
  const [template] = base.view.delegations;
  const root = base.agents.find((agent) => agent.id === AUTO_ROOT_ID);
  if (template === undefined || root === undefined) {
    throw new Error('The base scene has no Lead.');
  }
  const asks = speech.filter((line) => line.from === 'you');
  return {
    view: {
      ...base.view,
      tree: { ...base.view.tree, sessionId: AUTO_SESSION.id, phase },
      delegations: specs.map((spec) => delegationOf({ spec, template })),
      artifacts: [],
      deliveredResults: [],
      askTimes: asks.map((line) => msOf({ minute: line.atMin })),
      rootAsk: asks[0]?.text ?? null,
    },
    agents: [
      root,
      ...specs.flatMap((spec) => [
        agentOf({ spec, template: root }),
        ...helpersOf({ spec, template: root }),
      ]),
    ],
    transcripts: Object.fromEntries([
      [AUTO_ROOT_ID, leadEventsOf({ speech })],
      ...specs.map((spec) => [
        agentRowIdOf({ key: spec.key }),
        [...childEventsOf({ spec }), ...askEventsOf({ spec })],
      ]),
    ]),
    spans: specs.filter((spec) => isOverOf({ spec })).map((spec) => spanOf({ spec })),
    questions: specs.flatMap((spec) => questionsOf({ spec })),
    turns: Object.fromEntries(
      specs
        .filter((spec) => (spec.state ?? 'running') === 'running')
        .map((spec): [AgentId, TurnState] => [
          agentRowIdOf({ key: spec.key }),
          spec.command === undefined
            ? {
                kind: 'running',
                runId: runIdOf({ key: spec.key }),
                startedAt: isoOf({ minute: spec.startedMin }),
              }
            : {
                kind: 'blocked',
                runId: runIdOf({ key: spec.key }),
                blockedAt: isoOf({ minute: 1 }),
              },
        ]),
    ),
  };
};
