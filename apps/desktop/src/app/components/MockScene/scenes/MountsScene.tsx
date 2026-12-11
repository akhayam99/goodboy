import { useEffect, useState } from 'react';
import { brandId } from '@goodboy/types';
import type {
  Agent,
  AgentId,
  ContextSlot,
  DiffComment,
  IsoDateTime,
  PlanConsumption,
  PlanConsumptionId,
  PlanId,
  PlanWithCount,
  ProviderRunId,
  SessionEvent,
  SessionEventId,
  MountId,
  MountPullRequestLink,
  MountPullRequestState,
  PrSeriesId,
  PrSeriesMemberId,
  PrSeriesView,
  Project,
  ProjectId,
  PullRequestState,
  PullRequestStateKind,
  Session,
  SessionId,
  SessionMountView,
  TelemetryRecord,
  TelemetryRecordId,
  WorkflowId,
  WorkflowRun,
  WorkflowRunId,
  Workspace,
  WorkspaceId,
  SessionExternalTask,
} from '@goodboy/types';
import { SessionOverviewPane } from '../../../../features/session/components/SessionOverviewPane';
import { useAppStore } from '../../../../store';
import { SessionContextCards } from '../../SessionContextCards';
import { brandedId } from '../../../../features/history/testing/brandedId';
import {
  applyMountViews,
  toProjectMounts,
} from '../../../../store/slices/project-mounts/mountViews';
import { ShellFrame, seedShellChrome } from './shellChrome';
import { sceneClock } from '../sceneClock';
import { overviewFullSeed } from './overviewFullSeed';
import { sceneParam } from './audit/sceneParams';

const clock = sceneClock({ anchor: '2026-09-07T13:15:00.000Z' });

const WORKSPACE_ID = 'mock-workspace-harborline' as WorkspaceId;
const SESSION_ID = 'mock-session-mount-rows' as SessionId;
const LEDGER_ID = 'mock-project-ledger-core' as ProjectId;
const RELAY_ID = 'mock-project-notify-relay' as ProjectId;
const API_ID = brandId<ProjectId>({ value: 'mock-project-payments-api' });
const SERIES_ID = 'mock-series-ledger-reconciliation' as PrSeriesId;
const NOW = clock.iso({ at: '2026-09-07T09:12:00.000Z' });

type MockMountIdParams = {
  readonly name: string;
};

const mockMountId = ({ name }: MockMountIdParams): MountId => `mock-mount-${name}` as MountId;

const ROUNDING_MOUNT = mockMountId({ name: 'ledger-rounding' });
const POSTINGS_MOUNT = mockMountId({ name: 'ledger-postings' });
const BACKFILL_MOUNT = mockMountId({ name: 'ledger-backfill' });
const RELAY_MOUNT = mockMountId({ name: 'relay-backoff' });
const BOUNDARIES_MOUNT = mockMountId({ name: 'ledger-boundaries' });
const LEDGERBOOK_MOUNT = mockMountId({ name: 'ledger-ledgerbook' });

const ROUNDING_BRANCH = 'fix/ledger-reconciliation-rounding-drift';
const POSTINGS_BRANCH = 'fix/ledger-reconciliation-idempotent-postings';
const BACKFILL_BRANCH = 'fix/ledger-reconciliation-statement-backfill';
const RELAY_BRANCH = 'fix/notify-relay-webhook-rate-limit-backoff';
const BOUNDARIES_BRANCH = 'fix/ledger-reconciliation-settlement-boundaries';
const LEDGERBOOK_BRANCH = 'fix/ledger-reconciliation-ledgerbook-writes';

const LEDGER_ROOT = '~/code/harborline/ledger-core';
const RELAY_ROOT = '~/code/harborline/notify-relay';
const API_ROOT = '~/code/harborline/payments-api';
const API_CREDIT_BRANCH = 'hl/fix-duplicate-credit';
const API_LOAD_BRANCH = 'hl/dedupe-load-test';
const API_CREDIT_MOUNT = mockMountId({ name: 'api-credit' });
const API_LOAD_MOUNT = mockMountId({ name: 'api-load' });
const HL_RECONCILE_MOUNT = mockMountId({ name: 'hl-reconcile' });
const HL_ROUNDING_MOUNT = mockMountId({ name: 'hl-rounding' });
const HL_RETRY_MOUNT = mockMountId({ name: 'hl-retry-state' });
const HL_HOLD_MOUNT = mockMountId({ name: 'hl-payout-hold' });
const HL_RECONCILE_BRANCH = 'hl/reconcile-settlement-export';
const HL_ROUNDING_BRANCH = 'hl/settlement-rounding';
const HL_RETRY_BRANCH = 'hl/surface-retry-state';
const HL_HOLD_BRANCH = 'hl/payout-hold-warning';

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
  slug: 'harborline',
  overrides: OVERRIDES,
  createdAt: NOW,
  updatedAt: NOW,
};

const PROJECTS: ReadonlyArray<Project> = [
  {
    id: LEDGER_ID,
    workspaceId: WORKSPACE_ID,
    name: 'ledger-core',
    rootPath: LEDGER_ROOT,
    kind: 'repo',
    overrides: OVERRIDES,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: RELAY_ID,
    workspaceId: WORKSPACE_ID,
    name: 'notify-relay',
    rootPath: RELAY_ROOT,
    kind: 'repo',
    overrides: OVERRIDES,
    createdAt: NOW,
    updatedAt: NOW,
  },
];

const API_PROJECT: Project = {
  id: API_ID,
  workspaceId: WORKSPACE_ID,
  name: 'payments-api',
  rootPath: API_ROOT,
  kind: 'repo',
  overrides: OVERRIDES,
  createdAt: NOW,
  updatedAt: NOW,
};

type MountSeed = {
  readonly id: MountId;
  readonly projectId: ProjectId;
  readonly mountName: string;
  readonly branch: string;
  readonly repoRoot: string;
  readonly worktreePath: string | null;
  readonly lastWorktreePath: string | null;
  readonly isAttached: boolean;
  readonly parallelIndex: number;
};

const MOUNT_SEEDS: ReadonlyArray<MountSeed> = [
  {
    id: ROUNDING_MOUNT,
    projectId: LEDGER_ID,
    mountName: 'ledger-core',
    branch: ROUNDING_BRANCH,
    repoRoot: LEDGER_ROOT,
    worktreePath: `${LEDGER_ROOT}-rounding`,
    lastWorktreePath: `${LEDGER_ROOT}-rounding`,
    isAttached: true,
    parallelIndex: 0,
  },
  {
    id: POSTINGS_MOUNT,
    projectId: LEDGER_ID,
    mountName: 'ledger-core',
    branch: POSTINGS_BRANCH,
    repoRoot: LEDGER_ROOT,
    worktreePath: `${LEDGER_ROOT}-postings`,
    lastWorktreePath: `${LEDGER_ROOT}-postings`,
    isAttached: true,
    parallelIndex: 1,
  },
  {
    id: BACKFILL_MOUNT,
    projectId: LEDGER_ID,
    mountName: 'ledger-core',
    branch: BACKFILL_BRANCH,
    repoRoot: LEDGER_ROOT,
    worktreePath: null,
    lastWorktreePath: `${LEDGER_ROOT}-backfill`,
    isAttached: false,
    parallelIndex: 2,
  },
  {
    id: RELAY_MOUNT,
    projectId: RELAY_ID,
    mountName: 'notify-relay',
    branch: RELAY_BRANCH,
    repoRoot: RELAY_ROOT,
    worktreePath: `${RELAY_ROOT}-backoff`,
    lastWorktreePath: `${RELAY_ROOT}-backoff`,
    isAttached: true,
    parallelIndex: 0,
  },
  {
    id: BOUNDARIES_MOUNT,
    projectId: LEDGER_ID,
    mountName: 'ledger-core',
    branch: BOUNDARIES_BRANCH,
    repoRoot: LEDGER_ROOT,
    worktreePath: null,
    lastWorktreePath: `${LEDGER_ROOT}-boundaries`,
    isAttached: false,
    parallelIndex: 3,
  },
  {
    id: LEDGERBOOK_MOUNT,
    projectId: LEDGER_ID,
    mountName: 'ledger-core',
    branch: LEDGERBOOK_BRANCH,
    repoRoot: LEDGER_ROOT,
    worktreePath: `${LEDGER_ROOT}-ledgerbook`,
    lastWorktreePath: `${LEDGER_ROOT}-ledgerbook`,
    isAttached: true,
    parallelIndex: 4,
  },
];

const EXTRA_SEEDS: ReadonlyArray<MountSeed> = [
  {
    id: 'mock-mount-ledger-audit' as MountId,
    projectId: LEDGER_ID,
    mountName: 'ledger-core',
    branch: 'fix/ledger-reconciliation-audit-trail',
    repoRoot: LEDGER_ROOT,
    worktreePath: `${LEDGER_ROOT}-audit`,
    lastWorktreePath: `${LEDGER_ROOT}-audit`,
    isAttached: true,
    parallelIndex: 3,
  },
  {
    id: 'mock-mount-relay-jitter' as MountId,
    projectId: RELAY_ID,
    mountName: 'notify-relay',
    branch: 'fix/notify-relay-backoff-jitter',
    repoRoot: RELAY_ROOT,
    worktreePath: `${RELAY_ROOT}-jitter`,
    lastWorktreePath: `${RELAY_ROOT}-jitter`,
    isAttached: true,
    parallelIndex: 1,
  },
  {
    id: API_CREDIT_MOUNT,
    projectId: API_ID,
    mountName: 'payments-api',
    branch: API_CREDIT_BRANCH,
    repoRoot: API_ROOT,
    worktreePath: `${API_ROOT}-credit`,
    lastWorktreePath: `${API_ROOT}-credit`,
    isAttached: true,
    parallelIndex: 0,
  },
  {
    id: API_LOAD_MOUNT,
    projectId: API_ID,
    mountName: 'payments-api',
    branch: API_LOAD_BRANCH,
    repoRoot: API_ROOT,
    worktreePath: `${API_ROOT}-load`,
    lastWorktreePath: `${API_ROOT}-load`,
    isAttached: true,
    parallelIndex: 1,
  },
];

const HL_SEEDS: ReadonlyArray<MountSeed> = [
  {
    id: API_CREDIT_MOUNT,
    projectId: API_ID,
    mountName: 'payments-api',
    branch: API_CREDIT_BRANCH,
    repoRoot: API_ROOT,
    worktreePath: `${API_ROOT}-credit`,
    lastWorktreePath: `${API_ROOT}-credit`,
    isAttached: true,
    parallelIndex: 0,
  },
  {
    id: API_LOAD_MOUNT,
    projectId: API_ID,
    mountName: 'payments-api',
    branch: API_LOAD_BRANCH,
    repoRoot: API_ROOT,
    worktreePath: `${API_ROOT}-load`,
    lastWorktreePath: `${API_ROOT}-load`,
    isAttached: true,
    parallelIndex: 1,
  },
  {
    id: HL_RETRY_MOUNT,
    projectId: RELAY_ID,
    mountName: 'notify-relay',
    branch: HL_RETRY_BRANCH,
    repoRoot: RELAY_ROOT,
    worktreePath: `${RELAY_ROOT}-retry-state`,
    lastWorktreePath: `${RELAY_ROOT}-retry-state`,
    isAttached: true,
    parallelIndex: 0,
  },
  {
    id: HL_HOLD_MOUNT,
    projectId: RELAY_ID,
    mountName: 'notify-relay',
    branch: HL_HOLD_BRANCH,
    repoRoot: RELAY_ROOT,
    worktreePath: null,
    lastWorktreePath: `${RELAY_ROOT}-payout-hold`,
    isAttached: false,
    parallelIndex: 1,
  },
  {
    id: HL_RECONCILE_MOUNT,
    projectId: LEDGER_ID,
    mountName: 'ledger-core',
    branch: HL_RECONCILE_BRANCH,
    repoRoot: LEDGER_ROOT,
    worktreePath: `${LEDGER_ROOT}-reconcile`,
    lastWorktreePath: `${LEDGER_ROOT}-reconcile`,
    isAttached: true,
    parallelIndex: 0,
  },
  {
    id: HL_ROUNDING_MOUNT,
    projectId: LEDGER_ID,
    mountName: 'ledger-core',
    branch: HL_ROUNDING_BRANCH,
    repoRoot: LEDGER_ROOT,
    worktreePath: `${LEDGER_ROOT}-rounding`,
    lastWorktreePath: `${LEDGER_ROOT}-rounding`,
    isAttached: true,
    parallelIndex: 1,
  },
];

type MountsVariant =
  | 'mounts'
  | 'many'
  | 'many-open'
  | 'closed-rows'
  | 'gone-branch'
  | 'gone-branch-restore'
  | 'refreshing'
  | 'full'
  | 'branch-tasks'
  | 'task-split'
  | 'branch-split'
  | 'unassigned-notes'
  | 'blank'
  | 'archived'
  | 'linked-title'
  | 'hl';

const UNASSIGNED_NOTES: ReadonlyArray<DiffComment> = [
  {
    id: 'mock-note-unassigned-cast',
    sessionId: SESSION_ID,
    filePath: 'src/ledger/postings.ts',
    body: 'Cast the ledger id before the lookup, the export sends it as a string.',
    status: 'open',
    createdAt: clock.iso({ at: '2026-09-02T10:20:00.000Z' }),
    anchor: { side: 'new', lineNumber: 42 },
    authorKind: 'user',
  },
  {
    id: 'mock-note-unassigned-page-size',
    sessionId: SESSION_ID,
    filePath: 'src/ledger/export.ts',
    body: 'PAGE_SIZE reads like a limit. Rename it before the next review.',
    status: 'open',
    createdAt: clock.iso({ at: '2026-09-03T15:05:00.000Z' }),
    anchor: { side: 'new', lineNumber: 9 },
    authorKind: 'user',
  },
  {
    id: 'mock-note-on-branch',
    sessionId: SESSION_ID,
    filePath: 'src/ledger/postings.ts',
    body: 'Idempotency key lives here, keep it out of the log line.',
    status: 'open',
    createdAt: clock.iso({ at: '2026-09-06T08:40:00.000Z' }),
    anchor: { side: 'new', lineNumber: 77 },
    authorKind: 'user',
    projectId: LEDGER_ID,
    branch: POSTINGS_BRANCH,
  },
];

type Props = {
  readonly variant?: MountsVariant;
  readonly onSeeded?: () => void;
};

const viewsOf = (seeds: ReadonlyArray<MountSeed>): ReadonlyArray<SessionMountView> =>
  seeds.map((seed) => ({
    id: seed.id,
    sessionId: SESSION_ID,
    projectId: seed.projectId,
    worktreePath: seed.worktreePath,
    lastWorktreePath: seed.lastWorktreePath,
    branch: seed.branch,
    baseBranch: 'main',
    parallelIndex: seed.parallelIndex,
    mountName: seed.mountName,
    repoSlug: `harborline/${seed.mountName}`,
    repoRoot: seed.repoRoot,
    isAttached: seed.isAttached,
    diskState: 'present',
    revision: 4,
    createdAt: NOW,
    updatedAt: NOW,
  }));

const STARTED_RUN: WorkflowRun = {
  id: brandedId<WorkflowRunId>({ value: 'mock-run-mount-rows' }),
  workflowId: brandedId<WorkflowId>({ value: 'mock-workflow-mount-rows' }),
  ordinal: 0,
  currentStep: 0,
  autoRun: false,
  triggerMode: 'immediate',
  executionMode: 'static',
};

const SESSION: Session = {
  id: SESSION_ID,
  workspaceId: WORKSPACE_ID,
  goal: 'Split the ledger reconciliation rewrite into reviewable parts and unblock the notify relay backoff',
  state: { kind: 'idle', lastActivityAt: NOW },
  contextSlots: [],
  providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: true },
  permissionMode: 'default',
  workflowRuns: [],
  autoRun: false,
  titleUserEdited: true,
  activeProjectId: LEDGER_ID,
  createdAt: NOW,
  updatedAt: NOW,
};

const later = (minutes: number): IsoDateTime =>
  new Date(Date.parse(NOW) + minutes * 60_000).toISOString() as IsoDateTime;

const CONTEXT_SLOTS: ReadonlyArray<ContextSlot> = [
  { key: 'goal', value: SESSION.goal, enabled: true },
  {
    key: 'decisions',
    value: [
      '- Split the rewrite into six pull requests, one behavior each, because a single 2,000 line diff never gets a real review',
      '- Land the rounding fix first, because every later part assumes postings already sum to the batch total',
      '- Keep the statement backfill behind a flag until two nightly runs match the ledger snapshot',
      '- Give notify-relay its own branch, because its backoff ships on a different schedule than the ledger work',
    ].join('\n'),
    enabled: true,
  },
  {
    key: 'last_output_summary',
    value: [
      '#### State',
      'Parts 1 and 2 are merged. Part 3, idempotent postings, is in review. Part 5, the statement backfill, has its worktree kept while part 4 lands.',
      '',
      '#### Next',
      'Answer the review on #418, then cut part 4 from main. The notify-relay backoff waits on one approval.',
    ].join('\n'),
    enabled: true,
  },
];

const PLAN_ID = 'mock-mounts-plan-split' as PlanId;

type WorkSeed = {
  readonly key: string;
  readonly name: string;
  readonly kind: string;
  readonly mountId: MountId;
  readonly fromMinutes: number;
  readonly toMinutes: number;
  readonly costUsd: number;
  readonly isPlanPart: boolean;
};

const WORK_SEEDS: ReadonlyArray<WorkSeed> = [
  {
    key: 'rounding',
    name: 'Fix the rounding drift',
    kind: 'implementer',
    mountId: ROUNDING_MOUNT,
    fromMinutes: -232,
    toMinutes: -188,
    costUsd: 1.92,
    isPlanPart: true,
  },
  {
    key: 'boundaries',
    name: 'Settle the period boundaries',
    kind: 'implementer',
    mountId: BOUNDARIES_MOUNT,
    fromMinutes: -184,
    toMinutes: -149,
    costUsd: 1.37,
    isPlanPart: true,
  },
  {
    key: 'postings',
    name: 'Make postings idempotent',
    kind: 'implementer',
    mountId: POSTINGS_MOUNT,
    fromMinutes: -142,
    toMinutes: -94,
    costUsd: 2.18,
    isPlanPart: true,
  },
  {
    key: 'ledgerbook',
    name: 'Write the ledgerbook in one transaction',
    kind: 'implementer',
    mountId: LEDGERBOOK_MOUNT,
    fromMinutes: -90,
    toMinutes: -51,
    costUsd: 1.64,
    isPlanPart: true,
  },
  {
    key: 'relay',
    name: 'Back off the relay on rate limits',
    kind: 'implementer',
    mountId: RELAY_MOUNT,
    fromMinutes: -121,
    toMinutes: -87,
    costUsd: 0.96,
    isPlanPart: false,
  },
  {
    key: 'credit',
    name: 'Key each credit on the event id',
    kind: 'implementer',
    mountId: API_CREDIT_MOUNT,
    fromMinutes: -78,
    toMinutes: -36,
    costUsd: 1.48,
    isPlanPart: false,
  },
  {
    key: 'hl-retry',
    name: 'Show each retry on the deliveries screen',
    kind: 'implementer',
    mountId: HL_RETRY_MOUNT,
    fromMinutes: -70,
    toMinutes: -41,
    costUsd: 1.12,
    isPlanPart: false,
  },
  {
    key: 'hl-reconcile',
    name: 'Reconcile the settlement export against the snapshot',
    kind: 'implementer',
    mountId: HL_RECONCILE_MOUNT,
    fromMinutes: -150,
    toMinutes: -96,
    costUsd: 2.41,
    isPlanPart: false,
  },
  {
    key: 'hl-rounding',
    name: 'Round once at the settlement total',
    kind: 'implementer',
    mountId: HL_ROUNDING_MOUNT,
    fromMinutes: -60,
    toMinutes: -30,
    costUsd: 0.88,
    isPlanPart: false,
  },
  {
    key: 'load',
    name: 'Replay ten thousand retries',
    kind: 'tester',
    mountId: API_LOAD_MOUNT,
    fromMinutes: -34,
    toMinutes: -12,
    costUsd: 0.74,
    isPlanPart: false,
  },
];

type WorkKeyParams = {
  readonly key: string;
};

const workAgentIdOf = ({ key }: WorkKeyParams): AgentId =>
  brandedId<AgentId>({ value: `mock-mounts-agent-${key}` });

const workRunIdOf = ({ key }: WorkKeyParams): ProviderRunId =>
  brandedId<ProviderRunId>({ value: `mock-mounts-provider-run-${key}` });

const WORK_AGENTS: ReadonlyArray<Agent> = WORK_SEEDS.map((seed, index) => ({
  id: workAgentIdOf({ key: seed.key }),
  sessionId: SESSION_ID,
  ordinal: index,
  name: seed.name,
  kind: seed.kind,
  status: 'completed',
  runId: workRunIdOf({ key: seed.key }),
  ...(seed.isPlanPart ? { workflowRunId: STARTED_RUN.id } : {}),
  startedAt: later(seed.fromMinutes),
  completedAt: later(seed.toMinutes),
  mountId: seed.mountId,
}));

const WORK_TELEMETRY: ReadonlyArray<TelemetryRecord> = WORK_SEEDS.map((seed) => ({
  id: brandedId<TelemetryRecordId>({ value: `mock-mounts-telemetry-${seed.key}` }),
  runId: workRunIdOf({ key: seed.key }),
  sessionId: SESSION_ID,
  kind: 'turn',
  provider: 'codex',
  model: 'gpt-5.6-sol',
  inputTokens: Math.round(seed.costUsd * 9_000),
  outputTokens: Math.round(seed.costUsd * 2_100),
  estimatedCostUsd: seed.costUsd,
  recordedAt: later(seed.toMinutes),
}));

const PLAN_CONSUMPTIONS: ReadonlyArray<PlanConsumption> = WORK_SEEDS.filter(
  (seed) => seed.isPlanPart,
).map((seed) => ({
  id: brandedId<PlanConsumptionId>({ value: `mock-mounts-consumption-${seed.key}` }),
  planId: PLAN_ID,
  agentId: workAgentIdOf({ key: seed.key }),
  agentName: seed.name,
  consumedAt: later(seed.fromMinutes),
}));

type MountWorkParams = {
  readonly mountIds: ReadonlySet<MountId>;
};

const workAgentsOn = ({ mountIds }: MountWorkParams): ReadonlyArray<Agent> =>
  WORK_AGENTS.filter((agent) => agent.mountId != null && mountIds.has(agent.mountId));

type WorkTelemetryParams = {
  readonly agents: ReadonlyArray<Agent>;
};

const workTelemetryOf = ({ agents }: WorkTelemetryParams): ReadonlyArray<TelemetryRecord> =>
  WORK_TELEMETRY.filter((record) => agents.some((agent) => agent.runId === record.runId));

const PLANS: ReadonlyArray<PlanWithCount> = [
  {
    id: PLAN_ID,
    sessionId: SESSION_ID,
    agentId: 'mock-mounts-agent-planner' as AgentId,
    title: 'Split the reconciliation rewrite into six parts',
    bodyMd: '# Split the reconciliation rewrite into six parts',
    status: 'active',
    createdAt: later(-240),
    updatedAt: later(-240),
    consumptionCount: PLAN_CONSUMPTIONS.length,
  },
];

type PrEventParams = {
  readonly kind: 'pr_created' | 'pr_merged';
  readonly number: number;
  readonly title: string;
  readonly repo: string;
  readonly minutes: number;
};

const prEvent = ({ kind, number, title, repo, minutes }: PrEventParams) => ({
  id: `mock-mounts-event-${kind}-${number}` as SessionEventId,
  sessionId: SESSION_ID,
  kind,
  payload: { number, title, url: `https://example.invalid/harborline/${repo}/pull/${number}` },
  createdAt: later(minutes),
});

const SESSION_EVENTS = [
  prEvent({
    kind: 'pr_created',
    number: 412,
    title: 'Correct the rounding drift on multi currency ledger postings',
    repo: 'ledger-core',
    minutes: 60,
  }),
  prEvent({
    kind: 'pr_merged',
    number: 412,
    title: 'Correct the rounding drift on multi currency ledger postings',
    repo: 'ledger-core',
    minutes: 180,
  }),
  prEvent({
    kind: 'pr_created',
    number: 418,
    title: 'Make ledger postings idempotent across retried settlement batches',
    repo: 'ledger-core',
    minutes: 210,
  }),
  prEvent({
    kind: 'pr_created',
    number: 96,
    title: 'Back off webhook delivery when the relay is rate limited',
    repo: 'notify-relay',
    minutes: 240,
  }),
] as unknown as ReadonlyArray<SessionEvent>;

const sibling = (id: string, goal: string): Session => ({
  ...SESSION,
  id: id as SessionId,
  goal,
});

const SIBLINGS: ReadonlyArray<Session> = [
  sibling('mock-mounts-sibling-statements', 'Stop corrected statements from posting twice'),
  sibling('mock-mounts-sibling-dunning', 'Retry failed card payments on a dunning schedule'),
  sibling('mock-mounts-sibling-audit', 'Add an audit trail to manual ledger adjustments'),
];

const MANY_SIBLINGS: ReadonlyArray<Session> = [
  {
    ...sibling('mock-mounts-many-credit', 'Stop retried webhooks posting a second credit'),
    activeProjectId: API_ID,
    state: {
      kind: 'running',
      runId: brandId<ProviderRunId>({ value: 'mock-mounts-many-run' }),
      startedAt: later(-14),
    },
  },
  {
    ...sibling('mock-mounts-many-retry-state', 'Show the retry state of a stuck delivery'),
    activeProjectId: RELAY_ID,
    state: { kind: 'idle', lastActivityAt: later(-95) },
  },
  {
    ...sibling('mock-mounts-many-payout', 'Warn merchants before a payout hold'),
    activeProjectId: RELAY_ID,
    state: { kind: 'idle', lastActivityAt: later(-210) },
  },
  {
    ...sibling('mock-mounts-many-lockfile', 'Bump the lockfile after the security patch'),
    activeProjectId: API_ID,
    state: { kind: 'idle', lastActivityAt: later(-1500) },
  },
];

type PrParams = {
  readonly number: number;
  readonly title: string;
  readonly headBranch: string;
  readonly state: PullRequestStateKind;
};

const pullRequest = ({ number, title, headBranch, state }: PrParams): PullRequestState => ({
  number,
  title,
  url: `https://example.invalid/harborline/pull/${number}`,
  state,
  mergeable: state === 'open' ? true : null,
  checks: 'success',
  baseBranch: 'main',
  headBranch,
  isDraft: false,
  reviewDecision: state === 'merged' ? 'approved' : 'review_required',
  body: '',
  updatedAt: NOW,
});

const EMPTY_GITHUB = {
  linkedIssues: [],
  fetchedAt: NOW,
  failedAt: null,
  loading: false,
  error: null,
  detail: null,
  detailFetchedAt: null,
  detailLoading: false,
  detailError: null,
};

type MountGithubParams = {
  readonly mountId: MountId;
  readonly projectId: ProjectId;
  readonly branch: string;
  readonly repository: string;
  readonly pr: PullRequestState;
};

const mountGithubEntry = ({ mountId, projectId, branch, repository, pr }: MountGithubParams) => ({
  ...EMPTY_GITHUB,
  pr,
  mountId,
  projectId,
  revision: 4,
  repository,
  host: 'github.com',
  branch,
  prs: [pr],
  links: [],
});

const ROUNDING_PR = pullRequest({
  number: 412,
  title: 'Correct the rounding drift on multi currency ledger postings',
  headBranch: ROUNDING_BRANCH,
  state: 'merged',
});
const POSTINGS_PR = pullRequest({
  number: 418,
  title: 'Make ledger postings idempotent across retried settlement batches',
  headBranch: POSTINGS_BRANCH,
  state: 'open',
});
const BOUNDARIES_PR = pullRequest({
  number: 415,
  title: 'Settle entries on the correct side of the period boundary',
  headBranch: BOUNDARIES_BRANCH,
  state: 'merged',
});
const LEDGERBOOK_PR = pullRequest({
  number: 421,
  title: 'Write reconciled entries to the ledgerbook in one transaction',
  headBranch: LEDGERBOOK_BRANCH,
  state: 'open',
});
const API_CREDIT_PR = pullRequest({
  number: 318,
  title: 'Stop retried webhooks posting a second credit',
  headBranch: API_CREDIT_BRANCH,
  state: 'open',
});
const HL_RETRY_PR = pullRequest({
  number: 57,
  title: 'Show the retry state of a stuck delivery',
  headBranch: HL_RETRY_BRANCH,
  state: 'open',
});
const HL_RECONCILE_PR = {
  ...pullRequest({
    number: 90,
    title: 'Reconcile the settlement export against the ledger snapshot',
    headBranch: HL_RECONCILE_BRANCH,
    state: 'open',
  }),
  isDraft: true,
};
const RELAY_PR = pullRequest({
  number: 96,
  title: 'Back off webhook delivery when the relay is rate limited',
  headBranch: RELAY_BRANCH,
  state: 'open',
});

type LinkParams = {
  readonly id: string;
  readonly mountId: MountId | null;
  readonly headBranch: string;
  readonly prNumber: number;
  readonly state: MountPullRequestState;
};

const seriesLink = ({
  id,
  mountId,
  headBranch,
  prNumber,
  state,
}: LinkParams): MountPullRequestLink => ({
  id,
  mountId: (mountId ?? ('mock-mount-detached' as MountId)) as MountId,
  provider: 'github',
  host: 'github.com',
  repoSlug: 'harborline/ledger-core',
  prNumber,
  headBranch,
  baseBranch: 'main',
  url: `https://example.invalid/harborline/pull/${prNumber}`,
  state,
  snapshot: null,
  lastObservedAt: NOW,
  createdAt: NOW,
  updatedAt: NOW,
});

type MemberParams = {
  readonly ordinal: number;
  readonly mountId: MountId | null;
  readonly branch: string;
  readonly request: MountPullRequestLink | null;
};

const seriesMember = ({ ordinal, mountId, branch, request }: MemberParams) => ({
  id: `mock-series-member-${ordinal}` as PrSeriesMemberId,
  seriesId: SERIES_ID,
  mountId,
  branch,
  ordinal,
  label: `${ordinal}/6`,
  status: request === null ? ('planned' as const) : ('active' as const),
  createdAt: NOW,
  updatedAt: NOW,
  request,
});

const SERIES: PrSeriesView = {
  id: SERIES_ID,
  sessionId: SESSION_ID,
  projectId: LEDGER_ID,
  name: 'Ledger reconciliation rewrite',
  workItemIdentifier: 'HBL-391',
  workItemUrl: 'https://example.invalid/linear/HBL-391',
  plannedCount: 6,
  parentRequest: null,
  createdAt: NOW,
  updatedAt: NOW,
  members: [
    seriesMember({
      ordinal: 1,
      mountId: ROUNDING_MOUNT,
      branch: ROUNDING_BRANCH,
      request: seriesLink({
        id: 'mock-link-1',
        mountId: ROUNDING_MOUNT,
        headBranch: ROUNDING_BRANCH,
        prNumber: 412,
        state: 'merged',
      }),
    }),
    seriesMember({
      ordinal: 2,
      mountId: BOUNDARIES_MOUNT,
      branch: BOUNDARIES_BRANCH,
      request: seriesLink({
        id: 'mock-link-2',
        mountId: BOUNDARIES_MOUNT,
        headBranch: BOUNDARIES_BRANCH,
        prNumber: 415,
        state: 'merged',
      }),
    }),
    seriesMember({
      ordinal: 3,
      mountId: POSTINGS_MOUNT,
      branch: POSTINGS_BRANCH,
      request: seriesLink({
        id: 'mock-link-3',
        mountId: POSTINGS_MOUNT,
        headBranch: POSTINGS_BRANCH,
        prNumber: 418,
        state: 'open',
      }),
    }),
    seriesMember({
      ordinal: 4,
      mountId: LEDGERBOOK_MOUNT,
      branch: LEDGERBOOK_BRANCH,
      request: seriesLink({
        id: 'mock-link-4',
        mountId: LEDGERBOOK_MOUNT,
        headBranch: LEDGERBOOK_BRANCH,
        prNumber: 421,
        state: 'open',
      }),
    }),
    seriesMember({
      ordinal: 5,
      mountId: BACKFILL_MOUNT,
      branch: BACKFILL_BRANCH,
      request: null,
    }),
    seriesMember({
      ordinal: 6,
      mountId: null,
      branch: 'fix/ledger-reconciliation-drop-legacy-path',
      request: null,
    }),
  ],
};

const BRANCH_TASKS: ReadonlyArray<SessionExternalTask> = [
  {
    sessionId: SESSION_ID,
    provider: 'linear',
    externalId: 'mock-mounts-hbl-412',
    identifier: 'HBL-412',
    url: 'https://example.invalid/linear/HBL-412',
    title: 'Post each ledger entry once',
    scope: 'branch',
    branch: POSTINGS_BRANCH,
    createdAt: NOW,
  },
  {
    sessionId: SESSION_ID,
    provider: 'linear',
    externalId: 'mock-mounts-hbl-418',
    identifier: 'HBL-418',
    url: 'https://example.invalid/linear/HBL-418',
    title: 'Replay postings after a timeout',
    scope: 'branch',
    branch: POSTINGS_BRANCH,
    relation: 'part-of',
    createdAt: NOW,
  },
  {
    sessionId: SESSION_ID,
    provider: 'jira',
    externalId: 'mock-mounts-ops-81',
    identifier: 'LEDG-81',
    url: 'https://example.invalid/jira/LEDG-81',
    title: 'Back off on webhook rate limits',
    scope: 'branch',
    branch: RELAY_BRANCH,
    createdAt: NOW,
  },
];

const TASK_SPLIT_TASKS: ReadonlyArray<SessionExternalTask> = [
  {
    sessionId: SESSION_ID,
    provider: 'linear',
    externalId: 'mock-mounts-split-hbl-412',
    identifier: 'HBL-412',
    url: 'https://example.invalid/linear/HBL-412',
    title: 'Post each ledger entry once',
    createdAt: NOW,
  },
  {
    sessionId: SESSION_ID,
    provider: 'linear',
    externalId: 'mock-mounts-split-hbl-418',
    identifier: 'HBL-418',
    url: 'https://example.invalid/linear/HBL-418',
    title: 'Replay postings after a timeout',
    createdAt: NOW,
  },
  {
    sessionId: SESSION_ID,
    provider: 'linear',
    externalId: 'mock-mounts-split-hbl-421',
    identifier: 'HBL-421',
    url: 'https://example.invalid/linear/HBL-421',
    title: 'Backfill settlement boundaries',
    createdAt: NOW,
  },
];

type SessionParams = {
  readonly variant: MountsVariant;
};

const sessionOf = ({ variant }: SessionParams): Session => {
  if (variant === 'blank') {
    return { ...SESSION, goal: '', titleUserEdited: false };
  }
  if (variant === 'archived') {
    return { ...SESSION, archivedAt: later(-30) };
  }
  if (variant === 'linked-title') {
    return { ...SESSION, goal: `[HBL-391] ${SESSION.goal}` };
  }
  if (variant === 'gone-branch' || variant === 'gone-branch-restore') {
    return { ...SESSION, workflowRuns: [STARTED_RUN] };
  }
  if (variant === 'hl') {
    return {
      ...SESSION,
      goal: 'Stop retried webhooks posting a second credit and show support each retry',
      activeProjectId: API_ID,
    };
  }
  return SESSION;
};

const defaultVariantOf = (): MountsVariant => {
  if (sceneParam({ key: 'variant' }) === 'hl') {
    return 'hl';
  }
  return sceneParam({ key: 'scene' }) === 'rail-ticket-ids' ||
    sceneParam({ key: 'variant' }) === 'task-split'
    ? 'task-split'
    : 'mounts';
};

const DEFAULT_VARIANT: MountsVariant = defaultVariantOf();

export const MountsScene = ({ variant = DEFAULT_VARIANT, onSeeded }: Props) => {
  const [isReady, setIsReady] = useState(false);
  const isMany = variant === 'many' || variant === 'many-open';
  const isHl = variant === 'hl';
  const hasApi = isMany || isHl;
  const seeds = isHl
    ? HL_SEEDS
    : isMany
      ? [...MOUNT_SEEDS, ...EXTRA_SEEDS]
      : variant === 'closed-rows' || variant === 'gone-branch' || variant === 'gone-branch-restore'
        ? [MOUNT_SEEDS[1], MOUNT_SEEDS[2], MOUNT_SEEDS[3]]
            .filter((seed) => seed !== undefined)
            .map((seed) =>
              seed.id === RELAY_MOUNT ? { ...seed, worktreePath: null, isAttached: false } : seed,
            )
        : variant === 'task-split'
          ? [MOUNT_SEEDS[2]].filter((seed) => seed !== undefined)
          : variant === 'branch-split'
            ? [MOUNT_SEEDS[0], MOUNT_SEEDS[1]].filter((seed) => seed !== undefined)
            : variant === 'blank'
              ? []
              : MOUNT_SEEDS;
  const views = viewsOf(seeds);
  const projectMounts = toProjectMounts(views);
  const session = sessionOf({ variant });
  const workAgents =
    variant === 'blank' ? [] : workAgentsOn({ mountIds: new Set(seeds.map((seed) => seed.id)) });

  useEffect(() => {
    useAppStore.setState({
      workspaces: [WORKSPACE],
      currentWorkspaceId: WORKSPACE_ID,
      projects: hasApi ? [...PROJECTS, API_PROJECT] : PROJECTS,
      sessions: [session],
      currentSessionId: SESSION_ID,
      sessionMounts: { [SESSION_ID]: views },
      sessionProjectMounts: { [SESSION_ID]: projectMounts },
      sessionSyncing: variant === 'refreshing' ? { [SESSION_ID]: true } : {},
      ...(variant === 'full' &&
        overviewFullSeed({ workspaceId: WORKSPACE_ID, sessionId: SESSION_ID, now: NOW })),
      ...(variant === 'unassigned-notes' && {
        diffComments: { [SESSION_ID]: UNASSIGNED_NOTES },
        loadDiffComments: async () => undefined,
        assignDiffComment: async () => undefined,
        discardDiffComments: async () => undefined,
      }),
      sessionActiveMount: {
        [SESSION_ID]:
          variant === 'task-split' ? BACKFILL_MOUNT : isHl ? API_CREDIT_MOUNT : POSTINGS_MOUNT,
      },
      sessionActiveProject: { [SESSION_ID]: isHl ? API_ID : LEDGER_ID },
      mountBranchObservations: { [SESSION_ID]: [] },
      mountBranchGone:
        variant === 'gone-branch' || variant === 'gone-branch-restore'
          ? {
              [RELAY_MOUNT]: {
                restorableBranchId: variant === 'gone-branch-restore' ? 'mock-deleted-relay' : null,
              },
            }
          : {},
      checkMountBranchGone: async () =>
        variant === 'gone-branch' || variant === 'gone-branch-restore',
      mountCleanupProposals: { [SESSION_ID]: [] },
      prSeries: { [SESSION_ID]: variant === 'blank' || isHl ? [] : [SERIES] },
      mountGithub: {
        [ROUNDING_MOUNT]: mountGithubEntry({
          mountId: ROUNDING_MOUNT,
          projectId: LEDGER_ID,
          branch: ROUNDING_BRANCH,
          repository: 'harborline/ledger-core',
          pr: ROUNDING_PR,
        }),
        [POSTINGS_MOUNT]: mountGithubEntry({
          mountId: POSTINGS_MOUNT,
          projectId: LEDGER_ID,
          branch: POSTINGS_BRANCH,
          repository: 'harborline/ledger-core',
          pr: POSTINGS_PR,
        }),
        [BOUNDARIES_MOUNT]: mountGithubEntry({
          mountId: BOUNDARIES_MOUNT,
          projectId: LEDGER_ID,
          branch: BOUNDARIES_BRANCH,
          repository: 'harborline/ledger-core',
          pr: BOUNDARIES_PR,
        }),
        [LEDGERBOOK_MOUNT]: mountGithubEntry({
          mountId: LEDGERBOOK_MOUNT,
          projectId: LEDGER_ID,
          branch: LEDGERBOOK_BRANCH,
          repository: 'harborline/ledger-core',
          pr: LEDGERBOOK_PR,
        }),
        [RELAY_MOUNT]: mountGithubEntry({
          mountId: RELAY_MOUNT,
          projectId: RELAY_ID,
          branch: RELAY_BRANCH,
          repository: 'harborline/notify-relay',
          pr: RELAY_PR,
        }),
        ...(hasApi && {
          [API_CREDIT_MOUNT]: mountGithubEntry({
            mountId: API_CREDIT_MOUNT,
            projectId: API_ID,
            branch: API_CREDIT_BRANCH,
            repository: 'harborline/payments-api',
            pr: API_CREDIT_PR,
          }),
        }),
        ...(isHl && {
          [HL_RETRY_MOUNT]: mountGithubEntry({
            mountId: HL_RETRY_MOUNT,
            projectId: RELAY_ID,
            branch: HL_RETRY_BRANCH,
            repository: 'harborline/notify-relay',
            pr: HL_RETRY_PR,
          }),
          [HL_RECONCILE_MOUNT]: mountGithubEntry({
            mountId: HL_RECONCILE_MOUNT,
            projectId: LEDGER_ID,
            branch: HL_RECONCILE_BRANCH,
            repository: 'harborline/ledger-core',
            pr: HL_RECONCILE_PR,
          }),
        }),
      },
      mountRequests: {},
      sessionSlots: {
        [SESSION_ID]:
          variant === 'blank' ? CONTEXT_SLOTS.filter((slot) => slot.key !== 'goal') : CONTEXT_SLOTS,
      },
      sessionSlotsLoad: { [SESSION_ID]: 'loaded' },
      sessionLoading: {
        [SESSION_ID]: {
          agents: false,
          transcript: false,
          telemetry: false,
          slots: false,
          plans: false,
          summary: false,
        },
      },
      summarizerStatus: {
        [SESSION_ID]: {
          status: 'idle',
          lastUpdate: NOW,
          error: null,
          lastAttempt: null,
        },
      },
      sessionPhaseRuns: { [SESSION_ID]: workAgents },
      sessionPlans: { [SESSION_ID]: variant === 'blank' || isHl ? [] : PLANS },
      planConsumptions: { [PLAN_ID]: variant === 'blank' || isHl ? [] : PLAN_CONSUMPTIONS },
      sessionWorkflows: { [SESSION_ID]: [] },
      phaseTemplates: { [WORKSPACE_ID]: [] },
      sessionTelemetry: { [SESSION_ID]: workTelemetryOf({ agents: workAgents }) },
      sessionEvents: { [SESSION_ID]: variant === 'blank' || isHl ? [] : SESSION_EVENTS },
      loadSessionEvents: async () => undefined,
      sessionExternalTasks: {
        [SESSION_ID]:
          variant === 'blank'
            ? []
            : variant === 'task-split'
              ? TASK_SPLIT_TASKS
              : [
                  {
                    sessionId: SESSION_ID,
                    provider: 'linear',
                    externalId: 'mock-mounts-hrb-2481',
                    identifier: 'HBL-391',
                    url: 'https://example.invalid/linear/HBL-391',
                    title: 'Ledger reconciliation rewrite',
                    createdAt: NOW,
                  },
                  {
                    sessionId: SESSION_ID,
                    provider: 'jira',
                    externalId: 'mock-mounts-ops-77',
                    identifier: 'LEDG-77',
                    url: 'https://example.invalid/jira/LEDG-77',
                    title: 'Notify relay floods the webhook provider',
                    createdAt: NOW,
                  },
                  ...(variant === 'branch-tasks' ? BRANCH_TASKS : []),
                ],
      },
      sessionGithub: { [SESSION_ID]: { ...EMPTY_GITHUB, pr: isHl ? API_CREDIT_PR : POSTINGS_PR } },
      sessionProjectPrs: {
        [SESSION_ID]: {
          [LEDGER_ID]: isHl ? [HL_RECONCILE_PR] : [ROUNDING_PR, POSTINGS_PR],
          [RELAY_ID]: isHl ? [HL_RETRY_PR] : [RELAY_PR],
          ...(hasApi && { [API_ID]: [API_CREDIT_PR] }),
        },
      },
      activeLens: { [SESSION_ID]: null },
      workspaceIntegrations: { [WORKSPACE_ID]: [] },
      sessionAttachments: { [SESSION_ID]: [] },
      slotHistory: { [SESSION_ID]: {} },
      slotHistoryCounts: { [SESSION_ID]: {} },
      terminalTabs: { [SESSION_ID]: [] },
      scriptRuns: { [SESSION_ID]: {} },
      projectScripts: { [WORKSPACE_ID]: [] },
      loadSessionMounts: async () => views,
      loadPrSeries: async () => [SERIES],
      loadMountCleanupProposals: async () => [],
    });
    applyMountViews({ set: useAppStore.setState, sessionId: SESSION_ID, views });
    seedShellChrome({
      session,
      siblings: hasApi ? [...SIBLINGS, ...MANY_SIBLINGS] : SIBLINGS,
      branches: { [SESSION_ID]: isHl ? API_CREDIT_BRANCH : POSTINGS_BRANCH },
      telemetryAt: NOW,
      lens: null,
    });
    onSeeded?.();
    setIsReady(true);
  }, []);

  if (!isReady) {
    return null;
  }

  return (
    <ShellFrame
      session={session}
      main={
        variant === 'branch-split' ? (
          <SessionContextCards session={session} />
        ) : variant === 'many-open' ? (
          <div className="flex h-full min-h-0 flex-col">
            <SessionContextCards session={session} />
            <div className="min-h-0 flex-1">
              <SessionOverviewPane session={session} />
            </div>
          </div>
        ) : (
          <SessionOverviewPane session={session} />
        )
      }
    />
  );
};
