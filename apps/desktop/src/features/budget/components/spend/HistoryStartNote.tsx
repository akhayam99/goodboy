import { formatDate } from '../../../../shared/utils/time/formatDate';

type Props = {
  readonly startMs: number | null;
  readonly kept: 'spend' | 'turns';
};

export const HistoryStartNote = ({ startMs, kept }: Props) => {
  if (startMs === null) {
    return null;
  }
  return (
    <p className="text-meta text-faint-foreground">
      {`Counts ${kept} kept since ${formatDate({ at: startMs })}. Anything older isn't in these totals.`}
    </p>
  );
};
