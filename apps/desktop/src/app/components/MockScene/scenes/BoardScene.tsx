import { useEffect, useState } from 'react';
import { seedEntryReads } from './seedEntryReads';
import { brandId } from '@goodboy/types';
import type {
  SessionExternalTask,
  Agent,
  AgentId,
  IsoDateTime,
  MountId,
  OpenQuestion,
  OpenQuestionId,
  Project,
  ProjectId,
  ProviderRunId,
  PullRequestState,
  PullRequestStateKind,
  Session,
  SessionId,
  SessionProjectMount,
  TelemetryRecord,
  TelemetryRecordId,
  WorkflowId,
  WorkflowRunId,
  Workspace,
  WorkspaceGitStatus,
  WorkspaceId,
} from '@goodboy/types';
import { StageBoard } from '../../../../features/workspace/components/StageBoard';
import { useAppStore, useSessions } from '../../../../store';

export const WORKSPACE_ID = 'mock-board-workspace-harborline' as WorkspaceId;
const CORE_ID = 'mock-board-project-payments-api' as ProjectId;
const CONSOLE_ID = 'mock-board-project-notify-relay' as ProjectId;
const LONG_ID = 'mock-board-project-ledger-core' as ProjectId;
const WORKFLOW_ID = 'mock-board-workflow-checkout-retry' as WorkflowId;
const WORKFLOW_RUN_ID = 'mock-board-workflow-run-checkout-retry' as WorkflowRunId;
const RUNNING_PROVIDER_RUN_ID = 'mock-board-provider-run-checkout-retry' as ProviderRunId;

const MINUTE = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;

const isoAgo = (offsetMs: number): IsoDateTime =>
  new Date(Date.now() - offsetMs).toISOString() as IsoDateTime;

const isoToday = (offsetMs: number): IsoDateTime => {
  const nowMs = Date.now();
  const dayStart = new Date(nowMs);
  dayStart.setHours(0, 0, 0, 0);
  return isoAgo(Math.min(offsetMs, nowMs - dayStart.getTime()));
};

const OVERRIDES = {
  defaultProviderId: null,
  defaultWorkflowId: null,
  defaultBranchPrefix: null,
  parallelEnabled: null,
  defaultVerbosity: null,
  providerBindings: null,
  taskModels: null,
  roleModels: null,
  parallelAgents: null,
  providerPool: null,
  attributionFooter: null,
  replyVoice: null,
  replyStyleNote: null,
  replyTemplateFixed: null,
  replyTemplateNoChange: null,
  resolveOnGithub: null,
  resolveCommitStyle: null,
  afterMerge: null,
  defaultBranchTemplate: null,
};

const WORKSPACE: Workspace = {
  id: WORKSPACE_ID,
  name: 'Harborline',
  slug: 'cascade',
  overrides: OVERRIDES,
  createdAt: isoAgo(30 * DAY),
  updatedAt: isoAgo(MINUTE),
};

const PROJECTS: ReadonlyArray<Project> = [
  {
    id: CORE_ID,
    workspaceId: WORKSPACE_ID,
    name: 'payments-api',
    rootPath: '~/code/harborline/payments-api',
    kind: 'repo',
    overrides: OVERRIDES,
    createdAt: isoAgo(30 * DAY),
    updatedAt: isoAgo(MINUTE),
  },
  {
    id: CONSOLE_ID,
    workspaceId: WORKSPACE_ID,
    name: 'notify-relay',
    rootPath: '~/code/harborline/notify-relay',
    kind: 'repo',
    overrides: OVERRIDES,
    createdAt: isoAgo(30 * DAY),
    updatedAt: isoAgo(MINUTE),
  },
  {
    id: LONG_ID,
    workspaceId: WORKSPACE_ID,
    name: 'ledger-core',
    rootPath: '~/code/harborline/ledger-core',
    kind: 'repo',
    overrides: OVERRIDES,
    createdAt: isoAgo(30 * DAY),
    updatedAt: isoAgo(MINUTE),
  },
];

const GIT_STATUSES: Readonly<Record<ProjectId, WorkspaceGitStatus>> = {
  [CORE_ID]: {
    state: 'ready',
    branch: 'main',
    headSubject: 'Bump the lockfile after the security patch',
    upstreamDistance: { kind: 'known', ahead: 0, behind: 0 },
    workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
    upstream: 'origin/main',
    inProgress: null,
  },
  [CONSOLE_ID]: {
    state: 'ready',
    branch: 'main',
    headSubject: 'Retire the legacy export cron job',
    upstreamDistance: { kind: 'known', ahead: 2, behind: 0 },
    workingTree: { kind: 'known', staged: 0, unstaged: 1, untracked: 0, unmerged: 0, changed: 1 },
    upstream: 'origin/main',
    inProgress: null,
  },
  [LONG_ID]: {
    state: 'ready',
    branch: 'main',
    headSubject: 'Ship the reconciliation report exporter',
    upstreamDistance: { kind: 'known', ahead: 0, behind: 1 },
    workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 3, unmerged: 0, changed: 3 },
    upstream: 'origin/main',
    inProgress: null,
  },
};

const mount = (params: {
  readonly projectId: ProjectId;
  readonly mountName: string;
  readonly branch: string;
  readonly repoRoot: string;
}): SessionProjectMount => ({
  projectId: params.projectId,
  mountName: params.mountName,
  worktreePath: params.repoRoot,
  repoRoot: params.repoRoot,
  branch: params.branch,
  mountId: `mount-fixture-${params.mountName}` as MountId,
  sessionId: 'session-fixture' as SessionId,
  lastWorktreePath: null,
  baseBranch: null,
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 0,
});

const CORE_MOUNT = mount({
  projectId: CORE_ID,
  mountName: 'payments-api',
  branch: 'hl/fix-duplicate-credit',
  repoRoot: '~/code/harborline/payments-api',
});
const CONSOLE_MOUNT = mount({
  projectId: CONSOLE_ID,
  mountName: 'notify-relay',
  branch: 'hl/payout-hold-warning',
  repoRoot: '~/code/harborline/notify-relay',
});
const LONG_MOUNT = mount({
  projectId: LONG_ID,
  mountName: 'ledger-core',
  branch: 'hl/reconcile-settlement-export',
  repoRoot: '~/code/harborline/ledger-core',
});

type OnBranchParams = {
  readonly base: SessionProjectMount;
  readonly branch: string;
};

const onBranch = ({ base, branch }: OnBranchParams): SessionProjectMount => ({
  ...base,
  branch,
  mountId: brandId<MountId>({ value: `mount-fixture-${base.mountName}-${branch}` }),
});

const RATE_LIMIT_MOUNT = onBranch({ base: CORE_MOUNT, branch: 'hl/tenant-rate-limits' });
const SECRET_MOUNT = onBranch({ base: CORE_MOUNT, branch: 'hl/rotate-signing-secret' });
const LOCKFILE_MOUNT = onBranch({ base: CORE_MOUNT, branch: 'chore/lockfile-security-bump' });
const MACROS_MOUNT = onBranch({ base: CORE_MOUNT, branch: 'hl/refund-macros' });
const NOTICE_MOUNT = onBranch({ base: CONSOLE_MOUNT, branch: 'hl/payout-delay-notice' });
const RETRY_STATE_MOUNT = onBranch({ base: CONSOLE_MOUNT, branch: 'hl/surface-retry-state' });
const CRON_MOUNT = onBranch({ base: CONSOLE_MOUNT, branch: 'chore/retire-export-cron' });
const NIGHTLY_MOUNT = onBranch({ base: LONG_MOUNT, branch: 'hl/nightly-reconcile' });
const STREAM_MOUNT = onBranch({ base: LONG_MOUNT, branch: 'hl/payout-export-stream' });
const ROUNDING_MOUNT = onBranch({ base: LONG_MOUNT, branch: 'hl/settlement-rounding' });
const FLAKY_MOUNT = onBranch({ base: LONG_MOUNT, branch: 'hl/stabilize-export-test' });

type PrParams = {
  readonly number: number;
  readonly title: string;
  readonly headBranch: string;
  readonly state: PullRequestStateKind;
  readonly isDraft?: boolean;
  readonly checks?: PullRequestState['checks'];
};

const pullRequest = ({
  number,
  title,
  headBranch,
  state,
  isDraft = false,
  checks = 'success',
}: PrParams): PullRequestState => ({
  number,
  title,
  url: `https://example.invalid/harborline/pull/${number}`,
  state,
  mergeable: state === 'open' ? true : null,
  checks,
  baseBranch: 'main',
  headBranch,
  isDraft,
  reviewDecision: 'review_required',
  body: '',
  updatedAt: isoAgo(HOUR),
});

const EMPTY_GITHUB = {
  linkedIssues: [],
  failedAt: null,
  loading: false,
  error: null,
  detail: null,
  detailFetchedAt: null,
  detailLoading: false,
  detailError: null,
};

const githubEntry = (pr: PullRequestState | null) => ({
  ...EMPTY_GITHUB,
  fetchedAt: isoAgo(HOUR),
  pr,
});

type MountEntryParams = {
  readonly mount: SessionProjectMount;
  readonly pr: PullRequestState | null;
};

const mountEntryOf = ({ mount, pr }: MountEntryParams) => ({
  ...githubEntry(pr),
  pr,
  mountId: mount.mountId,
  projectId: mount.projectId,
  revision: 1,
  repository: `harborline/${mount.mountName}`,
  host: 'github.com',
  branch: mount.branch,
  prs: pr === null ? [] : [pr],
  links: [],
});

const MOUNT_PRS: ReadonlyArray<MountEntryParams> = [
  { mount: RATE_LIMIT_MOUNT, pr: null },
  { mount: SECRET_MOUNT, pr: null },
  { mount: NOTICE_MOUNT, pr: null },
  { mount: NIGHTLY_MOUNT, pr: null },
  { mount: STREAM_MOUNT, pr: null },
  { mount: CONSOLE_MOUNT, pr: null },
  { mount: ROUNDING_MOUNT, pr: null },
  {
    mount: CORE_MOUNT,
    pr: pullRequest({
      number: 318,
      title: 'Stop retried webhooks posting a second credit',
      headBranch: CORE_MOUNT.branch,
      state: 'open',
    }),
  },
  {
    mount: RETRY_STATE_MOUNT,
    pr: pullRequest({
      number: 57,
      title: 'Show the retry state of a stuck delivery',
      headBranch: RETRY_STATE_MOUNT.branch,
      state: 'open',
    }),
  },
  {
    mount: LONG_MOUNT,
    pr: pullRequest({
      number: 90,
      title: 'Reconcile the settlement export against the ledger snapshot',
      headBranch: LONG_MOUNT.branch,
      state: 'open',
      isDraft: true,
      checks: 'pending',
    }),
  },
  {
    mount: LOCKFILE_MOUNT,
    pr: pullRequest({
      number: 198,
      title: 'Bump the lockfile after the security patch',
      headBranch: LOCKFILE_MOUNT.branch,
      state: 'merged',
    }),
  },
  {
    mount: CRON_MOUNT,
    pr: pullRequest({
      number: 205,
      title: 'Retire the legacy export cron job',
      headBranch: CRON_MOUNT.branch,
      state: 'closed',
    }),
  },
  { mount: MACROS_MOUNT, pr: null },
  { mount: FLAKY_MOUNT, pr: null },
];

type MountGithubParams = {
  readonly prs: ReadonlyArray<MountEntryParams>;
};

const mountGithubOf = ({ prs }: MountGithubParams) =>
  Object.fromEntries(prs.map(({ mount, pr }) => [mount.mountId, mountEntryOf({ mount, pr })]));

const BUILDING_RATE_LIMIT = 'mock-board-session-rate-limit' as SessionId;
const BUILDING_ONBOARDING = 'mock-board-session-onboarding-copy' as SessionId;
const RUNNING_CHECKOUT_RETRY = 'mock-board-session-checkout-retry' as SessionId;
const ATTENTION_BACKOFF = 'mock-board-session-notify-backoff' as SessionId;
const ATTENTION_ERROR = 'mock-board-session-settlement-rounding' as SessionId;
const REVIEW_PAGINATION = 'mock-board-session-admin-pagination' as SessionId;
const REVIEW_RECONCILIATION = 'mock-board-session-reconciliation-export' as SessionId;
const DONE_LOCKFILE = 'mock-board-session-lockfile-bump' as SessionId;
const DONE_CRON = 'mock-board-session-retire-cron' as SessionId;
const ARCHIVED_MACROS = 'mock-board-session-refund-macros' as SessionId;
const ARCHIVED_FLAKY_TEST = 'mock-board-session-flaky-export-test' as SessionId;

const SESSIONS: ReadonlyArray<Session> = [
  {
    id: BUILDING_RATE_LIMIT,
    workspaceId: WORKSPACE_ID,
    goal: 'Per-tenant limits on the public API',
    state: { kind: 'idle', lastActivityAt: isoAgo(2 * HOUR) },
    contextSlots: [],
    providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: true },
    permissionMode: 'default',
    workflowRuns: [],
    autoRun: false,
    titleUserEdited: true,
    activeProjectId: CORE_ID,
    createdAt: isoAgo(2 * HOUR + 10 * MINUTE),
    updatedAt: isoAgo(2 * HOUR),
  },
  {
    id: BUILDING_ONBOARDING,
    workspaceId: WORKSPACE_ID,
    goal: 'Draft the payout delay notice for the help center',
    state: { kind: 'idle', lastActivityAt: isoAgo(40 * MINUTE) },
    contextSlots: [],
    providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: true },
    permissionMode: 'default',
    workflowRuns: [],
    autoRun: false,
    titleUserEdited: true,
    activeProjectId: CONSOLE_ID,
    createdAt: isoAgo(60 * MINUTE),
    updatedAt: isoAgo(40 * MINUTE),
  },
  {
    id: RUNNING_CHECKOUT_RETRY,
    workspaceId: WORKSPACE_ID,
    goal: 'Nightly reconciliation before the Monday close',
    state: { kind: 'running', runId: RUNNING_PROVIDER_RUN_ID, startedAt: isoAgo(25 * MINUTE) },
    contextSlots: [],
    providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: true },
    permissionMode: 'default',
    workflowRuns: [
      {
        id: WORKFLOW_RUN_ID,
        workflowId: WORKFLOW_ID,
        ordinal: 0,
        currentStep: 1,
        autoRun: true,
        triggerMode: 'immediate',
        executionMode: 'dynamic',
        goal: 'Nightly reconciliation before the Monday close',
        createdAt: isoAgo(30 * MINUTE),
      },
    ],
    autoRun: true,
    titleUserEdited: true,
    activeProjectId: LONG_ID,
    createdAt: isoAgo(30 * MINUTE),
    updatedAt: isoAgo(25 * MINUTE),
  },
  {
    id: ATTENTION_BACKOFF,
    workspaceId: WORKSPACE_ID,
    goal: 'Warn merchants before a payout hold',
    state: { kind: 'idle', lastActivityAt: isoAgo(5 * HOUR) },
    contextSlots: [],
    providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: true },
    permissionMode: 'default',
    workflowRuns: [],
    autoRun: false,
    titleUserEdited: true,
    activeProjectId: CONSOLE_ID,
    createdAt: isoAgo(5 * HOUR + 20 * MINUTE),
    updatedAt: isoAgo(5 * HOUR),
  },
  {
    id: ATTENTION_ERROR,
    workspaceId: WORKSPACE_ID,
    goal: 'Fix the rounding drift in the settlement export',
    state: { kind: 'idle', lastActivityAt: isoAgo(HOUR) },
    contextSlots: [],
    providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: true },
    permissionMode: 'default',
    workflowRuns: [],
    autoRun: false,
    titleUserEdited: true,
    activeProjectId: LONG_ID,
    createdAt: isoAgo(HOUR + 20 * MINUTE),
    updatedAt: isoAgo(HOUR),
  },
  {
    id: REVIEW_PAGINATION,
    workspaceId: WORKSPACE_ID,
    goal: 'Stop retried webhooks posting a second credit',
    state: { kind: 'idle', lastActivityAt: isoAgo(6 * HOUR) },
    contextSlots: [],
    providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: true },
    permissionMode: 'default',
    workflowRuns: [],
    autoRun: false,
    titleUserEdited: true,
    activeProjectId: CORE_ID,
    createdAt: isoAgo(6 * HOUR + 30 * MINUTE),
    updatedAt: isoAgo(6 * HOUR),
  },
  {
    id: REVIEW_RECONCILIATION,
    workspaceId: WORKSPACE_ID,
    goal: 'Reconcile the settlement export against the ledger snapshot',
    state: { kind: 'idle', lastActivityAt: isoAgo(2 * DAY) },
    contextSlots: [],
    providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: true },
    permissionMode: 'default',
    workflowRuns: [],
    autoRun: false,
    titleUserEdited: true,
    activeProjectId: LONG_ID,
    createdAt: isoAgo(2 * DAY + HOUR),
    updatedAt: isoAgo(2 * DAY),
  },
  {
    id: DONE_LOCKFILE,
    workspaceId: WORKSPACE_ID,
    goal: 'Bump the lockfile after the security patch',
    state: { kind: 'idle', lastActivityAt: isoAgo(3 * DAY) },
    contextSlots: [],
    providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: true },
    permissionMode: 'default',
    workflowRuns: [],
    autoRun: false,
    titleUserEdited: true,
    activeProjectId: CORE_ID,
    createdAt: isoAgo(3 * DAY + HOUR),
    updatedAt: isoAgo(3 * DAY),
  },
  {
    id: DONE_CRON,
    workspaceId: WORKSPACE_ID,
    goal: 'Retire the legacy export cron job',
    state: { kind: 'idle', lastActivityAt: isoAgo(4 * DAY) },
    contextSlots: [],
    providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: true },
    permissionMode: 'default',
    workflowRuns: [],
    autoRun: false,
    titleUserEdited: true,
    activeProjectId: CONSOLE_ID,
    createdAt: isoAgo(4 * DAY + HOUR),
    updatedAt: isoAgo(4 * DAY),
  },
];

const BUILDING_SECRET = 'mock-board-session-signing-secret' as SessionId;
const RUNNING_EXPORT = 'mock-board-session-payout-export' as SessionId;
const RUNNING_EXPORT_RUN_ID = 'mock-board-run-payout-export' as ProviderRunId;

const BRAND_EXTRA_SESSIONS: ReadonlyArray<Session> = [
  {
    ...SESSIONS[0]!,
    id: BUILDING_SECRET,
    goal: 'Rotate the processor signing secret',
    state: { kind: 'idle', lastActivityAt: isoAgo(90 * MINUTE) },
    createdAt: isoAgo(2 * HOUR),
    updatedAt: isoAgo(90 * MINUTE),
  },
  {
    ...SESSIONS[0]!,
    id: RUNNING_EXPORT,
    goal: 'Speed up the payout export for large merchants',
    state: { kind: 'running', runId: RUNNING_EXPORT_RUN_ID, startedAt: isoAgo(12 * MINUTE) },
    activeProjectId: LONG_ID,
    createdAt: isoAgo(50 * MINUTE),
    updatedAt: isoAgo(12 * MINUTE),
  },
];

const ARCHIVED_SESSIONS: ReadonlyArray<Session> = [
  {
    id: ARCHIVED_MACROS,
    workspaceId: WORKSPACE_ID,
    goal: 'Update the refund macros for support',
    state: { kind: 'ended', endedAt: isoAgo(5 * DAY) },
    contextSlots: [],
    providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: true },
    permissionMode: 'default',
    workflowRuns: [],
    autoRun: false,
    titleUserEdited: true,
    activeProjectId: CORE_ID,
    archivedAt: isoAgo(5 * DAY),
    createdAt: isoAgo(6 * DAY),
    updatedAt: isoAgo(5 * DAY),
  },
  {
    id: ARCHIVED_FLAKY_TEST,
    workspaceId: WORKSPACE_ID,
    goal: 'Fix a flaky retry test in the export pipeline',
    state: { kind: 'ended', endedAt: isoAgo(9 * DAY) },
    contextSlots: [],
    providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: true },
    permissionMode: 'default',
    workflowRuns: [],
    autoRun: false,
    titleUserEdited: true,
    activeProjectId: LONG_ID,
    archivedAt: isoAgo(9 * DAY),
    createdAt: isoAgo(10 * DAY),
    updatedAt: isoAgo(9 * DAY),
  },
];

const telemetry = (params: {
  readonly id: string;
  readonly sessionId: SessionId;
  readonly costUsd: number;
  readonly recordedAt: IsoDateTime;
}): TelemetryRecord => ({
  id: params.id as TelemetryRecordId,
  runId: `${params.id}-run` as ProviderRunId,
  sessionId: params.sessionId,
  kind: 'turn',
  provider: 'anthropic',
  model: 'claude-sonnet-5',
  inputTokens: 4_200,
  outputTokens: 960,
  estimatedCostUsd: params.costUsd,
  recordedAt: params.recordedAt,
});

const agent = (params: {
  readonly id: AgentId;
  readonly sessionId: SessionId;
  readonly ordinal: number;
  readonly name: string;
  readonly kind: string;
  readonly status: Agent['status'];
  readonly runId?: ProviderRunId;
}): Agent => ({
  id: params.id,
  sessionId: params.sessionId,
  ordinal: params.ordinal,
  name: params.name,
  kind: params.kind,
  status: params.status,
  runId: params.runId,
  startedAt: isoAgo(20 * MINUTE),
  completedAt: params.status === 'completed' ? isoAgo(10 * MINUTE) : undefined,
});

const OPEN_QUESTION: OpenQuestion = {
  id: 'mock-board-question-relay-backoff' as OpenQuestionId,
  sessionId: ATTENTION_BACKOFF,
  text: 'Should the warning go out by email, in the dashboard, or both?',
  suggestedAnswers: ['Email', 'Dashboard', 'Both'],
  recommendedAnswer: 'Both',
  isBlocking: false,
  userAnswer: null,
  status: 'open',
  createdAt: isoAgo(5 * HOUR + 10 * MINUTE),
};

type TaskParams = {
  readonly sessionId: SessionId;
  readonly provider: SessionExternalTask['provider'];
  readonly identifier: string;
  readonly title: string;
};

const externalTask = ({ sessionId, provider, identifier, title }: TaskParams) => ({
  sessionId,
  provider,
  externalId: `mock-board-${identifier}`,
  identifier,
  url: `https://example.invalid/${provider}/${identifier}`,
  title,
  createdAt: isoAgo(2 * DAY),
});

const EXTERNAL_TASKS: Readonly<Record<SessionId, ReadonlyArray<SessionExternalTask>>> = {
  [BUILDING_RATE_LIMIT]: [
    externalTask({
      sessionId: BUILDING_RATE_LIMIT,
      provider: 'linear',
      identifier: 'HBL-377',
      title: 'Per-tenant limits on the public API',
    }),
  ],
  [RUNNING_CHECKOUT_RETRY]: [
    externalTask({
      sessionId: RUNNING_CHECKOUT_RETRY,
      provider: 'sentry',
      identifier: 'LEDGER-CORE-2C4',
      title: 'LedgerSnapshotMismatch in nightly_reconcile',
    }),
    externalTask({
      sessionId: RUNNING_CHECKOUT_RETRY,
      provider: 'linear',
      identifier: 'HBL-405',
      title: 'Monday close needs a clean reconciliation',
    }),
  ],
  [ATTENTION_ERROR]: [
    externalTask({
      sessionId: ATTENTION_ERROR,
      provider: 'jira',
      identifier: 'HBL-398',
      title: 'Settlement export off by a few cents',
    }),
  ],
  [REVIEW_RECONCILIATION]: [
    externalTask({
      sessionId: REVIEW_RECONCILIATION,
      provider: 'jira',
      identifier: 'HBL-391',
      title: 'Settlement export disagrees with the ledger snapshot',
    }),
    externalTask({
      sessionId: REVIEW_RECONCILIATION,
      provider: 'sentry',
      identifier: 'LEDGER-CORE-1F9',
      title: 'ExportTotalMismatch in build_export',
    }),
  ],
  [REVIEW_PAGINATION]: [
    externalTask({
      sessionId: REVIEW_PAGINATION,
      provider: 'linear',
      identifier: 'HBL-412',
      title: 'Retried webhooks post a second credit',
    }),
  ],
};

export const seedBoardScene = (): void => {
  useAppStore.setState({
    navigation: {
      [WORKSPACE_ID]: {
        entries: [
          {
            workspaceId: WORKSPACE_ID,
            place: { at: 'board' },
            studio: null,
            focus: { drawer: null, scroll: {} },
          },
        ],
        index: 0,
      },
    },
    workspaces: [WORKSPACE],
    currentWorkspaceId: WORKSPACE_ID,
    currentSessionId: null,
    openBoardWorkspaceId: WORKSPACE_ID,
    projects: PROJECTS,
    sessions: [...SESSIONS, ...BRAND_EXTRA_SESSIONS],
    archivedSessions: { [WORKSPACE_ID]: ARCHIVED_SESSIONS },
    boardReady: true,
    projectGitStatus: GIT_STATUSES,
    sessionProjectMounts: {
      [BUILDING_RATE_LIMIT]: [RATE_LIMIT_MOUNT],
      [BUILDING_SECRET]: [SECRET_MOUNT],
      [RUNNING_EXPORT]: [STREAM_MOUNT],
      [BUILDING_ONBOARDING]: [NOTICE_MOUNT],
      [RUNNING_CHECKOUT_RETRY]: [NIGHTLY_MOUNT],
      [ATTENTION_BACKOFF]: [CONSOLE_MOUNT],
      [ATTENTION_ERROR]: [ROUNDING_MOUNT],
      [REVIEW_PAGINATION]: [CORE_MOUNT, RETRY_STATE_MOUNT],
      [REVIEW_RECONCILIATION]: [LONG_MOUNT],
      [DONE_LOCKFILE]: [LOCKFILE_MOUNT],
      [DONE_CRON]: [CRON_MOUNT],
      [ARCHIVED_MACROS]: [MACROS_MOUNT],
      [ARCHIVED_FLAKY_TEST]: [FLAKY_MOUNT],
    },
    mountGithub: mountGithubOf({ prs: MOUNT_PRS }),
    sessionGithub: {
      [BUILDING_RATE_LIMIT]: githubEntry(null),
      [BUILDING_SECRET]: githubEntry(null),
      [RUNNING_EXPORT]: githubEntry(null),
      [BUILDING_ONBOARDING]: githubEntry(null),
      [RUNNING_CHECKOUT_RETRY]: githubEntry(null),
      [ATTENTION_BACKOFF]: githubEntry(null),
      [ATTENTION_ERROR]: githubEntry(null),
      [REVIEW_PAGINATION]: githubEntry(
        pullRequest({
          number: 318,
          title: 'Stop retried webhooks posting a second credit',
          headBranch: 'hl/fix-duplicate-credit',
          state: 'open',
          checks: 'success',
        }),
      ),
      [REVIEW_RECONCILIATION]: githubEntry(
        pullRequest({
          number: 90,
          title: 'Reconcile the settlement export against the ledger snapshot',
          headBranch: LONG_MOUNT.branch,
          state: 'open',
          isDraft: true,
          checks: 'pending',
        }),
      ),
      [DONE_LOCKFILE]: githubEntry(
        pullRequest({
          number: 198,
          title: 'Bump the lockfile after the security patch',
          headBranch: 'chore/lockfile-security-bump',
          state: 'merged',
        }),
      ),
      [DONE_CRON]: githubEntry(
        pullRequest({
          number: 205,
          title: 'Retire the legacy export cron job',
          headBranch: 'chore/retire-export-cron',
          state: 'closed',
        }),
      ),
    },
    sessionOpenQuestions: {
      [ATTENTION_BACKOFF]: [OPEN_QUESTION],
      [ATTENTION_ERROR]: [
        {
          ...OPEN_QUESTION,
          id: 'mock-board-question-export-rounding' as OpenQuestionId,
          sessionId: ATTENTION_ERROR,
          text: 'Should the export round each line or only the total?',
          suggestedAnswers: ['Each line', 'Only the total'],
          recommendedAnswer: 'Only the total',
          createdAt: isoAgo(HOUR),
        },
      ],
    },
    sessionPhaseRuns: {
      [RUNNING_EXPORT]: [
        agent({
          id: 'mock-board-agent-export-implementer' as AgentId,
          sessionId: RUNNING_EXPORT,
          ordinal: 0,
          name: 'Stream the export instead of building it in memory',
          kind: 'implementer',
          status: 'running',
          runId: RUNNING_EXPORT_RUN_ID,
        }),
      ],
      [RUNNING_CHECKOUT_RETRY]: [
        agent({
          id: 'mock-board-agent-retry-scout' as AgentId,
          sessionId: RUNNING_CHECKOUT_RETRY,
          ordinal: 0,
          name: 'Diff the export against the snapshot',
          kind: 'scout',
          status: 'completed',
        }),
        agent({
          id: 'mock-board-agent-retry-implementer' as AgentId,
          sessionId: RUNNING_CHECKOUT_RETRY,
          ordinal: 1,
          name: 'Reconcile the rows that disagree',
          kind: 'implementer',
          status: 'running',
          runId: RUNNING_PROVIDER_RUN_ID,
        }),
      ],
      [REVIEW_PAGINATION]: [
        agent({
          id: 'mock-board-agent-pagination-implementer' as AgentId,
          sessionId: REVIEW_PAGINATION,
          ordinal: 0,
          name: 'Dedupe on the event id in payments-api',
          kind: 'implementer',
          status: 'completed',
        }),
      ],
    },
    sessionTelemetry: {
      [BUILDING_SECRET]: [
        telemetry({
          id: 'mock-board-telemetry-signing-secret',
          sessionId: BUILDING_SECRET,
          costUsd: 0.46,
          recordedAt: isoToday(90 * MINUTE),
        }),
      ],
      [RUNNING_EXPORT]: [
        telemetry({
          id: 'mock-board-telemetry-payout-export',
          sessionId: RUNNING_EXPORT,
          costUsd: 0.88,
          recordedAt: isoToday(12 * MINUTE),
        }),
      ],
      [BUILDING_RATE_LIMIT]: [
        telemetry({
          id: 'mock-board-telemetry-rate-limit',
          sessionId: BUILDING_RATE_LIMIT,
          costUsd: 0.34,
          recordedAt: isoToday(2 * HOUR),
        }),
      ],
      [BUILDING_ONBOARDING]: [
        telemetry({
          id: 'mock-board-telemetry-onboarding',
          sessionId: BUILDING_ONBOARDING,
          costUsd: 1.2,
          recordedAt: isoToday(40 * MINUTE),
        }),
      ],
      [RUNNING_CHECKOUT_RETRY]: [
        telemetry({
          id: 'mock-board-telemetry-checkout-retry',
          sessionId: RUNNING_CHECKOUT_RETRY,
          costUsd: 2.15,
          recordedAt: isoToday(25 * MINUTE),
        }),
      ],
      [ATTENTION_BACKOFF]: [
        telemetry({
          id: 'mock-board-telemetry-notify-backoff',
          sessionId: ATTENTION_BACKOFF,
          costUsd: 0.02,
          recordedAt: isoToday(5 * HOUR),
        }),
      ],
      [ATTENTION_ERROR]: [
        telemetry({
          id: 'mock-board-telemetry-settlement-rounding',
          sessionId: ATTENTION_ERROR,
          costUsd: 0.58,
          recordedAt: isoToday(HOUR),
        }),
      ],
      [REVIEW_PAGINATION]: [
        telemetry({
          id: 'mock-board-telemetry-admin-pagination',
          sessionId: REVIEW_PAGINATION,
          costUsd: 3.47,
          recordedAt: isoToday(6 * HOUR),
        }),
      ],
      [REVIEW_RECONCILIATION]: [
        telemetry({
          id: 'mock-board-telemetry-reconciliation-export',
          sessionId: REVIEW_RECONCILIATION,
          costUsd: 4.82,
          recordedAt: isoAgo(2 * DAY),
        }),
      ],
      [DONE_LOCKFILE]: [
        telemetry({
          id: 'mock-board-telemetry-lockfile-bump',
          sessionId: DONE_LOCKFILE,
          costUsd: 0.05,
          recordedAt: isoAgo(3 * DAY),
        }),
      ],
      [DONE_CRON]: [
        telemetry({
          id: 'mock-board-telemetry-retire-cron',
          sessionId: DONE_CRON,
          costUsd: 1.1,
          recordedAt: isoAgo(4 * DAY),
        }),
      ],
    },
    sessionWorkflows: { [RUNNING_CHECKOUT_RETRY]: [] },
    phaseTemplates: { [WORKSPACE_ID]: [] },
    sessionExternalTasks: EXTERNAL_TASKS,
    activeLens: {},
    workspaceIntegrations: { [WORKSPACE_ID]: [] },
    sessionAttachments: {},
    slotHistory: {},
    slotHistoryCounts: {},
    loadArchivedSessions: async () => undefined,
    loadDocumentsOfSessions: async () => undefined,
    loadProjectGitStatus: async () => undefined,
  });
  seedEntryReads();
};

type BoardFrame = {
  readonly widthPx: number;
  readonly columnPx: number;
};

type BoardSceneProps = {
  readonly seed?: () => void;
  readonly frame?: BoardFrame;
};

export const BoardScene = ({ seed = seedBoardScene, frame }: BoardSceneProps) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    seed();
    setIsReady(true);
  }, [seed]);

  if (!isReady) {
    return null;
  }

  return <BoardSceneContent frame={frame} />;
};

type ContentProps = {
  readonly frame?: BoardFrame;
};

const BoardSceneContent = ({ frame }: ContentProps) => {
  const sessions = useSessions();
  const board = <StageBoard workspaceId={WORKSPACE_ID} sessions={sessions} />;
  if (frame === undefined) {
    return <main className="h-screen overflow-hidden bg-background text-foreground">{board}</main>;
  }
  return (
    <div
      className="flex h-screen overflow-hidden bg-background text-foreground"
      style={{ width: frame.widthPx }}
    >
      <aside
        aria-label="Sessions column"
        className="h-full shrink-0 border-r border-border-soft"
        style={{ width: frame.columnPx }}
      />
      <main className="h-full min-w-0 flex-1 overflow-hidden">{board}</main>
    </div>
  );
};
