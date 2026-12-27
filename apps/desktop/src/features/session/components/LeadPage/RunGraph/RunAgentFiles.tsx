import { countNoun } from '../../../../../shared/utils/countNoun';
import type { RunGraphMade } from '../../../../auto/graph/runGraphTypes';
import { DiffTotals } from '../../WorkEntryRow/DiffTotals';

type Props = {
  readonly made: Pick<RunGraphMade, 'changedFileCount' | 'changedTotals'>;
};

export const RunAgentFiles = ({ made }: Props) => {
  const { changedFileCount, changedTotals } = made;
  if (changedFileCount === 0) {
    return null;
  }
  return (
    <span
      data-run-fact="files"
      className="inline-flex shrink-0 gap-1 text-meta tabular-nums text-muted-foreground @max-[480px]/agents:hidden"
    >
      {countNoun({ count: changedFileCount, one: 'file' })}
      {changedTotals === null ? null : (
        <DiffTotals added={changedTotals.added} removed={changedTotals.removed} />
      )}
    </span>
  );
};
