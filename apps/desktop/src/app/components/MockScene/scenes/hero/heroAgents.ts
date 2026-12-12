import type { AutoDelegation } from '@goodboy/db';
import {
  brandId,
  type Agent,
  type AgentId,
  type AgentRole,
  type IsoDateTime,
  type MeasuredTurnSpan,
  type ProviderId,
  type ProviderRunId,
  type TelemetryRecord,
  type TelemetryRecordId,
  type TurnEvent,
  type TurnState,
} from '@goodboy/types';
import { sceneClock } from '../../sceneClock';
import { AUTO_ROOT_ID, AUTO_SESSION, autoSceneOf } from '../u24/autoSceneSeed';

const clock = sceneClock({ anchor: '2026-10-13T12:21:00.000Z' });

type AtParams = {
  readonly time: string;
};

const at = ({ time }: AtParams): IsoDateTime => clock.iso({ at: `2026-10-13T${time}.000Z` });
const ms = ({ time }: AtParams): number => clock.ms({ at: `2026-10-13T${time}.000Z` });

type HeroAgentSpec = Readonly<{
  key: string;
  role: Extract<AgentRole, 'implementer' | 'reviewer' | 'tester'>;
  provider: Extract<ProviderId, 'anthropic' | 'codex'>;
  model: string;
  effort: string;
  task: string;
  summary: string;
  startedAt: string;
  endedAt: string;
  costUsd: number;
}>;

const HERO_AGENTS: ReadonlyArray<HeroAgentSpec> = [
  {
    key: 'tester',
    role: 'tester',
    provider: 'anthropic',
    model: 'claude-haiku-5-5',
    effort: 'medium',
    task: 'Time the payout export for a 60,000 row merchant',
    summary: 'Added a timing test. Main takes 94 s for 60,000 rows.',
    startedAt: '12:04:24',
    endedAt: '12:07:41',
    costUsd: 0.18,
  },
  {
    key: 'implementer',
    role: 'implementer',
    provider: 'anthropic',
    model: 'claude-sonnet-5-5',
    effort: 'high',
    task: 'Stream payout rows into the export',
    summary: 'Rows stream in pages of 5,000. The timing test runs in 6 s.',
    startedAt: '12:08:02',
    endedAt: '12:14:36',
    costUsd: 0.46,
  },
  {
    key: 'reviewer',
    role: 'reviewer',
    provider: 'codex',
    model: 'gpt-5.5',
    effort: 'high',
    task: 'Review the streamed export in payments-api',
    summary: 'The stream closes cleanly on error. No changes asked.',
    startedAt: '12:14:50',
    endedAt: '12:18:12',
    costUsd: 0.21,
  },
];

export const HERO_BRANCH = 'hl/faster-payout-export';

const LEAD_RUN = brandId<ProviderRunId>({ value: 'mock-hero-run-lead' });
const LEAD_REPLY_RUN = brandId<ProviderRunId>({ value: 'mock-hero-run-lead-reply' });
const DELIVERY_RUN = brandId<ProviderRunId>({ value: 'mock-hero-run-delivery' });

const HERO_OPENING = 'Speed up the payout export, with a test and a review.';

const HERO_DELIVERY = 'Reviewer: the stream closes cleanly on error. No changes asked.';

const HERO_LATEST_REPLY = '60,000 rows now export in 6 s, down from 94 s. Ready to push.';

type KeyParams = {
  readonly key: string;
};

const idOf = ({ key }: KeyParams): AgentId => brandId<AgentId>({ value: `mock-hero-agent-${key}` });

const runOf = ({ key }: KeyParams): ProviderRunId =>
  brandId<ProviderRunId>({ value: `mock-hero-run-${key}` });

type DelegationParams = {
  readonly spec: HeroAgentSpec;
  readonly index: number;
  readonly template: AutoDelegation;
};

const delegationOf = ({ spec, index, template }: DelegationParams): AutoDelegation => ({
  ...template,
  id: brandId({ value: `mock-hero-delegation-${spec.key}` }),
  childAgentId: idOf({ key: spec.key }),
  batchId: brandId({ value: `mock-hero-batch-${spec.key}` }),
  requestId: brandId({ value: `mock-hero-request-${spec.key}` }),
  requestHash: `mock-hero-${spec.key}`,
  firstAttemptId: brandId({ value: `mock-hero-attempt-${spec.key}` }),
  slot: index,
  role: spec.role,
  request: {
    task: spec.task,
    reason: 'Part of the HBL-415 payout export speedup.',
    step: String(index + 1),
  },
  routing: {
    provider: spec.provider,
    model: spec.model,
    effort: spec.effort,
    reason: 'chosen for the role',
  },
  state: 'settled',
  outcome: 'completed',
  result: {
    schemaVersion: 1,
    declared: {
      completion: 'done',
      summary: spec.summary,
      envelope: { verdict: 'ok', said: spec.summary, needs: '', notes: [spec.summary] },
    },
    verified: { changedFiles: [], checks: [] },
    artifacts: [],
    openQuestions: [],
    reason: null,
  },
  isStopping: false,
  reviseOf: null,
  baseRevision: null,
  createdAt: ms({ time: spec.startedAt }),
  settledAt: ms({ time: spec.endedAt }),
});

type SpecParams = {
  readonly spec: HeroAgentSpec;
  readonly index: number;
};

const agentOf = ({ spec, index }: SpecParams): Agent => ({
  id: idOf({ key: spec.key }),
  sessionId: AUTO_SESSION.id,
  ordinal: index + 1,
  name: spec.task,
  status: 'completed',
  kind: spec.role,
  startedAt: at({ time: spec.startedAt }),
  runId: runOf({ key: spec.key }),
  completedAt: at({ time: spec.endedAt }),
  lastFinishedAt: at({ time: spec.endedAt }),
  parentAgentId: AUTO_ROOT_ID,
  providerOverride: spec.provider,
  modelOverride: spec.model,
  lastViewedAt: at({ time: '12:20:00' }),
});

const telemetryOf = ({ spec }: Pick<SpecParams, 'spec'>): TelemetryRecord => ({
  id: brandId<TelemetryRecordId>({ value: `mock-hero-telemetry-${spec.key}` }),
  runId: runOf({ key: spec.key }),
  sessionId: AUTO_SESSION.id,
  kind: 'turn',
  provider: spec.provider,
  model: spec.model,
  inputTokens: 18_000,
  outputTokens: 3_100,
  estimatedCostUsd: spec.costUsd,
  recordedAt: at({ time: '12:19:40' }),
});

const LEAD_TELEMETRY: TelemetryRecord = {
  id: brandId<TelemetryRecordId>({ value: 'mock-hero-telemetry-lead' }),
  runId: LEAD_REPLY_RUN,
  sessionId: AUTO_SESSION.id,
  kind: 'turn',
  provider: 'anthropic',
  model: 'claude-opus-5-5',
  inputTokens: 12_000,
  outputTokens: 900,
  estimatedCostUsd: 0.32,
  recordedAt: at({ time: '12:19:40' }),
};

const spanOf = ({ spec }: Pick<SpecParams, 'spec'>): MeasuredTurnSpan => ({
  agentId: idOf({ key: spec.key }),
  parentAgentId: AUTO_ROOT_ID,
  agentStatus: 'completed',
  workflowRunId: null,
  isOrchestratedRunDone: true,
  stepRole: spec.role,
  provider: spec.provider,
  model: spec.model,
  effort: spec.effort,
  startedAtMs: ms({ time: spec.startedAt }),
  endedAtMs: ms({ time: spec.endedAt }),
  endReason: 'succeeded',
  costUsd: spec.costUsd,
  touchedMountIds: null,
});

const LEAD_EVENTS: ReadonlyArray<TurnEvent> = [
  { kind: 'user_text', runId: LEAD_RUN, text: HERO_OPENING, at: at({ time: '12:04:00' }) },
  {
    kind: 'user_text',
    runId: DELIVERY_RUN,
    text: HERO_DELIVERY,
    deliveredBy: 'auto',
    at: at({ time: '12:18:20' }),
  },
  {
    kind: 'assistant_text',
    runId: LEAD_REPLY_RUN,
    delta: HERO_LATEST_REPLY,
    at: at({ time: '12:18:30' }),
  },
];

type HeroChat = Readonly<{
  view: ReturnType<typeof autoSceneOf>['view'];
  agents: ReadonlyArray<Agent>;
  events: ReadonlyArray<TurnEvent>;
  rootTurn: TurnState;
  telemetry: ReadonlyArray<TelemetryRecord>;
  spans: ReadonlyArray<MeasuredTurnSpan>;
}>;

export const heroChatOf = (): HeroChat => {
  const base = autoSceneOf({ state: 'done' });
  const template = base.view.delegations[0];
  const root = base.agents.find((agent) => agent.id === AUTO_ROOT_ID);
  if (template === undefined || root === undefined) {
    throw new Error('The hero scene needs the Lead scene template.');
  }
  const children = HERO_AGENTS.map((spec, index) => agentOf({ spec, index }));
  return {
    view: {
      ...base.view,
      delegations: HERO_AGENTS.map((spec, index) => delegationOf({ spec, index, template })),
      artifacts: [],
      askTimes: [ms({ time: '12:04:00' })],
    },
    agents: [
      {
        ...root,
        name: 'Stream the payout export',
        status: 'completed',
        completedAt: at({ time: '12:18:30' }),
        lastFinishedAt: at({ time: '12:18:30' }),
        runId: LEAD_REPLY_RUN,
        branch: HERO_BRANCH,
        modelOverride: 'claude-opus-5-5',
      },
      ...children,
    ],
    events: LEAD_EVENTS,
    rootTurn: { kind: 'idle', lastActivityAt: at({ time: '12:18:30' }) },
    telemetry: [...HERO_AGENTS.map((spec) => telemetryOf({ spec })), LEAD_TELEMETRY],
    spans: HERO_AGENTS.map((spec) => spanOf({ spec })),
  };
};
