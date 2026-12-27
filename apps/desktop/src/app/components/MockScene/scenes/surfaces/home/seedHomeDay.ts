import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type OpenQuestionId,
  type ProviderId,
  type ProviderLimits,
  type ProviderRunId,
  type Session,
  type SessionId,
} from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import type { NewTaskRow } from '../../../../../../features/inbox/newTaskRow';
import { sessionById } from '../../../../../../store/slices/sessions/sessionIndex';
import { WORKSPACE_ID } from '../../BoardScene';
import type { HomeDay } from './homeDay';
import { homeTodayOf } from './homeTodayOf';
import { seedHomeLife } from './seedHomeLife';

type Params = {
  readonly day: HomeDay;
};

type IdParams = {
  readonly name: string;
};

type LimitParams = {
  readonly providerId: ProviderId;
  readonly hours: number;
};

type CopyParams = {
  readonly source: Session;
  readonly name: string;
  readonly goal: string;
};

const HOUR_MS = 3_600_000;

const sessionIdOf = ({ name }: IdParams): SessionId =>
  brandId<SessionId>({ value: `mock-board-session-${name}` });

type InParams = {
  readonly ms: number;
};

const isoIn = ({ ms }: InParams): IsoDateTime =>
  brandId<IsoDateTime>({ value: new Date(Date.now() + ms).toISOString() });

const TASKS: ReadonlyArray<NewTaskRow> = [
  {
    key: 'scene-task-hbl-409',
    provider: 'linear',
    identifier: 'HBL-409',
    title: 'Statement export drops the last day of the month',
    context: 'Harborline',
    isError: false,
    isOpenable: true,
  },
  {
    key: 'scene-task-96',
    provider: 'github',
    identifier: '#96',
    title: 'Aumentare la precisione decimale nelle voci del registro contabile',
    context: 'ledger-core',
    isError: false,
    isOpenable: true,
  },
];

const TITLES: Readonly<Record<string, string>> = {
  'settlement-rounding': "Correggere l'arrotondamento dell'esportazione mensile dei pagamenti",
  'payout-export': 'Aggiornare le notifiche dei bonifici respinti nel centro assistenza',
};

const CROWD: ReadonlyArray<readonly [string, string, string, ReadonlyArray<string>]> = [
  [
    'invoices',
    'Die Rechnungen vom November noch einmal abgleichen',
    'Do credit notes count?',
    ['Yes, as invoices', 'No, leave them out'],
  ],
  [
    'price-list',
    'Compare our fees with the new price list',
    'Which currency rounds first?',
    ['The one of the invoice', 'The one of the bank'],
  ],
  [
    'tenant-plan',
    'Per-tenant limits for the paid plans',
    'Which plan gets the higher limit?',
    ['Every paid plan', 'Only Enterprise'],
  ],
  [
    'retry-window',
    'Riprovare i pagamenti falliti durante la notte',
    'Retry for how long?',
    ['One night', 'Three nights'],
  ],
  [
    'audit-log',
    'Keep the audit log for the accountants',
    'Keep it for how many years?',
    ['Seven', 'Ten'],
  ],
  [
    'statement',
    'Show the last day in the statement export',
    'Which time zone closes the day?',
    ['The one of the merchant', 'UTC'],
  ],
  [
    'holds',
    'Release the holds after the bank confirms',
    'Release all at once?',
    ['All at once', 'One bank at a time'],
  ],
];

const WORKERS: ReadonlyArray<readonly [string, string, ProviderId]> = [
  ['refunds', 'Replay the refunds of the last quarter', 'cursor'],
  ['webhooks', 'Webhooks in der richtigen Reihenfolge senden', 'gemini'],
  ['fees', 'Spostare le commissioni nel nuovo listino', 'opencode'],
  ['cron', 'Retire the legacy export cron job for good', 'codex'],
];

const PROVIDERS_OUT: ReadonlyArray<LimitParams> = [
  { providerId: 'anthropic', hours: 3 },
  { providerId: 'gemini', hours: 14 },
  { providerId: 'cursor', hours: 40 },
  { providerId: 'codex', hours: 52 },
  { providerId: 'opencode', hours: 60 },
];

const copyOf = ({ source, name, goal }: CopyParams): Session => ({
  ...source,
  id: sessionIdOf({ name }),
  goal,
});

const outOf = ({ providerId, hours }: LimitParams): ProviderLimits => ({
  providerId,
  plan: 'pro',
  status: 'reached',
  windows: [
    {
      kind: 'fiveHour',
      model: null,
      status: 'reached',
      usedFraction: 1,
      resetsAt: isoIn({ ms: hours * HOUR_MS }),
    },
  ],
  observedAt: isoIn({ ms: -60_000 }),
});

const seedCrowd = (): void => {
  const state = useAppStore.getState();
  const asking = sessionById(state.sessions, sessionIdOf({ name: 'notify-backoff' }));
  const working = sessionById(state.sessions, sessionIdOf({ name: 'payout-export' }));
  if (asking === undefined || working === undefined) {
    return;
  }
  const [question] = state.sessionOpenQuestions[asking.id] ?? [];
  const [agent] = state.sessionPhaseRuns[working.id] ?? [];
  const asked = CROWD.map(([name, goal, text, answers], index) => ({
    session: copyOf({ source: asking, name, goal }),
    text,
    answers,
    index,
  }));
  const busy = WORKERS.map(([name, goal, provider]) => ({
    session: copyOf({ source: working, name, goal }),
    provider,
    agentId: brandId<AgentId>({ value: `scene-agent-${name}` }),
    runId: brandId<ProviderRunId>({ value: `scene-run-${name}` }),
  }));
  useAppStore.setState({
    sessions: [
      ...state.sessions,
      ...asked.map(({ session }) => session),
      ...busy.map(({ session }) => session),
    ],
    sessionOpenQuestions: {
      ...state.sessionOpenQuestions,
      ...Object.fromEntries(
        asked.map(({ session, text, answers, index }) => [
          session.id,
          question === undefined
            ? []
            : [
                {
                  ...question,
                  id: brandId<OpenQuestionId>({ value: `scene-question-${index}` }),
                  sessionId: session.id,
                  text,
                  suggestedAnswers: answers,
                  recommendedAnswer: answers[0] ?? '',
                  createdAt: isoIn({ ms: -(index + 2) * HOUR_MS }),
                },
              ],
        ]),
      ),
    },
    sessionPhaseRuns: {
      ...state.sessionPhaseRuns,
      ...Object.fromEntries(
        busy.map(({ session, agentId, runId }) => [
          session.id,
          agent === undefined ? [] : [{ ...agent, id: agentId, runId, sessionId: session.id }],
        ]),
      ),
    },
    runRouting: {
      ...state.runRouting,
      ...Object.fromEntries(
        busy.map(({ agentId, runId, provider }) => [
          agentId,
          { [runId]: { provider, model: 'scene', effort: null, route: null } },
        ]),
      ),
    },
  });
};

const seedWork = (): void => {
  const exporter = brandId<AgentId>({ value: 'mock-board-agent-export-implementer' });
  const reconciler = brandId<AgentId>({ value: 'mock-board-agent-retry-implementer' });
  const ready = sessionIdOf({ name: 'reconciliation-export' });
  useAppStore.setState((state) => {
    const github = state.sessionGithub[ready];
    const pr = github?.pr ?? null;
    return {
      sessions: state.sessions.map((session) => ({
        ...session,
        goal: TITLES[session.id.replace('mock-board-session-', '')] ?? session.goal,
      })),
      mountGithub: Object.fromEntries(
        Object.entries(state.mountGithub).map(([mountId, entry]) => [
          mountId,
          entry.pr?.number === 90
            ? {
                ...entry,
                pr: {
                  ...entry.pr,
                  isDraft: false,
                  state: 'approved' as const,
                  reviewDecision: 'approved' as const,
                  checks: 'success' as const,
                },
              }
            : entry,
        ]),
      ),
      ...(github !== undefined &&
        pr !== null && {
          sessionGithub: {
            ...state.sessionGithub,
            [ready]: {
              ...github,
              pr: {
                ...pr,
                isDraft: false,
                state: 'approved' as const,
                reviewDecision: 'approved' as const,
                checks: 'success' as const,
              },
            },
          },
        }),
      agentTurnState: {
        ...state.agentTurnState,
        [exporter]: {
          kind: 'running',
          runId: brandId<ProviderRunId>({ value: 'mock-board-run-payout-export' }),
          startedAt: isoIn({ ms: -12 * 60_000 }),
        },
        [reconciler]: {
          kind: 'running',
          runId: brandId<ProviderRunId>({ value: 'mock-board-provider-run-checkout-retry' }),
          startedAt: isoIn({ ms: -26 * HOUR_MS }),
        },
      },
      runRouting: {
        ...state.runRouting,
        [exporter]: {
          [brandId<ProviderRunId>({ value: 'mock-board-run-payout-export' })]: {
            provider: 'codex',
            model: 'gpt-5.5',
            effort: null,
            route: null,
          },
        },
        [reconciler]: {
          [brandId<ProviderRunId>({ value: 'mock-board-provider-run-checkout-retry' })]: {
            provider: 'anthropic',
            model: 'claude-sonnet-5',
            effort: null,
            route: null,
          },
        },
      },
    };
  });
};

const DRAFT_GOAL = 'Show the last day of the month in the statement export of ledger-core';

const LONG_TITLES: Readonly<Record<string, string>> = {
  'settlement-rounding': "Correggere l'arrotondamento dell'esportazione mensile dei pagamenti",
  'notify-backoff':
    'Warn every merchant of Northwind and Cascadia before a payout hold starts, by email and in the console',
};

const QUIET_AGES: Readonly<Record<string, number>> = {
  'admin-pagination': 70 * 60_000,
  'rate-limit': 6 * HOUR_MS,
};

const seedQuiet = ({ day }: Params): void => {
  useAppStore.setState((state) => ({
    captureEntries: day === 'quiet' ? [homeTodayOf({ now: Date.now() }).reminder] : [],
    sessionOpenQuestions: {},
    sessions: state.sessions
      .filter((session) => session.state.kind !== 'running')
      .filter((session) => day !== 'one' || session.id === sessionIdOf({ name: 'signing-secret' }))
      .map((session) => {
        const name = session.id.replace('mock-board-session-', '');
        const age = QUIET_AGES[name];
        return {
          ...session,
          goal: LONG_TITLES[name] ?? session.goal,
          ...(age !== undefined && { updatedAt: isoIn({ ms: -age }) }),
        };
      }),
  }));
};

export const seedHomeDay = ({ day }: Params): void => {
  useAppStore.setState((state) => ({
    providers: state.providers.map((provider) => ({ ...provider, connection: 'connected' })),
    taskNewRows: { [WORKSPACE_ID]: TASKS },
    taskFeedLoading: { [WORKSPACE_ID]: false },
    noteTaskRecords: () => undefined,
    sessions: state.sessions.map((session) =>
      session.id === sessionIdOf({ name: 'rate-limit' })
        ? { ...session, lastOpenedAt: isoIn({ ms: -HOUR_MS }) }
        : session,
    ),
  }));
  useAppStore.getState().patchSessionDraft({
    workspaceId: WORKSPACE_ID,
    patch: { workflowGoal: day === 'open' ? DRAFT_GOAL : '' },
  });
  if (day === 'first') {
    useAppStore.setState({
      sessions: [],
      sessionOpenQuestions: {},
      sessionPhaseRuns: {},
      archivedSessions: {},
    });
    return;
  }
  if (day === 'quiet' || day === 'one' || day === 'open') {
    seedQuiet({ day });
    return;
  }
  seedWork();
  if (day === 'life') {
    seedHomeLife();
  }
  if (day === 'crowd') {
    seedCrowd();
  }
  if (day === 'limit') {
    useAppStore.setState({
      providerCooldowns: Object.fromEntries(
        PROVIDERS_OUT.map(({ providerId, hours }) => [providerId, Date.now() + hours * HOUR_MS]),
      ),
      providerAvailability: Object.fromEntries(
        PROVIDERS_OUT.map(({ providerId, hours }) => [
          providerId,
          {
            failure: {
              failure: 'usage_limit' as const,
              at: Date.now(),
              resetAtMs: Date.now() + hours * HOUR_MS,
            },
          },
        ]),
      ),
      providerLimits: Object.fromEntries(PROVIDERS_OUT.map((out) => [out.providerId, outOf(out)])),
    });
  }
};
