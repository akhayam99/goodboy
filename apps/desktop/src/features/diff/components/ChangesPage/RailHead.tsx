import type { ReactNode } from 'react';
import type { FilesFact } from '../../filesFact';

type Props = {
  readonly scope: ReactNode;
  readonly fact: FilesFact;
};

export const RailHead = ({ scope, fact }: Props) => (
  <div className="flex min-w-0 flex-1 items-center justify-between gap-tight">
    {scope}
    {fact.diff === null ? null : (
      <span data-diff-stat="" className="flex shrink-0 gap-1 text-meta tabular-nums">
        <span className="text-success">{`+${fact.diff.additions}`}</span>
        <span className="text-danger">{`-${fact.diff.deletions}`}</span>
      </span>
    )}
  </div>
);
