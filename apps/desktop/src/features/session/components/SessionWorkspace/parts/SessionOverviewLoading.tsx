import { ErrorStrip, PAGE_MEASURE, PageColumn, PANE_RHYTHM } from '@goodboy/ui';
import { useSettleElapsed } from '../../../hooks/useSettleElapsed';
import { SessionOverviewSkeleton } from './SessionOverviewSkeleton';

const OVERVIEW_SETTLE_MS = 10_000;

const RETRY_SENTENCE = 'Retry, or reopen it from the board.';

type Props = {
  readonly isFreshLayout: boolean;
  readonly agentsError: string | null;
  readonly onRetry: () => void;
};

export const SessionOverviewLoading = ({ isFreshLayout, agentsError, onRetry }: Props) => {
  const hasSettleElapsed = useSettleElapsed({ ms: OVERVIEW_SETTLE_MS });

  if (!hasSettleElapsed) {
    return (
      <div className="flex h-full min-h-0 flex-col">
        <div className="min-h-0 flex-1">
          <SessionOverviewSkeleton isFreshLayout={isFreshLayout} />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <PageColumn width={PAGE_MEASURE.overview} className={PANE_RHYTHM.headerInset}>
        <ErrorStrip
          labels={[agentsError === null ? 'this session' : "this session's agents"]}
          error={new Error(agentsError ?? RETRY_SENTENCE)}
          onRetry={onRetry}
        />
      </PageColumn>
    </div>
  );
};
