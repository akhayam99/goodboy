import { SelectableRow, Skeleton } from '@goodboy/ui';
import { sentenceCase } from '../../../../../shared/utils/sentenceCase';
import { ARCHIVED_LANE } from '../../../../session/session-stage';

type Props = {
  readonly count: number | null;
  readonly isOpen: boolean;
  readonly onToggle: () => void;
};

const ROW = 'flex min-h-8 items-center gap-tight px-3 text-faint-foreground';

const LABEL = (
  <span className="min-w-0 flex-1 truncate text-ui">
    {sentenceCase({ text: ARCHIVED_LANE.label })}
  </span>
);

export const ArchiveRow = ({ count, isOpen, onToggle }: Props) => {
  if (count === null) {
    return (
      <div role="status" aria-label="Loading the archive" className={ROW}>
        {LABEL}
        <Skeleton className="h-3 w-6 rounded-sm" />
      </div>
    );
  }
  return (
    <SelectableRow
      selected={false}
      isExpanded={isOpen}
      onClick={onToggle}
      className={`${ROW} focus-visible:ring-inset`}
    >
      {LABEL}
      <span className="text-meta tabular-nums">{count}</span>
    </SelectableRow>
  );
};
