import {
  brandId,
  type Agent,
  type AgentId,
  type AgentStatus,
  type IsoDateTime,
  type OpenQuestion,
  type OpenQuestionId,
  type ProviderRunId,
  type Session,
  type SessionEvent,
  type SessionEventId,
  type SessionExternalTask,
  type SessionId,
  type TelemetryRecord,
  type TelemetryRecordId,
} from '@goodboy/types';
import { sessionPlace, useAppStore } from '../../../../../../store';
import type { BrowserLend } from '../../../../../../store/slices/browser-lend/types';
import { payloadString } from '../../audit/ipcPayload';
import { seedActivityRunScene } from '../../activityRunSeed';
import { installSceneDatabase } from '../../sceneDatabase';
import {
  CALM_BRANCHES,
  CALM_LONG_BRANCHES,
  CALM_MORE_BRANCHES,
  calmGithubOf,
  calmMountIdOf,
  calmMountOf,
  calmProjectOf,
  calmStatusOf,
  type CalmBranch,
} from './overviewCalmMounts';

export type OverviewCalmKind =
  'one' | 'nothing' | 'five' | 'running' | 'offline' | 'repositories' | 'long';

type KindParams = {
  readonly kind: OverviewCalmKind;
};

type AgoParams = {
  readonly minutes: number;
};

export const CALM_SESSION_ID = brandId<SessionId>({ value: 'mock-calm-session' });

const TITLE = 'Stop retried webhooks posting a second credit';

const LOADED_AT = Date.now();

const agoOf = ({ minutes }: AgoParams): IsoDateTime =>
  brandId<IsoDateTime>({ value: new Date(LOADED_AT - minutes * 60_000).toISOString() });

type AgentParams = {
  readonly key: string;
  readonly name: string;
  readonly status: AgentStatus;
  readonly fromMinutes: number;
  readonly toMinutes: number | null;
  readonly branch: CalmBranch | undefined;
};

type KeyParams = {
  readonly key: string;
};

const agentIdOf = ({ key }: KeyParams): AgentId =>
  brandId<AgentId>({ value: `mock-calm-agent-${key}` });

const agentOf = ({ key, name, status, fromMinutes, toMinutes, branch }: AgentParams): Agent => ({
  id: agentIdOf({ key }),
  sessionId: CALM_SESSION_ID,
  ordinal: 0,
  name,
  status,
  runId: brandId<ProviderRunId>({ value: `mock-calm-run-${key}` }),
  startedAt: agoOf({ minutes: fromMinutes }),
  ...(toMinutes !== null && { completedAt: agoOf({ minutes: toMinutes }) }),
  ...(branch !== undefined && { mountId: calmMountIdOf({ branch }) }),
});

const [CREDIT, RETRY_STATE, BACKFILL] = CALM_BRANCHES;

const agentsOf = ({ kind }: KindParams): ReadonlyArray<Agent> => [
  agentOf({
    key: 'planner',
    name: 'Planner',
    status: 'completed',
    fromMinutes: 470,
    toMinutes: 290,
    branch: CREDIT,
  }),
  agentOf({
    key: 'implementer',
    name: 'Implementer',
    status: kind === 'running' ? 'running' : 'completed',
    fromMinutes: 200,
    toMinutes: kind === 'running' ? null : 60,
    branch: CREDIT,
  }),
  agentOf({
    key: 'tester',
    name: 'Tester',
    status: kind === 'running' ? 'running' : 'completed',
    fromMinutes: 50,
    toMinutes: kind === 'running' ? null : 22,
    branch: RETRY_STATE,
  }),
];

type QuestionParams = {
  readonly key: string;
  readonly text: string;
  readonly options: ReadonlyArray<string>;
  readonly minutes: number;
  readonly agent: string;
  readonly isBlocking: boolean;
};

const questionOf = ({
  key,
  text,
  options,
  minutes,
  agent,
  isBlocking,
}: QuestionParams): OpenQuestion => ({
  id: brandId<OpenQuestionId>({ value: `mock-calm-question-${key}` }),
  sessionId: CALM_SESSION_ID,
  createdByAgentId: agentIdOf({ key: agent }),
  text,
  suggestedAnswers: [...options],
  recommendedAnswer: options[0] ?? '',
  selectMode: 'one',
  isBlocking,
  userAnswer: null,
  status: 'open',
  createdAt: agoOf({ minutes }),
});

const STUCK = questionOf({
  key: 'stuck',
  text: 'Which failures should count toward a stuck delivery?',
  options: ['Timeouts and 5xx answers', 'Every failed attempt', 'Only 5xx answers'],
  minutes: 14,
  agent: 'implementer',
  isBlocking: true,
});

const RETENTION = questionOf({
  key: 'retention',
  text: 'How long do we keep the event ids?',
  options: ['30 days', '90 days'],
  minutes: 6,
  agent: 'tester',
  isBlocking: false,
});

const questionsOf = ({ kind }: KindParams): ReadonlyArray<OpenQuestion> => {
  if (kind === 'five') {
    return [STUCK, RETENTION];
  }
  return kind === 'nothing' || kind === 'running' ? [] : [STUCK];
};

const RUN_ID = brandId<ProviderRunId>({ value: 'mock-calm-run-tester' });

const SIGN_IN: BrowserLend = {
  tabId: 'mock-calm-tab',
  sessionId: CALM_SESSION_ID,
  origin: 'https://id.cascadia.dev',
  canAct: true,
  isActSupported: true,
  isCovered: false,
  lastAct: null,
  ask: null,
  isAtSignIn: true,
  isAway: false,
  place: null,
  isInsecure: false,
  isReady: true,
  generation: 1,
  askEnd: null,
  now: null,
};

type EventParams = {
  readonly key: string;
  readonly minutes: number;
  readonly payload: SessionEvent['payload'];
  readonly kind: SessionEvent['kind'];
};

const eventOf = ({ key, minutes, payload, kind }: EventParams): SessionEvent => ({
  id: brandId<SessionEventId>({ value: `mock-calm-event-${key}` }),
  sessionId: CALM_SESSION_ID,
  kind,
  payload,
  createdAt: agoOf({ minutes }),
});

const TASK: SessionExternalTask = {
  sessionId: CALM_SESSION_ID,
  provider: 'linear',
  externalId: 'mock-calm-linear-hbl-412',
  identifier: 'HBL-412',
  url: 'https://example.invalid/linear/HBL-412',
  title: 'A redelivered webhook credits the ledger twice',
  createdAt: agoOf({ minutes: 480 }),
};

const TELEMETRY: TelemetryRecord = {
  id: brandId<TelemetryRecordId>({ value: 'mock-calm-telemetry' }),
  runId: brandId<ProviderRunId>({ value: 'mock-calm-run-implementer' }),
  sessionId: CALM_SESSION_ID,
  kind: 'turn',
  provider: 'anthropic',
  model: 'claude-opus-5-5',
  inputTokens: 31_000,
  outputTokens: 7_200,
  estimatedCostUsd: 3.47,
  recordedAt: agoOf({ minutes: 60 }),
};

type LiveParams = {
  readonly key: string;
  readonly branch: CalmBranch | undefined;
  readonly command: string;
  readonly minutes: number;
};

const liveRowOf = ({ key, branch, command, minutes }: LiveParams) => ({
  runId: `mock-calm-run-${key}`,
  sessionId: CALM_SESSION_ID,
  agentId: agentIdOf({ key }),
  mountId: branch === undefined ? null : calmMountIdOf({ branch }),
  workflowRunId: null,
  branch: branch?.branch ?? null,
  startedAt: LOADED_AT - minutes * 60_000,
  quietMs: 2_000,
  tool: { name: 'Bash', command, path: null },
  hasToolCall: true,
  canSeeTools: true,
});

type SeedParams = KindParams;

const branchesOf = ({ kind }: KindParams): ReadonlyArray<CalmBranch> => {
  if (kind === 'long') {
    return CALM_LONG_BRANCHES;
  }
  return kind === 'repositories' ? [...CALM_BRANCHES, ...CALM_MORE_BRANCHES] : CALM_BRANCHES;
};

export const seedOverviewCalm = ({ kind }: SeedParams): void => {
  const branches = branchesOf({ kind });
  const byPath = new Map(
    branches.map((branch) => [
      calmMountOf({ branch, sessionId: CALM_SESSION_ID }).worktreePath,
      branch,
    ]),
  );
  installSceneDatabase({
    fallback: ({ command, payload }) => {
      const path = payloadString({ payload, key: 'worktreePath' });
      const branch = path === null ? undefined : byPath.get(path);
      if (command === 'worktree_status' && branch !== undefined) {
        return calmStatusOf({ branch });
      }
      if (command === 'worktree_changed_files' && branch !== undefined) {
        return {
          paths: Array.from(
            {
              length:
                branch.files ?? Math.max(1, Math.round((branch.additions + branch.deletions) / 24)),
            },
            (_, index) => `src/credits/part${index}.ts`,
          ),
          additions: branch.additions,
          deletions: branch.deletions,
        };
      }
      if (command === 'live_work') {
        return kind === 'running'
          ? [
              liveRowOf({
                key: 'implementer',
                branch: CREDIT,
                command: 'pnpm test credits',
                minutes: 4,
              }),
              liveRowOf({
                key: 'tester',
                branch: RETRY_STATE,
                command: 'pnpm test replay',
                minutes: 1,
              }),
            ]
          : [];
      }
      return undefined;
    },
  });
  seedActivityRunScene();
  const base = useAppStore.getState();
  const [project] = base.projects;
  if (project === undefined) {
    return;
  }
  const names = [...new Set(branches.map((branch) => branch.project))];
  const mounts = branches.map((branch) => calmMountOf({ branch, sessionId: CALM_SESSION_ID }));
  const agents = agentsOf({ kind }).map((agent) =>
    kind === 'long' && agent.completedAt !== undefined
      ? { ...agent, lastFinishedAt: agent.completedAt }
      : agent,
  );
  const now = agoOf({ minutes: 0 });
  const session: Session = {
    id: CALM_SESSION_ID,
    workspaceId: project.workspaceId,
    goal: TITLE,
    state: { kind: 'idle', lastActivityAt: now },
    contextSlots: [],
    providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: true },
    permissionMode: 'default',
    workflowRuns: [],
    autoRun: false,
    titleUserEdited: true,
    activeProjectId: mounts[0]?.projectId ?? project.id,
    createdAt: agoOf({ minutes: 480 }),
    updatedAt: now,
  };
  const { navigate } = useAppStore.getInitialState();
  useAppStore.setState({
    navigate,
    projects: names.map((name) => calmProjectOf({ base: project, name })),
    sessions: [session],
    currentSessionId: CALM_SESSION_ID,
    selectedAgentId: {},
    activeLens: { [CALM_SESSION_ID]: null },
    sessionPhaseRuns: { [CALM_SESSION_ID]: agents },
    agentKindOverride: {
      [agentIdOf({ key: 'planner' })]: 'planner',
      [agentIdOf({ key: 'implementer' })]: 'implementer',
      [agentIdOf({ key: 'tester' })]: 'tester',
    },
    autoTreeViews: { [CALM_SESSION_ID]: [] },
    agentTurnState: {
      ...(kind === 'five' && {
        [agentIdOf({ key: 'tester' })]: {
          kind: 'blocked',
          runId: RUN_ID,
          blockedAt: agoOf({ minutes: 2 }),
        },
      }),
      ...(kind === 'running' && {
        [agentIdOf({ key: 'implementer' })]: {
          kind: 'running',
          runId: brandId<ProviderRunId>({ value: 'mock-calm-run-implementer' }),
          startedAt: agoOf({ minutes: 4 }),
        },
        [agentIdOf({ key: 'tester' })]: {
          kind: 'running',
          runId: RUN_ID,
          startedAt: agoOf({ minutes: 1 }),
        },
      }),
    },
    transcripts: Object.fromEntries(
      agents.map((agent) => [
        agent.id,
        kind === 'five' && agent.id === agentIdOf({ key: 'tester' })
          ? [
              {
                kind: 'permission_request',
                runId: RUN_ID,
                toolUseId: 'mock-calm-tool',
                toolName: 'Bash',
                input: { command: 'pnpm test replay' },
                at: agoOf({ minutes: 2 }),
              },
            ]
          : [],
      ]),
    ),
    sessionOpenQuestions: { [CALM_SESSION_ID]: questionsOf({ kind }) },
    sessionAnsweredQuestions: { [CALM_SESSION_ID]: [] },
    sessionDismissedQuestions: { [CALM_SESSION_ID]: [] },
    sessionPlans: { [CALM_SESSION_ID]: [] },
    sessionArtifacts: { [CALM_SESSION_ID]: [] },
    artifactComments: { [CALM_SESSION_ID]: [] },
    sessionWorkflows: { [CALM_SESSION_ID]: [] },
    sessionExternalTasks: { [CALM_SESSION_ID]: [TASK] },
    sessionProjectMounts: { [CALM_SESSION_ID]: mounts },
    sessionMounts: {
      [CALM_SESSION_ID]: mounts.map((mount) => ({
        id: mount.mountId,
        sessionId: CALM_SESSION_ID,
        projectId: mount.projectId,
        worktreePath: mount.worktreePath,
        lastWorktreePath: mount.worktreePath,
        branch: mount.branch,
        baseBranch: 'main',
        parallelIndex: 0,
        mountName: mount.mountName,
        repoSlug: `harborline/${mount.mountName}`,
        repoRoot: mount.repoRoot,
        isAttached: true,
        diskState: 'present' as const,
        revision: 1,
        createdAt: now,
        updatedAt: now,
      })),
    },
    sessionActiveProject: { [CALM_SESSION_ID]: mounts[0]?.projectId ?? project.id },
    sessionActiveMount: { [CALM_SESSION_ID]: mounts[0]?.mountId ?? null },
    sessionWorktrees: { [CALM_SESSION_ID]: mounts.map((mount) => mount.worktreePath) },
    sessionWorktreeRecords: {
      [CALM_SESSION_ID]: mounts.map((mount) => ({
        id: `mock-calm-worktree-${mount.mountId}`,
        sessionId: CALM_SESSION_ID,
        projectId: mount.projectId,
        createdAt: LOADED_AT,
        worktreePath: mount.worktreePath,
        branch: mount.branch,
        parallelIndex: 0,
      })),
    },
    sessionBranches: { [CALM_SESSION_ID]: CREDIT?.branch ?? '' },
    sessionEvents: {
      [CALM_SESSION_ID]: [
        eventOf({
          key: 'review',
          minutes: 22,
          kind: 'pr_created',
          payload: { number: 57, title: 'Show the retry state of a stuck delivery' },
        }),
        eventOf({
          key: 'credit',
          minutes: 60,
          kind: 'pr_created',
          payload: { number: 318, title: 'Credit each webhook event once' },
        }),
        eventOf({
          key: 'branch',
          minutes: 180,
          kind: 'branch_created',
          payload: { branch: BACKFILL?.branch ?? '' },
        }),
      ],
    },
    sessionDecisions: { [CALM_SESSION_ID]: [] },
    sessionContextItems: { [CALM_SESSION_ID]: [] },
    sessionTelemetry: { [CALM_SESSION_ID]: [TELEMETRY] },
    sessionBudgets: {
      [CALM_SESSION_ID]: {
        sessionId: CALM_SESSION_ID,
        softCapUsd: 10,
        onExceed: 'warn',
        warnRatio: 0.8,
      },
    },
    browserLends: kind === 'five' ? { [CALM_SESSION_ID]: { [SIGN_IN.tabId]: SIGN_IN } } : {},
    sessionGithub: {},
    mountGithub: Object.fromEntries(
      branches.map((branch) => {
        const github = calmGithubOf({ branch, now });
        return [
          github.mountId,
          kind === 'offline'
            ? { ...github, fetchedAt: null, failedAt: now, error: 'offline', detail: null }
            : github,
        ];
      }),
    ),
    sessionProjectPrs: { [CALM_SESSION_ID]: {} },
    sessionLoading: {
      [CALM_SESSION_ID]: {
        agents: false,
        transcript: false,
        telemetry: false,
        slots: false,
        plans: false,
        summary: false,
      },
    },
    openSessionDraftWorkspaceId: null,
    loadAutoTrees: async () => undefined,
    loadPhaseRunsForSession: async () => undefined,
    loadSessionOpenQuestions: async () => undefined,
    loadSessionEvents: async () => undefined,
    loadSessionArtifacts: async () => undefined,
    loadAgentTranscript: async () => undefined,
    loadSessionBudget: async () => undefined,
    loadSessionTelemetry: async () => undefined,
    refreshSessionPrDetail: async () => undefined,
  });
  useAppStore.getState().navigate({
    to: sessionPlace({ sessionId: CALM_SESSION_ID }),
    drawer: null,
  });
};
