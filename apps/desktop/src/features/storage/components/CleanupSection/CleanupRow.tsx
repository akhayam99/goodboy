import { CircleAlert } from '@goodboy/ui/icons';
import { Button, ICON_SIZE, SelectionCheckbox, Skeleton, cn } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import type { CleanupFailure, CleanupItem } from '../../../../store/slices/cleanup/types';
import { formatBytes } from '../../../../shared/utils/formatBytes';
import { NAMES } from '../../../../shared/utils/names';

type FailureParams = {
  readonly failure: CleanupFailure;
};

type Props = {
  readonly item: CleanupItem;
};

const failureLine = ({ failure }: FailureParams): string => {
  const moved = failure.moved.length === 0 ? '' : ` Moved: ${failure.moved.join(', ')}.`;
  const stayed = failure.stayed.length === 0 ? '' : ` Stayed: ${failure.stayed.join(', ')}.`;
  return `${failure.message}.${moved}${stayed}`;
};

export const CleanupRow = ({ item }: Props) => {
  const isChecked = useAppStore((state) => state.cleanupUnticked[item.id] !== true);
  const isRunning = useAppStore((state) => state.cleanupRunning[item.id] === true);
  const isCleaning = useAppStore((state) => Object.keys(state.cleanupRunning).length > 0);
  const failure = useAppStore((state) => state.cleanupFailures[item.id]);
  const toggleCleanupItem = useAppStore((state) => state.toggleCleanupItem);
  const runCleanup = useAppStore((state) => state.runCleanup);
  return (
    <div
      data-testid="cleanup-row"
      data-id={item.id}
      className={cn(
        'group/select-row flex items-start gap-tight rounded-sm px-2 py-2 text-body hover:bg-hover',
        isRunning && 'opacity-60',
      )}
    >
      <SelectionCheckbox
        isAlwaysShown
        checked={isChecked}
        disabled={isRunning}
        label={`Select ${item.label}`}
        onToggle={() => toggleCleanupItem({ id: item.id })}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-foreground">{item.label}</span>
        <span className="truncate text-meta text-faint-foreground">{item.why}</span>
        {failure === undefined ? null : (
          <span role="alert" className="flex items-start gap-2 text-meta text-foreground">
            <span className="flex h-4 shrink-0 items-center">
              <CircleAlert size={ICON_SIZE.control} aria-hidden className="text-danger" />
            </span>
            <span className="min-w-0">{failureLine({ failure })}</span>
          </span>
        )}
      </div>
      {failure === undefined ? null : (
        <Button
          variant="secondary"
          size="sm"
          isBusy={isRunning}
          disabled={isCleaning}
          onClick={() => void runCleanup({ ids: [item.id] })}
        >
          {NAMES.retry}
        </Button>
      )}
      <span className="flex w-16 shrink-0 justify-end text-meta tabular-nums text-foreground">
        {isRunning ? (
          'Moving'
        ) : item.bytes === null ? (
          <Skeleton className="h-3 w-10" />
        ) : (
          formatBytes({ bytes: item.bytes })
        )}
      </span>
    </div>
  );
};
