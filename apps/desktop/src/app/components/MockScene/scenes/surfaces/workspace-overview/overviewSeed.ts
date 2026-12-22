import {
  brandId,
  type BudgetRule,
  type IntegrationBinding,
  type IntegrationBindingId,
  type IntegrationCredentialId,
  type IsoDateTime,
  type MountId,
  type Project,
  type ProjectId,
  type ProviderBudgetStatus,
  type ProviderRunId,
  type Session,
  type SessionId,
  type TelemetryRecord,
  type TelemetryRecordId,
  type Workflow,
  type WorkflowId,
  type WorkflowRun,
  type WorkflowRunId,
  type Workspace,
  type WorkspaceId,
} from '@goodboy/types';
import { SETTING_PROFILE_NAME } from '../../../../../../features/settings/settings';
import { useAppStore, type ProviderSpendEntry } from '../../../../../../store';
import type { ProviderBudgetStatuses } from '../../../../../../store/slices/budget';
import type { SessionGithubState } from '../../../../../../store/types';
import { seedSettingsBase, SETTINGS_PROJECTS, SETTINGS_WORKSPACE } from '../../audit/settingsSeed';
import { mockSceneIpc } from '../../mockSceneIpc';
import { payloadString } from '../../audit/ipcPayload';

export type OverviewSeedMode = 'busy' | 'empty';

const WORKSPACE_ID: WorkspaceId = SETTINGS_WORKSPACE.id;

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

type AgoParams = {
  readonly hours: number;
};

const isoAgo = ({ hours }: AgoParams): IsoDateTime =>
  brandId<IsoDateTime>({ value: new Date(Date.now() - hours * HOUR_MS).toISOString() });

type ProjectKey = 'ledger' | 'payments' | 'relay';

const PROJECT_IDS: Readonly<Record<ProjectKey, ProjectId>> = {
  ledger: brandId<ProjectId>({ value: 'mock-settings-ledger' }),
  payments: brandId<ProjectId>({ value: 'mock-settings-payments' }),
  relay: brandId<ProjectId>({ value: 'mock-settings-relay' }),
};

const PROJECT_NAMES: Readonly<Record<ProjectKey, string>> = {
  ledger: 'ledger-core',
  payments: 'payments-api',
  relay: 'notify-relay',
};

type PrKind = 'review' | 'checks' | 'draft' | null;

type SessionSpec = {
  readonly key: string;
  readonly goal: string;
  readonly project: ProjectKey;
  readonly pr: PrKind;
  readonly runs: number;
};

const SESSION_SPECS: ReadonlyArray<SessionSpec> = [
  {
    key: 'payout-export',
    goal: 'Speed up the payout export',
    project: 'payments',
    pr: 'review',
    runs: 2,
  },
  {
    key: 'nightly-reconciliation',
    goal: 'Nightly reconciliation before the ledger close',
    project: 'ledger',
    pr: 'review',
    runs: 2,
  },
  {
    key: 'rounding-drift',
    goal: 'Fix the rounding drift in the settlement export',
    project: 'ledger',
    pr: 'checks',
    runs: 2,
  },
  {
    key: 'payout-hold',
    goal: 'Warn merchants before a payout hold',
    project: 'relay',
    pr: 'draft',
    runs: 1,
  },
  {
    key: 'delay-notice',
    goal: 'Draft the payout delay notice',
    project: 'payments',
    pr: null,
    runs: 2,
  },
  {
    key: 'tenant-limits',
    goal: 'Per-tenant limits on the public API',
    project: 'payments',
    pr: null,
    runs: 1,
  },
  {
    key: 'webhook-retries',
    goal: 'Stop retried webhooks posting a second credit',
    project: 'relay',
    pr: null,
    runs: 1,
  },
  {
    key: 'settlement-export',
    goal: 'Reconcile the settlement export against the ledger snapshot',
    project: 'ledger',
    pr: null,
    runs: 1,
  },
];

const FIX_A_BUG = brandId<WorkflowId>({ value: 'mock-ws-overview-workflow-fix' });
const SHIP_A_FEATURE = brandId<WorkflowId>({ value: 'mock-ws-overview-workflow-ship' });

type WorkflowSpec = {
  readonly id: WorkflowId;
  readonly name: string;
};

const WORKFLOW_SPECS: ReadonlyArray<WorkflowSpec> = [
  { id: FIX_A_BUG, name: 'Fix a bug' },
  { id: SHIP_A_FEATURE, name: 'Ship a feature' },
  {
    id: brandId<WorkflowId>({ value: 'mock-ws-overview-workflow-review' }),
    name: 'Review a pull request',
  },
  {
    id: brandId<WorkflowId>({ value: 'mock-ws-overview-workflow-release' }),
    name: 'Cut a release',
  },
];

const workflowOf = ({ id, name }: WorkflowSpec): Workflow => ({
  id,
  workspaceId: WORKSPACE_ID,
  name,
  description: '',
  steps: [],
  createdAt: isoAgo({ hours: 24 * 40 }),
  updatedAt: isoAgo({ hours: 24 * 40 }),
});

type RunsParams = {
  readonly sessionKey: string;
  readonly count: number;
};

const runsOf = ({ sessionKey, count }: RunsParams): ReadonlyArray<WorkflowRun> =>
  Array.from({ length: count }, (_, index) => ({
    id: brandId<WorkflowRunId>({ value: `mock-ws-overview-run-${sessionKey}-${index}` }),
    workflowId: index === 0 ? FIX_A_BUG : SHIP_A_FEATURE,
    ordinal: index,
    currentStep: 0,
    autoRun: false,
    triggerMode: 'immediate',
    executionMode: 'static',
    createdAt: isoAgo({ hours: 6 + index * 30 }),
  }));

type KeyParams = {
  readonly key: string;
};

const sessionIdOf = ({ key }: KeyParams): SessionId =>
  brandId<SessionId>({ value: `mock-ws-overview-session-${key}` });

type SpecParams = {
  readonly spec: SessionSpec;
};

const sessionOf = ({ spec }: SpecParams): Session => ({
  id: sessionIdOf({ key: spec.key }),
  workspaceId: WORKSPACE_ID,
  goal: spec.goal,
  state: { kind: 'idle', lastActivityAt: isoAgo({ hours: 1 }) },
  contextSlots: [],
  providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: true },
  permissionMode: 'default',
  workflowRuns: runsOf({ sessionKey: spec.key, count: spec.runs }),
  autoRun: false,
  titleUserEdited: true,
  createdAt: isoAgo({ hours: 24 * 5 }),
  updatedAt: isoAgo({ hours: 1 }),
});

const mountIdOf = ({ key }: KeyParams): MountId =>
  brandId<MountId>({ value: `mock-ws-overview-mount-${key}` });

const mountsOf = ({ spec }: SpecParams) => [
  {
    mountId: mountIdOf({ key: spec.key }),
    sessionId: sessionIdOf({ key: spec.key }),
    projectId: PROJECT_IDS[spec.project],
    mountName: PROJECT_NAMES[spec.project],
    worktreePath: `/mock/harborline/${PROJECT_NAMES[spec.project]}/.goodboy/${spec.key}`,
    lastWorktreePath: null,
    repoRoot: `/mock/harborline/${PROJECT_NAMES[spec.project]}`,
    branch: `hb/${spec.key}`,
    baseBranch: 'main',
    parallelIndex: 0,
    isAttached: true,
    diskState: 'present' as const,
    revision: 1,
  },
];

const PR_FACTS = {
  review: { isDraft: false, checks: 'success' as const },
  checks: { isDraft: false, checks: 'pending' as const },
  draft: { isDraft: true, checks: null },
} as const satisfies Record<Exclude<PrKind, null>, unknown>;

type GithubParams = {
  readonly spec: SessionSpec;
  readonly number: number;
};

const githubOf = ({ spec, number }: GithubParams): SessionGithubState => {
  const facts = spec.pr === null ? null : PR_FACTS[spec.pr];
  return {
    pr:
      facts === null
        ? null
        : {
            number,
            title: spec.goal,
            url: `https://example.com/harborline/pull/${number}`,
            state: 'open',
            mergeable: true,
            checks: facts.checks,
            baseBranch: 'main',
            headBranch: `hb/${spec.key}`,
            isDraft: facts.isDraft,
            reviewDecision: null,
            body: '',
            updatedAt: isoAgo({ hours: number % 7 }),
          },
    linkedIssues: [],
    fetchedAt: isoAgo({ hours: 1 }),
    failedAt: null,
    loading: false,
    error: null,
    detail: null,
    detailFetchedAt: null,
    detailLoading: false,
    detailError: null,
  };
};

const mountGithubEntryOf = ({ spec, number }: GithubParams) => {
  const github = githubOf({ spec, number });
  return {
    ...github,
    mountId: mountIdOf({ key: spec.key }),
    projectId: PROJECT_IDS[spec.project],
    revision: 1,
    repository: `harborline/${PROJECT_NAMES[spec.project]}`,
    host: 'github.com',
    branch: `hb/${spec.key}`,
    prs: github.pr === null ? [] : [github.pr],
    links: [],
  };
};

type TurnSpec = {
  readonly provider: 'anthropic' | 'codex';
  readonly model: string;
  readonly costs: ReadonlyArray<number>;
};

const TURN_SPECS: ReadonlyArray<TurnSpec> = [
  { provider: 'anthropic', model: 'claude-opus-4-7', costs: [50, 50, 40, 11.72] },
  { provider: 'codex', model: 'gpt-6-astra', costs: [20, 18.4] },
];

const telemetryOf = (): Record<string, ReadonlyArray<TelemetryRecord>> => {
  const bySession: Record<string, TelemetryRecord[]> = {};
  let seq = 0;
  for (const spec of TURN_SPECS) {
    for (const cost of spec.costs) {
      seq += 1;
      const sessionId = sessionIdOf({ key: SESSION_SPECS[seq % SESSION_SPECS.length]?.key ?? '' });
      const record: TelemetryRecord = {
        id: brandId<TelemetryRecordId>({ value: `mock-ws-overview-telemetry-${seq}` }),
        runId: brandId<ProviderRunId>({ value: `mock-ws-overview-provider-run-${seq}` }),
        sessionId,
        kind: 'turn',
        provider: spec.provider,
        model: spec.model,
        inputTokens: 40_000,
        outputTokens: 3_000,
        estimatedCostUsd: cost,
        recordedAt: isoAgo({ hours: 24 + seq * 12 }),
      };
      bySession[sessionId] = [...(bySession[sessionId] ?? []), record];
    }
  }
  return bySession;
};

const CAPS: Readonly<Record<'anthropic' | 'codex', { spent: number; cap: number }>> = {
  anthropic: { spent: 151.72, cap: 170 },
  codex: { spent: 38.4, cap: 60 },
};

const monthBounds = () => {
  const now = new Date();
  return {
    start: Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
    end: Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1) - 1,
  };
};

type CapParams = {
  readonly provider: keyof typeof CAPS;
};

const statusOf = ({ provider }: CapParams): ProviderBudgetStatus => {
  const { spent, cap } = CAPS[provider];
  const bounds = monthBounds();
  const pct = (spent / cap) * 100;
  return {
    remainingUsd: cap - spent,
    pct,
    exceeded: spent >= cap,
    overThreshold: spent < cap && pct >= 80,
    spentUsd: spent,
    capUsd: cap,
    thresholdPct: 80,
    windowStartMs: bounds.start,
    windowEndMs: bounds.end,
  };
};

const ruleOf = ({ provider }: CapParams): BudgetRule => ({
  id: `mock-ws-overview-rule-${provider}`,
  provider,
  period: 'monthly',
  capUsd: CAPS[provider].cap,
  alertThresholdPct: 80,
  extraTokensBudget: null,
  createdAt: isoAgo({ hours: 24 * 30 }),
});

const LINEAR_BINDING: IntegrationBinding = {
  id: brandId<IntegrationBindingId>({ value: 'mock-ws-overview-binding-linear' }),
  workspaceId: WORKSPACE_ID,
  projectId: null,
  credentialId: brandId<IntegrationCredentialId>({ value: 'mock-ws-overview-credential-linear' }),
  createdAt: isoAgo({ hours: 24 * 20 }),
  updatedAt: isoAgo({ hours: 24 * 20 }),
  provider: 'linear',
  config: { workspaceUrlKey: 'harborline', viewerUserId: 'mock-viewer', viewerName: 'Robin Hale' },
};

const BARE_WORKSPACE: Workspace = {
  id: SETTINGS_WORKSPACE.id,
  name: SETTINGS_WORKSPACE.name,
  slug: SETTINGS_WORKSPACE.slug,
  overrides: SETTINGS_WORKSPACE.overrides,
  createdAt: SETTINGS_WORKSPACE.createdAt,
  updatedAt: SETTINGS_WORKSPACE.updatedAt,
};

const LONG_DESCRIPTION =
  'Merchant notices and payout delay emails, with the full templates, the send windows and the retry rules for every region';

const UNSTARRED_PROJECT = SETTINGS_PROJECTS.find((project) => project.starredAt === undefined);

const EXTRA_PROJECTS: ReadonlyArray<Project> =
  UNSTARRED_PROJECT === undefined
    ? []
    : [
        {
          ...UNSTARRED_PROJECT,
          id: brandId<ProjectId>({ value: 'mock-ws-overview-notices' }),
          name: 'acme-merchant-notices',
          rootPath: '/mock/harborline/acme-merchant-notices',
          description: LONG_DESCRIPTION,
        },
        {
          ...UNSTARRED_PROJECT,
          id: brandId<ProjectId>({ value: 'mock-ws-overview-reconciliation' }),
          name: 'cascadia-settlement-reconciliation-service',
          rootPath: '/mock/harborline/cascadia-settlement-reconciliation-service',
          description: null,
        },
        {
          ...UNSTARRED_PROJECT,
          id: brandId<ProjectId>({ value: 'mock-ws-overview-northwind' }),
          name: 'northwind-docs',
          rootPath: '/mock/harborline/northwind-docs',
          kind: 'folder',
          baseBranch: null,
          description: null,
        },
      ];

const noop = async (): Promise<void> => undefined;

const SESSION_COUNT = 31;
const MERGED_COUNT = 18;

const mergedRowsOf = () =>
  Array.from({ length: MERGED_COUNT }, (_, index) => ({
    source: 'event',
    session_id: `mock-ws-overview-merged-${index}`,
    goal: 'Merged work',
    is_deleted: 0,
    host: 'github.com',
    repository: 'harborline/ledger-core',
    number: 400 + index,
    title: `Merged change ${index + 1}`,
    url: null,
    state: 'merged',
    happened_at: Date.now() - (index + 1) * DAY_MS,
    is_host_time: 0,
    session_spend: null,
  }));

type ModeParams = {
  readonly mode: OverviewSeedMode;
};

export const installOverviewIpc = ({ mode }: ModeParams): void => {
  mockSceneIpc((command, payload) => {
    if (command !== 'db_select') {
      return undefined;
    }
    const sql = payloadString({ payload, key: 'sql' }) ?? '';
    if (sql.includes('AS session_count')) {
      return [
        {
          session_count: mode === 'busy' ? SESSION_COUNT : 0,
          orchestrated_sessions: 0,
          deleted_sessions: 0,
        },
      ];
    }
    if (sql.includes("'link' AS source")) {
      return mode === 'busy' ? mergedRowsOf() : [];
    }
    return undefined;
  });
};

export const seedWorkspaceOverview = ({ mode }: ModeParams): void => {
  seedSettingsBase();
  const noLoaders = {
    loadBudgetRules: noop,
    loadBudgetAlerts: noop,
    loadSessionTelemetry: noop,
    loadSessionBudget: noop,
    refreshProviderSpendBreakdown: noop,
    refreshProviderBudgetStatus: noop,
  };
  if (mode === 'empty') {
    useAppStore.setState({
      ...noLoaders,
      workspaces: [BARE_WORKSPACE],
      projects: [],
      sessions: [],
      sessionProjectMounts: {},
      sessionGithub: {},
      mountGithub: {},
      sessionTelemetry: {},
      providerSpendBreakdown: [],
      providerBudgetStatus: {},
      budgetRules: [],
      budgetAlerts: [],
      phaseTemplates: { [WORKSPACE_ID]: [] },
      workspaceIntegrations: {},
      githubStatus: null,
      githubWorkspaceStatus: {},
      settings: { ...useAppStore.getState().settings, [SETTING_PROFILE_NAME]: '' },
    });
    return;
  }
  const providerSpend: ReadonlyArray<ProviderSpendEntry> = [
    { provider: 'anthropic', spentUsd: CAPS.anthropic.spent },
    { provider: 'codex', spentUsd: CAPS.codex.spent },
  ];
  const statuses: ProviderBudgetStatuses = {
    anthropic: statusOf({ provider: 'anthropic' }),
    codex: statusOf({ provider: 'codex' }),
  };
  useAppStore.setState({
    ...noLoaders,
    projects: [...SETTINGS_PROJECTS, ...EXTRA_PROJECTS],
    sessions: SESSION_SPECS.map((spec) => sessionOf({ spec })),
    currentSessionId: null,
    sessionProjectMounts: Object.fromEntries(
      SESSION_SPECS.map((spec) => [sessionIdOf({ key: spec.key }), mountsOf({ spec })]),
    ),
    sessionGithub: Object.fromEntries(
      SESSION_SPECS.map((spec, index) => [
        sessionIdOf({ key: spec.key }),
        githubOf({ spec, number: 300 + index }),
      ]),
    ),
    mountGithub: Object.fromEntries(
      SESSION_SPECS.map((spec, index) => [
        mountIdOf({ key: spec.key }),
        mountGithubEntryOf({ spec, number: 300 + index }),
      ]),
    ),
    sessionTelemetry: telemetryOf(),
    providerSpendBreakdown: providerSpend,
    providerBudgetStatus: statuses,
    budgetRules: [ruleOf({ provider: 'anthropic' }), ruleOf({ provider: 'codex' })],
    budgetAlerts: [],
    phaseTemplates: { [WORKSPACE_ID]: WORKFLOW_SPECS.map(workflowOf) },
    workspaceIntegrations: { [WORKSPACE_ID]: [LINEAR_BINDING] },
    githubStatus: { mode: 'gh-cli', available: true, user: 'robin-hale' },
    githubWorkspaceStatus: {},
    settings: { ...useAppStore.getState().settings, [SETTING_PROFILE_NAME]: 'Robin Hale' },
  });
};
