import { Button } from '@goodboy/ui';
import { usePressed } from '../../../../shared/hooks/usePressed';
import { formatClock } from '../../../../shared/utils/time/formatClock';

type Props = {
  readonly since: number;
  readonly onRetry: () => Promise<void>;
};

export const TeamStaleLine = ({ since, onRetry }: Props) => {
  const { pressedKey, press } = usePressed();
  return (
    <div role="status" className="flex min-w-0 items-center gap-tight">
      <span className="min-w-0 truncate text-meta text-warning">
        {`Not updated since ${formatClock({ at: since })}`}
      </span>
      <Button
        variant="quiet"
        size="xs"
        isBusy={pressedKey === 'retry'}
        busyLabel="Retrying"
        onClick={() => void press({ key: 'retry', task: onRetry })}
      >
        Retry
      </Button>
    </div>
  );
};
