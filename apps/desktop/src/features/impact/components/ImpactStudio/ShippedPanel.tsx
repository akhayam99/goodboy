import type { ExternalTaskOutcomes, PullRequestOutcomes, ReviewOutcomes } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import type { RefObject } from 'react';
import { EmptyState, SectionHeader, StatCardsSkeleton } from '@goodboy/ui';
import type { QueryResult } from '../../../../shared/types/queryResult';
import { formatHours } from '../../utils/formatHours';
import { PullRequestRow } from './PullRequestRow';
import { SessionRows } from './SessionRows';
import { StackedBar } from './StackedBar';
import { TrendStatCard } from './TrendStatCard';
import { StudioWidget } from '@goodboy/ui';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../../shared/components/conceptIcons';
import { UNKNOWN_VALUE } from '../../../../shared/utils/unknownValue';
import { valueOrUnknown } from '../../../../shared/utils/valueOrUnknown';

const FUNNEL_ROWS = 5;

type Props = {
  readonly sectionRef: RefObject<HTMLElement | null>;
  readonly requestNoun: string;
  readonly pullRequests: QueryResult<PullRequestOutcomes>;
  readonly reviews: QueryResult<ReviewOutcomes>;
  readonly externalTasks: QueryResult<ExternalTaskOutcomes>;
  readonly isLoading: boolean;
  readonly onOpenSession: (sessionId: SessionId) => void;
};

export const ShippedPanel = ({
  sectionRef,
  requestNoun,
  pullRequests,
  reviews,
  externalTasks,
  isLoading,
  onOpenSession,
}: Props) => {
  const prs = pullRequests.data;
  const reviewData = reviews.data;
  const tasks = externalTasks.data;
  const totalReviews = reviewData?.resolutionDurationsHours.length ?? 0;
  const fastReviews = reviewData?.resolutionDurationsHours.filter((hours) => hours < 1).length ?? 0;
  const sameDayReviews =
    reviewData?.resolutionDurationsHours.filter((hours) => hours >= 1 && hours < 24).length ?? 0;
  const slowReviews = Math.max(totalReviews - fastReviews - sameDayReviews, 0);
  return (
    <section ref={sectionRef} aria-label="Shipped" className="flex scroll-mt-4 flex-col gap-tight">
      <SectionHeader label="Shipped" headingLevel={2} />
      {isLoading && prs === null && reviewData === null && tasks === null ? (
        <StatCardsSkeleton label="Loading impact metrics" />
      ) : null}
      <div className="flex flex-col gap-default">
        <div className="grid grid-cols-2 gap-default">
          <TrendStatCard
            label={`Open ${requestNoun}`}
            value={valueOrUnknown({ value: prs?.open })}
            current={prs?.open ?? null}
            previous={prs?.previousOpen ?? null}
          />
          <TrendStatCard
            label="Median resolve"
            value={
              reviewData === null
                ? UNKNOWN_VALUE
                : formatHours({ hours: reviewData.medianResolveHours })
            }
            current={reviewData === null ? null : (reviewData.medianResolveHours ?? 0)}
            previous={null}
            lowerIsBetter
          />
        </div>
        <div className="grid grid-cols-1 gap-default lg:grid-cols-2">
          <StudioWidget label="PR funnel">
            <div className="flex flex-col gap-tight">
              {prs?.entries.slice(0, FUNNEL_ROWS).map((entry) => (
                <PullRequestRow
                  key={`${entry.sessionId}-${entry.number}`}
                  entry={entry}
                  onOpenSession={onOpenSession}
                />
              ))}
              {prs !== null && prs.entries.length === 0 ? (
                <EmptyState
                  size="section"
                  icon={CONCEPT_ICONS.pr}
                  tone={CONCEPT_TONE.pr}
                  title={`No ${requestNoun} in this window`}
                />
              ) : null}
            </div>
          </StudioWidget>
          <StudioWidget label="Review throughput">
            <StackedBar
              heading="Review throughput"
              segments={[
                {
                  key: 'fast',
                  tone: 'success',
                  share: totalReviews > 0 ? (fastReviews / totalReviews) * 100 : 0,
                  label: 'Under one hour',
                  value: String(fastReviews),
                },
                {
                  key: 'day',
                  tone: 'warning',
                  share: totalReviews > 0 ? (sameDayReviews / totalReviews) * 100 : 0,
                  label: 'Within one day',
                  value: String(sameDayReviews),
                },
                {
                  key: 'slow',
                  tone: 'danger',
                  share: totalReviews > 0 ? (slowReviews / totalReviews) * 100 : 0,
                  label: 'Over one day',
                  value: String(slowReviews),
                },
              ]}
            />
          </StudioWidget>
          <StudioWidget label="Hot files">
            <div className="flex flex-col gap-tight">
              {reviewData?.hotFiles.map((file) => (
                <div key={file.filePath} className="flex items-center gap-default text-meta">
                  <span className="min-w-0 flex-1 truncate font-mono">{file.filePath}</span>
                  <span className="tabular-nums text-muted-foreground">{file.comments}</span>
                </div>
              ))}
            </div>
          </StudioWidget>
          <StudioWidget label="Linked issues">
            <div className="flex flex-col gap-tight text-meta">
              <div className="flex items-center gap-default">
                <span className="min-w-0 flex-1">Linked later</span>
                <span className="tabular-nums">{valueOrUnknown({ value: tasks?.linked })}</span>
              </div>
              <div className="flex items-center gap-default">
                <span className="min-w-0 flex-1">Started from an issue</span>
                <span className="tabular-nums">{valueOrUnknown({ value: tasks?.launched })}</span>
              </div>
            </div>
            <SessionRows
              sessions={tasks?.sessions ?? []}
              valueLabel=""
              formatValue={(value) => (value > 0 ? 'started from an issue' : 'linked later')}
              onOpenSession={onOpenSession}
            />
          </StudioWidget>
        </div>
      </div>
    </section>
  );
};
