type Props = {
  readonly additions: number;
  readonly deletions: number;
};

export const Delta = ({ additions, deletions }: Props) => (
  <span
    data-slot="tree-delta"
    className="grid shrink-0 grid-cols-[2.5rem_2.5rem] text-right text-meta tabular-nums"
  >
    <span className="truncate text-success">{additions === 0 ? '' : `+${additions}`}</span>
    <span className="truncate text-danger">{deletions === 0 ? '' : `−${deletions}`}</span>
  </span>
);
