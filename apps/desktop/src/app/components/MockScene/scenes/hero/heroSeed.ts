import {
  type AgentId,
  brandId,
  type IsoDateTime,
  type MountId,
  type OpenQuestion,
  type OpenQuestionId,
  type ProviderBudgetStatus,
  type ProviderRunId,
  type Session,
  type SessionExternalTask,
  type SessionId,
  type SessionProjectMount,
  type WorktreeStatus,
} from '@goodboy/types';
import { SETTING_PROFILE_NAME } from '../../../../../features/settings/settings';
import { useAppStore } from '../../../../../store';
import { sceneClock } from '../../sceneClock';
import { seedActivityRunScene } from '../activityRunSeed';
import { CTX_STATUS } from '../brand/contextBranch';
import { seedBrandLimits } from '../brand/limitsSeed';
import { mockSceneIpc } from '../mockSceneIpc';
import { seedShellChrome } from '../shellChrome';
import { AUTO_ROOT_ID, AUTO_SESSION } from '../u24/autoSceneSeed';
import { HERO_BRANCH, heroChatOf } from './heroAgents';
import { HERO_DIFF_PATCH, HERO_SHARED_PATH } from './heroDiffPatch';

export const HERO_SESSION_ID = AUTO_SESSION.id;

const clock = sceneClock({ anchor: '2026-10-13T12:21:00.000Z' });

type AtParams = {
  readonly time: string;
};

const at = ({ time }: AtParams): IsoDateTime => clock.iso({ at: `2026-10-13T${time}:00.000Z` });

const HERO_KEY = 'HBL-412';
const API_PATH = '/w/harborline/payments-api';
const API_MOUNT_ID = brandId<MountId>({ value: 'mock-hero-mount-payments-api' });

const HERO_SESSION: Session = {
  ...AUTO_SESSION,
  goal: `[${HERO_KEY}] Stop retried webhooks posting a second credit`,
  workflowRuns: [],
  state: {
    kind: 'running',
    runId: brandId<ProviderRunId>({ value: 'mock-hero-run-lead' }),
    startedAt: at({ time: '12:04' }),
  },
};

type SiblingSpec = Readonly<{
  key: string;
  goal: string;
  branch: string;
  isRunning: boolean;
}>;

const SIBLINGS: ReadonlyArray<SiblingSpec> = [
  {
    key: 'payout-export',
    goal: '[HBL-415] Speed up the payout export for large merchants',
    branch: 'hl/faster-payout-export',
    isRunning: true,
  },
  {
    key: 'status-page',
    goal: 'Add a delivery status page to notify-relay',
    branch: 'hl/delivery-status-page',
    isRunning: true,
  },
  {
    key: 'rounding',
    goal: '[HBL-398] Round ledger-core totals once, at the end',
    branch: 'hl/round-once',
    isRunning: false,
  },
  {
    key: 'acme-sdk',
    goal: 'Move payments-api to the new Acme SDK',
    branch: 'hl/acme-sdk-v4',
    isRunning: false,
  },
];

const PINNED: ReadonlyArray<SiblingSpec> = [
  {
    key: 'weekly-deps',
    goal: 'Weekly dependency sweep',
    branch: 'hl/deps-weekly',
    isRunning: false,
  },
];

type SiblingParams = {
  readonly spec: SiblingSpec;
};

const sessionIdOf = ({ spec }: SiblingParams): SessionId =>
  brandId<SessionId>({ value: `mock-hero-session-${spec.key}` });

const siblingOf = ({ spec }: SiblingParams): Session => ({
  ...HERO_SESSION,
  id: sessionIdOf({ spec }),
  goal: spec.goal,
  state: spec.isRunning
    ? {
        kind: 'running',
        runId: brandId<ProviderRunId>({ value: `mock-hero-run-${spec.key}` }),
        startedAt: at({ time: '11:40' }),
      }
    : { kind: 'idle', lastActivityAt: at({ time: '10:15' }) },
});

const HERO_TASK: SessionExternalTask = {
  sessionId: HERO_SESSION_ID,
  provider: 'linear',
  externalId: 'mock-hero-linear-412',
  identifier: HERO_KEY,
  url: 'https://example.invalid/harborline/issue/HBL-412',
  title: 'Stop retried webhooks posting a second credit',
  createdAt: at({ time: '11:52' }),
};

const API_MOUNT: SessionProjectMount = {
  mountId: API_MOUNT_ID,
  sessionId: HERO_SESSION_ID,
  projectId: brandId({ value: 'mock-hero-project-payments-api' }),
  mountName: 'payments-api',
  worktreePath: API_PATH,
  lastWorktreePath: null,
  repoRoot: API_PATH,
  branch: HERO_BRANCH,
  baseBranch: 'main',
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 1,
};

const STATUS: WorktreeStatus = {
  ...CTX_STATUS,
  branch: HERO_BRANCH,
  mainDistance: { kind: 'known', ahead: 3, behind: 0 },
  upstreamDistance: { kind: 'known', ahead: 0, behind: 0 },
  workingTree: { kind: 'known', staged: 0, unstaged: 2, untracked: 0, unmerged: 0, changed: 2 },
  inProgress: null,
};

const EXPORT_SPEC = SIBLINGS[0];

const exportQuestionsOf = (): Readonly<Record<string, ReadonlyArray<OpenQuestion>>> => {
  if (EXPORT_SPEC === undefined) {
    return {};
  }
  const sessionId = sessionIdOf({ spec: EXPORT_SPEC });
  return {
    [sessionId]: [
      {
        id: brandId<OpenQuestionId>({ value: 'mock-hero-question-export' }),
        sessionId,
        createdByAgentId: brandId<AgentId>({ value: 'mock-hero-agent-export' }),
        text: 'Stream the export as CSV, or keep the zip for merchants over 50,000 rows?',
        suggestedAnswers: ['Stream as CSV', 'Keep the zip'],
        recommendedAnswer: 'Stream as CSV',
        selectMode: 'one',
        isBlocking: true,
        userAnswer: null,
        status: 'open',
        createdAt: at({ time: '12:12' }),
      },
    ],
  };
};

const CLAUDE_USED = [0.38, 0.52];

const calmClaudeLimits = (): void => {
  useAppStore.setState((state) => {
    const claude = state.providerLimits.anthropic;
    if (claude === undefined) {
      return {};
    }
    return {
      providerLimits: {
        ...state.providerLimits,
        anthropic: {
          ...claude,
          status: 'ok',
          windows: claude.windows.map((window, index) => ({
            ...window,
            status: 'ok',
            usedFraction: CLAUDE_USED[index] ?? window.usedFraction,
          })),
        },
      },
    };
  });
};

const OPEN_BUDGET: ProviderBudgetStatus = {
  remainingUsd: null,
  pct: 0,
  exceeded: false,
  overThreshold: false,
  spentUsd: 0,
  capUsd: null,
  thresholdPct: null,
  windowStartMs: 0,
  windowEndMs: 0,
};

type IpcParams = {
  readonly command: string;
};

const heroIpc = ({ command }: IpcParams): unknown => {
  if (command === 'check_provider_budget') {
    return OPEN_BUDGET;
  }
  if (command === 'worktree_status') {
    return STATUS;
  }
  if (command === 'worktree_diff') {
    return HERO_DIFF_PATCH;
  }
  if (command === 'worktree_changed_files') {
    return { paths: [], entries: [], numstat: '', additions: 11, deletions: 6 };
  }
  return null;
};

const openDiff = (): void => {
  useAppStore.getState().openDrawer({
    kind: 'file-diff',
    sessionId: HERO_SESSION_ID,
    payload: { source: { kind: 'worktree', worktreePath: API_PATH }, path: HERO_SHARED_PATH },
  });
};

export const seedHero = (): void => {
  const chat = heroChatOf();
  seedActivityRunScene();
  mockSceneIpc((command) => heroIpc({ command }));
  const siblings = [...SIBLINGS, ...PINNED].map((spec) => siblingOf({ spec }));
  seedShellChrome({
    session: HERO_SESSION,
    siblings,
    branches: {
      [HERO_SESSION_ID]: HERO_BRANCH,
      ...Object.fromEntries(
        [...SIBLINGS, ...PINNED].map((spec) => [sessionIdOf({ spec }), spec.branch]),
      ),
    },
    telemetryAt: at({ time: '12:19' }),
    lens: null,
  });
  const state = useAppStore.getState();
  useAppStore.setState({
    settings: { ...state.settings, [SETTING_PROFILE_NAME]: 'Sam Rivera' },
    sessionPins: {
      ...state.sessionPins,
      [HERO_SESSION.workspaceId]: PINNED.map((spec, index) => ({
        id: sessionIdOf({ spec }),
        at: index + 1,
      })),
    },
    sessionPhaseRuns: { [HERO_SESSION_ID]: chat.agents },
    agentKindOverride: { [AUTO_ROOT_ID]: 'auto' },
    agentProviderOverride: { [AUTO_ROOT_ID]: 'anthropic' },
    agentModelOverride: { [AUTO_ROOT_ID]: 'opus-5.5' },
    agentEffortOverride: { [AUTO_ROOT_ID]: 'high' },
    autoTreeViews: { [HERO_SESSION_ID]: [chat.view] },
    loadAutoTrees: async () => undefined,
    selectedAgentId: { [HERO_SESSION_ID]: AUTO_ROOT_ID },
    agentTurnState: { [AUTO_ROOT_ID]: chat.rootTurn, ...chat.childTurns },
    transcripts: { [AUTO_ROOT_ID]: chat.events },
    loadAgentTranscript: async () => undefined,
    sessionTelemetry: { [HERO_SESSION_ID]: chat.telemetry },
    sessionTurnSpans: { [HERO_SESSION_ID]: chat.spans },
    loadSessionTurnSpans: async () => undefined,
    loadWorkspaceDurationHistory: async () => undefined,
    loadSessionMounts: async () => [],
    loadPhaseRunsForSession: async () => undefined,
    sessionProjectMounts: { [HERO_SESSION_ID]: [API_MOUNT] },
    sessionActiveMount: { [HERO_SESSION_ID]: API_MOUNT_ID },
    sessionWorktrees: { [HERO_SESSION_ID]: [API_PATH] },
    sessionExternalTasks: { [HERO_SESSION_ID]: [HERO_TASK] },
    sessionPlans: { [HERO_SESSION_ID]: [] },
    sessionArtifacts: { [HERO_SESSION_ID]: [] },
    sessionOpenQuestions: { [HERO_SESSION_ID]: [], ...exportQuestionsOf() },
    sessionAnsweredQuestions: { [HERO_SESSION_ID]: [] },
    sessionEvents: { [HERO_SESSION_ID]: [] },
    drawer: null,
  });
  seedBrandLimits();
  calmClaudeLimits();
  openDiff();
};
