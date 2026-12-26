import type { RunGraphMade } from '../../../../auto/graph/runGraphTypes';
import { countWordOf } from './countWordOf';

type Props = {
  readonly made: Pick<
    RunGraphMade,
    'changedFileCount' | 'changedTotals' | 'pullRequest' | 'isPushed' | 'reportCount'
  >;
};

export const RunRowFacts = ({ made }: Props) => {
  const { changedFileCount, changedTotals, pullRequest, isPushed, reportCount } = made;
  return (
    <>
      {changedFileCount === 0 ? null : (
        <span data-run-fact="files" className="shrink-0 text-meta tabular-nums">
          {countWordOf({ count: changedFileCount, noun: 'file' })}
          {changedTotals === null ? null : (
            <>
              <span className="text-success">{` +${changedTotals.added}`}</span>
              <span className="text-danger">{` -${changedTotals.removed}`}</span>
            </>
          )}
        </span>
      )}
      {reportCount === 0 ? null : (
        <span data-run-fact="report" className="shrink-0 text-meta">
          {countWordOf({ count: reportCount, noun: 'report' })}
        </span>
      )}
      {pullRequest === null && !isPushed ? null : (
        <span data-run-fact="branch" className="shrink-0 text-meta">
          {pullRequest === null ? 'Pushed' : 'Pull request'}
        </span>
      )}
    </>
  );
};
