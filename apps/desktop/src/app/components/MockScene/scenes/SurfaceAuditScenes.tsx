import { useEffect, useState } from 'react';
import type {
  MountId,
  PrReviewDraft,
  Project,
  ProjectId,
  PullRequestState,
  ResolvePublicationPreview,
  Session,
  SessionId,
  SessionProjectMount,
} from '@goodboy/types';
import { BranchPage } from '../../../../features/branch/components/BranchPage';
import { ArtifactStudio } from '../../../../features/artifacts/components/ArtifactStudio';
import { useAppStore } from '../../../../store';
import { branchPlace } from '../../../../store/slices/navigation/place';
import { ShellFrame, seedShellChrome } from './shellChrome';
import {
  SESSION as ARTIFACT_SESSION,
  SESSION_ID as ARTIFACT_SESSION_ID,
  seedArtifactScene,
} from './artifactSeed';
import {
  SESSION as RESOLVE_SESSION,
  SESSION_ID as RESOLVE_SESSION_ID,
  seedResolveScene,
} from './resolveSeed';
import { sceneClock } from '../sceneClock';

const reviewClock = sceneClock({ anchor: '2026-09-04T14:20:00.000Z' });
const artifactClock = sceneClock({ anchor: '2026-09-14T16:40:00.000Z' });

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

const BILLING_PROJECT_ID = 'mock-resolve-project-billing-api' as ProjectId;
const BILLING_MOUNT_ID = 'mock-resolve-mount-billing-api' as MountId;
const REVIEW_NOW = reviewClock.iso({ at: '2026-09-04T14:20:00.000Z' });
const REVIEW_WORKTREE = '/mock/cascadia/billing-api-webhook-retry';
const REVIEW_PR_NUMBER = 528;
const REVIEW_BRANCH = 'fix/webhook-retry-backoff';
const REVIEW_REPO = 'cascadia/billing-api';

const THREAD_RETRY_BACKOFF_ID = 'PRRT_thread_retry_backoff';
const THREAD_RETRY_METRICS_ID = 'PRRT_thread_retry_metrics';
const THREAD_ERROR_SHAPE_ID = 'PRRT_thread_error_shape';
const THREAD_IDEMPOTENCY_ID = 'PRRT_thread_idempotency';
const THREAD_LOG_REDACT_ID = 'PRRT_thread_log_redact';

const BILLING_PROJECT: Project = {
  id: BILLING_PROJECT_ID,
  workspaceId: RESOLVE_SESSION.workspaceId,
  name: 'billing-api',
  rootPath: '/mock/cascadia/billing-api',
  kind: 'repo',
  baseBranch: 'main',
  overrides: OVERRIDES,
  createdAt: REVIEW_NOW,
  updatedAt: REVIEW_NOW,
};

const BILLING_MOUNT: SessionProjectMount = {
  mountId: BILLING_MOUNT_ID,
  sessionId: RESOLVE_SESSION_ID,
  projectId: BILLING_PROJECT_ID,
  mountName: 'billing-api',
  worktreePath: REVIEW_WORKTREE,
  lastWorktreePath: null,
  repoRoot: '/mock/cascadia/billing-api',
  branch: REVIEW_BRANCH,
  baseBranch: 'main',
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 3,
};

const SECOND_PR: PullRequestState = {
  number: 531,
  title: 'Split the delivery worker out of the billing scheduler',
  url: 'https://example.invalid/cascadia/billing-api/pull/531',
  state: 'open',
  mergeable: true,
  checks: 'success',
  baseBranch: 'main',
  headBranch: 'refactor/delivery-worker-split',
  isDraft: true,
  reviewDecision: 'review_required',
  body: '',
  updatedAt: REVIEW_NOW,
};

type DraftSeed = Readonly<{
  id: string;
  path: string;
  line: number;
  body: string;
}>;

const makeDraft = ({ id, path, line, body }: DraftSeed): PrReviewDraft => ({
  id,
  sessionId: RESOLVE_SESSION_ID,
  provider: 'github',
  repo: REVIEW_REPO,
  prNumber: REVIEW_PR_NUMBER,
  path,
  line,
  startLine: null,
  side: 'new',
  body,
  status: 'draft',
  stale: false,
  origin: 'agent',
  createdAt: REVIEW_NOW,
});

const REVIEW_DRAFTS: ReadonlyArray<PrReviewDraft> = [
  makeDraft({
    id: 'mock-surface-draft-backoff-cap',
    path: 'src/webhooks/retryPolicy.ts',
    line: 47,
    body: 'The cap reads from a constant here but the config already carries a per tenant ceiling. Prefer the config value so a noisy tenant can be tightened without a deploy.',
  }),
  makeDraft({
    id: 'mock-surface-draft-metric-name',
    path: 'src/webhooks/metrics.ts',
    line: 22,
    body: 'Name this retry_backoff_exhausted_total so the counter matches the rest of the dashboard.',
  }),
];

const PREVIEW_COMMITS = [
  {
    sha: 'e37b92c05a1f8d4e6b27c90a3f5d81e402b7c96a',
    shortSha: 'e37b92c',
    subject: 'Cap webhook retries and honor Retry-After',
    author: 'a-delgado',
    timestamp: reviewClock.ms({ at: '2026-09-04T13:28:00.000Z' }),
    pushed: false,
    parentSha: 'c81f4a20d95e73b6f10c8a4d29e75b3f60c19d84',
    threadIds: [THREAD_RETRY_BACKOFF_ID, THREAD_RETRY_METRICS_ID],
  },
  {
    sha: '4f21c8b9a7d3e6015482ba9c7d3e6f0158249bcd',
    shortSha: '4f21c8b',
    subject: 'Redact webhook payloads before logging',
    author: 'kwatanabe',
    timestamp: reviewClock.ms({ at: '2026-09-04T12:11:00.000Z' }),
    pushed: false,
    parentSha: 'e37b92c05a1f8d4e6b27c90a3f5d81e402b7c96a',
    threadIds: [THREAD_LOG_REDACT_ID],
  },
];

const PREVIEW_REPLIES = [
  {
    threadId: THREAD_RETRY_BACKOFF_ID,
    revision: 1,
    closes: true,
    body: 'Capped the loop at 6 attempts with exponential backoff, and the Retry-After header now wins when the provider sends one.',
  },
  {
    threadId: THREAD_RETRY_METRICS_ID,
    revision: 1,
    closes: true,
    body: 'The loop emits retry_backoff_exhausted before it gives up, so the dashboard shows it without a log dive.',
  },
  {
    threadId: THREAD_LOG_REDACT_ID,
    revision: 1,
    closes: true,
    body: 'Only the event id and the status code are logged now; the payload never reaches the logger.',
  },
];

const PREVIEW_EXCLUDED = [
  { threadId: THREAD_ERROR_SHAPE_ID, reason: 'needs_you' },
  { threadId: THREAD_IDEMPOTENCY_ID, reason: 'working' },
] satisfies ResolvePublicationPreview['excluded'];

const PUBLISH_PREVIEW: ResolvePublicationPreview = {
  publicationId: 'mock-surface-publication-webhook-retry',
  repo: REVIEW_REPO,
  prNumber: REVIEW_PR_NUMBER,
  branch: REVIEW_BRANCH,
  localHead: '4f21c8b9a7d3e6015482ba9c7d3e6f0158249bcd',
  remoteHead: 'c81f4a20d95e73b6f10c8a4d29e75b3f60c19d84',
  requiresPush: true,
  frozenAt: reviewClock.ms({ at: '2026-09-04T14:12:00.000Z' }),
  commits: PREVIEW_COMMITS,
  unapproved: [],
  replies: PREVIEW_REPLIES,
  notes: [],
  excluded: PREVIEW_EXCLUDED,
  drift: [],
  blocker: null,
};

const BLOCKED_PREVIEW: ResolvePublicationPreview = {
  ...PUBLISH_PREVIEW,
  publicationId: null,
  commits: PREVIEW_COMMITS.slice(0, 1),
  replies: PREVIEW_REPLIES.slice(0, 2),
  drift: [
    {
      kind: 'comment_changed',
      threadId: THREAD_LOG_REDACT_ID,
      before: 'revision 1',
      after: 'revision 2',
    },
  ],
  blocker: 'dirty_tree',
};

type ReviewSeedParams = Readonly<{
  preview: ResolvePublicationPreview;
}>;

const REVIEW_SIBLINGS: ReadonlyArray<Session> = [
  {
    ...RESOLVE_SESSION,
    id: 'mock-surface-session-idempotency' as SessionId,
    goal: 'Add a unique constraint on webhook event ids',
    state: { kind: 'idle', lastActivityAt: reviewClock.iso({ at: '2026-09-04T13:58:00.000Z' }) },
    updatedAt: reviewClock.iso({ at: '2026-09-04T13:58:00.000Z' }),
  },
  {
    ...RESOLVE_SESSION,
    id: 'mock-surface-session-invoice-rounding' as SessionId,
    goal: 'Fix the invoice rounding drift reported by finance',
    state: { kind: 'idle', lastActivityAt: reviewClock.iso({ at: '2026-09-04T12:40:00.000Z' }) },
    updatedAt: reviewClock.iso({ at: '2026-09-04T12:40:00.000Z' }),
  },
  {
    ...RESOLVE_SESSION,
    id: 'mock-surface-session-delivery-worker' as SessionId,
    goal: 'Split the delivery worker out of the billing scheduler',
    state: { kind: 'ended', endedAt: reviewClock.iso({ at: '2026-09-04T11:05:00.000Z' }) },
    updatedAt: reviewClock.iso({ at: '2026-09-04T11:05:00.000Z' }),
  },
];

const seedReviewScene = ({ preview }: ReviewSeedParams): void => {
  seedResolveScene({ expandedThreadId: null });
  seedShellChrome({
    session: RESOLVE_SESSION,
    siblings: REVIEW_SIBLINGS,
    branches: {
      [RESOLVE_SESSION_ID]: REVIEW_BRANCH,
      'mock-surface-session-idempotency': 'fix/webhook-event-id-unique',
      'mock-surface-session-invoice-rounding': 'fix/invoice-rounding-drift',
      'mock-surface-session-delivery-worker': 'refactor/delivery-worker-split',
    },
    telemetryAt: REVIEW_NOW,
    lens: 'review',
  });
  useAppStore.setState({
    projects: [BILLING_PROJECT],
    sessionProjectMounts: { [RESOLVE_SESSION_ID]: [BILLING_MOUNT] },
    sessionActiveMount: { [RESOLVE_SESSION_ID]: BILLING_MOUNT_ID },
    sessionActiveProject: { [RESOLVE_SESSION_ID]: BILLING_PROJECT_ID },
    sessionProjectPrs: {
      [RESOLVE_SESSION_ID]: {
        [BILLING_PROJECT_ID]: [
          useAppStore.getState().sessionGithub[RESOLVE_SESSION_ID]?.pr ?? SECOND_PR,
          SECOND_PR,
        ],
      },
    },
    sessionSelectedPrNumber: { [RESOLVE_SESSION_ID]: REVIEW_PR_NUMBER },
    reviewDrafts: { [RESOLVE_SESSION_ID]: REVIEW_DRAFTS },
    reviewTargets: { [RESOLVE_SESSION_ID]: null },
    diffComments: { [RESOLVE_SESSION_ID]: [] },
    activePublicationPreview: { [RESOLVE_SESSION_ID]: preview },
    loadReviewDrafts: async () => undefined,
    refreshSessionPr: async () => undefined,
    refreshSessionPrDetail: async () => undefined,
    preparePublication: async () => preview,
  });
};

export const ResolveQueueShellScene = () => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    seedReviewScene({ preview: PUBLISH_PREVIEW });
    setIsReady(true);
  }, []);

  if (!isReady) {
    return null;
  }

  return (
    <ShellFrame
      session={RESOLVE_SESSION}
      main={<BranchPage session={RESOLVE_SESSION} workingDir={null} />}
    />
  );
};

const PUBLISH_DRILL_MS = 200;

export const ResolvePublishBlockedScene = () => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    seedReviewScene({ preview: BLOCKED_PREVIEW });
    setIsReady(true);
  }, []);

  useEffect(() => {
    if (!isReady) {
      return;
    }
    const timer = window.setTimeout(() => {
      useAppStore.getState().navigate({
        to: branchPlace({ sessionId: RESOLVE_SESSION.id, tab: 'comments' }),
        mode: 'replace',
      });
    }, PUBLISH_DRILL_MS);
    return () => window.clearTimeout(timer);
  }, [isReady]);

  if (!isReady) {
    return null;
  }

  return (
    <ShellFrame
      session={RESOLVE_SESSION}
      main={<BranchPage session={RESOLVE_SESSION} workingDir={null} />}
    />
  );
};

const ARTIFACT_SIBLINGS: ReadonlyArray<Session> = [
  {
    ...ARTIFACT_SESSION,
    id: 'mock-surface-session-settled-batches' as SessionId,
    goal: 'Stop notify-relay from retrying settled batches',
    state: { kind: 'idle', lastActivityAt: artifactClock.iso({ at: '2026-09-14T16:12:00.000Z' }) },
    updatedAt: artifactClock.iso({ at: '2026-09-14T16:12:00.000Z' }),
  },
  {
    ...ARTIFACT_SESSION,
    id: 'mock-surface-session-payout-export' as SessionId,
    goal: 'Add a monthly payout export for finance',
    state: { kind: 'idle', lastActivityAt: artifactClock.iso({ at: '2026-09-14T15:20:00.000Z' }) },
    updatedAt: artifactClock.iso({ at: '2026-09-14T15:20:00.000Z' }),
  },
  {
    ...ARTIFACT_SESSION,
    id: 'mock-surface-session-webhook-audit' as SessionId,
    goal: 'Audit the webhook signing rotation runbook',
    state: { kind: 'ended', endedAt: artifactClock.iso({ at: '2026-09-14T13:44:00.000Z' }) },
    updatedAt: artifactClock.iso({ at: '2026-09-14T13:44:00.000Z' }),
  },
];

export const ArtifactsLensShellScene = () => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    seedArtifactScene({ focusedArtifactId: null });
    seedShellChrome({
      session: ARTIFACT_SESSION,
      siblings: ARTIFACT_SIBLINGS,
      branches: {
        [ARTIFACT_SESSION_ID]: 'nw/fix-posting-rounding',
        'mock-surface-session-settled-batches': 'nw/fix-settled-batch-retries',
        'mock-surface-session-payout-export': 'nw/feat-monthly-payout-export',
        'mock-surface-session-webhook-audit': 'nw/chore-webhook-rotation-runbook',
      },
      telemetryAt: artifactClock.iso({ at: '2026-09-14T16:40:00.000Z' }),
      lens: 'plans',
    });
    useAppStore.setState({ artifactFilter: { [ARTIFACT_SESSION_ID]: 'plan' } });
    setIsReady(true);
  }, []);

  if (!isReady) {
    return null;
  }

  return (
    <ShellFrame
      session={ARTIFACT_SESSION}
      main={<ArtifactStudio sessionId={ARTIFACT_SESSION_ID} />}
    />
  );
};
