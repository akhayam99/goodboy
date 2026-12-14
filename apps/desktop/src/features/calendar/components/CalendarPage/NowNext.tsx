import type { CalendarEvent } from '@goodboy/types';
import { Button, StatusDot } from '@goodboy/ui';
import { EventTranscript } from '../../../meetings/EventTranscript';
import { useIsEventJoined } from '../../chip/hooks/useIsEventJoined';
import { useJoinEvent } from '../../hooks/useJoinEvent';
import type { NowNextLine } from '../../nowNextOf';

type Props = {
  readonly line: NowNextLine;
  readonly events: ReadonlyArray<CalendarEvent>;
};

export const NowNext = ({ line, events }: Props) => {
  const onJoin = useJoinEvent({ events });
  const { join, transcribe } = line;
  const isJoined = useIsEventJoined({ eventId: transcribe?.id ?? null });
  const transcribed =
    transcribe === null ? undefined : events.find((event) => event.id === transcribe.id);
  return (
    <div
      data-now-next={line.kind}
      aria-label="Now and next"
      role="group"
      className="flex min-w-0 items-center gap-default"
    >
      {line.kind === 'live' ? <StatusDot tone="primary" size="sm" pulsing /> : null}
      {line.lead === '' ? null : (
        <span className="shrink-0 text-meta text-muted-foreground">{line.lead}</span>
      )}
      <span className="min-w-0 truncate text-body text-foreground">{line.title}</span>
      {line.facts === '' ? null : (
        <span className="min-w-0 truncate text-meta text-muted-foreground">{line.facts}</span>
      )}
      {join === null ? null : (
        <Button
          size="xs"
          variant={join.isFilled && !isJoined ? 'primary' : 'secondary'}
          aria-label={`Join ${join.title}, now and next`}
          data-now-next-join=""
          onClick={() => onJoin({ key: join.id })}
        >
          Join call
        </Button>
      )}
      {transcribed === undefined ? null : (
        <EventTranscript event={transcribed} size="xs" isPrimary={isJoined} />
      )}
    </div>
  );
};
