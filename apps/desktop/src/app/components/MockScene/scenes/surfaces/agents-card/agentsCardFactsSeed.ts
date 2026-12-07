import { EMPTY_DURATION_HISTORY, type DurationHistory } from '@goodboy/core/estimates';
import type { AutoDelegation } from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type AgentRole,
  type MeasuredTurnSpan,
  type ProviderRunId,
  type TelemetryRecord,
  type TelemetryRecordId,
  type TurnEvent,
  type TurnState,
} from '@goodboy/types';
import { sceneClock } from '../../../sceneClock';
import { AUTO_ROOT_ID, AUTO_SESSION } from '../../u24/autoSceneSeed';
import type { AgentsCardPhase, AgentsCardStateName } from './agentsCardTypes';

const clock = sceneClock({ anchor: '2026-10-13T12:21:00.000Z' });

type TimeParams = {
  readonly time: string;
};

const at = ({ time }: TimeParams) => clock.iso({ at: `2026-10-13T${time}.000Z` });
const ms = ({ time }: TimeParams): number => clock.ms({ at: `2026-10-13T${time}.000Z` });

export type AgentsCardFacts = Readonly<{
  events: ReadonlyArray<TurnEvent>;
  rootTurn: TurnState;
  telemetry: ReadonlyArray<TelemetryRecord>;
  spans: ReadonlyArray<MeasuredTurnSpan>;
  history: DurationHistory;
  childTurns: Readonly<Record<string, TurnState>>;
}>;

type PickParams = {
  readonly state: AgentsCardStateName;
  readonly index: number;
};

type FactsParams = {
  readonly phase: AgentsCardPhase;
  readonly template: AutoDelegation | undefined;
  readonly picks: ReadonlyArray<PickParams>;
};

const LEAD_RUN = brandId<ProviderRunId>({ value: 'mock-agents-card-run-lead' });

const ROLES: ReadonlyArray<AgentRole> = [
  'implementer',
  'tester',
  'ci-fixer',
  'reviewer',
  'implementer',
  'tester',
  'docs',
  'reviewer',
  'implementer',
  'tester',
];

const COSTS = [0.42, 0.31, 0.12, 0.2, 0.38, 0.27, 0.09, 0.15, 0.11, 0.33] as const;
const RUN_SECONDS = [74, 152, 95, 60, 118, 83, 131, 47, 66, 109] as const;
const HISTORY_MINUTES = [3, 4, 5, 4, 6] as const;
const SECONDS_BETWEEN_SPAWNS = 8;
const PROVIDER = 'anthropic';
const MODEL = 'sonnet-5.5';
const EFFORT = 'medium';

const LEAD_BEFORE: ReadonlyArray<string> = [
  'Starting the rounding fix across the agents.',
  'The Implementer and the Tester are in, the reviews come next.',
  'Waiting on the first results.',
];

const LEAD_FINAL =
  'Fixed. The totals now round once, at the end, in ledger-core. The notify-relay retry posts once per message, and the payments-api suite passes.';

const LEAD_TIMES: ReadonlyArray<string> = ['12:04:10', '12:04:40', '12:05:40', '12:09:30'];

const leadEventsOf = ({ phase }: Pick<FactsParams, 'phase'>): ReadonlyArray<TurnEvent> => {
  const texts = phase === 'running' ? LEAD_BEFORE : [...LEAD_BEFORE, LEAD_FINAL];
  return [
    {
      kind: 'user_text',
      runId: LEAD_RUN,
      text: 'Round the ledger totals once and make the notify-relay retry idempotent.',
      at: at({ time: '12:04:00' }),
    },
    ...texts.map((text, index): TurnEvent => ({
      kind: 'assistant_text',
      runId: brandId<ProviderRunId>({ value: `mock-agents-card-run-lead-${index}` }),
      delta: text,
      at: at({ time: LEAD_TIMES[index] ?? '12:09:30' }),
    })),
  ];
};

const runOf = ({ index }: Pick<PickParams, 'index'>): ProviderRunId =>
  brandId<ProviderRunId>({ value: `mock-agents-card-run-${index}` });

const agentOf = ({ index }: Pick<PickParams, 'index'>): AgentId =>
  brandId<AgentId>({ value: `mock-agents-card-${index}` });

const startMsOf = ({ index }: Pick<PickParams, 'index'>): number =>
  ms({ time: '12:04:24' }) + index * SECONDS_BETWEEN_SPAWNS * 1_000;

const isSettled = ({ state }: Pick<PickParams, 'state'>): boolean =>
  state === 'done' || state === 'failed';

const telemetryOf = ({ picks }: Pick<FactsParams, 'picks'>): ReadonlyArray<TelemetryRecord> =>
  picks
    .filter(({ state }) => state !== 'queued')
    .map(({ state, index }) => ({
      id: brandId<TelemetryRecordId>({ value: `mock-agents-card-telemetry-${index}` }),
      runId: runOf({ index }),
      sessionId: AUTO_SESSION.id,
      kind: 'turn',
      provider: PROVIDER,
      model: MODEL,
      inputTokens: 9_000,
      outputTokens: 2_400,
      estimatedCostUsd: (COSTS[index] ?? 0.2) * (isSettled({ state }) ? 1 : 0.5),
      recordedAt: at({ time: '12:08:00' }),
    }));

const spansOf = ({ picks }: Pick<FactsParams, 'picks'>): ReadonlyArray<MeasuredTurnSpan> =>
  picks.filter(isSettled).map(({ state, index }) => {
    const startedAtMs = startMsOf({ index });
    return {
      agentId: agentOf({ index }),
      parentAgentId: AUTO_ROOT_ID,
      agentStatus: state === 'failed' ? 'failed' : 'completed',
      workflowRunId: null,
      isOrchestratedRunDone: false,
      stepRole: ROLES[index] ?? 'implementer',
      provider: PROVIDER,
      model: MODEL,
      effort: EFFORT,
      startedAtMs,
      endedAtMs: startedAtMs + (RUN_SECONDS[index] ?? 80) * 1_000,
      endReason: state === 'failed' ? 'failed' : 'succeeded',
      costUsd: COSTS[index] ?? 0.2,
      touchedMountIds: null,
    };
  });

const historyOf = ({ template }: Pick<FactsParams, 'template'>): DurationHistory => {
  const routing = template?.routing;
  const record = typeof routing === 'object' && routing !== null ? routing : {};
  const model = 'model' in record && typeof record.model === 'string' ? record.model : MODEL;
  const effort = 'effort' in record && typeof record.effort === 'string' ? record.effort : EFFORT;
  const roles = [...new Set(ROLES)];
  return {
    ...EMPTY_DURATION_HISTORY,
    steps: roles.flatMap((role) =>
      HISTORY_MINUTES.map((minutes) => ({
        role,
        provider: PROVIDER,
        model,
        effort,
        activeMs: minutes * 60_000,
        costUsd: 0.25,
        endedAtMs: ms({ time: '12:00:00' }),
      })),
    ),
  };
};

const childTurnsOf = ({ picks }: Pick<FactsParams, 'picks'>): Readonly<Record<string, TurnState>> =>
  Object.fromEntries(
    picks
      .filter(({ state }) => state === 'running')
      .map(({ index }): [string, TurnState] => [
        agentOf({ index }),
        {
          kind: 'running',
          runId: runOf({ index }),
          startedAt: at({ time: `12:19:${String(20 + index * 3).padStart(2, '0')}` }),
        },
      ]),
  );

export const agentsCardFactsOf = ({ phase, template, picks }: FactsParams): AgentsCardFacts => ({
  events: leadEventsOf({ phase }),
  rootTurn: { kind: 'idle', lastActivityAt: at({ time: '12:20:00' }) },
  telemetry: telemetryOf({ picks }),
  spans: spansOf({ picks }),
  history: historyOf({ template }),
  childTurns: childTurnsOf({ picks }),
});
