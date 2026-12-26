import type { FoldCount } from './foldCountsOf';

type Props = {
  readonly counts: ReadonlyArray<FoldCount>;
};

export const FoldCounts = ({ counts }: Props) => (
  <span className="inline-flex flex-wrap gap-x-tight">
    {counts.map(({ text, className }) => (
      <span key={text} className={className}>
        {text}
      </span>
    ))}
  </span>
);
