import {
  brandId,
  type Agent,
  type AgentId,
  type IsoDateTime,
  type MeasuredTurnSpan,
  type SessionEvent,
  type SessionEventId,
  type OpenQuestion,
  type OpenQuestionId,
  type SessionId,
} from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import { AUTO_ROOT_ID, autoSceneOf } from '../u24/autoSceneSeed';
import { runGraphSceneOf, runGraphSpansOf } from '../surfaces/run-graph/runGraphSceneOf';

export type ActivityAutoRunVariant = 'tree' | 'long';

type Params = {
  readonly sessionId: SessionId;
  readonly variant?: ActivityAutoRunVariant;
  readonly hasQuestion?: boolean;
};

type OffsetParams = {
  readonly offsetMs: number;
};

type ViewParams = OffsetParams & {
  readonly view: AutoTreeView;
  readonly sessionId: SessionId;
  readonly rootAsk: string;
};

type AgentParams = OffsetParams & {
  readonly agent: Agent;
  readonly sessionId: SessionId;
};

type SpanParams = OffsetParams & {
  readonly span: MeasuredTurnSpan;
};

type IsoParams = OffsetParams & {
  readonly at: IsoDateTime | undefined;
};

const MINUTE_MS = 60_000;

const QUIET_MS = 4 * MINUTE_MS;

type DecisionsParams = {
  readonly key: string;
  readonly agentId: AgentId;
  readonly atMs: number;
  readonly sessionId: SessionId;
};

const decisionsEventOf = ({ key, agentId, atMs, sessionId }: DecisionsParams): SessionEvent => ({
  id: brandId<SessionEventId>({ value: `mock-activity-auto-decisions-${key}` }),
  sessionId,
  kind: 'decisions_changed',
  payload: {
    added: 3,
    replaced: 0,
    withdrawn: 0,
    merged: 0,
    restored: 0,
    agentId,
    decisionChanges: [
      { kind: 'added', number: 8, text: 'Key the dedupe check on the processor event id' },
      { kind: 'added', number: 9, text: 'Check the key inside the credit transaction' },
      { kind: 'added', number: 10, text: 'Keep the first key when a credit is retried' },
    ],
  },
  createdAt: brandId<IsoDateTime>({ value: new Date(atMs).toISOString() }),
});

const isoShifted = ({ at, offsetMs }: IsoParams): IsoDateTime | undefined =>
  at === undefined
    ? undefined
    : brandId<IsoDateTime>({ value: new Date(Date.parse(at) + offsetMs).toISOString() });

const viewShifted = ({ view, sessionId, rootAsk, offsetMs }: ViewParams): AutoTreeView => ({
  ...view,
  rootAsk,
  tree: { ...view.tree, sessionId },
  delegations: view.delegations.map((delegation) => ({
    ...delegation,
    createdAt: delegation.createdAt + offsetMs,
    deadlineAt: delegation.deadlineAt + offsetMs,
    settledAt: delegation.settledAt === null ? null : delegation.settledAt + offsetMs,
  })),
  refusals: (view.refusals ?? []).map((refusal) => ({
    ...refusal,
    createdAt: refusal.createdAt + offsetMs,
  })),
  readMessages: (view.readMessages ?? []).map((message) => ({
    ...message,
    createdAt: message.createdAt + offsetMs,
  })),
  requests: (view.requests ?? []).map((message) => ({
    ...message,
    createdAt: message.createdAt + offsetMs,
  })),
});

const agentShifted = ({ agent, sessionId, offsetMs }: AgentParams): Agent => {
  const startedAt = isoShifted({ at: agent.startedAt, offsetMs });
  const completedAt = isoShifted({ at: agent.completedAt, offsetMs });
  const lastFinishedAt = isoShifted({ at: agent.lastFinishedAt, offsetMs });
  const lastViewedAt = isoShifted({ at: agent.lastViewedAt, offsetMs });
  return {
    ...agent,
    sessionId,
    ...(startedAt === undefined ? {} : { startedAt }),
    ...(completedAt === undefined ? {} : { completedAt }),
    ...(lastFinishedAt === undefined ? {} : { lastFinishedAt }),
    ...(lastViewedAt === undefined ? {} : { lastViewedAt }),
  };
};

const spanShifted = ({ span, offsetMs }: SpanParams): MeasuredTurnSpan => ({
  ...span,
  startedAtMs: span.startedAtMs + offsetMs,
  endedAtMs: span.endedAtMs + offsetMs,
});

export const seedActivityAutoRun = ({
  sessionId,
  variant = 'tree',
  hasQuestion = true,
}: Params): void => {
  const scene = runGraphSceneOf({ variant, scene: autoSceneOf({ state: 'working' }) });
  const newest = Math.max(
    ...scene.view.delegations.map((delegation) =>
      Math.max(delegation.createdAt, delegation.settledAt ?? 0),
    ),
  );
  const offsetMs = Date.now() - QUIET_MS - newest;
  const oldest = Math.min(...scene.view.delegations.map((delegation) => delegation.createdAt));
  const agents = scene.agents.map((agent) => {
    const shifted = agentShifted({ agent, sessionId, offsetMs });
    return agent.id === AUTO_ROOT_ID
      ? {
          ...shifted,
          startedAt: brandId<IsoDateTime>({
            value: new Date(oldest + offsetMs - MINUTE_MS).toISOString(),
          }),
        }
      : shifted;
  });
  const decisions = [
    decisionsEventOf({
      key: 'lead',
      agentId: AUTO_ROOT_ID,
      atMs: oldest + offsetMs + 5 * MINUTE_MS,
      sessionId,
    }),
    decisionsEventOf({
      key: 'planner',
      agentId: brandId<AgentId>({ value: 'mock-rg-planner' }),
      atMs: oldest + offsetMs + 4 * MINUTE_MS,
      sessionId,
    }),
  ];
  const view = viewShifted({
    view: scene.view,
    sessionId,
    rootAsk: 'Fix the duplicate credit on retried webhooks',
    offsetMs,
  });
  const question: OpenQuestion = {
    id: brandId<OpenQuestionId>({ value: 'mock-activity-auto-question' }),
    sessionId,
    createdByAgentId: brandId<AgentId>({ value: 'mock-rg-debug' }),
    text: 'How many retries count as stuck?',
    suggestedAnswers: [],
    isBlocking: true,
    userAnswer: null,
    status: 'open',
    createdAt: brandId<IsoDateTime>({ value: new Date(Date.now() - QUIET_MS).toISOString() }),
  };
  const spans = runGraphSpansOf({ variant }).map((span) => spanShifted({ span, offsetMs }));
  useAppStore.setState((state) => {
    const keptAgents = (state.sessionPhaseRuns[sessionId] ?? []).filter(
      (agent) => !agents.some((added) => added.id === agent.id),
    );
    return {
      sessionPhaseRuns: { ...state.sessionPhaseRuns, [sessionId]: [...keptAgents, ...agents] },
      agentKindOverride: { ...state.agentKindOverride, [AUTO_ROOT_ID]: 'auto' },
      agentProviderOverride: { ...state.agentProviderOverride, [AUTO_ROOT_ID]: 'anthropic' },
      agentModelOverride: { ...state.agentModelOverride, [AUTO_ROOT_ID]: 'opus-5.5' },
      autoTreeViews: { ...state.autoTreeViews, [sessionId]: [view] },
      loadAutoTrees: async () => undefined,
      agentTurnState: { ...state.agentTurnState, [AUTO_ROOT_ID]: scene.rootTurn },
      transcripts: { ...state.transcripts, [AUTO_ROOT_ID]: scene.events },
      sessionEvents: {
        ...state.sessionEvents,
        [sessionId]: [...(state.sessionEvents[sessionId] ?? []), ...decisions],
      },
      sessionOpenQuestions: {
        ...state.sessionOpenQuestions,
        [sessionId]: [
          ...(state.sessionOpenQuestions[sessionId] ?? []),
          ...(hasQuestion ? [question] : []),
        ],
      },
      sessionTurnSpans: {
        ...state.sessionTurnSpans,
        [sessionId]: [...(state.sessionTurnSpans[sessionId] ?? []), ...spans],
      },
    };
  });
};
