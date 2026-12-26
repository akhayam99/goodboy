import { countNoun } from '../../../../shared/utils/countNoun';
import type { FilesFact } from '../../filesFact';

type Props = {
  readonly fact: FilesFact;
};

export const ChangeSize = ({ fact }: Props) =>
  fact.count === null || fact.count === 0 ? null : (
    <p
      data-change-size=""
      className="flex min-w-0 items-baseline gap-default text-heading tabular-nums text-foreground"
    >
      <span>{countNoun({ count: fact.count, one: 'file' })}</span>
      {fact.diff === null ? null : (
        <span className="flex shrink-0 gap-tight">
          <span className="text-success">{`+${fact.diff.additions}`}</span>
          <span className="text-danger">{`−${fact.diff.deletions}`}</span>
        </span>
      )}
    </p>
  );
