import { parseAutoDelegationRole } from '@goodboy/core/auto';
import { MODEL_CATALOGS } from '@goodboy/core/providers';
import type { AutoArtifactLedgerRow, AutoDelegation } from '@goodboy/db';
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
import {
  aDelegation,
  aLeadPlan,
  anArtifactRow,
  aView,
} from '../../../../../../features/auto/testing/autoViewFixtures';
import type { AppState } from '../../../../../../store/types';
import { AUTO_ROOT_ID, AUTO_SESSION, type AutoSceneData } from '../../u24/autoSceneSeed';
import type { RunAgentSpec, RunAskSpec, RunSpec } from './runAgentsData';

const MINUTE_MS = 60_000;
const LOADED_AT = Date.now();
const LIVE_MINUTES = 106;
const SONNET = MODEL_CATALOGS.anthropic.find((model) => model.label === 'Sonnet 5.5')?.key ?? '';
const CODEX = MODEL_CATALOGS.codex[0]?.key ?? 'codex';

type RunParams = {
  readonly run: RunSpec;
};

type ClockParams = RunParams & {
  readonly at: string;
};

type AgentParams = RunParams & {
  readonly ask: RunAskSpec;
  readonly agent: RunAgentSpec;
};

type NumberParams = {
  readonly number: string;
};

const minutesOf = ({ at }: Pick<ClockParams, 'at'>): number => {
  const [hours = 0, minutes = 0] = at.split(':').map(Number);
  return hours * 60 + minutes;
};

const clockOf = ({ run, at }: ClockParams): number => {
  if (run.isLive) {
    const start = LOADED_AT - LIVE_MINUTES * MINUTE_MS;
    return start + (minutesOf({ at }) - minutesOf({ at: run.startedAt })) * MINUTE_MS;
  }
  const day = new Date(LOADED_AT);
  day.setHours(0, minutesOf({ at }), 0, 0);
  return day.getTime();
};

const orderOf = ({ ask, agent }: Pick<AgentParams, 'ask' | 'agent'>): number =>
  ask.agents.indexOf(agent) + 1;

const startOf = ({ run, ask, agent }: AgentParams): number =>
  clockOf({ run, at: ask.at }) + orderOf({ ask, agent }) * 1_000;

type MsParams = {
  readonly ms: number;
};

const isoOf = ({ ms }: MsParams): IsoDateTime =>
  brandId<IsoDateTime>({ value: new Date(ms).toISOString() });

const agentIdOf = ({ number }: NumberParams): AgentId =>
  brandId<AgentId>({ value: `mock-work-${number}` });

const parentOf = ({ number }: NumberParams): string | null =>
  number.includes('.') ? number.slice(0, number.indexOf('.')) : null;

const isSettledOf = ({ agent }: Pick<AgentParams, 'agent'>): boolean =>
  agent.state === undefined || agent.state === 'done' || agent.state === 'notOk';

const isTriedAgainOf = ({ ask, agent }: Pick<AgentParams, 'ask' | 'agent'>): boolean =>
  ask.agents.some((later) => later.replaces === agent.number);

const resultOf = ({ agent }: Pick<AgentParams, 'agent'>): unknown => {
  const [count, added, removed] = agent.files ?? [0, 0, 0];
  return {
    outcome: 'completed',
    declared: {
      summary: agent.said,
      envelope: {
        verdict: agent.state === 'notOk' ? 'not_ok' : 'ok',
        said: agent.said,
        needs: '',
        notes: [],
      },
    },
    verified: {
      changedFiles: Array.from({ length: count }, (_, index) => ({
        path: `credits/part-${agent.number}-${index}.ts`,
        ownership: 'attempt',
      })),
      changedTotals: { files: count, added, removed },
      checks: [],
    },
  };
};

const delegationOf = ({ run, ask, agent }: AgentParams): AutoDelegation => {
  const isSettled = isSettledOf({ agent });
  const isTriedAgain = isTriedAgainOf({ ask, agent });
  const parent = parentOf({ number: agent.number });
  const start = startOf({ run, ask, agent });
  const base = aDelegation({
    key: `work-${agent.number}`,
    role: agent.role,
    state: isSettled ? 'settled' : agent.state === 'waiting' ? 'accepted' : 'running',
    outcome: isSettled ? (isTriedAgain ? 'failed' : 'completed') : null,
    model: agent.model === 'other' ? CODEX : SONNET,
    effort: 'medium',
    ...(agent.model === 'other' ? { routing: { provider: 'codex' } } : {}),
    ...(agent.replaces === undefined ? {} : { replaces: `delegation-work-${agent.replaces}` }),
    result: isSettled && !isTriedAgain ? resultOf({ agent }) : null,
    settledAt: isSettled ? start + agent.minutes * MINUTE_MS : null,
  });
  return {
    ...base,
    childAgentId: agentIdOf({ number: agent.number }),
    reason: isTriedAgain ? 'process_error' : base.reason,
    request: {
      ...base.request,
      task: agent.task,
      ...(agent.step !== undefined && { step: String(agent.step) }),
    },
    createdAt: start,
    spawnedByRunId: parent === null ? null : `run-work-${parent}`,
  };
};

const agentOf = ({ run, ask, agent }: AgentParams): Agent => {
  const start = startOf({ run, ask, agent });
  const isSettled = isSettledOf({ agent });
  const end = isoOf({ ms: start + agent.minutes * MINUTE_MS });
  return {
    id: agentIdOf({ number: agent.number }),
    sessionId: AUTO_SESSION.id,
    ordinal: 0,
    name: agent.role,
    kind: agent.role,
    status: isTriedAgainOf({ ask, agent })
      ? 'failed'
      : isSettled
        ? 'completed'
        : agent.state === 'waiting'
          ? 'pending'
          : 'running',
    startedAt: isoOf({ ms: isSettled ? start : LOADED_AT - agent.minutes * MINUTE_MS }),
    ...(isSettled && { completedAt: end, lastFinishedAt: end, lastViewedAt: end }),
    parentAgentId: AUTO_ROOT_ID,
  };
};

const reportOf = ({ run, ask, agent }: AgentParams): ReadonlyArray<AutoArtifactLedgerRow> => {
  const title = agent.report ?? agent.plan;
  if (title === undefined) {
    return [];
  }
  const base = anArtifactRow({
    id: `mock-work-report-${agent.number}`,
    kind: agent.report === undefined ? 'plan' : 'report',
    title,
  });
  const createdAt = startOf({ run, ask, agent });
  return [
    {
      ...base,
      updatedAt: createdAt,
      artifact: {
        ...base.artifact,
        createdAt,
        ownerAgentId: agentIdOf({ number: agent.number }),
        ownerDelegationId: brandId<AutoDelegationId>({
          value: `delegation-work-${agent.number}`,
        }),
      },
    },
  ];
};

const planOf = ({ run }: RunParams): ReadonlyArray<AutoArtifactLedgerRow> =>
  run.steps.length === 0 ? [] : [aLeadPlan({ steps: run.steps, title: run.title })];

const eventsOf = ({ run }: RunParams): ReadonlyArray<TurnEvent> =>
  run.asks.flatMap((ask, index): ReadonlyArray<TurnEvent> => {
    const runId = brandId<ProviderRunId>({ value: `run-lead-${index}` });
    const start = clockOf({ run, at: ask.at });
    return [
      { kind: 'user_text', runId, text: ask.text, at: isoOf({ ms: start }) },
      ...(ask.answer === null
        ? []
        : [
            {
              kind: 'assistant_text' as const,
              runId,
              delta: ask.answer,
              at: isoOf({ ms: start + 40_000 }),
            },
          ]),
    ];
  });

type SceneParams = RunParams & {
  readonly scene: AutoSceneData;
};

const everyAgentOf = ({ run }: RunParams): ReadonlyArray<AgentParams> =>
  run.asks.flatMap((ask) => ask.agents.map((agent) => ({ run, ask, agent })));

export const runAgentsSceneOf = ({ run, scene }: SceneParams): AutoSceneData => {
  const root = scene.agents.find((agent) => agent.id === AUTO_ROOT_ID);
  const every = everyAgentOf({ run });
  const parents = new Set(every.flatMap(({ agent }) => parentOf({ number: agent.number }) ?? []));
  const view = {
    ...aView({
      phase: run.isLive ? 'waiting' : 'answering',
      capUsd: run.capUsd,
      spentUsd: run.spentUsd,
      rootAsk: run.asks[0]?.text ?? null,
      delegations: every.map((one) => delegationOf(one)),
      artifacts: [...planOf({ run }), ...every.flatMap((one) => reportOf(one))],
      deliveredResults: every
        .filter(({ agent }) => parents.has(agent.number))
        .map(({ agent }) => ({
          runId: brandId<ProviderRunId>({ value: `run-work-${agent.number}` }),
          delegationId: `delegation-work-${agent.number}`,
          childAgentId: agentIdOf({ number: agent.number }),
          role: agent.role,
          provider: 'anthropic',
          model: SONNET,
          outcome: 'completed',
          summary: null,
          outcomeLine: null,
          artifacts: [],
        })),
    }),
    refusals: [],
    unanswered: every.flatMap(({ agent }) =>
      (agent.unanswered ?? []).map((command, index) => ({
        agentId: agentIdOf({ number: agent.number }),
        toolUseId: `ask-work-${agent.number}-${index}`,
        toolName: 'Bash',
        input: { command },
        isUnanswered: true,
        reason: null,
      })),
    ),
    requests: run.asks.slice(1).map((ask, index) => ({
      rowId: `message-work-${index}`,
      createdAt: clockOf({ run, at: ask.at }),
      text: ask.text,
      turn: index + 1,
    })),
  };
  return {
    ...scene,
    view: {
      ...view,
      tree: {
        ...scene.view.tree,
        phase: view.tree.phase,
        createdAt: clockOf({ run, at: run.startedAt }),
      },
    },
    events: eventsOf({ run }),
    hasPlanArtifact: false,
    agents: [
      ...(root === undefined ? [] : [{ ...root, name: run.title }]),
      ...every.map((one) => agentOf(one)),
    ],
  };
};

export const runAgentsQuestionsOf = ({ run }: RunParams): ReadonlyArray<OpenQuestion> => {
  const asking = everyAgentOf({ run }).find(({ agent }) => agent.state === 'asking');
  return asking === undefined || run.question === null
    ? []
    : [
        {
          id: brandId<OpenQuestionId>({ value: 'mock-work-question' }),
          sessionId: AUTO_SESSION.id,
          createdByAgentId: agentIdOf({ number: asking.agent.number }),
          text: run.question,
          suggestedAnswers: [],
          isBlocking: true,
          userAnswer: null,
          status: 'open',
          createdAt: isoOf({ ms: LOADED_AT - 5 * MINUTE_MS }),
        },
      ];
};

export const runAgentsSpansOf = ({ run }: RunParams): ReadonlyArray<MeasuredTurnSpan> =>
  everyAgentOf({ run }).flatMap((one): ReadonlyArray<MeasuredTurnSpan> => {
    const { agent } = one;
    const role = parseAutoDelegationRole({ role: agent.role });
    if (role === null || !isSettledOf({ agent })) {
      return [];
    }
    const start = startOf(one);
    return [
      {
        agentId: agentIdOf({ number: agent.number }),
        parentAgentId: AUTO_ROOT_ID,
        agentStatus: 'completed',
        workflowRunId: null,
        isOrchestratedRunDone: false,
        stepRole: role,
        provider: 'anthropic',
        model: SONNET,
        effort: 'medium',
        startedAtMs: start,
        endedAtMs: start + agent.minutes * MINUTE_MS,
        endReason: 'succeeded',
        costUsd: null,
        touchedMountIds: null,
      },
    ];
  });

export const runAgentsPatchOf = ({ run }: RunParams): Partial<AppState> => {
  const working = everyAgentOf({ run }).filter(
    ({ agent }) => agent.state === 'running' || agent.state === 'asking',
  );
  return {
    mountGithub: {},
    mountRequests: {},
    mountPrLinks: {},
    transcripts: {
      [AUTO_ROOT_ID]: eventsOf({ run }),
      ...Object.fromEntries(
        working.map(({ agent }): readonly [AgentId, ReadonlyArray<TurnEvent>] => [
          agentIdOf({ number: agent.number }),
          agent.permission !== undefined
            ? [
                {
                  kind: 'permission_request',
                  runId: brandId<ProviderRunId>({ value: `run-work-${agent.number}` }),
                  toolUseId: `ask-${agent.number}`,
                  toolName: 'Bash',
                  input: { command: agent.permission },
                  at: isoOf({ ms: LOADED_AT }),
                },
              ]
            : agent.tool === undefined
              ? []
              : [
                  {
                    kind: 'tool_call_start',
                    runId: brandId<ProviderRunId>({ value: `run-work-${agent.number}` }),
                    toolUseId: `tool-${agent.number}`,
                    toolName: agent.tool.name,
                    input: agent.tool.input,
                    at: isoOf({ ms: LOADED_AT }),
                  },
                ],
        ]),
      ),
    },
    agentTurnState: {
      [AUTO_ROOT_ID]: { kind: 'idle', lastActivityAt: isoOf({ ms: LOADED_AT }) },
      ...Object.fromEntries(
        working
          .filter(({ agent }) => agent.state === 'running')
          .map(({ agent }): readonly [AgentId, TurnState] => [
            agentIdOf({ number: agent.number }),
            agent.permission === undefined
              ? {
                  kind: 'running',
                  runId: brandId<ProviderRunId>({ value: `run-work-${agent.number}` }),
                  startedAt: isoOf({ ms: LOADED_AT - agent.minutes * MINUTE_MS }),
                }
              : {
                  kind: 'blocked',
                  runId: brandId<ProviderRunId>({ value: `run-work-${agent.number}` }),
                  blockedAt: isoOf({ ms: LOADED_AT }),
                },
          ]),
      ),
    },
  };
};
