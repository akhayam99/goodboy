import { Button } from '@goodboy/ui';
import type { ProviderRunId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { useNow } from '../../../../shared/hooks/useNow';
import { limitResetWordsOf } from '../../limitResetWordsOf';

type Props = {
  readonly runId: ProviderRunId;
};

const CONTINUE_KEY = 'limit.continue';

const CANCEL_KEY = 'limit.cancel';

export const LimitContinueAction = ({ runId }: Props) => {
  const stop = useAppStore((state) => state.limitStops[runId]);
  const continueAfterLimit = useAppStore((state) => state.continueAfterLimit);
  const cancelLimitContinue = useAppStore((state) => state.cancelLimitContinue);
  const pending = usePendingAction({ sessionId: stop?.sessionId ?? null });
  const nowMs = useNow(30_000, stop !== undefined);

  if (stop === undefined) {
    return null;
  }
  const isReset = stop.resetAtMs <= nowMs;
  const when = limitResetWordsOf({ resetAtMs: stop.resetAtMs, nowMs });
  if (stop.isScheduled) {
    return (
      <>
        <span className="text-meta text-muted-foreground">
          {isReset
            ? 'Continues in a moment'
            : `Continues ${when}, or when you next open this workspace`}
        </span>
        <Button
          size="sm"
          variant="ghost"
          isBusy={pending.pendingKeys.has(CANCEL_KEY)}
          onClick={() =>
            void pending.run({
              key: CANCEL_KEY,
              failureTitle: "Couldn't cancel the continuation",
              task: () => cancelLimitContinue({ runId }),
            })
          }
        >
          Cancel
        </Button>
      </>
    );
  }
  return (
    <Button
      size="sm"
      variant="secondary"
      isBusy={pending.pendingKeys.has(CONTINUE_KEY)}
      onClick={() =>
        void pending.run({
          key: CONTINUE_KEY,
          failureTitle: "Couldn't save the continuation",
          task: () => continueAfterLimit({ runId }),
        })
      }
    >
      {isReset ? 'Continue now' : `Continue ${when}`}
    </Button>
  );
};
