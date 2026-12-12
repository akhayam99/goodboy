import {
  brandId,
  type IsoDateTime,
  type MountId,
  type ProviderBudgetStatus,
  type ProviderRunId,
  type Session,
  type SessionExternalTask,
  type SessionId,
  type SessionProjectMount,
  type WorktreeStatus,
} from '@goodboy/types';
import type { PaneNode } from '@goodboy/ui';
import { SETTING_PROFILE_NAME } from '../../../../../features/settings/settings';
import { useAppStore } from '../../../../../store';
import { sceneClock } from '../../sceneClock';
import { SESSION, seedActivityRunScene } from '../activityRunSeed';
import { CTX_STATUS } from '../brand/contextBranch';
import { seedBrandLimits } from '../brand/limitsSeed';
import { mockSceneIpc } from '../mockSceneIpc';
import { seedShellChrome } from '../shellChrome';
import { cloneSessionSeed } from '../surfaces/stage-split/cloneSessionSeed';
import { AUTO_ROOT_ID, AUTO_SESSION } from '../u24/autoSceneSeed';
import { HERO_BRANCH, heroChatOf } from './heroAgents';

export const HERO_SESSION_ID = AUTO_SESSION.id;

const HERO_OVERVIEW_SESSION_ID = brandId<SessionId>({
  value: 'mock-hero-session-duplicate-credit',
});

const clock = sceneClock({ anchor: '2026-10-13T12:21:00.000Z' });

type AtParams = {
  readonly time: string;
};

const at = ({ time }: AtParams): IsoDateTime => clock.iso({ at: `2026-10-13T${time}:00.000Z` });

const HERO_KEY = 'HBL-415';
const HERO_TITLE = 'Speed up the payout export for large merchants';
const API_PATH = '/w/harborline/payments-api';
const API_MOUNT_ID = brandId<MountId>({ value: 'mock-hero-mount-payments-api' });

const HERO_SESSION: Session = {
  ...AUTO_SESSION,
  goal: `[${HERO_KEY}] ${HERO_TITLE}`,
  workflowRuns: [],
  state: { kind: 'idle', lastActivityAt: at({ time: '12:18' }) },
};

type SiblingSpec = Readonly<{
  key: string;
  goal: string;
  branch: string;
  isRunning: boolean;
}>;

const SIBLINGS: ReadonlyArray<SiblingSpec> = [
  {
    key: 'status-page',
    goal: 'Add a delivery status page to notify-relay',
    branch: 'hl/delivery-status-page',
    isRunning: true,
  },
  {
    key: 'rounding',
    goal: 'Round ledger totals once in ledger-core',
    branch: 'hl/round-totals-once',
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

const MERGED_WORKTREE_PATH = '~/code/harborline/payments-api/.goodboy/worktrees/gb-7k2q9x';

const MERGED_PR = 311;

const BANNER_AGENT_ID = 'mock-run-agent-console-banner';

const CONSOLE_MOUNT_ID = brandId<MountId>({ value: 'mock-run-mount-console' });

const OVERVIEW_GOAL =
  'Key every credit on the processor event id, so a retried Northwind webhook posts once.';

type PathParams = {
  readonly path: string;
};

const OVERVIEW_SESSION: Session = { ...SESSION, id: HERO_OVERVIEW_SESSION_ID };

const HERO_TASK: SessionExternalTask = {
  sessionId: HERO_SESSION_ID,
  provider: 'linear',
  externalId: 'mock-hero-linear-415',
  identifier: HERO_KEY,
  url: `https://example.invalid/harborline/issue/${HERO_KEY}`,
  title: HERO_TITLE,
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
  workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
  inProgress: null,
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
  readonly args: unknown;
};

const isHeroWorktree = ({ args }: Pick<IpcParams, 'args'>): boolean =>
  typeof args === 'object' &&
  args !== null &&
  'worktreePath' in args &&
  args.worktreePath === API_PATH;

const heroIpc = ({ command, args }: IpcParams): unknown => {
  if (command === 'check_provider_budget') {
    return OPEN_BUDGET;
  }
  if (command === 'worktree_status') {
    return isHeroWorktree({ args }) ? STATUS : null;
  }
  if (command === 'worktree_changed_files') {
    return { paths: [], entries: [], numstat: '', additions: 41, deletions: 18 };
  }
  return null;
};

const HERO_STAGE: PaneNode = {
  kind: 'split',
  axis: 'row',
  weights: [0.57, 0.43],
  children: [
    { kind: 'leaf', id: HERO_SESSION_ID },
    { kind: 'leaf', id: HERO_OVERVIEW_SESSION_ID },
  ],
};

export const seedHero = (): void => {
  const chat = heroChatOf();
  seedActivityRunScene();
  cloneSessionSeed({ fromId: SESSION.id, toId: HERO_OVERVIEW_SESSION_ID, goal: OVERVIEW_GOAL });
  mockSceneIpc((command, args) => heroIpc({ command, args }));
  const specs = [...SIBLINGS, ...PINNED];
  seedShellChrome({
    session: HERO_SESSION,
    siblings: [OVERVIEW_SESSION, ...specs.map((spec) => siblingOf({ spec }))],
    branches: {
      [HERO_SESSION_ID]: HERO_BRANCH,
      ...Object.fromEntries(specs.map((spec) => [sessionIdOf({ spec }), spec.branch])),
    },
    telemetryAt: at({ time: '12:19' }),
    lens: null,
  });
  const state = useAppStore.getState();
  const workspaceId = HERO_SESSION.workspaceId;
  const overviewId = HERO_OVERVIEW_SESSION_ID;
  const isKept = ({ path }: PathParams): boolean => path !== MERGED_WORKTREE_PATH;
  useAppStore.setState({
    navigate: useAppStore.getInitialState().navigate,
    settings: { ...state.settings, [SETTING_PROFILE_NAME]: 'Sam Rivera' },
    sessionPins: {
      ...state.sessionPins,
      [workspaceId]: PINNED.map((spec, index) => ({ id: sessionIdOf({ spec }), at: index + 1 })),
    },
    shellStage: { ...state.shellStage, [workspaceId]: HERO_STAGE },
    shellStageNotice: { ...state.shellStageNotice, [workspaceId]: null },
    activeLens: { [HERO_SESSION_ID]: null, [overviewId]: null },
    sessionPhaseRuns: {
      ...state.sessionPhaseRuns,
      [HERO_SESSION_ID]: chat.agents,
      [overviewId]: (state.sessionPhaseRuns[overviewId] ?? []).map((agent) =>
        agent.id === BANNER_AGENT_ID ? { ...agent, mountId: CONSOLE_MOUNT_ID } : agent,
      ),
    },
    agentKindOverride: { [AUTO_ROOT_ID]: 'auto' },
    agentProviderOverride: { [AUTO_ROOT_ID]: 'anthropic' },
    agentModelOverride: { [AUTO_ROOT_ID]: 'opus-5.5' },
    agentEffortOverride: { [AUTO_ROOT_ID]: 'high' },
    autoTreeViews: { [HERO_SESSION_ID]: [chat.view] },
    loadAutoTrees: async () => undefined,
    selectedAgentId: { [HERO_SESSION_ID]: AUTO_ROOT_ID },
    agentTurnState: { [AUTO_ROOT_ID]: chat.rootTurn },
    transcripts: { [AUTO_ROOT_ID]: chat.events },
    loadAgentTranscript: async () => undefined,
    sessionTelemetry: { ...state.sessionTelemetry, [HERO_SESSION_ID]: chat.telemetry },
    sessionTurnSpans: { ...state.sessionTurnSpans, [HERO_SESSION_ID]: chat.spans },
    loadSessionTurnSpans: async () => undefined,
    loadWorkspaceDurationHistory: async () => undefined,
    loadSessionMounts: async () => [],
    loadPhaseRunsForSession: async () => undefined,
    sessionProjectMounts: {
      ...state.sessionProjectMounts,
      [HERO_SESSION_ID]: [API_MOUNT],
      [overviewId]: (state.sessionProjectMounts[overviewId] ?? []).filter((mount) =>
        isKept({ path: mount.worktreePath }),
      ),
    },
    sessionWorktreeRecords: {
      ...state.sessionWorktreeRecords,
      [overviewId]: (state.sessionWorktreeRecords?.[overviewId] ?? []).filter((record) =>
        isKept({ path: record.worktreePath }),
      ),
    },
    sessionProjectPrs: {
      ...state.sessionProjectPrs,
      [overviewId]: Object.fromEntries(
        Object.entries(state.sessionProjectPrs[overviewId] ?? {}).map(([projectId, prs]) => [
          projectId,
          prs.filter((pr) => pr.number !== MERGED_PR),
        ]),
      ),
    },
    sessionActiveMount: { ...state.sessionActiveMount, [HERO_SESSION_ID]: API_MOUNT_ID },
    sessionWorktrees: {
      ...state.sessionWorktrees,
      [HERO_SESSION_ID]: [API_PATH],
      [overviewId]: (state.sessionWorktrees[overviewId] ?? []).filter((path) => isKept({ path })),
    },
    sessionExternalTasks: { ...state.sessionExternalTasks, [HERO_SESSION_ID]: [HERO_TASK] },
    sessionPlans: { ...state.sessionPlans, [HERO_SESSION_ID]: [] },
    sessionArtifacts: { ...state.sessionArtifacts, [HERO_SESSION_ID]: [] },
    sessionOpenQuestions: { [HERO_SESSION_ID]: [], [overviewId]: [] },
    sessionAnsweredQuestions: { ...state.sessionAnsweredQuestions, [HERO_SESSION_ID]: [] },
    sessionEvents: { ...state.sessionEvents, [HERO_SESSION_ID]: [] },
    summarizerRounds: {},
    drawer: null,
  });
  seedBrandLimits();
  calmClaudeLimits();
};
