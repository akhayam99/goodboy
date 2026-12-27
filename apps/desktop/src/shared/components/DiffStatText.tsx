type Props = {
  readonly diff: {
    readonly additions: number;
    readonly deletions: number;
  };
};

export const DiffStatText = ({ diff }: Props) => (
  <span data-diff-stat="">
    <span className={diff.additions > 0 ? 'text-success' : ''}>{`+${diff.additions}`}</span>{' '}
    <span className={diff.deletions > 0 ? 'text-danger' : ''}>{`-${diff.deletions}`}</span>
  </span>
);
