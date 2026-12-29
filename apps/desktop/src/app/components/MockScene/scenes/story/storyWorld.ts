import { AUTO_RESULTS_HEADING } from '@goodboy/core/auto';
import {
  brandId,
  type Agent,
  type AgentId,
  type IsoDateTime,
  type OpenQuestion,
  type OpenQuestionId,
  type Project,
  type ProjectId,
  type ProviderRunId,
  type Session,
  type SessionExternalTask,
  type SessionProjectMount,
  type TurnEvent,
} from '@goodboy/types';
import { useOpenQuestions } from '../../../../../features/context/components/QuestionsTab/useOpenQuestions';
import { agentPlace, useAppStore } from '../../../../../store';
import { nowIso } from '../../../../../store/slices/project-mounts/nowIso';
import { writeInboxFilters } from '../../../../../features/inbox/kindFilterStorage';
import { writeTaskListView } from '../../../../../features/inbox/taskListViewStorage';
import { storyBindingsOf } from './storyBindings';
import { storyKnownTaskKeys } from './storyTasks';
import { seedStoryTeam } from './storyTeam';
import { storyMountIdOf } from './storyMountIdOf';
import { storyWorktreePathOf } from './storyWorktreePathOf';
import { LEDGER_ROOT } from './storyWorktrees';
import { seedActivityRunScene } from '../activityRunSeed';
import { AUTO_PLAN_ID, AUTO_ROOT_ID, PLANNER_ID, autoSceneOf } from '../u24/autoSceneSeed';
import { STORY_ISSUE, STORY_LEAD, STORY_QUESTION, STORY_TASK } from './storyContent';
import { STORY_BRANCH } from './storyBranch';
import { storyAgentOf } from './storyAgentOf';
import { storyDelegationOf } from './storyDelegationOf';
import { STORY_SESSION_ID } from './storySessionId';

export type StoryStage = 'tasks' | 'asking';

export const STORY_PLANNER_ID = PLANNER_ID;
export const STORY_PLAN_ID = AUTO_PLAN_ID;
export const STORY_ROOT_ID = AUTO_ROOT_ID;

const QUESTION_ID = brandId<OpenQuestionId>({ value: 'demo-story-question-repeat' });
const STORY_ASK_RUN = brandId<ProviderRunId>({ value: 'demo-story-ask-run' });
export const STORY_ROOT_RUN = brandId<ProviderRunId>({ value: 'demo-story-root-run' });

const IDLE_LOADING = {
  agents: false,
  transcript: false,
  telemetry: false,
  slots: false,
  plans: false,
  summary: false,
};

type ProjectsParams = {
  readonly projects: ReadonlyArray<Project>;
};

const projectsOf = ({ projects }: ProjectsParams): ReadonlyArray<Project> => {
  const [payments, relay] = projects;
  if (payments === undefined || relay === undefined) {
    return projects;
  }
  const ledger: Project = {
    ...relay,
    id: brandId<ProjectId>({ value: 'demo-story-project-ledger-core' }),
    name: 'ledger-core',
    rootPath: LEDGER_ROOT,
  };
  return [payments, ledger, relay];
};

type MountParams = {
  readonly project: Project;
  readonly branch: string;
};

const mountOf = ({ project, branch }: MountParams): SessionProjectMount => ({
  mountId: storyMountIdOf({ name: project.name }),
  projectId: project.id,
  mountName: project.name,
  worktreePath: storyWorktreePathOf({ rootPath: project.rootPath, branch }),
  lastWorktreePath: null,
  repoRoot: project.rootPath,
  branch,
  baseBranch: 'main',
  parallelIndex: 0,
  diskState: 'present',
  revision: 1,
  sessionId: STORY_SESSION_ID,
  isAttached: true,
});

type SessionParams = {
  readonly at: IsoDateTime;
  readonly project: Project;
};

const sessionOf = ({ at, project }: SessionParams): Session => ({
  id: STORY_SESSION_ID,
  workspaceId: project.workspaceId,
  goal: STORY_ISSUE.title,
  state: { kind: 'idle', lastActivityAt: at },
  contextSlots: [],
  providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: true },
  permissionMode: 'default',
  workflowRuns: [],
  autoRun: false,
  titleUserEdited: true,
  activeProjectId: project.id,
  createdAt: at,
  updatedAt: at,
});

type TaskParams = {
  readonly at: IsoDateTime;
};

const taskOf = ({ at }: TaskParams): SessionExternalTask => ({
  sessionId: STORY_SESSION_ID,
  provider: 'linear',
  externalId: 'demo-story-linear-hbl-412',
  identifier: STORY_ISSUE.identifier,
  url: 'https://example.invalid/linear/HBL-412',
  title: STORY_ISSUE.title,
  createdAt: at,
});

type EventsParams = {
  readonly at: IsoDateTime;
};

const STORY_AGO = {
  request: 300_000,
  first: 290_000,
  look: 285_000,
  found: 60_000,
  asking: 40_000,
} as const;

type AgoParams = EventsParams & {
  readonly since: keyof typeof STORY_AGO;
};

const agoOf = ({ at, since }: AgoParams): IsoDateTime =>
  brandId<IsoDateTime>({ value: new Date(Date.parse(at) - STORY_AGO[since]).toISOString() });

const rootEventsOf = ({ at }: EventsParams): ReadonlyArray<TurnEvent> => [
  {
    kind: 'user_text',
    runId: STORY_ROOT_RUN,
    text: STORY_TASK,
    at: agoOf({ at, since: 'request' }),
  },
  {
    kind: 'assistant_text',
    runId: STORY_ROOT_RUN,
    delta: STORY_LEAD.first,
    at: agoOf({ at, since: 'first' }),
  },
  { kind: 'done', runId: STORY_ROOT_RUN, at: agoOf({ at, since: 'first' }) },
  {
    kind: 'user_text',
    runId: STORY_ASK_RUN,
    text: `${AUTO_RESULTS_HEADING}\nEvery agent of this step returned.`,
    deliveredBy: 'auto',
    at: agoOf({ at, since: 'found' }),
  },
  {
    kind: 'assistant_text',
    runId: STORY_ASK_RUN,
    delta: STORY_LEAD.asking,
    at: agoOf({ at, since: 'asking' }),
  },
  { kind: 'done', runId: STORY_ASK_RUN, at: agoOf({ at, since: 'asking' }) },
];

export const storyQuestionOf = ({ at }: EventsParams): OpenQuestion => ({
  id: QUESTION_ID,
  sessionId: STORY_SESSION_ID,
  createdByAgentId: AUTO_ROOT_ID,
  turnOrdinal: 2,
  text: STORY_QUESTION.text,
  suggestedAnswers: [...STORY_QUESTION.options],
  recommendedAnswer: STORY_QUESTION.recommended,
  selectMode: 'one',
  isBlocking: true,
  userAnswer: null,
  status: 'open',
  createdAt: at,
});

type ShellParams = {
  readonly agents: ReadonlyArray<Agent>;
  readonly selectedId: AgentId;
  readonly transcripts: Readonly<Record<AgentId, ReadonlyArray<TurnEvent>>>;
  readonly questions: ReadonlyArray<OpenQuestion>;
  readonly hasDelegation: boolean;
};

const seedSession = ({
  agents,
  selectedId,
  transcripts,
  questions,
  hasDelegation,
}: ShellParams): Session | null => {
  const workspaceProjects = useAppStore.getState().projects;
  const at = nowIso({});
  const payments = workspaceProjects[0];
  const ledger = workspaceProjects[1];
  if (payments === undefined || ledger === undefined) {
    return null;
  }
  const startedAt = hasDelegation ? agoOf({ at, since: 'request' }) : at;
  const { navigate } = useAppStore.getInitialState();
  const { view } = autoSceneOf({ state: 'delegating' });
  const mounts = [
    mountOf({ project: payments, branch: STORY_BRANCH }),
    mountOf({ project: ledger, branch: 'main' }),
  ];
  const session = sessionOf({ at, project: payments });
  useAppStore.setState({
    navigate,
    sessions: [session],
    currentSessionId: STORY_SESSION_ID,
    selectedAgentId: { [STORY_SESSION_ID]: selectedId },
    activeLens: { [STORY_SESSION_ID]: null },
    sessionPhaseRuns: { [STORY_SESSION_ID]: agents },
    autoTreeViews: {
      [STORY_SESSION_ID]: [
        {
          ...view,
          tree: {
            ...view.tree,
            phase: 'answering',
            turnsUsed: 1,
            createdAt: Date.parse(startedAt),
            updatedAt: Date.parse(at),
            primaryMountId: storyMountIdOf({ name: payments.name }),
          },
          delegations: hasDelegation
            ? [
                storyDelegationOf({
                  part: 'look',
                  treeId: view.tree.id,
                  state: 'settled',
                  provider: 'anthropic',
                  createdAt: Date.parse(agoOf({ at, since: 'look' })),
                  settledAt: Date.parse(agoOf({ at, since: 'found' })),
                }),
              ]
            : [],
          artifacts: [],
        },
      ],
    },
    agentTurnState: Object.fromEntries(
      Object.keys(transcripts).map((id) => [id, { kind: 'idle', lastActivityAt: at }]),
    ),
    transcripts,
    sessionOpenQuestions: { [STORY_SESSION_ID]: questions },
    sessionAnsweredQuestions: { [STORY_SESSION_ID]: [] },
    sessionDismissedQuestions: { [STORY_SESSION_ID]: [] },
    sessionPlans: { [STORY_SESSION_ID]: [] },
    sessionArtifacts: { [STORY_SESSION_ID]: [] },
    artifactComments: { [STORY_SESSION_ID]: [] },
    sessionWorkflows: { [STORY_SESSION_ID]: [] },
    sessionExternalTasks: { [STORY_SESSION_ID]: [taskOf({ at })] },
    sessionProjectMounts: { [STORY_SESSION_ID]: mounts },
    sessionActiveProject: { [STORY_SESSION_ID]: payments.id },
    sessionActiveMount: { [STORY_SESSION_ID]: mounts[0]?.mountId ?? null },
    sessionWorktrees: { [STORY_SESSION_ID]: mounts.map((mount) => mount.worktreePath) },
    sessionBranches: { [STORY_SESSION_ID]: STORY_BRANCH },
    sessionEvents: { [STORY_SESSION_ID]: [] },
    sessionDecisions: { [STORY_SESSION_ID]: [] },
    sessionContextItems: { [STORY_SESSION_ID]: [] },
    sessionGithub: {},
    mountGithub: {},
    sessionProjectPrs: { [STORY_SESSION_ID]: {} },
    sessionLoading: { [STORY_SESSION_ID]: IDLE_LOADING },
    openSessionDraftWorkspaceId: null,
  });
  useAppStore.getState().navigate({
    to: agentPlace({ sessionId: STORY_SESSION_ID, agentId: selectedId }),
    drawer: null,
  });
  void useAppStore.getState().refreshSessionPr(STORY_SESSION_ID);
  return session;
};

const storyLeadOf = ({ at }: EventsParams): Agent => ({
  id: AUTO_ROOT_ID,
  sessionId: STORY_SESSION_ID,
  ordinal: 0,
  name: 'Lead',
  kind: 'auto',
  status: 'completed',
  startedAt: at,
  lastViewedAt: at,
  mountId: storyMountIdOf({ name: 'payments-api' }),
});

export const pickStoryAnswer = (): void => {
  useOpenQuestions.getState().clearDraft(QUESTION_ID);
};

export const seedStoryAsking = (): Session | null => {
  pickStoryAnswer();
  const at = nowIso({});
  return seedSession({
    agents: [
      storyLeadOf({ at: agoOf({ at, since: 'request' }) }),
      storyAgentOf({
        part: 'look',
        provider: 'anthropic',
        status: 'completed',
        at: agoOf({ at, since: 'look' }),
      }),
    ],
    selectedId: AUTO_ROOT_ID,
    transcripts: {
      [AUTO_ROOT_ID]: rootEventsOf({ at }),
    },
    questions: [storyQuestionOf({ at })],
    hasDelegation: true,
  });
};

export const seedStoryShell = (): Session | null => {
  const at = nowIso({});
  return seedSession({
    agents: [storyLeadOf({ at })],
    selectedId: AUTO_ROOT_ID,
    transcripts: {
      [AUTO_ROOT_ID]: [{ kind: 'user_text', runId: STORY_ROOT_RUN, text: STORY_TASK, at }],
    },
    questions: [],
    hasDelegation: false,
  });
};

type SeedParams = {
  readonly stage: StoryStage;
};

const HOUR_MS = 3_600_000;

const knownArrivalsOf = () => {
  const now = Date.now();
  return {
    firstSeen: new Map(storyKnownTaskKeys().map((key): [string, number] => [key, now - HOUR_MS])),
    seenAt: now - HOUR_MS / 6,
  };
};

export const seedStoryWorld = ({ stage }: SeedParams): void => {
  seedActivityRunScene();
  const { navigate, openExternalTaskLens } = useAppStore.getInitialState();
  const base = useAppStore.getState();
  const workspace = base.workspaces[0];
  const workspaceProjects = projectsOf({ projects: base.projects });
  if (workspace !== undefined) {
    writeTaskListView({ workspaceId: workspace.id, view: { scope: 'all', groupBy: 'source' } });
    writeInboxFilters({ workspaceId: workspace.id, kind: 'all', source: null });
  }
  useAppStore.setState({
    navigate,
    openExternalTaskLens,
    projects: workspaceProjects,
    sessions: [],
    currentSessionId: null,
    selectedAgentId: {},
    sessionDrafts: {},
    openSessionDraftWorkspaceId: null,
    workspaceIntegrations:
      workspace === undefined
        ? {}
        : {
            [workspace.id]: storyBindingsOf({ workspaceId: workspace.id }),
          },
    projectSentryLinks: workspace === undefined ? {} : { [workspace.id]: [] },
    loadProjectSentryLinks: async () => undefined,
    taskArrivals: workspace === undefined ? {} : { [workspace.id]: knownArrivalsOf() },
    notifications: [],
    notificationsLoading: false,
    notificationCounts: [],
    loadNotifications: async () => undefined,
    markNotificationsRead: async () => undefined,
    clearNotifications: async () => undefined,
    loadPhaseTemplates: async () => undefined,
    loadStepLibrary: async () => undefined,
    loadAutoTrees: async () => undefined,
    loadPhaseRunsForSession: async () => undefined,
    loadSessionOpenQuestions: async () => undefined,
    loadSessionAnsweredQuestions: async () => undefined,
    loadSessionDismissedQuestions: async () => undefined,
    loadSessionEvents: async () => undefined,
    loadSessionArtifacts: async () => undefined,
    loadAgentTranscript: async () => undefined,
    markAgentSeen: async () => undefined,
    recordSessionEvent: async () => undefined,
    loadSetting: async () => 'true',
    phaseTemplates: {},
  });
  if (workspace !== undefined) {
    seedStoryTeam({ workspaceId: workspace.id });
  }
  if (stage === 'asking') {
    seedStoryAsking();
  }
};
