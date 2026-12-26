import { STANDING_SLOT } from '@goodboy/core/context';
import type { DurationHistory, DurationSample } from '@goodboy/core/estimates';
import type {
  Agent,
  AgentId,
  ArtifactId,
  ContextSlot,
  IsoDateTime,
  MeasuredTurnSpan,
  MountId,
  OpenQuestion,
  OpenQuestionId,
  PlanId,
  PlanWithCount,
  Project,
  ProjectId,
  ProviderRunId,
  PullRequestState,
  ReportArtifact,
  Session,
  SessionArtifact,
  SessionDecision,
  SessionEvent,
  SessionEventId,
  SessionExternalTask,
  SessionId,
  SessionProjectMount,
  Step,
  StepId,
  TelemetryRecordId,
  Workflow,
  WorkflowId,
  WorkflowRunId,
  WireframeArtifact,
  Workspace,
} from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { sceneClock } from '../sceneClock';
import { sceneParam } from './audit/sceneParams';
import { BRAND_WORKSPACE_ID } from './brand/canon';
import type { SummarizerRound } from '../../../../store/slices/summaries/state';
import { sceneSetContextItemStatus, sessionLearningsSeed } from './learningsSeed';
import { studioOnlyNavigate } from './studioOnlyNavigate';

const clock = sceneClock({ anchor: '2026-09-18T10:05:00.000Z' });

const WORKSPACE_ID = BRAND_WORKSPACE_ID;
export const SESSION_ID = 'mock-run-session-webhooks' as SessionId;
const PAYMENTS_ID = 'mock-run-project-payments-api' as ProjectId;
const CONSOLE_ID = 'mock-run-project-notify-relay' as ProjectId;

const WORKFLOW_ID = 'mock-run-workflow-webhook-idempotency' as WorkflowId;
const WORKFLOW_RUN_ID = 'mock-run-workflow-run-webhook-idempotency' as WorkflowRunId;
const CONSOLE_WORKFLOW_ID = 'mock-run-workflow-console-retry' as WorkflowId;
const CONSOLE_RUN_ID = 'mock-run-workflow-run-console-retry' as WorkflowRunId;

const SCOUT_STEP_ID = 'mock-run-step-scout' as StepId;
const CONTRACT_STEP_ID = 'mock-run-step-contract' as StepId;
const KEY_COLUMN_STEP_ID = 'mock-run-step-key-column' as StepId;
const DEDUPE_STEP_ID = 'mock-run-step-dedupe' as StepId;
const TEST_STEP_ID = 'mock-run-step-test' as StepId;
const BACKFILL_STEP_ID = 'mock-run-step-backfill' as StepId;
const CONSOLE_STORE_STEP_ID = 'mock-run-step-console-store' as StepId;
const CONSOLE_BANNER_STEP_ID = 'mock-run-step-console-banner' as StepId;
const CONSOLE_TESTS_STEP_ID = 'mock-run-step-console-tests' as StepId;

const SCOUT_AGENT_ID = 'mock-run-agent-scout' as AgentId;
const SCOUT_ROUTE_AGENT_ID = 'mock-run-agent-scout-route' as AgentId;
const SCOUT_EVENTS_AGENT_ID = 'mock-run-agent-scout-events' as AgentId;
const SCOUT_RETRIES_AGENT_ID = 'mock-run-agent-scout-retries' as AgentId;
const PLANNER_AGENT_ID = 'mock-run-agent-planner' as AgentId;
const KEY_COLUMN_AGENT_ID = 'mock-run-agent-key-column' as AgentId;
const DEDUPE_AGENT_ID = 'mock-run-agent-dedupe' as AgentId;
const TESTER_AGENT_ID = 'mock-run-agent-tester' as AgentId;
const BACKFILL_AGENT_ID = 'mock-run-agent-backfill' as AgentId;
const WIREFRAME_AGENT_ID = 'mock-run-agent-wireframe' as AgentId;
const DEDUPE_TXN_AGENT_ID = 'mock-run-agent-dedupe-txn' as AgentId;
const DEDUPE_CREDIT_AGENT_ID = 'mock-run-agent-dedupe-credit' as AgentId;
const DEDUPE_REPLAY_AGENT_ID = 'mock-run-agent-dedupe-replay' as AgentId;
const DEDUPE_ANSWER_AGENT_ID = 'mock-run-agent-dedupe-answer' as AgentId;
const CONSOLE_STORE_AGENT_ID = 'mock-run-agent-console-store' as AgentId;
const CONSOLE_BANNER_AGENT_ID = 'mock-run-agent-console-banner' as AgentId;
const CONSOLE_TESTS_AGENT_ID = 'mock-run-agent-console-tests' as AgentId;
const BANNER_COPY_AGENT_ID = 'mock-run-agent-banner-copy' as AgentId;
const BANNER_STATES_AGENT_ID = 'mock-run-agent-banner-states' as AgentId;
const REPORT_AGENT_ID = 'mock-run-agent-report' as AgentId;

const CONSOLE_PROVIDER_RUN_ID = 'mock-run-provider-run-console-store' as ProviderRunId;

const PLAN_ID = 'mock-run-plan-idempotency-key' as PlanId;
const PLAN_ARTIFACT_ID = 'mock-run-plan-idempotency-key' as ArtifactId;
const REPORT_ARTIFACT_ID = 'mock-run-report-session-summary' as ArtifactId;
const WIREFRAME_ARTIFACT_ID = 'mock-run-wireframe-retry-state' as ArtifactId;

const QUESTION_ORDER_ID = 'mock-run-question-backfill-order' as OpenQuestionId;
const QUESTION_BANNER_ID = 'mock-run-question-banner-threshold' as OpenQuestionId;

const DAY_ONE = '2026-09-17';
const DAY_TWO = '2026-09-18';
export const NOW = clock.iso({ at: `${DAY_TWO}T10:05:00.000Z` });

const UPDATES = sceneParam({ key: 'updates' });

const CONTEXT_ROUND: SummarizerRound = {
  finishedAt: NOW,
  mode: 'turn',
  turns: 3,
  provider: 'anthropic',
  model: 'haiku-4.5',
  effort: 'low',
  inputTokens: 3184,
  outputTokens: 412,
  costUsd: 0.004,
  changed: { goal: true, decisions: 2, summary: true },
};
const EARLIER = clock.iso({ at: `${DAY_ONE}T09:12:00.000Z` });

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
  createdAt: EARLIER,
  updatedAt: NOW,
};

const PROJECTS: ReadonlyArray<Project> = [
  {
    id: PAYMENTS_ID,
    workspaceId: WORKSPACE_ID,
    name: 'payments-api',
    rootPath: '~/code/harborline/payments-api',
    kind: 'repo',
    overrides: OVERRIDES,
    createdAt: EARLIER,
    updatedAt: NOW,
  },
  {
    id: CONSOLE_ID,
    workspaceId: WORKSPACE_ID,
    name: 'notify-relay',
    rootPath: '~/code/harborline/notify-relay',
    kind: 'repo',
    overrides: OVERRIDES,
    createdAt: EARLIER,
    updatedAt: NOW,
  },
];

const PAYMENTS_MOUNT: SessionProjectMount = {
  projectId: PAYMENTS_ID,
  mountName: 'payments-api',
  worktreePath: '~/code/harborline/payments-api/.goodboy/worktrees/gb-7k2q9x',
  repoRoot: '~/code/harborline/payments-api',
  branch: 'hl/fix-webhook-idempotency',
  mountId: 'mock-run-mount-payments' as MountId,
  sessionId: SESSION_ID,
  lastWorktreePath: null,
  baseBranch: 'main',
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 0,
};

const CONSOLE_MOUNT: SessionProjectMount = {
  projectId: CONSOLE_ID,
  mountName: 'notify-relay',
  worktreePath: '~/code/harborline/notify-relay/.goodboy/worktrees/gb-2p6w0z',
  repoRoot: '~/code/harborline/notify-relay',
  branch: 'hl/surface-retry-state',
  mountId: 'mock-run-mount-console' as MountId,
  sessionId: SESSION_ID,
  lastWorktreePath: null,
  baseBranch: 'main',
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 0,
};

const BACKFILL_MOUNT: SessionProjectMount = {
  ...PAYMENTS_MOUNT,
  worktreePath: '~/code/harborline/payments-api-backfill',
  branch: 'hl/fix-duplicate-credit',
  mountId: 'mock-run-mount-payments-backfill' as MountId,
  parallelIndex: 1,
};

const MOUNTS = [PAYMENTS_MOUNT, BACKFILL_MOUNT, CONSOLE_MOUNT];

const GOAL = 'Stop retried webhooks posting a second credit';

const CONTEXT_SLOTS: ReadonlyArray<ContextSlot> = [
  { key: 'goal', value: GOAL, enabled: true },
  {
    key: 'decisions',
    value: [
      '- D7 Show the stuck-delivery banner after the third failed retry, not the first',
      '- D6 Keep the retry state store on payments-api, so notify-relay stays a read only view',
      '- D4 Backfill runs read only for its first pass',
      '- D2 Write the dedupe check inside the same transaction as the credit',
      "- D1 Key idempotency on the processor's event id; the payload changes between retries",
    ].join('\n'),
    enabled: true,
  },
  {
    key: 'last_output_summary',
    value: [
      '#### Learned',
      '- The handler had no idempotency key: two deliveries looked like two payments',
      '- Redeliveries fire whenever payments-api acknowledges late',
      '  - usually after a slow ledger write',
      '',
      '#### State',
      '- Dedupe check and idempotency column are live in payments-api',
      '- Backfill for settled events is written and stays read only',
      '- 42 tests pass on the webhook handler',
      '',
      '- notify-relay still shows nothing for a stuck delivery',
      '',
      '#### Next',
      '- Wire the retry state into notify-relay',
      '- Flip the backfill out of read only after a week of live traffic',
      '- Decide whether support can replay a delivery by hand',
    ].join('\n'),
    enabled: true,
  },
  {
    key: 'files_touched',
    value: [
      '- payments-api/migrations/0042-event-id.sql',
      '- payments-api/src/ledger/postCredit.ts',
      '- payments-api/src/webhooks/applyWebhook.ts',
      '- payments-api/test/webhooks/redelivery.test.ts',
      '- payments-api/scripts/backfillEventIds.ts',
      '- notify-relay/src/deliveries/RetryLabel.tsx',
    ].join('\n'),
    enabled: true,
  },
  {
    key: 'open_questions',
    value: '- Which failures should count toward a stuck delivery?',
    enabled: true,
  },
  {
    key: STANDING_SLOT,
    value: JSON.stringify({
      text: "The double credit is fixed. Support can't see yet why a delivery waits.",
      at: NOW,
    }),
    enabled: true,
  },
];

const at = ({ day, time }: { readonly day: string; readonly time: string }): IsoDateTime =>
  clock.iso({ at: `${day}T${time}.000Z` });

const decision = (
  row: Pick<SessionDecision, 'number' | 'text'> & Partial<SessionDecision>,
): SessionDecision => ({
  id: `mock-run-decision-${row.number}`,
  sessionId: SESSION_ID,
  why: null,
  status: 'active',
  replacedBy: null,
  author: 'agent',
  agentId: PLANNER_AGENT_ID,
  turnOrdinal: 2,
  reason: null,
  closedBy: null,
  closedByAgentId: null,
  previousText: null,
  rewordedAt: null,
  createdAt: at({ day: DAY_ONE, time: '10:20:00' }),
  updatedAt: at({ day: DAY_ONE, time: '10:20:00' }),
  ...row,
});

const DECISIONS_SEEN_AT = at({ day: DAY_TWO, time: '09:00:00' });

const DECISIONS: ReadonlyArray<SessionDecision> = [
  decision({
    number: 1,
    text: "Key idempotency on the processor's event id; the payload changes between retries",
    agentId: SCOUT_EVENTS_AGENT_ID,
    turnOrdinal: 1,
    why: 'Northwind resends the same event with a new payload on every retry',
    previousText: "Use the processor's event id as the key because the payload differs per retry",
    rewordedAt: at({ day: DAY_TWO, time: '10:00:00' }),
  }),
  decision({
    number: 2,
    text: 'Write the dedupe check inside the same transaction as the credit',
    agentId: DEDUPE_AGENT_ID,
    turnOrdinal: 4,
    why: 'A check outside the transaction lets two workers credit the same invoice',
  }),
  decision({
    number: 3,
    text: 'Detect duplicates by hashing the payload',
    agentId: SCOUT_AGENT_ID,
    turnOrdinal: 1,
    status: 'replaced',
    replacedBy: 1,
    closedBy: 'summarizer',
  }),
  decision({
    number: 4,
    text: 'Backfill runs read only for its first pass',
    author: 'user',
    agentId: null,
    turnOrdinal: null,
  }),
  decision({
    number: 5,
    text: 'Show the banner after the first failed retry',
    author: 'user',
    agentId: null,
    turnOrdinal: null,
    status: 'replaced',
    replacedBy: 7,
    reason: 'You answered: three retries, one is normal provider noise',
    closedBy: 'agent',
    closedByAgentId: TESTER_AGENT_ID,
    updatedAt: at({ day: DAY_TWO, time: '09:40:00' }),
  }),
  decision({
    number: 6,
    text: 'Keep the retry state store on payments-api, so notify-relay stays a read only view',
    agentId: PLANNER_AGENT_ID,
    turnOrdinal: 6,
    why: 'payments-api already owns the ledger-core transaction, and notify-relay reads from it. A second store would need its own migration, its own backfill and a sync job that Harborline has no one to watch.',
  }),
  decision({
    number: 7,
    text: 'Show the stuck-delivery banner after the third failed retry, not the first',
    agentId: TESTER_AGENT_ID,
    turnOrdinal: 14,
    createdAt: at({ day: DAY_TWO, time: '09:40:00' }),
    updatedAt: at({ day: DAY_TWO, time: '09:40:00' }),
  }),
  decision({
    number: 8,
    text: 'Add a retry counter column to invoices',
    agentId: KEY_COLUMN_AGENT_ID,
    turnOrdinal: 3,
    status: 'withdrawn',
    reason: 'The ledger already keeps retry state; a second copy would drift',
    closedBy: 'agent',
    closedByAgentId: BACKFILL_AGENT_ID,
    updatedAt: at({ day: DAY_TWO, time: '09:10:00' }),
  }),
  decision({
    number: 9,
    text: 'Email a copy of the retry log to the on-call engineer every hour',
    author: 'user',
    agentId: null,
    turnOrdinal: null,
    status: 'withdrawn',
    closedBy: 'user',
    updatedAt: at({ day: DAY_TWO, time: '08:30:00' }),
  }),
];

const WORKFLOW_STEPS: ReadonlyArray<Step> = [
  {
    id: SCOUT_STEP_ID,
    workflowId: WORKFLOW_ID,
    role: 'scout',
    ordinal: 0,
    name: 'Trace the webhook delivery path',
    promptPrefix: 'Trace how payments-api receives and acknowledges a processor webhook.',
  },
  {
    id: CONTRACT_STEP_ID,
    workflowId: WORKFLOW_ID,
    role: 'planner',
    ordinal: 1,
    name: 'Design the idempotency key and backfill plan',
    promptPrefix: 'Turn the trace into an idempotency key design and a backfill plan.',
  },
  {
    id: KEY_COLUMN_STEP_ID,
    workflowId: WORKFLOW_ID,
    role: 'implementer',
    ordinal: 2,
    name: 'Add the idempotency key column in payments-api',
    promptPrefix: 'Add the idempotency key column and unique constraint.',
  },
  {
    id: DEDUPE_STEP_ID,
    workflowId: WORKFLOW_ID,
    role: 'implementer',
    ordinal: 3,
    name: 'Dedupe check in the webhook handler',
    promptPrefix: 'Reject a redelivered event before it reaches the credit path.',
  },
  {
    id: TEST_STEP_ID,
    workflowId: WORKFLOW_ID,
    role: 'tester',
    ordinal: 4,
    name: 'Cover duplicate webhook delivery',
    promptPrefix: 'Prove a redelivered event cannot double credit an invoice.',
  },
  {
    id: BACKFILL_STEP_ID,
    workflowId: WORKFLOW_ID,
    role: 'implementer',
    ordinal: 5,
    name: 'Backfill idempotency keys for settled events',
    promptPrefix: 'Backfill three years of settled events behind a read only flag.',
  },
];

const CONSOLE_STEPS: ReadonlyArray<Step> = [
  {
    id: CONSOLE_STORE_STEP_ID,
    workflowId: CONSOLE_WORKFLOW_ID,
    role: 'implementer',
    ordinal: 0,
    name: 'Read retry state from the typed endpoint',
    promptPrefix: 'Give notify-relay a store for deduped and stuck deliveries.',
  },
  {
    id: CONSOLE_BANNER_STEP_ID,
    workflowId: CONSOLE_WORKFLOW_ID,
    role: 'implementer',
    ordinal: 1,
    name: 'Add the stuck-delivery banner',
    promptPrefix: 'Warn support when a delivery has been retried more than twice.',
  },
  {
    id: CONSOLE_TESTS_STEP_ID,
    workflowId: CONSOLE_WORKFLOW_ID,
    role: 'tester',
    ordinal: 2,
    name: 'Cover the console retry states',
    promptPrefix: 'Pin the empty, stuck and recovered states of the banner.',
  },
];

const WORKFLOW: Workflow = {
  id: WORKFLOW_ID,
  workspaceId: WORKSPACE_ID,
  name: 'Harden the webhook against redelivery',
  description: 'Trace the webhook path, dedupe it, backfill settled events, then surface retries.',
  goal: GOAL,
  origin: 'orchestrated',
  steps: WORKFLOW_STEPS,
  createdAt: EARLIER,
  updatedAt: NOW,
};

const CONSOLE_WORKFLOW: Workflow = {
  id: CONSOLE_WORKFLOW_ID,
  workspaceId: WORKSPACE_ID,
  name: 'Surface retry state in notify-relay',
  description: 'Read the retry state, warn on a stuck delivery, then pin the states with tests.',
  goal: 'Let support see a stuck or deduped delivery without opening the database',
  origin: 'orchestrated',
  steps: CONSOLE_STEPS,
  createdAt: at({ day: DAY_ONE, time: '11:05:00' }),
  updatedAt: NOW,
};

export const SESSION: Session = {
  id: SESSION_ID,
  workspaceId: WORKSPACE_ID,
  goal: GOAL,
  state: {
    kind: 'running',
    runId: CONSOLE_PROVIDER_RUN_ID,
    startedAt: clock.iso({ at: `${DAY_TWO}T09:59:00.000Z` }),
  },
  contextSlots: CONTEXT_SLOTS,
  providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: true },
  permissionMode: 'default',
  workflowRuns: [
    {
      id: WORKFLOW_RUN_ID,
      workflowId: WORKFLOW_ID,
      ordinal: 0,
      currentStep: 5,
      autoRun: true,
      triggerMode: 'immediate',
      executionMode: 'static',
      goal: GOAL,
      createdAt: EARLIER,
    },
    {
      id: CONSOLE_RUN_ID,
      workflowId: CONSOLE_WORKFLOW_ID,
      ordinal: 1,
      currentStep: 1,
      autoRun: true,
      triggerMode: 'immediate',
      executionMode: 'static',
      goal: 'Let support see a stuck or deduped delivery without opening the database',
      createdAt: at({ day: DAY_ONE, time: '11:05:00' }),
    },
  ],
  autoRun: true,
  titleUserEdited: true,
  activeProjectId: PAYMENTS_ID,
  createdAt: EARLIER,
  updatedAt: NOW,
};

const AGENTS: ReadonlyArray<Agent> = [
  {
    id: SCOUT_AGENT_ID,
    sessionId: SESSION_ID,
    stepId: SCOUT_STEP_ID,
    workflowRunId: WORKFLOW_RUN_ID,
    ordinal: 0,
    name: 'Trace the webhook delivery path',
    kind: 'scout',
    status: 'completed',
    outputSummary:
      'The handler acknowledges before the credit commits, so a slow ack triggers a redelivery mid-write.',
    startedAt: at({ day: DAY_ONE, time: '09:14:00' }),
    completedAt: at({ day: DAY_ONE, time: '09:29:00' }),
    lastFinishedAt: at({ day: DAY_ONE, time: '09:29:00' }),
    lastViewedAt: NOW,
    doneAt: at({ day: DAY_ONE, time: '09:29:00' }),
    providerOverride: 'cursor',
    modelOverride: 'composer-2.5',
  },
  {
    id: SCOUT_ROUTE_AGENT_ID,
    sessionId: SESSION_ID,
    parentAgentId: SCOUT_AGENT_ID,
    ordinal: 0.1,
    name: 'webhook route and handler',
    kind: 'scout',
    status: 'completed',
    outputSummary:
      'payments-api/src/webhooks/applyWebhook.ts acks the request before the credit transaction opens.',
    startedAt: at({ day: DAY_ONE, time: '09:14:00' }),
    completedAt: at({ day: DAY_ONE, time: '09:21:00' }),
    lastFinishedAt: at({ day: DAY_ONE, time: '09:21:00' }),
    providerOverride: 'cursor',
    modelOverride: 'composer-2.5',
  },
  {
    id: SCOUT_EVENTS_AGENT_ID,
    sessionId: SESSION_ID,
    parentAgentId: SCOUT_AGENT_ID,
    ordinal: 0.2,
    name: 'event store schema',
    kind: 'scout',
    status: 'completed',
    outputSummary:
      'The events table keys on an internal uuid, not the processor event id, so nothing rejects a duplicate today.',
    startedAt: at({ day: DAY_ONE, time: '09:14:00' }),
    completedAt: at({ day: DAY_ONE, time: '09:24:00' }),
    lastFinishedAt: at({ day: DAY_ONE, time: '09:24:00' }),
    providerOverride: 'cursor',
    modelOverride: 'composer-2.5',
  },
  {
    id: SCOUT_RETRIES_AGENT_ID,
    sessionId: SESSION_ID,
    parentAgentId: SCOUT_AGENT_ID,
    ordinal: 0.3,
    name: 'Processor retry semantics',
    kind: 'scout',
    status: 'completed',
    outputSummary:
      'The processor redelivers on any non-2xx or timeout, with the same event id every time, for up to three days.',
    startedAt: at({ day: DAY_ONE, time: '09:15:00' }),
    completedAt: at({ day: DAY_ONE, time: '09:27:00' }),
    lastFinishedAt: at({ day: DAY_ONE, time: '09:27:00' }),
    providerOverride: 'cursor',
    modelOverride: 'composer-2.5',
  },
  {
    id: PLANNER_AGENT_ID,
    sessionId: SESSION_ID,
    stepId: CONTRACT_STEP_ID,
    workflowRunId: WORKFLOW_RUN_ID,
    ordinal: 1,
    name: 'Design the idempotency key and backfill plan',
    kind: 'planner',
    status: 'completed',
    outputSummary:
      'Key the dedupe check on the processor event id, check it inside the credit transaction, backfill settled events read only.',
    startedAt: at({ day: DAY_ONE, time: '09:40:00' }),
    completedAt: at({ day: DAY_ONE, time: '09:47:00' }),
    lastFinishedAt: at({ day: DAY_ONE, time: '09:47:00' }),
    lastViewedAt: NOW,
    doneAt: at({ day: DAY_ONE, time: '09:47:00' }),
    providerOverride: 'anthropic',
    modelOverride: 'claude-opus-5',
  },
  {
    id: WIREFRAME_AGENT_ID,
    sessionId: SESSION_ID,
    parentAgentId: PLANNER_AGENT_ID,
    ordinal: 1.1,
    name: 'draw the stuck-delivery banner',
    kind: 'wireframe',
    status: 'completed',
    outputSummary: 'Two screens: the delivery list with a stuck row, and the banner expanded.',
    startedAt: at({ day: DAY_ONE, time: '09:41:00' }),
    completedAt: at({ day: DAY_ONE, time: '09:46:00' }),
    lastFinishedAt: at({ day: DAY_ONE, time: '09:46:00' }),
    providerOverride: 'anthropic',
    modelOverride: 'claude-sonnet-5',
  },
  {
    id: KEY_COLUMN_AGENT_ID,
    sessionId: SESSION_ID,
    stepId: KEY_COLUMN_STEP_ID,
    workflowRunId: WORKFLOW_RUN_ID,
    ordinal: 2,
    name: 'Add the idempotency key column in payments-api',
    kind: 'implementer',
    status: 'completed',
    outputSummary:
      'Added a unique processor_event_id column on webhook_events with a migration and a backfill-safe default.',
    startedAt: at({ day: DAY_ONE, time: '09:50:00' }),
    completedAt: at({ day: DAY_ONE, time: '10:22:00' }),
    lastFinishedAt: at({ day: DAY_ONE, time: '10:22:00' }),
    lastViewedAt: NOW,
    doneAt: at({ day: DAY_ONE, time: '10:22:00' }),
    providerOverride: 'codex',
    modelOverride: 'gpt-5.6-sol',
  },
  {
    id: DEDUPE_AGENT_ID,
    sessionId: SESSION_ID,
    stepId: DEDUPE_STEP_ID,
    workflowRunId: WORKFLOW_RUN_ID,
    ordinal: 3,
    name: 'Dedupe check in the webhook handler',
    kind: 'implementer',
    status: 'completed',
    outputSummary:
      'The handler now rejects a redelivered event inside the same transaction as the credit, before it commits.',
    startedAt: at({ day: DAY_ONE, time: '10:24:00' }),
    completedAt: at({ day: DAY_ONE, time: '10:58:00' }),
    lastFinishedAt: at({ day: DAY_ONE, time: '10:58:00' }),
    lastViewedAt: NOW,
    doneAt: at({ day: DAY_ONE, time: '10:58:00' }),
    providerOverride: 'codex',
    modelOverride: 'gpt-5.6-sol',
  },
  {
    id: DEDUPE_TXN_AGENT_ID,
    sessionId: SESSION_ID,
    parentAgentId: DEDUPE_AGENT_ID,
    ordinal: 3.1,
    name: 'move the check inside the transaction',
    kind: 'implementer',
    status: 'completed',
    outputSummary:
      'The insert and the credit now share one transaction, so a crash rolls both back.',
    startedAt: at({ day: DAY_ONE, time: '10:24:00' }),
    completedAt: at({ day: DAY_ONE, time: '10:38:00' }),
    lastFinishedAt: at({ day: DAY_ONE, time: '10:38:00' }),
    providerOverride: 'codex',
    modelOverride: 'gpt-5.6-sol',
  },
  {
    id: DEDUPE_CREDIT_AGENT_ID,
    sessionId: SESSION_ID,
    parentAgentId: DEDUPE_AGENT_ID,
    ordinal: 3.2,
    name: 'reject a redelivered event',
    kind: 'implementer',
    status: 'completed',
    outputSummary: 'A second delivery of the same event id returns 200 and writes nothing.',
    startedAt: at({ day: DAY_ONE, time: '10:26:00' }),
    completedAt: at({ day: DAY_ONE, time: '10:52:00' }),
    lastFinishedAt: at({ day: DAY_ONE, time: '10:52:00' }),
    providerOverride: 'anthropic',
    modelOverride: 'claude-sonnet-5',
  },
  {
    id: DEDUPE_REPLAY_AGENT_ID,
    sessionId: SESSION_ID,
    parentAgentId: DEDUPE_AGENT_ID,
    ordinal: 3.3,
    name: 'keep the replay endpoint working',
    kind: 'implementer',
    status: 'completed',
    outputSummary: 'A deliberate replay still writes, because it carries its own event id.',
    startedAt: at({ day: DAY_ONE, time: '10:28:00' }),
    completedAt: at({ day: DAY_ONE, time: '10:44:00' }),
    lastFinishedAt: at({ day: DAY_ONE, time: '10:44:00' }),
    providerOverride: 'cursor',
    modelOverride: 'composer-2.5',
  },
  {
    id: DEDUPE_ANSWER_AGENT_ID,
    sessionId: SESSION_ID,
    parentAgentId: DEDUPE_CREDIT_AGENT_ID,
    ordinal: 3.35,
    name: 'answer: key on the event id, the payload changes between retries',
    kind: 'implementer',
    status: 'completed',
    outputSummary:
      'The processor keeps the event id stable across retries and rewrites the payload.',
    startedAt: at({ day: DAY_ONE, time: '10:40:00' }),
    completedAt: at({ day: DAY_ONE, time: '10:46:00' }),
    lastFinishedAt: at({ day: DAY_ONE, time: '10:46:00' }),
    providerOverride: 'codex',
    modelOverride: 'gpt-5.6-terra',
  },
  {
    id: TESTER_AGENT_ID,
    sessionId: SESSION_ID,
    stepId: TEST_STEP_ID,
    workflowRunId: WORKFLOW_RUN_ID,
    ordinal: 4,
    name: 'Cover duplicate webhook delivery',
    kind: 'tester',
    status: 'completed',
    outputSummary:
      'Added 11 cases, including a redelivery that arrives mid-transaction and one that arrives after a crash.',
    startedAt: at({ day: DAY_ONE, time: '11:00:00' }),
    completedAt: at({ day: DAY_ONE, time: '11:26:00' }),
    lastFinishedAt: at({ day: DAY_ONE, time: '11:26:00' }),
    lastViewedAt: NOW,
    doneAt: at({ day: DAY_ONE, time: '11:26:00' }),
    providerOverride: 'anthropic',
    modelOverride: 'claude-haiku-4-5',
  },
  {
    id: BACKFILL_AGENT_ID,
    sessionId: SESSION_ID,
    stepId: BACKFILL_STEP_ID,
    workflowRunId: WORKFLOW_RUN_ID,
    ordinal: 5,
    name: 'Backfill idempotency keys for settled events',
    kind: 'implementer',
    status: 'completed',
    outputSummary:
      'Backfilled three years of settled events with the derived key, read only, no live writes yet.',
    startedAt: at({ day: DAY_ONE, time: '11:35:00' }),
    completedAt: at({ day: DAY_ONE, time: '12:40:00' }),
    lastFinishedAt: at({ day: DAY_ONE, time: '12:40:00' }),
    lastViewedAt: NOW,
    doneAt: at({ day: DAY_ONE, time: '12:40:00' }),
    providerOverride: 'anthropic',
    modelOverride: 'claude-sonnet-5',
  },
  {
    id: CONSOLE_STORE_AGENT_ID,
    sessionId: SESSION_ID,
    stepId: CONSOLE_STORE_STEP_ID,
    workflowRunId: CONSOLE_RUN_ID,
    ordinal: 4.2,
    name: 'Read retry state from the typed endpoint',
    kind: 'implementer',
    status: 'completed',
    outputSummary: 'notify-relay now reads deduped and stuck deliveries from a typed endpoint.',
    startedAt: at({ day: DAY_ONE, time: '11:10:00' }),
    completedAt: at({ day: DAY_ONE, time: '11:52:00' }),
    lastFinishedAt: at({ day: DAY_ONE, time: '11:52:00' }),
    lastViewedAt: NOW,
    doneAt: at({ day: DAY_ONE, time: '11:52:00' }),
    providerOverride: 'anthropic',
    modelOverride: 'claude-sonnet-5',
  },
  {
    id: CONSOLE_BANNER_AGENT_ID,
    sessionId: SESSION_ID,
    stepId: CONSOLE_BANNER_STEP_ID,
    workflowRunId: CONSOLE_RUN_ID,
    ordinal: 6,
    name: 'Add the stuck-delivery banner',
    kind: 'implementer',
    status: 'running',
    runId: CONSOLE_PROVIDER_RUN_ID,
    outputSummary:
      'Drafting the banner support sees when a delivery has been retried more than twice.',
    startedAt: at({ day: DAY_TWO, time: '09:40:00' }),
    providerOverride: 'cursor',
    modelOverride: 'kimi-k3',
  },
  {
    id: BANNER_COPY_AGENT_ID,
    sessionId: SESSION_ID,
    parentAgentId: CONSOLE_BANNER_AGENT_ID,
    ordinal: 6.1,
    name: 'Read the support copy for stuck deliveries',
    kind: 'scout',
    status: 'completed',
    outputSummary: 'Support calls a delivery stuck after the third retry.',
    startedAt: at({ day: DAY_TWO, time: '09:42:00' }),
    completedAt: at({ day: DAY_TWO, time: '09:44:00' }),
    lastFinishedAt: at({ day: DAY_TWO, time: '09:44:00' }),
    lastViewedAt: NOW,
    providerOverride: 'anthropic',
    modelOverride: 'claude-haiku-4-5',
  },
  {
    id: BANNER_STATES_AGENT_ID,
    sessionId: SESSION_ID,
    parentAgentId: CONSOLE_BANNER_AGENT_ID,
    ordinal: 6.2,
    name: 'List the banner states to cover',
    kind: 'scout',
    status: 'pending',
    providerOverride: 'anthropic',
    modelOverride: 'claude-haiku-4-5',
  },
  {
    id: CONSOLE_TESTS_AGENT_ID,
    sessionId: SESSION_ID,
    stepId: CONSOLE_TESTS_STEP_ID,
    workflowRunId: CONSOLE_RUN_ID,
    ordinal: 6.5,
    name: 'Cover the console retry states',
    kind: 'tester',
    status: 'pending',
    providerOverride: 'anthropic',
    modelOverride: 'claude-haiku-4-5',
  },
  {
    id: REPORT_AGENT_ID,
    sessionId: SESSION_ID,
    ordinal: 7,
    name: 'Report the session outcome',
    kind: 'report',
    status: 'completed',
    outputSummary: 'Wrote the session summary from the run evidence collected so far.',
    startedAt: at({ day: DAY_TWO, time: '10:00:00' }),
    completedAt: at({ day: DAY_TWO, time: '10:04:00' }),
    lastFinishedAt: at({ day: DAY_TWO, time: '10:04:00' }),
    lastViewedAt: NOW,
    doneAt: at({ day: DAY_TWO, time: '10:04:00' }),
    providerOverride: 'codex',
    modelOverride: 'gpt-6.1-sol',
  },
];

const PLAN_BODY = `## Approach

Key the dedupe check on the processor event id and check it inside the same transaction as the credit, then backfill settled events read only before trusting it live.

## Steps

1. Add a unique \`processor_event_id\` column to \`webhook_events\`.
2. Move the dedupe check inside the credit transaction, not before it.
3. Backfill three years of settled events behind a read only flag.
4. Surface retry state in notify-relay once the backfill counts hold.

## Risks

- The backfill touches settled rows, so it stays read only until an operator compares totals.`;

const PLAN_ARTIFACT: SessionArtifact = {
  id: PLAN_ARTIFACT_ID,
  sessionId: SESSION_ID,
  agentId: PLANNER_AGENT_ID,
  workflowRunId: WORKFLOW_RUN_ID,
  kind: 'plan',
  schemaVersion: 1,
  title: 'Key the dedupe check on the processor event id',
  sourceFormat: 'markdown',
  sourceText: PLAN_BODY,
  metadata: {},
  status: 'consumed',
  revision: 1,
  sourceTurnId: 'mock-run-turn-plan',
  createdAt: at({ day: DAY_ONE, time: '09:47:00' }),
  updatedAt: at({ day: DAY_ONE, time: '09:47:00' }),
  openedAt: null,
};

const WIREFRAME_DOCUMENT = {
  version: 1,
  initialScreenId: 'deliveries',
  theme: { name: 'generic', font: 'sans', radius: 'md' },
  screens: [
    {
      id: 'deliveries',
      title: 'Webhook deliveries',
      viewport: 'desktop',
      root: {
        id: 'deliveries-stack',
        kind: 'stack',
        direction: 'column',
        gap: 'md',
        children: [
          { id: 'deliveries-title', kind: 'text', text: 'Deliveries', variant: 'title' },
          {
            id: 'deliveries-list',
            kind: 'list',
            items: [
              { id: 'delivery-credited', title: 'evt_1KpQ', subtitle: '1 attempt, credited' },
              { id: 'delivery-stuck', title: 'evt_1KpR', subtitle: '4 attempts, stuck' },
              { id: 'delivery-deduped', title: 'evt_1KpS', subtitle: '2 attempts, deduped' },
            ],
          },
        ],
      },
    },
    {
      id: 'stuck',
      title: 'Stuck delivery',
      viewport: 'desktop',
      root: {
        id: 'stuck-stack',
        kind: 'stack',
        direction: 'column',
        gap: 'md',
        children: [
          {
            id: 'stuck-banner',
            kind: 'text',
            text: 'evt_1KpR has been retried 4 times in the last hour.',
            variant: 'body',
          },
          { id: 'stuck-replay', kind: 'button', label: 'Replay once', variant: 'primary' },
        ],
      },
    },
  ],
  transitions: [{ fromNodeId: 'delivery-stuck', toScreenId: 'stuck', label: 'open a stuck row' }],
};

const WIREFRAME_ARTIFACT: WireframeArtifact = {
  id: WIREFRAME_ARTIFACT_ID,
  sessionId: SESSION_ID,
  agentId: WIREFRAME_AGENT_ID,
  workflowRunId: WORKFLOW_RUN_ID,
  kind: 'wireframe',
  schemaVersion: 1,
  title: 'Stuck delivery in notify-relay',
  sourceFormat: 'json',
  sourceText: JSON.stringify(WIREFRAME_DOCUMENT, null, 2),
  metadata: { fidelity: 'low', designProfile: {} },
  status: 'active',
  revision: 1,
  sourceTurnId: 'mock-run-turn-wireframe',
  createdAt: at({ day: DAY_ONE, time: '09:46:00' }),
  updatedAt: at({ day: DAY_ONE, time: '09:46:00' }),
  openedAt: null,
};

const PLANS: ReadonlyArray<PlanWithCount> = [
  {
    id: PLAN_ID,
    sessionId: SESSION_ID,
    agentId: PLANNER_AGENT_ID,
    workflowRunId: WORKFLOW_RUN_ID,
    title: 'Key the dedupe check on the processor event id',
    bodyMd: PLAN_BODY,
    status: 'consumed',
    createdAt: at({ day: DAY_ONE, time: '09:47:00' }),
    updatedAt: at({ day: DAY_ONE, time: '09:47:00' }),
    consumptionCount: 1,
  },
];

const REPORT_BODY = `# Webhook redelivery no longer double credits

The processor redelivers a webhook whenever payments-api is slow to acknowledge it. Every redelivery
was posting a second credit to the invoice, because nothing checked whether the event had
already been applied.

## What changed

| Area | Before | After |
| --- | --- | --- |
| dedupe key | none | processor event id, unique |
| dedupe timing | none | inside the credit transaction |
| settled events | drift kept | backfilled, read only |
| notify-relay | no visibility | retry state store live, banner in progress |

## Evidence

- \`payments-api\` at \`f2a917c\`: 14 files changed, 224 additions, 58 deletions.
- 11 redelivery cases pass, including a crash between the check and the commit.

## Sources

- agent ${DEDUPE_AGENT_ID}
- agent ${TESTER_AGENT_ID}
- plan ${PLAN_ARTIFACT_ID}

## Open questions

1. Once the backfill leaves read only, does it replay in event-id order or settlement order?

## Next steps

- Finish the stuck-delivery banner and console coverage in notify-relay.
- Flip the backfill out of read only after a week of live traffic confirms the counts hold.`;

const REPORT_ARTIFACT: ReportArtifact = {
  id: REPORT_ARTIFACT_ID,
  sessionId: SESSION_ID,
  agentId: REPORT_AGENT_ID,
  workflowRunId: null,
  kind: 'report',
  schemaVersion: 1,
  title: 'Webhook redelivery no longer double credits',
  sourceFormat: 'markdown',
  sourceText: REPORT_BODY,
  metadata: { reportType: 'session-summary' },
  status: 'active',
  revision: 1,
  sourceTurnId: 'mock-run-turn-report',
  createdAt: at({ day: DAY_TWO, time: '10:04:00' }),
  updatedAt: at({ day: DAY_TWO, time: '10:04:00' }),
  openedAt: null,
};

const ANSWERED_QUESTIONS: ReadonlyArray<OpenQuestion> = [
  {
    id: QUESTION_ORDER_ID,
    sessionId: SESSION_ID,
    workflowRunId: WORKFLOW_RUN_ID,
    createdByAgentId: DEDUPE_CREDIT_AGENT_ID,
    text: 'Key the dedupe check on the event id or on a hash of the payload?',
    suggestedAnswers: ['The event id, it survives a retry', 'A payload hash, it needs no column'],
    recommendedAnswer: 'The event id, it survives a retry',
    selectMode: 'one',
    isBlocking: true,
    userAnswer: 'The event id, it survives a retry',
    answerSource: 'agent',
    answeredByAgentId: DEDUPE_ANSWER_AGENT_ID,
    status: 'answered',
    createdAt: at({ day: DAY_ONE, time: '10:36:00' }),
    answeredAt: at({ day: DAY_ONE, time: '10:46:00' }),
    answerDeliveredAt: at({ day: DAY_ONE, time: '10:46:00' }),
  },
];

const OPEN_QUESTIONS: ReadonlyArray<OpenQuestion> = [
  {
    id: QUESTION_BANNER_ID,
    sessionId: SESSION_ID,
    workflowRunId: CONSOLE_RUN_ID,
    createdByAgentId: CONSOLE_BANNER_AGENT_ID,
    text: 'Which failures should count toward a stuck delivery?',
    suggestedAnswers: [
      'Connection resets',
      'HTTP 429 with a retry hint',
      'HTTP 502 and 503',
      'Read timeouts past 30 seconds',
      'Signature mismatches',
    ],
    selectMode: 'many',
    isBlocking: true,
    userAnswer: null,
    status: 'open',
    createdAt: at({ day: DAY_TWO, time: '09:58:00' }),
  },
];

const SESSION_EVENTS = [
  {
    id: 'mock-run-event-branch' as SessionEventId,
    sessionId: SESSION_ID,
    kind: 'branch_created',
    payload: { branch: PAYMENTS_MOUNT.branch, projectName: PAYMENTS_MOUNT.mountName },
    createdAt: at({ day: DAY_ONE, time: '09:12:00' }),
  },
  {
    id: 'mock-run-event-decisions-plan' as SessionEventId,
    sessionId: SESSION_ID,
    kind: 'decisions_changed',
    payload: {
      added: 2,
      replaced: 0,
      withdrawn: 0,
      merged: 0,
      restored: 0,
      agentId: PLANNER_AGENT_ID,
      decisionChanges: [
        { kind: 'added', number: 5, text: 'Key the dedupe check on the processor event id' },
        { kind: 'added', number: 6, text: 'Check the key inside the credit transaction' },
      ],
    },
    createdAt: at({ day: DAY_ONE, time: '09:47:00' }),
  },
  {
    id: 'mock-run-event-pr' as SessionEventId,
    sessionId: SESSION_ID,
    kind: 'pr_created',
    payload: {
      number: 311,
      title: 'Add an idempotency guard to the webhook handler',
      url: 'https://example.invalid/harborline/payments-api/pull/311',
    },
    createdAt: at({ day: DAY_ONE, time: '11:30:00' }),
  },
  {
    id: 'mock-run-event-pr-merged' as SessionEventId,
    sessionId: SESSION_ID,
    kind: 'pr_merged',
    payload: {
      number: 311,
      title: 'Add an idempotency guard to the webhook handler',
      url: 'https://example.invalid/harborline/payments-api/pull/311',
    },
    createdAt: at({ day: DAY_TWO, time: '09:25:00' }),
  },
  {
    id: 'mock-run-event-decisions' as SessionEventId,
    sessionId: SESSION_ID,
    kind: 'decisions_changed',
    payload: {
      added: 0,
      replaced: 1,
      withdrawn: 1,
      merged: 0,
      restored: 0,
      decisionChanges: [
        {
          kind: 'replaced',
          number: 5,
          by: 7,
          text: 'Show the stuck-delivery banner after the third failed retry, not the first, so one provider hiccup never alarms a Harborline operator while the ledger-core queue is still draining on its own schedule overnight',
          reason: 'You answered: three retries, one is normal provider noise',
        },
        {
          kind: 'withdrawn',
          number: 8,
          text: 'Add a retry counter column to invoices',
          reason: 'The ledger already keeps retry state; a second copy would drift',
        },
      ],
    },
    createdAt: at({ day: DAY_TWO, time: '09:40:00' }),
  },
] as unknown as ReadonlyArray<SessionEvent>;

const PR = ({
  number,
  title,
  headBranch,
  repo,
  state,
  checks,
  reviewDecision,
}: {
  readonly number: number;
  readonly title: string;
  readonly headBranch: string;
  readonly repo: string;
  readonly state: PullRequestState['state'];
  readonly checks: PullRequestState['checks'];
  readonly reviewDecision: PullRequestState['reviewDecision'];
}): PullRequestState => ({
  number,
  title,
  url: `https://example.invalid/harborline/${repo}/pull/${number}`,
  state,
  mergeable: state === 'open' ? true : null,
  checks,
  baseBranch: 'main',
  headBranch,
  isDraft: false,
  reviewDecision,
  body: '',
  updatedAt: NOW,
});

const PAYMENTS_PR = PR({
  number: 311,
  title: 'Add an idempotency guard to the webhook handler',
  headBranch: PAYMENTS_MOUNT.branch,
  repo: 'payments-api',
  state: 'merged',
  checks: 'success',
  reviewDecision: 'approved',
});

const CONSOLE_PR = PR({
  number: 57,
  title: 'Show retry state on the deliveries screen',
  headBranch: CONSOLE_MOUNT.branch,
  repo: 'notify-relay',
  state: 'open',
  checks: 'pending',
  reviewDecision: 'review_required',
});

const BACKFILL_PR = PR({
  number: 318,
  title: 'Stop retried webhooks posting a second credit',
  headBranch: BACKFILL_MOUNT.branch,
  repo: 'payments-api',
  state: 'open',
  checks: 'success',
  reviewDecision: 'review_required',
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
  readonly mount: SessionProjectMount;
  readonly pr: PullRequestState;
};

const mountGithubEntry = ({ mount, pr }: MountGithubParams) => ({
  ...EMPTY_GITHUB,
  pr,
  prs: [pr],
  mountId: mount.mountId,
  projectId: mount.projectId,
  revision: 0,
  repository: `harborline/${mount.mountName}`,
  host: 'github.com',
  branch: mount.branch,
  links: [],
});

const externalTask = (
  provider: SessionExternalTask['provider'],
  identifier: string,
  title: string,
): SessionExternalTask => ({
  sessionId: SESSION_ID,
  provider,
  externalId: `mock-run-${identifier}`,
  identifier,
  url: `https://example.invalid/${provider}/${identifier}`,
  title,
  createdAt: EARLIER,
});

const EXTERNAL_TASKS: ReadonlyArray<SessionExternalTask> = [
  externalTask('linear', 'HBL-412', 'Retried webhooks post a second credit'),
  externalTask('sentry', 'PAYMENTS-API-3F2', 'DuplicateCreditError in applyWebhook'),
];

const MINUTE_MS = 60_000;

type FallbackTurn = {
  readonly provider: MeasuredTurnSpan['provider'];
  readonly model: string;
  readonly effort: string | null;
  readonly endReason: MeasuredTurnSpan['endReason'];
};

const FALLBACK_TURNS: Readonly<Record<string, ReadonlyArray<FallbackTurn>>> = {
  [KEY_COLUMN_AGENT_ID]: [
    { provider: 'moonshot', model: 'kimi-k3', effort: 'high', endReason: 'failed' },
    { provider: 'anthropic', model: 'claude-sonnet-5-5', effort: 'high', endReason: 'succeeded' },
  ],
};

const turnSpansOf = ({
  agents,
}: {
  readonly agents: ReadonlyArray<Agent>;
}): ReadonlyArray<MeasuredTurnSpan> =>
  agents.flatMap((agent) => {
    if (agent.status !== 'completed' || agent.startedAt == null) {
      return [];
    }
    const startedAtMs = Date.parse(agent.startedAt);
    const turnMs = (2 + (agent.ordinal % 5)) * MINUTE_MS + 40_000;
    const turns: ReadonlyArray<FallbackTurn> = FALLBACK_TURNS[agent.id] ?? [
      {
        provider: agent.providerOverride ?? 'anthropic',
        model: agent.modelOverride ?? 'claude-sonnet-5',
        effort: null,
        endReason: 'succeeded',
      },
    ];
    return turns.map((turn, index): MeasuredTurnSpan => ({
      agentId: agent.id,
      parentAgentId: agent.parentAgentId ?? null,
      agentStatus: agent.status,
      workflowRunId: agent.workflowRunId ?? null,
      isOrchestratedRunDone: false,
      stepRole: 'implementer',
      provider: turn.provider,
      model: turn.model,
      effort: turn.effort,
      startedAtMs: startedAtMs + index * turnMs,
      endedAtMs: startedAtMs + (index + 1) * turnMs,
      endReason: turn.endReason,
      costUsd: null,
      touchedMountIds: null,
    }));
  });

const TURN_SPANS = turnSpansOf({ agents: AGENTS });

const HISTORY_ROLES: ReadonlyArray<DurationSample['role']> = [
  'scout',
  'planner',
  'implementer',
  'tester',
  'reviewer',
  'report',
];

const historySamples = ({ nowMs }: { readonly nowMs: number }): ReadonlyArray<DurationSample> =>
  HISTORY_ROLES.flatMap((role, roleIndex) =>
    [6, 7, 8, 9, 10, 11, 12, 13].map((minutes) => ({
      role,
      provider: 'anthropic',
      model: 'claude-sonnet-5',
      effort: null,
      activeMs: (minutes + roleIndex) * MINUTE_MS,
      costUsd: (minutes + roleIndex) / 40,
      endedAtMs: nowMs - (minutes + 1) * 24 * 60 * MINUTE_MS,
    })),
  );

export const durationHistory = ({ nowMs }: { readonly nowMs: number }): DurationHistory => {
  const samples = historySamples({ nowMs });
  return {
    steps: samples,
    turns: samples,
    everyWorkspace: { steps: samples, turns: samples },
    orchestratedRuns: [],
  };
};

export const seedActivityRunScene = () => {
  useAppStore.setState({
    workspaces: [WORKSPACE],
    currentWorkspaceId: WORKSPACE_ID,
    projects: PROJECTS,
    sessions: [SESSION],
    currentSessionId: SESSION_ID,
    sessionProjectMounts: { [SESSION_ID]: MOUNTS },
    sessionActiveProject: { [SESSION_ID]: PAYMENTS_ID },
    sessionActiveMount: { [SESSION_ID]: BACKFILL_MOUNT.mountId },
    sessionWorktrees: { [SESSION_ID]: MOUNTS.map((mount) => mount.worktreePath) },
    sessionWorktreeRecords: {
      [SESSION_ID]: MOUNTS.map((mount, index) => ({
        id: `mock-run-worktree-${index}`,
        sessionId: SESSION_ID,
        worktreePath: mount.worktreePath,
        branch: mount.branch,
        parallelIndex: index,
        projectId: mount.projectId,
        mountName: mount.mountName,
        repoSlug: `harborline/${mount.mountName}`,
        createdAt: clock.ms({
          at: index === 0 ? `${DAY_ONE}T09:12:00.000Z` : `${DAY_ONE}T09:13:00.000Z`,
        }),
      })),
    },
    sessionSlots: { [SESSION_ID]: CONTEXT_SLOTS },
    sessionSlotsLoad: { [SESSION_ID]: 'loaded' },
    sessionDecisions: { [SESSION_ID]: DECISIONS },
    sessionDecisionsBaseline: { [SESSION_ID]: DECISIONS_SEEN_AT },
    sessionContextSeenAt: { [SESSION_ID]: DECISIONS_SEEN_AT },
    sessionContextItems: {
      [SESSION_ID]: sessionLearningsSeed({
        workspaceId: WORKSPACE_ID,
        nowMs: Date.parse(NOW),
        sessionIdFor: () => SESSION_ID,
      }),
    },
    setContextItemStatus: sceneSetContextItemStatus,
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
        status: UPDATES === 'failed' ? 'error' : 'idle',
        lastUpdate: NOW,
        error: UPDATES === 'failed' ? "Haiku 4.5 didn't answer in time." : null,
        lastAttempt:
          UPDATES === 'failed'
            ? { turnInput: 'Ship the fix', turnOutput: 'Fixed', workingDir: null }
            : null,
      },
    },
    summarizerRounds: { [SESSION_ID]: CONTEXT_ROUND },
    summarizerPending: {
      [SESSION_ID]: { turns: UPDATES === 'failed' ? 3 : 2, isUpdateQueued: UPDATES === 'queued' },
    },
    sessionPhaseRuns: { [SESSION_ID]: AGENTS },
    sessionOpenQuestions: { [SESSION_ID]: OPEN_QUESTIONS },
    sessionAnsweredQuestions: { [SESSION_ID]: ANSWERED_QUESTIONS },
    sessionDismissedQuestions: { [SESSION_ID]: [] },
    sessionEvents: { [SESSION_ID]: SESSION_EVENTS },
    sessionArtifacts: { [SESSION_ID]: [WIREFRAME_ARTIFACT, PLAN_ARTIFACT, REPORT_ARTIFACT] },
    sessionPlans: { [SESSION_ID]: PLANS },
    planConsumptions: {},
    focusedArtifactId: { [SESSION_ID]: null },
    sessionWorkflows: { [SESSION_ID]: [WORKFLOW, CONSOLE_WORKFLOW] },
    phaseTemplates: { [WORKSPACE_ID]: [WORKFLOW, CONSOLE_WORKFLOW] },
    agentTurnState: {
      [CONSOLE_BANNER_AGENT_ID]: {
        kind: 'running',
        runId: CONSOLE_PROVIDER_RUN_ID,
        startedAt: new Date(Date.now() - 4 * MINUTE_MS).toISOString() as IsoDateTime,
      },
    },
    sessionTurnSpans: { [SESSION_ID]: TURN_SPANS },
    workspaceDurationHistory: { [WORKSPACE_ID]: durationHistory({ nowMs: Date.now() }) },
    sessionTelemetry: {
      [SESSION_ID]: [
        {
          id: 'mock-run-telemetry-key-column' as TelemetryRecordId,
          runId: 'mock-run-provider-run-key-column' as ProviderRunId,
          sessionId: SESSION_ID,
          kind: 'turn',
          provider: 'codex',
          model: 'gpt-5.6-sol',
          recordedAt: at({ day: DAY_ONE, time: '10:22:00' }),
          inputTokens: 8_400,
          outputTokens: 1_950,
          estimatedCostUsd: 0.61,
        },
        {
          id: 'mock-run-telemetry-backfill' as TelemetryRecordId,
          runId: 'mock-run-provider-run-backfill' as ProviderRunId,
          sessionId: SESSION_ID,
          kind: 'turn',
          provider: 'anthropic',
          model: 'claude-opus-5-5',
          recordedAt: at({ day: DAY_ONE, time: '12:40:00' }),
          inputTokens: 21_300,
          outputTokens: 4_120,
          estimatedCostUsd: 2.615,
        },
        {
          id: 'mock-run-telemetry-console' as TelemetryRecordId,
          runId: CONSOLE_PROVIDER_RUN_ID,
          sessionId: SESSION_ID,
          kind: 'turn',
          provider: 'cursor',
          model: 'kimi-k3',
          recordedAt: at({ day: DAY_TWO, time: '09:58:00' }),
          inputTokens: 5_600,
          outputTokens: 1_180,
          estimatedCostUsd: 0.22,
        },
        {
          id: 'mock-run-telemetry-summarizer-early' as TelemetryRecordId,
          runId: 'mock-run-provider-run-summarizer' as ProviderRunId,
          sessionId: SESSION_ID,
          kind: 'summarizer',
          provider: 'anthropic',
          model: 'claude-sonnet-5',
          recordedAt: at({ day: DAY_ONE, time: '09:48:00' }),
          inputTokens: 1_340,
          outputTokens: 310,
          estimatedCostUsd: 0.009,
        },
        {
          id: 'mock-run-telemetry-summarizer-latest' as TelemetryRecordId,
          runId: 'mock-run-provider-run-summarizer' as ProviderRunId,
          sessionId: SESSION_ID,
          kind: 'summarizer',
          provider: 'anthropic',
          model: 'claude-sonnet-5',
          recordedAt: at({ day: DAY_TWO, time: '10:04:00' }),
          inputTokens: 2_680,
          outputTokens: 540,
          estimatedCostUsd: 0.016,
        },
      ],
    },
    sessionExternalTasks: { [SESSION_ID]: EXTERNAL_TASKS },
    sessionGithub: {
      [SESSION_ID]: {
        ...EMPTY_GITHUB,
        linkedIssues: [
          {
            number: 57,
            title: 'Retried webhooks post a second credit',
            url: 'https://example.invalid/harborline/payments-api/issues/57',
            closes: true,
          },
        ],
        pr: PAYMENTS_PR,
      },
    },
    mountGithub: {
      [PAYMENTS_MOUNT.mountId]: mountGithubEntry({ mount: PAYMENTS_MOUNT, pr: PAYMENTS_PR }),
      [BACKFILL_MOUNT.mountId]: mountGithubEntry({ mount: BACKFILL_MOUNT, pr: BACKFILL_PR }),
      [CONSOLE_MOUNT.mountId]: mountGithubEntry({ mount: CONSOLE_MOUNT, pr: CONSOLE_PR }),
    },
    mountRequests: {},
    sessionProjectPrs: {
      [SESSION_ID]: {
        [PAYMENTS_ID]: [PAYMENTS_PR, BACKFILL_PR],
        [CONSOLE_ID]: [CONSOLE_PR],
      },
    },
    selectedAgentId: { [SESSION_ID]: CONSOLE_BANNER_AGENT_ID },
    activeLens: { [SESSION_ID]: null },
    workspaceIntegrations: { [WORKSPACE_ID]: [] },
    sessionAttachments: { [SESSION_ID]: [] },
    slotHistory: { [SESSION_ID]: {} },
    slotHistoryCounts: { [SESSION_ID]: {} },
    setFocusedGithubIssueNumber: () => undefined,
    openExternalTaskLens: () => undefined,
    loadSessionArtifacts: async () => undefined,
    loadSessionEvents: async () => undefined,
    loadSessionAnsweredQuestions: async () => undefined,
    loadSessionDismissedQuestions: async () => undefined,
    navigate: studioOnlyNavigate(),
    loadConsumptionsForPlan: async () => undefined,
    loadAgentTranscript: async () => undefined,
  });
};

const FINISHED_AT: Readonly<Record<string, { readonly from: string; readonly to: string }>> = {
  [CONSOLE_BANNER_AGENT_ID]: { from: '09:40:00', to: '10:01:00' },
  [BANNER_STATES_AGENT_ID]: { from: '09:45:00', to: '09:49:00' },
  [CONSOLE_TESTS_AGENT_ID]: { from: '10:01:00', to: '10:04:00' },
};

const finishedAgent = ({ agent }: { readonly agent: Agent }): Agent => {
  const span = FINISHED_AT[agent.id];
  if (span === undefined) {
    return agent;
  }
  return {
    ...agent,
    status: 'completed',
    startedAt: at({ day: DAY_TWO, time: span.from }),
    completedAt: at({ day: DAY_TWO, time: span.to }),
    lastFinishedAt: at({ day: DAY_TWO, time: span.to }),
    doneAt: at({ day: DAY_TWO, time: span.to }),
    lastViewedAt: NOW,
  };
};

export const finishActivityRuns = () => {
  const agents = AGENTS.map((agent) => finishedAgent({ agent }));
  useAppStore.setState({
    sessions: [{ ...SESSION, state: { kind: 'idle', lastActivityAt: NOW } }],
    sessionPhaseRuns: { [SESSION_ID]: agents },
    agentTurnState: {},
    sessionTurnSpans: { [SESSION_ID]: turnSpansOf({ agents }) },
    sessionOpenQuestions: { [SESSION_ID]: [] },
    sessionAnsweredQuestions: {
      [SESSION_ID]: [
        ...ANSWERED_QUESTIONS,
        ...OPEN_QUESTIONS.map((question) => ({
          ...question,
          userAnswer: 'HTTP 502 and 503, Read timeouts past 30 seconds',
          status: 'answered' as const,
          answeredAt: at({ day: DAY_TWO, time: '10:00:00' }),
        })),
      ],
    },
    selectedAgentId: { [SESSION_ID]: null },
  });
};

type SiblingStageParams = {
  readonly attentionId: SessionId;
  readonly reviewId: SessionId;
  readonly reviewBranch: string;
};

export const seedSiblingStages = ({
  attentionId,
  reviewId,
  reviewBranch,
}: SiblingStageParams): void => {
  const state = useAppStore.getState();
  useAppStore.setState({
    sessionOpenQuestions: {
      ...state.sessionOpenQuestions,
      [attentionId]: [
        {
          ...OPEN_QUESTIONS[0],
          id: 'mock-run-question-rounding' as OpenQuestionId,
          sessionId: attentionId,
          text: 'Round half up or half to even on the settlement export?',
          suggestedAnswers: ['Half up', 'Half to even'],
          selectMode: 'one',
        },
      ],
    },
    sessionGithub: {
      ...state.sessionGithub,
      [reviewId]: {
        ...EMPTY_GITHUB,
        pr: {
          ...PR({
            number: 90,
            title: 'Reconcile the settlement export against the ledger',
            headBranch: reviewBranch,
            repo: 'payments-api',
            state: 'open',
            checks: 'success',
            reviewDecision: 'review_required',
          }),
          isDraft: true,
        },
      },
    },
  });
};
