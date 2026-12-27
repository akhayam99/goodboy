type Props = {
  readonly added: number;
  readonly removed: number;
};

export const DiffTotals = ({ added, removed }: Props) =>
  added === 0 && removed === 0 ? null : (
    <span className="inline-flex shrink-0 gap-1 tabular-nums">
      {added === 0 ? null : <span className="text-success">{`+${added}`}</span>}
      {removed === 0 ? null : <span className="text-danger">{`-${removed}`}</span>}
    </span>
  );
