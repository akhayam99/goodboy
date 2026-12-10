import { Button } from '@goodboy/ui';
import { actionButtonLookOf } from '../../../actions/actionButtonLookOf';
import { useNow } from '../../../../shared/hooks/useNow';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { useAppStore } from '../../../../store';
import type { PendingStop } from '../../../../store/slices/monitoring/types';

const STOP_NOW_KEY = 'stop-now';

type Props = {
  readonly stop: PendingStop;
  readonly hasStopNow: boolean;
};

export const PendingStopLine = ({ stop, hasStopNow }: Props) => {
  const now = useNow(1_000);
  const cancelStop = useAppStore((state) => state.cancelStop);
  const stopNow = useAppStore((state) => state.stopNow);
  const { pendingKeys, run } = usePendingAction();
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
            isBusy={pendingKeys.has(STOP_NOW_KEY)}
            onClick={() =>
              void run({
                key: STOP_NOW_KEY,
                failureTitle: "Couldn't stop the process",
                task: () => stopNow({ pid: stop.pid }),
              })
            }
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
