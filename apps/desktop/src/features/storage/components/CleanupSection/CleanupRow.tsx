import { SelectionCheckbox, Skeleton, cn } from '@goodboy/ui';
import { Button } from '@goodboy/ui';
import type { CleanupFailure, CleanupItem } from '../../../../store/slices/cleanup/types';
import { formatBytes } from '../../../../shared/utils/formatBytes';
import { NAMES } from '../../../../shared/utils/names';

type IdParams = {
  readonly id: string;
};

type FailureParams = {
  readonly failure: CleanupFailure;
};

type Props = {
  readonly item: CleanupItem;
  readonly isChecked: boolean;
  readonly isRunning: boolean;
  readonly failure: CleanupFailure | undefined;
  readonly onToggle: (params: IdParams) => void;
  readonly onRetry: (params: IdParams) => void;
};

const failureLine = ({ failure }: FailureParams): string => {
  const moved = failure.moved.length === 0 ? '' : ` Moved: ${failure.moved.join(', ')}.`;
  const stayed = failure.stayed.length === 0 ? '' : ` Stayed: ${failure.stayed.join(', ')}.`;
  return `${failure.message}.${moved}${stayed}`;
};

export const CleanupRow = ({ item, isChecked, isRunning, failure, onToggle, onRetry }: Props) => (
  <div
    data-testid="cleanup-row"
    data-id={item.id}
    className={cn(
      'group/select-row flex items-start gap-3 rounded-sm px-2 py-2 text-body hover:bg-hover',
      isRunning && 'opacity-60',
    )}
  >
    <SelectionCheckbox
      isAlwaysShown
      checked={isChecked}
      disabled={isRunning}
      label={`Select ${item.label}`}
      onToggle={() => onToggle({ id: item.id })}
    />
    <div className="flex min-w-0 flex-1 flex-col">
      <span className="truncate text-foreground">{item.label}</span>
      <span className="truncate text-meta text-faint-foreground">{item.why}</span>
      {failure === undefined ? null : (
        <span role="alert" className="text-meta text-danger">
          {failureLine({ failure })}
        </span>
      )}
    </div>
    {failure === undefined ? null : (
      <Button
        variant="secondary"
        size="sm"
        disabled={isRunning}
        onClick={() => onRetry({ id: item.id })}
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
