import { cn, ICON_SIZE, ICON_WEIGHT, SelectableRow } from '@goodboy/ui';
import { Check } from '@goodboy/ui/icons';
import type { SessionId } from '@goodboy/types';
import type { ChangeFile } from '../../../../../file-versions/changeTurnsOf';
import { FileChangeFacts } from '../../../../../diff/FileChangeFacts';
import { useChangeSides } from '../../../../../file-versions/useChangeSides';

type Props = {
  readonly sessionId: SessionId;
  readonly file: ChangeFile;
  readonly turnNumber: number;
  readonly isSelected: boolean;
  readonly isViewed: boolean;
  readonly onSelect: () => void;
};

const COUNT_CLASS = 'shrink-0 text-meta tabular-nums';

export const ChangeRow = ({
  sessionId,
  file,
  turnNumber,
  isSelected,
  isViewed,
  onSelect,
}: Props) => {
  const { sides } = useChangeSides({ sessionId, file });
  const isRestored = file.restoreRunId !== null;
  const counts = sides.status === 'text' ? sides.changes : null;

  return (
    <li>
      <SelectableRow
        selected={isSelected}
        ariaCurrent={isSelected ? 'true' : undefined}
        ariaLabel={`${file.label}, reply ${turnNumber}`}
        onClick={onSelect}
        className="h-7 items-center gap-tight px-2 text-ui text-foreground"
      >
        <span className="flex size-4 shrink-0 items-center justify-center text-success">
          {isViewed ? (
            <Check
              size={ICON_SIZE.mark}
              weight={ICON_WEIGHT.check}
              role="img"
              aria-label="Viewed"
            />
          ) : null}
        </span>
        <span
          className={cn(
            'min-w-0 flex-1 truncate',
            isViewed && 'text-muted-foreground',
            file.change === 'deleted' && !isRestored && 'text-muted-foreground line-through',
          )}
        >
          {file.label}
        </span>
        {isRestored ? (
          <span className={cn(COUNT_CLASS, 'text-success')}>
            {file.change === 'added' ? 'Removed' : 'Restored'}
          </span>
        ) : null}
        <FileChangeFacts status={file.change} counts={isRestored ? null : counts} />
      </SelectableRow>
    </li>
  );
};
