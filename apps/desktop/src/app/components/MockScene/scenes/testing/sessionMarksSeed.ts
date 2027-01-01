import {
  brandId,
  type Agent,
  type AgentId,
  type IntegrationDraft,
  type IntegrationDraftId,
  type OpenQuestion,
  type OpenQuestionId,
  type ProviderRunId,
  type PullRequestState,
  type ResolveThread,
  type Session,
  type SessionId,
  type StepId,
  type TurnState,
  type Workflow,
  type WorkflowId,
  type WorkflowRun,
  type WorkflowRunId,
} from '@goodboy/types';
import { aPlanRow, aView } from '../../../../../features/auto/testing/autoViewFixtures';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import { useAppStore } from '../../../../../store';
import type { BrowserLend } from '../../../../../store/slices/browser-lend/types';
import type { SessionGithubState } from '../../../../../store/types';
import { SESSION, WORKSPACE_ID, seedWorkflowScene } from '../workflowSeed';
import { seedWorkspaceChrome } from '../audit/workspaceChrome';
import { seedLoadedSession } from '../u21/seedLoadedSession';
import { sceneClock } from '../../sceneClock';

const clock = sceneClock({ anchor: '2026-10-07T10:00:00.000Z' });

type SlugParams = {
  readonly slug: string;
};

const idOf = ({ slug }: SlugParams): SessionId =>
  brandId<SessionId>({ value: `mock-marks-session-${slug}` });

type SessionSeed = {
  readonly slug: string;
  readonly goal: string;
  readonly openedAt: string;
  readonly state?: Session['state'];
  readonly workflowRuns?: ReadonlyArray<WorkflowRun>;
};

const sessionOf = ({ slug, goal, openedAt, state, workflowRuns = [] }: SessionSeed): Session => ({
  ...SESSION,
  id: idOf({ slug }),
  goal,
  state: state ?? { kind: 'idle', lastActivityAt: clock.iso({ at: openedAt }) },
  contextSlots: [],
  workflowRuns,
  autoRun: false,
  titleUserEdited: true,
  createdAt: clock.iso({ at: '2026-09-20T09:00:00.000Z' }),
  updatedAt: clock.iso({ at: openedAt }),
  lastOpenedAt: clock.iso({ at: openedAt }),
});

const WORKFLOW_ID = brandId<WorkflowId>({ value: 'mock-marks-workflow' });

const runningState = ({ slug }: SlugParams): TurnState => ({
  kind: 'running',
  runId: brandId<ProviderRunId>({ value: `mock-marks-run-${slug}` }),
  startedAt: clock.iso({ at: '2026-10-07T09:40:00.000Z' }),
});

const heldRun = ({ slug }: SlugParams): WorkflowRun => ({
  id: brandId<WorkflowRunId>({ value: `mock-marks-run-${slug}` }),
  workflowId: WORKFLOW_ID,
  ordinal: 1,
  currentStep: 0,
  autoRun: false,
  triggerMode: 'manual',
  executionMode: 'dynamic',
  orchestrationStop: { kind: 'plan-approval', message: 'The plan is ready.' },
  createdAt: clock.iso({ at: '2026-10-07T08:00:00.000Z' }),
});

type StoppedRunParams = {
  readonly slug: string;
  readonly stop?: WorkflowRun['orchestrationStop'];
};

const stoppedRun = ({ slug, stop }: StoppedRunParams): WorkflowRun => ({
  id: brandId<WorkflowRunId>({ value: `mock-marks-run-${slug}` }),
  workflowId: WORKFLOW_ID,
  ordinal: 1,
  currentStep: 0,
  autoRun: false,
  triggerMode: 'manual',
  executionMode: 'dynamic',
  ...(stop === undefined ? {} : { orchestrationStop: stop }),
  createdAt: clock.iso({ at: '2026-10-07T08:00:00.000Z' }),
});

const WORKFLOW: Workflow = {
  id: WORKFLOW_ID,
  workspaceId: WORKSPACE_ID,
  name: 'Release checklist',
  description: 'Mock workflow for the session marks scene',
  steps: [],
  createdAt: clock.iso({ at: '2026-09-20T09:00:00.000Z' }),
  updatedAt: clock.iso({ at: '2026-09-20T09:00:00.000Z' }),
};

const SESSIONS: ReadonlyArray<Session> = [
  sessionOf({
    slug: 'quiet',
    goal: 'Refactor the CSV mapper',
    openedAt: '2026-10-07T09:58:00.000Z',
  }),
  sessionOf({
    slug: 'error',
    goal: 'Billing export fails on large files',
    openedAt: '2026-10-07T09:50:00.000Z',
    state: {
      kind: 'error',
      message: 'The agent stopped with an error',
      failedAt: clock.iso({ at: '2026-10-07T09:49:00.000Z' }),
    },
  }),
  sessionOf({
    slug: 'checks',
    goal: 'Stop notify-relay retries on a 409',
    openedAt: '2026-10-07T09:45:00.000Z',
  }),
  sessionOf({
    slug: 'question',
    goal: 'Pick the retry window for webhooks',
    openedAt: '2026-10-07T09:40:00.000Z',
  }),
  sessionOf({
    slug: 'approved',
    goal: 'Paginate the payments list',
    openedAt: '2026-10-07T09:35:00.000Z',
  }),
  sessionOf({
    slug: 'changes',
    goal: 'Move the ledger export to a queue',
    openedAt: '2026-10-07T09:30:00.000Z',
  }),
  sessionOf({
    slug: 'comments',
    goal: 'Add idempotency keys to payments-api',
    openedAt: '2026-10-07T09:25:00.000Z',
  }),
  sessionOf({
    slug: 'unfixed',
    goal: 'Backfill the settlement dates',
    openedAt: '2026-10-07T09:20:00.000Z',
  }),
  sessionOf({
    slug: 'pushfail',
    goal: 'Send the Harborline ledger fixes',
    openedAt: '2026-10-07T09:18:00.000Z',
  }),
  sessionOf({
    slug: 'tool',
    goal: 'Write the notify-relay digest',
    openedAt: '2026-10-07T09:15:00.000Z',
  }),
  sessionOf({
    slug: 'plan',
    goal: 'Plan the Cascadia onboarding',
    openedAt: '2026-10-07T09:10:00.000Z',
    workflowRuns: [heldRun({ slug: 'plan' })],
  }),
  sessionOf({
    slug: 'runstop',
    goal: 'Sync the Northwind ledger nightly',
    openedAt: '2026-10-07T09:08:00.000Z',
    workflowRuns: [
      stoppedRun({
        slug: 'runstop',
        stop: { kind: 'failure', message: 'The orchestrator could not pick a next step.' },
      }),
    ],
  }),
  sessionOf({
    slug: 'runlimit',
    goal: 'Backfill the Cascadia invoices',
    openedAt: '2026-10-07T09:07:00.000Z',
    workflowRuns: [
      stoppedRun({
        slug: 'runlimit',
        stop: { kind: 'budget', message: 'The run reached its spend limit.' },
      }),
    ],
  }),
  sessionOf({
    slug: 'rungo',
    goal: 'Roll out the notify-relay templates',
    openedAt: '2026-10-07T09:06:00.000Z',
    workflowRuns: [stoppedRun({ slug: 'rungo' })],
  }),
  sessionOf({
    slug: 'autowait',
    goal: 'Let the Lead split the payments-api retries',
    openedAt: '2026-10-07T09:04:00.000Z',
  }),
  sessionOf({
    slug: 'slack',
    goal: 'Answer the Acme thread about refunds',
    openedAt: '2026-10-07T09:03:00.000Z',
  }),
  sessionOf({
    slug: 'browser',
    goal: 'Send the Northwind invoices',
    openedAt: '2026-10-07T09:02:00.000Z',
  }),
  sessionOf({
    slug: 'reply',
    goal: 'Review the Acme import mapper',
    openedAt: '2026-10-07T09:05:00.000Z',
  }),
  sessionOf({
    slug: 'working',
    goal: 'Tune the rate limiter',
    openedAt: '2026-10-07T09:55:00.000Z',
    state: runningState({ slug: 'working' }),
  }),
  sessionOf({
    slug: 'both',
    goal: 'Ship the refund webhook',
    openedAt: '2026-10-07T09:00:00.000Z',
  }),
  sessionOf({
    slug: 'review',
    goal: 'Add a Harborline export schema',
    openedAt: '2026-10-07T08:50:00.000Z',
  }),
  sessionOf({
    slug: 'queued',
    goal: 'Land the Harborline webhook retries',
    openedAt: '2026-10-07T08:45:00.000Z',
  }),
  sessionOf({
    slug: 'merged',
    goal: 'Northwind CSV export',
    openedAt: '2026-10-07T08:40:00.000Z',
  }),
];

type PullRequestParams = {
  readonly number: number;
  readonly over: Partial<PullRequestState>;
};

const pullRequest = ({ number, over }: PullRequestParams): SessionGithubState => ({
  pr: {
    number,
    title: 'Retry webhooks with backoff',
    url: `https://github.com/harborline/payments-api/pull/${number}`,
    state: 'open',
    mergeable: null,
    checks: 'success',
    baseBranch: 'main',
    headBranch: `harborline/pr-${number}`,
    isDraft: false,
    reviewDecision: null,
    body: '',
    updatedAt: clock.iso({ at: '2026-10-07T09:00:00.000Z' }),
    ...over,
  },
  linkedIssues: [],
  fetchedAt: null,
  failedAt: null,
  loading: false,
  error: null,
  detail: null,
  detailFetchedAt: null,
  detailLoading: false,
  detailError: null,
});

const GITHUB: Readonly<Record<string, SessionGithubState>> = {
  [idOf({ slug: 'checks' })]: pullRequest({ number: 312, over: { checks: 'failure' } }),
  [idOf({ slug: 'approved' })]: pullRequest({
    number: 318,
    over: { state: 'approved', reviewDecision: 'approved' },
  }),
  [idOf({ slug: 'changes' })]: pullRequest({
    number: 321,
    over: { reviewDecision: 'changes_requested' },
  }),
  [idOf({ slug: 'both' })]: pullRequest({
    number: 325,
    over: { state: 'approved', reviewDecision: 'approved', checks: 'failure' },
  }),
  [idOf({ slug: 'review' })]: pullRequest({ number: 330, over: {} }),
  [idOf({ slug: 'queued' })]: pullRequest({
    number: 327,
    over: { state: 'queued', reviewDecision: 'approved', mergeQueue: { position: 2 } },
  }),
  [idOf({ slug: 'merged' })]: pullRequest({ number: 304, over: { state: 'merged' } }),
};

const questionFor = ({ slug }: SlugParams): OpenQuestion => ({
  id: brandId<OpenQuestionId>({ value: `mock-marks-question-${slug}` }),
  sessionId: idOf({ slug }),
  text: 'Which retry window should the webhook use?',
  suggestedAnswers: ['Five minutes', 'One hour'],
  isBlocking: true,
  userAnswer: null,
  status: 'open',
  createdAt: clock.iso({ at: '2026-10-07T09:00:00.000Z' }),
});

type ThreadParams = {
  readonly slug: string;
  readonly state: 'needs_answer' | 'failed';
  readonly isPush?: boolean;
};

const threadFor = ({ slug, state, isPush = false }: ThreadParams): ResolveThread => ({
  id: `mock-marks-thread-${slug}`,
  sessionId: idOf({ slug }),
  projectId: null,
  prNumber: 318,
  threadId: `mock-marks-github-thread-${slug}`,
  originKind: 'review_comment',
  diffCommentId: null,
  state,
  stage: state === 'failed' ? 'failed' : 'asking',
  stateReason: isPush
    ? `publication_failed:${JSON.stringify({ error: 'rejected: the remote has newer commits' })}`
    : null,
  revision: 1,
  generation: 1,
  reopenedFromThreadId: null,
  activeAttemptId: null,
  disposition: null,
  replyDraft: null,
  commitShas: null,
  fixupOfSha: null,
  replacesSha: null,
  question: state === 'needs_answer' ? 'Should the key be per customer or per request?' : null,
  replyPostedAt: null,
  replyId: null,
  githubResolved: null,
  closedAt: null,
  closedSource: null,
  createdAt: Date.parse('2026-10-07T08:30:00.000Z'),
  updatedAt: Date.parse('2026-10-07T09:00:00.000Z'),
});

const agentIdOf = ({ slug }: SlugParams): AgentId =>
  brandId<AgentId>({ value: `mock-marks-agent-${slug}` });

type AgentParams = {
  readonly slug: string;
  readonly status: Agent['status'];
  readonly isUnread: boolean;
};

const agentFor = ({ slug, status, isUnread }: AgentParams): Agent => ({
  id: agentIdOf({ slug }),
  sessionId: idOf({ slug }),
  ordinal: 0,
  name: 'Implementer',
  status,
  ...(isUnread && { lastFinishedAt: clock.iso({ at: '2026-10-07T08:55:00.000Z' }) }),
});

const stepAgentFor = ({ slug }: SlugParams): Agent => ({
  ...agentFor({ slug, status: 'completed', isUnread: false }),
  workflowRunId: brandId<WorkflowRunId>({ value: `mock-marks-run-${slug}` }),
  stepId: brandId<StepId>({ value: `mock-marks-step-${slug}` }),
});

const autoRootFor = ({ slug }: SlugParams): Agent => ({
  ...agentFor({ slug, status: 'running', isUnread: false }),
  name: 'Lead',
  kind: 'auto',
});

const AUTO_VIEW: AutoTreeView = (() => {
  const view = aView({ phase: 'waiting', artifacts: [aPlanRow()] });
  return {
    ...view,
    tree: {
      ...view.tree,
      sessionId: idOf({ slug: 'autowait' }),
      rootAgentId: agentIdOf({ slug: 'autowait' }),
    },
  };
})();

const SLACK_DRAFT: IntegrationDraft = {
  id: brandId<IntegrationDraftId>({ value: 'mock-marks-draft-slack' }),
  workspaceId: WORKSPACE_ID,
  sessionId: idOf({ slug: 'slack' }),
  provider: 'slack',
  verb: 'reply',
  target: { channelId: 'C-acme-refunds', threadTs: '1760000000.000100' },
  body: 'The refund webhook ships in the next release.',
  status: 'pending',
  createdAt: clock.iso({ at: '2026-10-07T09:00:00.000Z' }),
  updatedAt: clock.iso({ at: '2026-10-07T09:00:00.000Z' }),
  decidedAt: null,
};

const BROWSER_LEND: BrowserLend = {
  tabId: 'mock-marks-tab-browser',
  sessionId: idOf({ slug: 'browser' }),
  origin: 'https://northwind.test',
  canAct: true,
  isActSupported: true,
  isCovered: false,
  lastAct: null,
  isAtSignIn: false,
  isAway: false,
  place: null,
  isInsecure: false,
  isReady: true,
  generation: 1,
  askEnd: null,
  now: null,
  ask: {
    id: 'mock-marks-ask-browser',
    kind: 'click',
    label: 'Send invoice',
    text: null,
    askedAt: Date.parse(clock.iso({ at: '2026-10-07T09:00:00.000Z' })),
    also: null,
    to: null,
    fields: [],
    moreFields: 0,
    isReplacing: false,
    because: null,
  },
};

const PHASE_RUNS: Readonly<Record<string, ReadonlyArray<Agent>>> = {
  [idOf({ slug: 'rungo' })]: [stepAgentFor({ slug: 'rungo' })],
  [idOf({ slug: 'autowait' })]: [autoRootFor({ slug: 'autowait' })],
  [idOf({ slug: 'tool' })]: [agentFor({ slug: 'tool', status: 'running', isUnread: false })],
  [idOf({ slug: 'reply' })]: [agentFor({ slug: 'reply', status: 'completed', isUnread: true })],
  [idOf({ slug: 'working' })]: [agentFor({ slug: 'working', status: 'running', isUnread: false })],
};

const BLOCKED: Readonly<Record<string, TurnState>> = {
  [agentIdOf({ slug: 'tool' })]: {
    kind: 'blocked',
    runId: brandId<ProviderRunId>({ value: 'mock-marks-run-tool' }),
    blockedAt: clock.iso({ at: '2026-10-07T09:14:00.000Z' }),
  },
};

export const seedSessionMarks = (): Session => {
  seedWorkflowScene();
  const [open, ...siblings] = SESSIONS;
  if (open === undefined) {
    return SESSION;
  }
  seedWorkspaceChrome({ session: open, siblings });
  seedLoadedSession({ session: open });
  const state = useAppStore.getState();
  useAppStore.setState({
    sessionGithub: { ...state.sessionGithub, ...GITHUB },
    sessionOpenQuestions: {
      ...state.sessionOpenQuestions,
      [idOf({ slug: 'question' })]: [questionFor({ slug: 'question' })],
      [idOf({ slug: 'working' })]: [questionFor({ slug: 'working' })],
    },
    sessionResolveThreads: {
      ...state.sessionResolveThreads,
      [idOf({ slug: 'comments' })]: [threadFor({ slug: 'comments', state: 'needs_answer' })],
      [idOf({ slug: 'unfixed' })]: [threadFor({ slug: 'unfixed', state: 'failed' })],
      [idOf({ slug: 'pushfail' })]: [
        threadFor({ slug: 'pushfail', state: 'failed', isPush: true }),
      ],
    },
    sessionPhaseRuns: { ...state.sessionPhaseRuns, ...PHASE_RUNS },
    agentTurnState: { ...state.agentTurnState, ...BLOCKED },
    sessionWorkflows: {
      ...state.sessionWorkflows,
      [idOf({ slug: 'plan' })]: [],
      [idOf({ slug: 'runstop' })]: [WORKFLOW],
      [idOf({ slug: 'runlimit' })]: [WORKFLOW],
      [idOf({ slug: 'rungo' })]: [WORKFLOW],
    },
    autoTreeViews: { ...state.autoTreeViews, [idOf({ slug: 'autowait' })]: [AUTO_VIEW] },
    sessionSlackDrafts: { ...state.sessionSlackDrafts, [idOf({ slug: 'slack' })]: [SLACK_DRAFT] },
    browserLends: {
      ...state.browserLends,
      [idOf({ slug: 'browser' })]: { [BROWSER_LEND.tabId]: BROWSER_LEND },
    },
    sessionGroupExpanded: { done: true },
    sessionViewPrefs: {
      [WORKSPACE_ID]: {
        sort: 'needsYou',
        group: 'none',
        isArchivedShown: false,
        isFoldOpen: true,
        statusFilter: [],
      },
    },
  });
  return open;
};
