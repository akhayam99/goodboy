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
import { agentPlace, sessionPlace, useAppStore } from '../../../../../store';
import { nowIso } from '../../../../../store/slices/project-mounts/nowIso';
import { castAutoScene } from '../../demo/director/castAutoScene';
import { AUTO_STORY, GUARD_BRANCH } from '../../demo/director/autoStory';
import { writeInboxFilters } from '../../../../../features/inbox/kindFilterStorage';
import { writeTaskListView } from '../../../../../features/inbox/taskListViewStorage';
import { storyBindingsOf } from './storyBindings';
import { storyKnownTaskKeys } from './storyTasks';
import { storyMountIdOf } from './storyMountIdOf';
import { storyWorktreePathOf } from './storyWorktreePathOf';
import { LEDGER_ROOT } from './storyWorktrees';
import { seedActivityRunScene } from '../activityRunSeed';
import {
  AUTO_PLAN_ID,
  AUTO_ROOT_ID,
  AUTO_SESSION,
  PLANNER_ID,
  autoSceneOf,
} from '../u24/autoSceneSeed';
import { STORY_ISSUE, STORY_PLANNER, STORY_QUESTION } from './storyContent';

export type StoryStage = 'tasks' | 'asking';

export const STORY_SESSION_ID = AUTO_SESSION.id;
export const STORY_PLANNER_ID = PLANNER_ID;
export const STORY_PLAN_ID = AUTO_PLAN_ID;
export const STORY_ROOT_ID = AUTO_ROOT_ID;

const QUESTION_ID = brandId<OpenQuestionId>({ value: 'demo-story-question-repeat' });
export const STORY_PLANNER_RUN = brandId<ProviderRunId>({ value: 'demo-story-planner-run-claude' });
export const STORY_ROOT_RUN = brandId<ProviderRunId>({ value: 'demo-story-root-run' });

export const STORY_BRIEF = [STORY_ISSUE.title, '', STORY_ISSUE.description].join('\n');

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

const plannerEventsOf = ({ at }: EventsParams): ReadonlyArray<TurnEvent> => [
  {
    kind: 'user_text',
    runId: STORY_PLANNER_RUN,
    text: STORY_BRIEF,
    provider: 'anthropic',
    model: 'claude-opus-5-5',
    at,
  },
  { kind: 'assistant_text', runId: STORY_PLANNER_RUN, delta: STORY_PLANNER.intro, at },
  { kind: 'done', runId: STORY_PLANNER_RUN, at },
];

const rootEventsOf = ({ at }: EventsParams): ReadonlyArray<TurnEvent> => {
  return [
    { kind: 'user_text', runId: STORY_ROOT_RUN, text: STORY_BRIEF, at },
    { kind: 'assistant_text', runId: STORY_ROOT_RUN, delta: AUTO_STORY.first, at },
  ];
};

export const storyQuestionOf = ({ at }: EventsParams): OpenQuestion => ({
  id: QUESTION_ID,
  sessionId: STORY_SESSION_ID,
  createdByAgentId: PLANNER_ID,
  turnOrdinal: 1,
  text: STORY_QUESTION.text,
  suggestedAnswers: [...STORY_QUESTION.options],
  recommendedAnswer: STORY_QUESTION.recommended,
  selectMode: 'one',
  isBlocking: true,
  userAnswer: null,
  status: 'open',
  createdAt: at,
});

type AgentsParams = {
  readonly agents: ReadonlyArray<Agent>;
};

const plannerAgentsOf = ({ agents }: AgentsParams): ReadonlyArray<Agent> =>
  agents.map((agent) =>
    agent.id === PLANNER_ID
      ? {
          ...agent,
          status: 'completed',
          providerOverride: 'anthropic',
          modelOverride: 'claude-opus-5-5',
        }
      : agent,
  );

type ShellParams = {
  readonly agents: ReadonlyArray<Agent>;
  readonly selectedId: AgentId;
  readonly transcripts: Readonly<Record<AgentId, ReadonlyArray<TurnEvent>>>;
  readonly questions: ReadonlyArray<OpenQuestion>;
  readonly hasDelegation: boolean;
  readonly isOverview: boolean;
};

const seedSession = ({
  agents,
  selectedId,
  transcripts,
  questions,
  hasDelegation,
  isOverview,
}: ShellParams): Session | null => {
  const workspaceProjects = useAppStore.getState().projects;
  const at = nowIso({});
  const payments = workspaceProjects[0];
  const ledger = workspaceProjects[1];
  if (payments === undefined || ledger === undefined) {
    return null;
  }
  const { navigate } = useAppStore.getInitialState();
  const scene = castAutoScene({ scene: autoSceneOf({ state: 'delegating' }) });
  const mounts = [
    mountOf({ project: payments, branch: GUARD_BRANCH }),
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
          ...scene.view,
          tree: { ...scene.view.tree, turnsUsed: 1 },
          delegations: hasDelegation
            ? scene.view.delegations.map((delegation) => ({
                ...delegation,
                state: 'paused' as const,
                createdAt: Date.parse(at) + 1,
              }))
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
    sessionBranches: { [STORY_SESSION_ID]: GUARD_BRANCH },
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
    to: isOverview
      ? sessionPlace({ sessionId: STORY_SESSION_ID })
      : agentPlace({ sessionId: STORY_SESSION_ID, agentId: selectedId }),
    drawer: null,
  });
  void useAppStore.getState().refreshSessionPr(STORY_SESSION_ID);
  return session;
};

export const pickStoryAnswer = (): void => {
  useOpenQuestions.getState().toggleSuggestion(QUESTION_ID, STORY_QUESTION.recommended, 'one');
};

export const seedStoryAsking = (): Session | null => {
  pickStoryAnswer();
  const at = nowIso({});
  const scene = castAutoScene({ scene: autoSceneOf({ state: 'delegating' }) });
  return seedSession({
    agents: plannerAgentsOf({ agents: scene.agents }),
    selectedId: PLANNER_ID,
    transcripts: {
      [AUTO_ROOT_ID]: rootEventsOf({ at }),
      [PLANNER_ID]: plannerEventsOf({ at }),
    },
    questions: [storyQuestionOf({ at })],
    hasDelegation: true,
    isOverview: true,
  });
};

export const seedStoryShell = (): Session | null => {
  const at = nowIso({});
  const scene = castAutoScene({ scene: autoSceneOf({ state: 'delegating' }) });
  return seedSession({
    agents: scene.agents.filter((agent) => agent.id === AUTO_ROOT_ID),
    selectedId: AUTO_ROOT_ID,
    transcripts: {
      [AUTO_ROOT_ID]: [{ kind: 'user_text', runId: STORY_ROOT_RUN, text: STORY_BRIEF, at }],
    },
    questions: [],
    hasDelegation: false,
    isOverview: false,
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
    markAgentViewed: async () => undefined,
    recordSessionEvent: async () => undefined,
    loadSetting: async () => 'true',
    phaseTemplates: {},
  });
  if (stage === 'asking') {
    seedStoryAsking();
  }
};
