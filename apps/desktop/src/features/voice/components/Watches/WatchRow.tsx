import { Button, ICON_SIZE } from '@goodboy/ui';
import { Eye } from '@goodboy/ui/icons';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { useAppStore } from '../../../../store';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { useNow } from '../../../../shared/hooks/useNow';
import { endsTextOf } from '../../watch/endsTextOf';
import { thenTextOf } from '../../watch/thenTextOf';
import { waitsForTextOf } from '../../watch/waitsForTextOf';

type Props = {
  readonly id: string;
};

const CLOCK_MS = 60_000;
const STOP_WATCHING = 'Stop watching';

export const WatchRow = ({ id }: Props) => {
  const watch = useAppStore((state) => state.voiceWatches[id]);
  const now = useNow(CLOCK_MS);
  const { pendingKeys, run } = usePendingAction();
  if (watch === undefined) {
    return null;
  }
  const label = watch.condition.ref.label;
  return (
    <li
      data-voice-watch={watch.state}
      className="flex min-w-0 items-center gap-tight rounded-lg bg-subtle px-default py-2"
    >
      <Eye size={ICON_SIZE.row} className="shrink-0 text-info" aria-hidden />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-ui text-foreground">
          {`Waiting for ${waitsForTextOf({ condition: watch.condition }).toLowerCase()}`}
        </span>
        <span className="truncate text-meta text-faint-foreground">
          {`Then: ${thenTextOf({ thenStep: watch.thenStep }).toLowerCase()} · ${endsTextOf({ expiresAt: watch.expiresAt, now }).toLowerCase()}`}
        </span>
      </span>
      <Button
        variant="quiet"
        size="sm"
        intent={actionIntentOf({ verb: STOP_WATCHING })}
        aria-label={`${STOP_WATCHING} ${label}`}
        isBusy={pendingKeys.has(id)}
        onClick={() => {
          void run({
            key: id,
            failureTitle: `${STOP_WATCHING} ${label}`,
            task: () =>
              useAppStore.getState().moveVoiceWatchState({ id, from: 'waiting', to: 'stopped' }),
          });
        }}
      >
        {STOP_WATCHING}
      </Button>
    </li>
  );
};
