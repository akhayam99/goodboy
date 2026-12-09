import { Button } from '@goodboy/ui';
import { actionButtonLookOf } from '../../../actions/actionButtonLookOf';
import { useNow } from '../../../../shared/hooks/useNow';
import { useAppStore } from '../../../../store';
import type { PendingStop } from '../../../../store/slices/monitoring/types';

type Props = {
  readonly stop: PendingStop;
  readonly hasStopNow: boolean;
};

export const PendingStopLine = ({ stop, hasStopNow }: Props) => {
  const now = useNow(1_000);
  const cancelStop = useAppStore((state) => state.cancelStop);
  const stopNow = useAppStore((state) => state.stopNow);
  const seconds = Math.max(1, Math.ceil((stop.endsAt - now) / 1000));

  return (
    <div
      role="status"
      data-pending-stop={stop.pid}
      className="flex min-h-8 min-w-0 flex-1 items-center justify-between gap-tight text-meta"
    >
      <span className="min-w-0 truncate text-foreground">
        Stopping {stop.name} in {seconds} s
      </span>
      <span className="flex shrink-0 items-center gap-tight">
        {hasStopNow ? (
          <Button
            size="xs"
            {...actionButtonLookOf({ verb: 'Stop now', variant: 'ghost' })}
            onClick={() => void stopNow({ pid: stop.pid })}
          >
            Stop now
          </Button>
        ) : null}
        <Button size="xs" variant="secondary" onClick={() => cancelStop({ pid: stop.pid })}>
          Cancel
        </Button>
      </span>
    </div>
  );
};
