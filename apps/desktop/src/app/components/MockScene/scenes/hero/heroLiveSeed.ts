import {
  brandId,
  type Agent,
  type AgentId,
  type AgentRole,
  type EffortLevel,
  type IsoDateTime,
  type MeasuredTurnSpan,
  type MountId,
  type OpenQuestion,
  type OpenQuestionId,
  type ProviderId,
  type ProviderRunId,
  type Session,
  type SessionId,
  type TurnEvent,
} from '@goodboy/types';
import type { AgentKind } from '../../../../../features/session/agent-kind';
import { useAppStore } from '../../../../../store';
import { sceneClock } from '../../sceneClock';
import { SESSION_ID } from '../activityRunSeed';
import { HERO_SESSION_ID, seedHero } from './heroSeed';

const clock = sceneClock({ anchor: '2026-11-05T15:58:00.000Z' });

type AtParams = {
  readonly time: string;
};

const at = ({ time }: AtParams): IsoDateTime => clock.iso({ at: `2026-11-05T${time}:00.000Z` });

const ms = ({ time }: AtParams): number => clock.ms({ at: `2026-11-05T${time}:00.000Z` });

const GOAL_LINE =
  'Key every credit on the processor event id so a retried webhook never posts twice. Count every duplicate the check drops, and show support the retry state of a credit.';

const API_MOUNT_ID = brandId<MountId>({ value: 'mock-hero-mount-payments-api' });
const REPLAY_MOUNT_ID = brandId<MountId>({ value: 'mock-hero-mount-payments-api-replay' });
const RELAY_MOUNT_ID = brandId<MountId>({ value: 'mock-hero-mount-notify-relay' });

const TRANSCRIPT_WIDTH_KEY = 'goodboy:detail-width:transcript:v1';
const TRANSCRIPT_WIDTH_PX = 480;

type KeyParams = {
  readonly key: string;
};

const agentIdOf = ({ key }: KeyParams): AgentId =>
  brandId<AgentId>({ value: `mock-hero-live-agent-${key}` });

const runIdOf = ({ key }: KeyParams): ProviderRunId =>
  brandId<ProviderRunId>({ value: `mock-hero-live-run-${key}` });

type LiveAgentSpec = Readonly<{
  key: string;
  name: string;
  kind: Extract<AgentRole, AgentKind>;
  status: Agent['status'];
  ordinal: number;
  mountId: MountId;
  provider: ProviderId;
  model: string;
  effort: EffortLevel | null;
  startedAt: string;
  completedAt: string | null;
  costUsd: number;
}>;

const LIVE_AGENTS: ReadonlyArray<LiveAgentSpec> = [
  {
    key: 'planner',
    name: 'Plan the dedupe on the processor event id',
    kind: 'planner',
    status: 'completed',
    ordinal: 1,
    mountId: API_MOUNT_ID,
    provider: 'anthropic',
    model: 'claude-opus-5-5',
    effort: 'high',
    startedAt: '14:52',
    completedAt: '15:04',
    costUsd: 0.61,
  },
  {
    key: 'dedupe',
    name: 'Dedupe credits on the processor event id',
    kind: 'implementer',
    status: 'completed',
    ordinal: 2,
    mountId: API_MOUNT_ID,
    provider: 'codex',
    model: 'gpt-6.2-sol',
    effort: 'medium',
    startedAt: '15:04',
    completedAt: '15:31',
    costUsd: 0.84,
  },
  {
    key: 'note',
    name: 'Write the support note for a stuck credit',
    kind: 'scribe',
    status: 'completed',
    ordinal: 3,
    mountId: RELAY_MOUNT_ID,
    provider: 'anthropic',
    model: 'claude-haiku-5-5',
    effort: null,
    startedAt: '15:08',
    completedAt: '15:21',
    costUsd: 0.05,
  },
  {
    key: 'banner',
    name: 'Add a retry state to the credits screen',
    kind: 'implementer',
    status: 'completed',
    ordinal: 4,
    mountId: RELAY_MOUNT_ID,
    provider: 'cursor',
    model: 'composer-2.5',
    effort: null,
    startedAt: '15:21',
    completedAt: '15:36',
    costUsd: 0.38,
  },
  {
    key: 'review',
    name: 'Review the dedupe check',
    kind: 'reviewer',
    status: 'completed',
    ordinal: 5,
    mountId: API_MOUNT_ID,
    provider: 'anthropic',
    model: 'claude-sonnet-5-5',
    effort: null,
    startedAt: '15:31',
    completedAt: '15:44',
    costUsd: 0.29,
  },
  {
    key: 'summary',
    name: 'Count the dropped duplicates',
    kind: 'implementer',
    status: 'running',
    ordinal: 6,
    mountId: REPLAY_MOUNT_ID,
    provider: 'cursor',
    model: 'kimi-k3',
    effort: null,
    startedAt: '15:40',
    completedAt: null,
    costUsd: 0.18,
  },
  {
    key: 'replay',
    name: 'Fire 10,000 retries at the dedupe check',
    kind: 'tester',
    status: 'running',
    ordinal: 7,
    mountId: REPLAY_MOUNT_ID,
    provider: 'codex',
    model: 'gpt-6.2-sol',
    effort: null,
    startedAt: '15:44',
    completedAt: null,
    costUsd: 0.22,
  },
];

type SpecParams = {
  readonly spec: LiveAgentSpec;
};

const agentOf = ({ spec }: SpecParams): Agent => ({
  id: agentIdOf({ key: spec.key }),
  sessionId: SESSION_ID,
  ordinal: spec.ordinal,
  name: spec.name,
  kind: spec.kind,
  status: spec.status,
  runId: runIdOf({ key: spec.key }),
  mountId: spec.mountId,
  startedAt: at({ time: spec.startedAt }),
  ...(spec.completedAt === null ? {} : { completedAt: at({ time: spec.completedAt }) }),
  providerOverride: spec.provider,
  modelOverride: spec.model,
  ...(spec.effort === null ? {} : { effort: spec.effort }),
});

const spanOf = ({ spec }: SpecParams): MeasuredTurnSpan => ({
  agentId: agentIdOf({ key: spec.key }),
  parentAgentId: null,
  agentStatus: spec.status,
  workflowRunId: null,
  isOrchestratedRunDone: false,
  stepRole: spec.kind,
  provider: spec.provider,
  model: spec.model,
  effort: spec.effort,
  startedAtMs: ms({ time: spec.startedAt }),
  endedAtMs: spec.completedAt === null ? Date.now() : ms({ time: spec.completedAt }),
  endReason: 'succeeded',
  costUsd: spec.costUsd,
  touchedMountIds: [spec.mountId],
});

const QUESTION: OpenQuestion = {
  id: brandId<OpenQuestionId>({ value: 'mock-hero-live-question-amount' }),
  sessionId: SESSION_ID,
  createdByAgentId: agentIdOf({ key: 'summary' }),
  text: 'Is a duplicate with a different amount dropped or a conflict?',
  suggestedAnswers: ['A conflict, a person should look at it', 'Dropped, like any other retry'],
  recommendedAnswer: 'A conflict, a person should look at it',
  selectMode: 'one',
  isBlocking: true,
  userAnswer: null,
  status: 'open',
  createdAt: at({ time: '15:54' }),
};

const SUMMARY_RUN = runIdOf({ key: 'summary' });

type StampParams = {
  readonly time: string;
};

const stamp = ({ time }: StampParams): IsoDateTime => at({ time });

const SUMMARY_TRANSCRIPT: ReadonlyArray<TurnEvent> = [
  {
    kind: 'assistant_text',
    runId: SUMMARY_RUN,
    delta: 'Counting the dropped duplicates in the replay summary.',
    at: stamp({ time: '15:41' }),
  },
  {
    kind: 'tool_call_start',
    runId: SUMMARY_RUN,
    toolUseId: 'mock-hero-live-tool-read',
    toolName: 'Read',
    input: { file_path: 'src/replay/summary.ts' },
    at: stamp({ time: '15:41' }),
  },
  {
    kind: 'tool_call_end',
    runId: SUMMARY_RUN,
    toolUseId: 'mock-hero-live-tool-read',
    output: 'export const summarize = ({ results }: SummaryParams): Summary => {',
    isError: false,
    at: stamp({ time: '15:41' }),
  },
  {
    kind: 'tool_call_start',
    runId: SUMMARY_RUN,
    toolUseId: 'mock-hero-live-tool-edit',
    toolName: 'Edit',
    input: { file_path: 'src/replay/summary.ts' },
    at: stamp({ time: '15:46' }),
  },
  {
    kind: 'tool_call_end',
    runId: SUMMARY_RUN,
    toolUseId: 'mock-hero-live-tool-edit',
    output: 'Edited src/replay/summary.ts',
    isError: false,
    at: stamp({ time: '15:46' }),
  },
  {
    kind: 'tool_call_start',
    runId: SUMMARY_RUN,
    toolUseId: 'mock-hero-live-tool-test',
    toolName: 'Bash',
    input: { command: 'pnpm test replay' },
    at: stamp({ time: '15:49' }),
  },
  {
    kind: 'tool_call_end',
    runId: SUMMARY_RUN,
    toolUseId: 'mock-hero-live-tool-test',
    output: 'Tests  14 passed (14)',
    isError: false,
    at: stamp({ time: '15:50' }),
  },
  {
    kind: 'assistant_text',
    runId: SUMMARY_RUN,
    delta:
      'The count works. One case the check does not settle is a retry that arrives with a different amount.',
    at: stamp({ time: '15:54' }),
  },
];

const LIMITS_SESSION_ID = brandId<SessionId>({ value: 'mock-hero-live-session-limits' });

const RETRY_PR_NUMBER = 321;
const RETRY_PR_TITLE = 'Show the retry state of each credit';
const SHARED_REPO = 'harborline/payments-api';

type SessionsParams = {
  readonly sessions: ReadonlyArray<Session>;
};

const sessionsOf = ({ sessions }: SessionsParams): ReadonlyArray<Session> => {
  const [, sibling] = sessions;
  const extra: ReadonlyArray<Session> =
    sibling === undefined
      ? []
      : [{ ...sibling, id: LIMITS_SESSION_ID, goal: '[HBL-421] Add a retry limit per merchant' }];
  return [...sessions, ...extra].map((session): Session =>
    session.id === HERO_SESSION_ID
      ? session
      : {
          ...session,
          state: {
            kind: 'running',
            runId: brandId<ProviderRunId>({ value: `${session.id}-run` }),
            startedAt: at({ time: '15:40' }),
          },
        },
  );
};

export const seedHeroLive = (): void => {
  seedHero();
  const running = LIVE_AGENTS.filter((spec) => spec.status === 'running');
  useAppStore.setState((state) => {
    const mounts = state.sessionProjectMounts[SESSION_ID] ?? [];
    const apiMount = mounts.find((mount) => mount.mountId === API_MOUNT_ID);
    const relayGithub = state.mountGithub[RELAY_MOUNT_ID];
    if (apiMount === undefined || relayGithub === undefined) {
      throw new Error('The live hero scene needs the hero mounts.');
    }
    const retryPr = { number: RETRY_PR_NUMBER, title: RETRY_PR_TITLE };
    return {
      mountGithub: {
        ...state.mountGithub,
        [RELAY_MOUNT_ID]: {
          ...relayGithub,
          projectId: apiMount.projectId,
          repository: SHARED_REPO,
          pr: { ...relayGithub.pr, ...retryPr },
          prs: relayGithub.prs.map((pr) => ({ ...pr, ...retryPr })),
        },
      },
      sessionProjectMounts: {
        [SESSION_ID]: mounts.map((mount) =>
          mount.mountId === RELAY_MOUNT_ID
            ? {
                ...mount,
                projectId: apiMount.projectId,
                mountName: apiMount.mountName,
                repoRoot: apiMount.repoRoot,
              }
            : mount,
        ),
      },
      sessions: sessionsOf({ sessions: state.sessions }),
      sessionSlots: {
        [SESSION_ID]: [{ key: 'goal', value: GOAL_LINE, enabled: true }],
      },
      sessionPhaseRuns: { [SESSION_ID]: LIVE_AGENTS.map((spec) => agentOf({ spec })) },
      sessionTurnSpans: { [SESSION_ID]: LIVE_AGENTS.map((spec) => spanOf({ spec })) },
      sessionOpenQuestions: { [SESSION_ID]: [QUESTION] },
      agentTurnState: Object.fromEntries(
        running.map((spec) => [
          agentIdOf({ key: spec.key }),
          {
            kind: 'running' as const,
            runId: runIdOf({ key: spec.key }),
            startedAt: at({ time: spec.startedAt }),
          },
        ]),
      ),
      agentRunHistory: { [agentIdOf({ key: 'summary' })]: [SUMMARY_RUN] },
      transcripts: { [agentIdOf({ key: 'summary' })]: SUMMARY_TRANSCRIPT },
      loadAgentTranscript: async () => undefined,
      loadSessionOpenQuestions: async () => undefined,
      loadResolveSession: async () => undefined,
    };
  });
  window.localStorage.setItem(TRANSCRIPT_WIDTH_KEY, String(TRANSCRIPT_WIDTH_PX));
  useAppStore.getState().openDrawer({
    kind: 'transcript',
    sessionId: SESSION_ID,
    payload: { agentId: agentIdOf({ key: 'summary' }) },
  });
};
