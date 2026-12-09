import { useRef, type RefObject } from 'react';
import type { SessionId } from '@goodboy/types';
import { ErrorStrip, StatCardsSkeleton, PaneShell } from '@goodboy/ui';
import { loadStateOf } from '../../../../shared/lib/loadStateOf';
import type { ImpactMetrics } from '../../hooks/useImpactMetrics';
import { formatHours } from '../../utils/formatHours';
import { impactDelta } from '../../utils/impactDelta';
import { FlowPanel } from './FlowPanel';
import { KpiTile } from './KpiTile';
import { OverviewEmpty } from './OverviewEmpty';
import { ShippedPanel } from './ShippedPanel';
import type { PaneFrame } from '../../../../shared/types/paneFrame';
import { NOT_LOADED_HINT } from '../../../../shared/utils/unknownValue';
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

type ShowParams = {
  readonly section: RefObject<HTMLElement | null>;
};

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
  const health = flowHealth.data;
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
  const hasSections = loadState !== 'empty' && loadState !== 'loading';

  return (
    <PaneShell scroll="body" page="impact" {...frame}>
      <ErrorStrip labels={failed.labels} error={failed.error} onRetry={retryFailed} />
      {loadState === 'loading' ? <StatCardsSkeleton label="Loading impact metrics" /> : null}
      {loadState === 'empty' ? <OverviewEmpty onStartSession={onStartSession} /> : null}
      {data !== null && data.sessionCount > 0 ? (
        <div className="grid grid-cols-2 gap-default lg:grid-cols-3">
          <KpiTile
            label="Sessions"
            value={String(data.sessionCount)}
            hint={data.deletedSessionCount > 0 ? `${data.deletedSessionCount} deleted` : undefined}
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
            label="Median session"
            value={formatHours({ hours: data.medianSessionHours })}
            {...(health !== null && {
              hint: `slowest 10% ${formatHours({ hours: health.p90SessionHours })}`,
            })}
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
