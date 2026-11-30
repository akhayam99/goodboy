import { useRef, type RefObject } from 'react';
import type { SessionId } from '@goodboy/types';
import { ErrorStrip, StatCardsSkeleton, SectionHeader, PaneShell } from '@goodboy/ui';
import { loadStateOf } from '../../../../shared/lib/loadStateOf';
import type { ImpactMetrics } from '../../hooks/useImpactMetrics';
import { formatHours } from '../../utils/formatHours';
import { impactDelta } from '../../utils/impactDelta';
import { shippedSessions } from '../../utils/shippedSessions';
import { FlowPanel } from './FlowPanel';
import { KpiTile } from './KpiTile';
import { OverviewEmpty } from './OverviewEmpty';
import { ShippedPanel } from './ShippedPanel';
import { ShippedSessionRows } from './ShippedSessionRows';
import type { PaneFrame } from '../../../../shared/types/paneFrame';
import { NOT_LOADED_HINT, UNKNOWN_VALUE } from '../../../../shared/utils/unknownValue';
import { valueOrUnknown } from '../../../../shared/utils/valueOrUnknown';
import { failedReadsOf } from '../../../../shared/utils/failedReadsOf';

type OverviewMetrics = Pick<
  ImpactMetrics,
  | 'overview'
  | 'pullRequests'
  | 'reviews'
  | 'externalTasks'
  | 'agentDurations'
  | 'flowHealth'
  | 'loading'
  | 'retry'
>;

type Props = {
  readonly frame: PaneFrame;
  readonly requestNoun: string;
  readonly metrics: OverviewMetrics;
  readonly onOpenSession: (sessionId: SessionId) => void;
  readonly onStartSession: () => void;
};

type ShareParams = {
  readonly sessions: number | null;
  readonly orchestrated: number | null;
};

type ShowParams = {
  readonly section: RefObject<HTMLElement | null>;
};

const WORKFLOW_DEFINITION =
  'Sessions where a workflow, a subagent or a resolver did part of the work.';

const SHIPPED_LIMIT = 5;

const shareOf = ({ sessions, orchestrated }: ShareParams): number | null =>
  sessions === null || sessions === 0 ? null : (orchestrated ?? 0) / sessions;

const showSection = ({ section }: ShowParams): void => {
  const node = section.current;
  if (node === null || typeof node.scrollIntoView !== 'function') {
    return;
  }
  node.scrollIntoView({ block: 'start', behavior: 'smooth' });
};

export const OverviewPanel = ({
  frame,
  requestNoun,
  metrics,
  onOpenSession,
  onStartSession,
}: Props) => {
  const shippedRef = useRef<HTMLElement>(null);
  const flowRef = useRef<HTMLElement>(null);
  const { overview, pullRequests, reviews, externalTasks, agentDurations, flowHealth } = metrics;
  const data = overview.data;
  const loadState = loadStateOf({
    hasLoaded: data !== null,
    isLoading: metrics.loading.overview || metrics.loading.shipped,
    error: overview.error,
    count: data?.sessionCount ?? 0,
  });
  const prs = pullRequests.data;
  const reviewData = reviews.data;
  const share =
    data === null
      ? null
      : shareOf({ sessions: data.sessionCount, orchestrated: data.orchestratedSessions });
  const previousShare =
    data === null
      ? null
      : shareOf({
          sessions: data.previousSessionCount,
          orchestrated: data.previousOrchestratedSessions,
        });
  const failed = failedReadsOf({
    reads: [
      { label: 'impact metrics', error: overview.error },
      { label: 'pull requests', error: pullRequests.error },
      { label: 'review throughput', error: reviews.error },
      { label: 'linked issues', error: externalTasks.error },
      { label: 'agent duration', error: agentDurations.error },
      { label: 'flow health', error: flowHealth.error },
    ],
  });
  const retryFailed = () => {
    if (overview.error !== null) {
      metrics.retry('overview');
    }
    if (pullRequests.error !== null || reviews.error !== null || externalTasks.error !== null) {
      metrics.retry('shipped');
    }
    if (agentDurations.error !== null || flowHealth.error !== null) {
      metrics.retry('flow');
    }
  };
  const shipped =
    prs === null || data === null
      ? []
      : shippedSessions({ entries: prs.entries, durations: data.sessions, limit: SHIPPED_LIMIT });
  const hasSections = loadState !== 'empty' && loadState !== 'loading';

  return (
    <PaneShell scroll="body" page="impact" {...frame}>
      <ErrorStrip labels={failed.labels} error={failed.error} onRetry={retryFailed} />
      {loadState === 'loading' ? <StatCardsSkeleton label="Loading impact metrics" /> : null}
      {loadState === 'empty' ? <OverviewEmpty onStartSession={onStartSession} /> : null}
      {data !== null && data.sessionCount > 0 ? (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <KpiTile
              label="Sessions"
              value={String(data.sessionCount)}
              hint={
                data.deletedSessionCount > 0 ? `${data.deletedSessionCount} deleted` : undefined
              }
              delta={null}
              onSelect={() => showSection({ section: flowRef })}
            />
            <KpiTile
              label={`Merged ${requestNoun}`}
              value={valueOrUnknown({ value: prs?.merged })}
              {...(prs === null && { hint: NOT_LOADED_HINT })}
              delta={
                prs === null
                  ? null
                  : impactDelta({
                      current: prs.merged,
                      previous: prs.previousMerged,
                      unit: 'count',
                    })
              }
              onSelect={() => showSection({ section: shippedRef })}
            />
            <KpiTile
              label="Reviews resolved"
              value={valueOrUnknown({ value: reviewData?.commentsResolved })}
              {...(reviewData === null && { hint: NOT_LOADED_HINT })}
              delta={
                reviewData === null
                  ? null
                  : impactDelta({
                      current: reviewData.commentsResolved,
                      previous: reviewData.previousCommentsResolved,
                      unit: 'count',
                    })
              }
              onSelect={() => showSection({ section: shippedRef })}
            />
            <KpiTile
              label="Run by workflows"
              value={share === null ? UNKNOWN_VALUE : `${Math.round(share * 100)}%`}
              title={WORKFLOW_DEFINITION}
              delta={
                share === null
                  ? null
                  : impactDelta({
                      current: share * 100,
                      previous: previousShare === null ? null : previousShare * 100,
                      unit: 'points',
                    })
              }
              onSelect={() => showSection({ section: flowRef })}
            />
            <KpiTile
              label="Median session"
              value={formatHours({ hours: data.medianSessionHours })}
              delta={
                data.medianSessionHours === null
                  ? null
                  : impactDelta({
                      current: data.medianSessionHours,
                      previous: data.previousMedianSessionHours,
                      unit: 'hours',
                      isLowerBetter: true,
                    })
              }
              onSelect={() => showSection({ section: flowRef })}
            />
          </div>
          {shipped.length > 0 ? (
            <section className="flex flex-col gap-2">
              <SectionHeader label="Sessions that shipped the most" headingLevel={2} />
              <ShippedSessionRows sessions={shipped} onOpenSession={onOpenSession} />
            </section>
          ) : null}
        </>
      ) : null}
      {hasSections ? (
        <>
          <ShippedPanel
            sectionRef={shippedRef}
            requestNoun={requestNoun}
            pullRequests={pullRequests}
            reviews={reviews}
            externalTasks={externalTasks}
            isLoading={metrics.loading.shipped}
            onOpenSession={onOpenSession}
          />
          <FlowPanel
            sectionRef={flowRef}
            agentDurations={agentDurations}
            flowHealth={flowHealth}
            isLoading={metrics.loading.flow}
            onOpenSession={onOpenSession}
          />
        </>
      ) : null}
    </PaneShell>
  );
};
