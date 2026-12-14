import { Button, StatusDot } from '@goodboy/ui';
import { actionButtonLookOf } from '../actions/actionButtonLookOf';
import type { Meeting } from '@goodboy/types';
import { useMeetingBar } from './hooks/useMeetingBar';

type Props = {
  readonly meeting: Meeting;
  readonly minutes: number | null;
  readonly size: 'xs' | 'sm';
};

export const EventTranscriptLive = ({ meeting, minutes, size }: Props) => {
  const bar = useMeetingBar({ meeting, minutes });
  const { view } = bar;
  const stop = view.actions.find((action) => action.key === 'stop');
  const look =
    stop === undefined ? null : actionButtonLookOf({ verb: stop.label, variant: stop.variant });

  return (
    <span data-event-transcript={view.moment} className="flex min-w-0 items-center gap-tight">
      {view.dot === null ? null : <StatusDot tone={view.dot} size="sm" pulsing={view.isPulsing} />}
      <span role="status" className="min-w-0 truncate text-ui tabular-nums text-foreground">
        {view.text}
      </span>
      {stop === undefined || look === null ? null : (
        <Button
          variant={look.variant}
          intent={look.intent}
          size={size}
          disabled={bar.isBusy}
          onClick={() => bar.run({ key: stop.key })}
        >
          {stop.label}
        </Button>
      )}
    </span>
  );
};
