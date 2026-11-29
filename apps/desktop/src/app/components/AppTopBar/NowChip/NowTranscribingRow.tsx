import { Button, StatusDot, TruncatedText } from '@goodboy/ui';
import { actionButtonLookOf } from '../../../../features/actions/actionButtonLookOf';
import { useMeetingFacts } from '../../../../features/calendar/chip/hooks/useMeetingFacts';
import { formatRecordingClock } from '../../../../features/meeting-recorder/formatRecordingClock';

type OpenParams = {
  readonly meetingKey: string;
};

type Props = {
  readonly meetingKey: string;
  readonly clockMs: number;
  readonly onOpen: (params: OpenParams) => void;
};

const OPEN = actionButtonLookOf({ verb: 'Open meeting', variant: 'ghost' });

export const NowTranscribingRow = ({ meetingKey, clockMs, onOpen }: Props) => {
  const { title } = useMeetingFacts({ meetingKey });
  return (
    <li className="flex min-h-8 min-w-0 items-center gap-2 px-3">
      <StatusDot tone="danger" size="sm" />
      <TruncatedText className="min-w-0 flex-1 text-meta text-foreground">{title}</TruncatedText>
      <span className="shrink-0 text-meta tabular-nums text-muted-foreground">
        {formatRecordingClock({ ms: clockMs })}
      </span>
      <Button
        variant={OPEN.variant}
        intent={OPEN.intent}
        size="xs"
        aria-label={`Open ${title}`}
        onClick={() => onOpen({ meetingKey })}
      >
        Open meeting
      </Button>
    </li>
  );
};
