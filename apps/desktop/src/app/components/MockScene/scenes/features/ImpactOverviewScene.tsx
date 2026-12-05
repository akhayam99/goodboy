import { useEffect, useState } from 'react';
import type {
  AgentDurations,
  ExternalTaskOutcomes,
  FlowHealth,
  ImpactOverview,
  PullRequestOutcomes,
  ReviewOutcomes,
} from '@goodboy/db';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import { SegmentedTabs } from '@goodboy/ui';
import { ImpactTabs } from '../../../../../features/impact/components/ImpactStudio/ImpactTabs';
import { OverviewPanel } from '../../../../../features/impact/components/ImpactStudio/OverviewPanel';
import { impactMeta } from '../../../../../features/impact/impactMeta';
import { IMPACT_WINDOW_OPTIONS } from '../../../../../features/impact/lib';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../../../shared/components/conceptIcons';
import { StudioShell } from '../../../../../shared/components/StudioShell';
import { PlaceMeaning } from '../../../../../shared/components/PlaceMeaning';
import type { PaneFrame } from '../../../../../shared/types/paneFrame';
import { useAppStore } from '../../../../../store';
import { StudioFrame } from '../StudioFrame';
import { mockWorkspace, seedStudioChrome } from '../shellChrome';
import { BRAND_WORKSPACE_NAME } from '../brand/canon';
import { studioOnlyNavigate } from '../studioOnlyNavigate';

const WORKSPACE_ID = 'mock-features-impact-workspace' as WorkspaceId;

const sessionOf = (name: string): SessionId => `mock-features-impact-${name}` as SessionId;

const CREDIT = sessionOf('duplicate-credit');
const HOLD = sessionOf('payout-hold');
const EXPORT = sessionOf('settlement-export');
const LIMITS = sessionOf('per-tenant-limits');
const CRON = sessionOf('export-cron');

const GOALS = new Map<SessionId, string>([
  [CREDIT, 'Stop retried webhooks posting a second credit'],
  [HOLD, 'Warn merchants before a payout hold'],
  [EXPORT, 'Reconcile the settlement export against the ledger snapshot'],
  [LIMITS, 'Per-tenant limits on the public API'],
  [CRON, 'Retire the legacy export cron job'],
]);

const goalOf = (sessionId: SessionId): string => GOALS.get(sessionId) ?? '';

export const OVERVIEW: ImpactOverview = {
  sessionCount: 24,
  deletedSessionCount: 0,
  orchestratedSessions: 15,
  previousSessionCount: 19,
  previousOrchestratedSessions: 10,
  medianSessionHours: 1.4,
  previousMedianSessionHours: 1.9,
  sessions: [
    { sessionId: CREDIT, goal: goalOf(CREDIT), value: 2.6, isDeleted: false },
    { sessionId: HOLD, goal: goalOf(HOLD), value: 1.8, isDeleted: false },
    { sessionId: EXPORT, goal: goalOf(EXPORT), value: 3.1, isDeleted: false },
    { sessionId: LIMITS, goal: goalOf(LIMITS), value: 2.2, isDeleted: false },
    { sessionId: CRON, goal: goalOf(CRON), value: 0.9, isDeleted: false },
  ],
  spendUsd: 250.77,
  spendSessions: [],
};

const entryOf = (sessionId: SessionId, number: number, title: string, spendUsd: number) => ({
  sessionId,
  goal: goalOf(sessionId),
  number,
  title,
  state: 'merged' as const,
  spendUsd,
  isDeleted: false,
});

export const PULL_REQUESTS: PullRequestOutcomes = {
  open: 3,
  merged: 17,
  closed: 2,
  previousOpen: 2,
  previousMerged: 13,
  entries: [
    entryOf(CREDIT, 318, 'Credit once per event id', 3.47),
    entryOf(CREDIT, 57, 'Skip repeated notifications', 1.12),
    entryOf(EXPORT, 90, 'Reconcile the settlement export', 6.4),
    entryOf(HOLD, 61, 'Warn before a payout hold', 2.85),
    entryOf(CRON, 74, 'Retire the export cron', 0.9),
  ],
};

export const REVIEWS: ReviewOutcomes = {
  commentsResolved: 46,
  previousCommentsResolved: 38,
  sentToAgent: 0,
  medianResolveHours: 0.6,
  publishedDrafts: 21,
  pushedResolutions: 19,
  resolutionOutcomes: [],
  resolutionDurationsHours: [],
  hotFiles: [],
  sessions: [],
};

const EXTERNAL_TASKS: ExternalTaskOutcomes = {
  linked: 9,
  launched: 6,
  sessions: [
    { sessionId: CREDIT, goal: goalOf(CREDIT), value: 1, isDeleted: false },
    { sessionId: EXPORT, goal: goalOf(EXPORT), value: 0, isDeleted: false },
  ],
};

const AGENT_DURATIONS: AgentDurations = {
  totalAgents: 41,
  byKind: [
    { kind: 'builder', agents: 22, medianHours: 0.7, p90Hours: 1.9 },
    { kind: 'reviewer', agents: 12, medianHours: 0.3, p90Hours: 0.8 },
    { kind: 'planner', agents: 7, medianHours: 0.2, p90Hours: 0.5 },
  ],
};

const FLOW_HEALTH: FlowHealth = {
  medianSessionHours: 1.4,
  p90SessionHours: 3.1,
  answeredQuestions: 18,
  medianQuestionHours: 0.4,
  questionBlockedSessions: 1,
  staleQuestions: 0,
  failedAgents: 2,
  budgetAlerts: 0,
  sessions: [
    { sessionId: EXPORT, goal: goalOf(EXPORT), value: 3.1, isDeleted: false },
    { sessionId: CREDIT, goal: goalOf(CREDIT), value: 2.6, isDeleted: false },
  ],
};

const noop = (): void => undefined;

type MetricsParams = {
  readonly overview: ImpactOverview | null;
  readonly isLoading: boolean;
};

export const overviewMetricsOf = ({ overview, isLoading }: MetricsParams) => ({
  overview: { data: isLoading ? null : overview, error: null },
  pullRequests: { data: isLoading ? null : PULL_REQUESTS, error: null },
  reviews: { data: isLoading ? null : REVIEWS, error: null },
  externalTasks: { data: isLoading ? null : EXTERNAL_TASKS, error: null },
  agentDurations: { data: isLoading ? null : AGENT_DURATIONS, error: null },
  flowHealth: { data: isLoading ? null : FLOW_HEALTH, error: null },
  loading: { overview: isLoading, shipped: isLoading, flow: isLoading, efficiency: false },
  retry: noop,
});

const seedScene = (): void => {
  seedStudioChrome();
  useAppStore.setState({
    workspaces: [mockWorkspace({ id: WORKSPACE_ID, name: BRAND_WORKSPACE_NAME })],
    currentWorkspaceId: WORKSPACE_ID,
    navigate: studioOnlyNavigate(),
  });
};

export const FeaturesImpactOverviewScene = () => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    seedScene();
    setIsReady(true);
  }, []);

  if (!isReady) {
    return null;
  }

  const frame: PaneFrame = {
    title: 'Impact',
    meta: impactMeta({
      rangeLabel: '30 days',
      sessionCount: OVERVIEW.sessionCount,
      spentUsd: OVERVIEW.spendUsd ?? 0,
    }),
    actions: null,
    toolbar: (
      <SegmentedTabs
        ariaLabel="Impact window"
        options={IMPACT_WINDOW_OPTIONS}
        value="last30"
        onChange={noop}
        size="xs"
      />
    ),
    tabs: <ImpactTabs value="overview" onChange={noop} />,
    description: <PlaceMeaning place="impact" onOpenGuide={noop} />,
  };

  return (
    <StudioFrame
      target={{ place: 'impact', tool: null }}
      main={
        <StudioShell
          icon={CONCEPT_ICONS.impact}
          tone={CONCEPT_TONE.impact}
          title="Impact"
          closeLabel="Close impact"
          onClose={noop}
        >
          {() => (
            <div className="flex min-h-0 min-w-0 flex-1">
              <OverviewPanel
                frame={frame}
                requestNoun="pull requests"
                metrics={overviewMetricsOf({ overview: OVERVIEW, isLoading: false })}
                onOpenSession={noop}
                onStartSession={noop}
              />
            </div>
          )}
        </StudioShell>
      }
    />
  );
};
