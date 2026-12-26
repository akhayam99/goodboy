import type { CalendarEvent, MailMessage } from '@goodboy/types';
import { formatIntl } from '../../../shared/utils/time/formatIntl';
import { freeGapsOf } from '../../calendar/freeGapsOf';
import { isPrivateMail } from './isPrivateMail';
import { mailAskedMomentOf } from './mailAskedMomentOf';
import type { MailFreeTime } from './mailWorkTypes';

type Params = {
  readonly message: MailMessage;
  readonly events: ReadonlyArray<CalendarEvent>;
  readonly now: number;
};

const MEETING_MS = 30 * 60 * 1000;

export const mailFreeTimeOf = ({ message, events, now }: Params): MailFreeTime | null => {
  if (isPrivateMail({ message })) {
    return null;
  }
  const asked = mailAskedMomentOf({ message });
  if (asked === null || asked.from <= now) {
    return null;
  }
  const { from } = asked;
  const nextDay = new Date(from);
  nextDay.setHours(24, 0, 0, 0);
  const dayEnd = nextDay.getTime();
  const needed = asked.end !== null && asked.end > from ? asked.end - from : MEETING_MS;
  const busy = events
    .filter(
      (event) =>
        !event.isAllDay &&
        event.status !== 'cancelled' &&
        !event.attendees.some((guest) => guest.isYou && guest.status === 'declined'),
    )
    .map((event) => ({ start: event.start, end: event.end }));
  const [gap] = freeGapsOf({ busy, from, to: dayEnd, minMs: 1 });
  const isFree =
    gap !== undefined && gap.start === from && gap.end >= Math.min(from + needed, dayEnd);
  const isBusyAtStart = gap === undefined || gap.start > from;
  const to = isBusyAtStart ? (gap?.start ?? dayEnd) : gap.end;
  const day = formatIntl({
    at: from,
    options: { weekday: 'short', day: 'numeric', month: 'short' },
  });
  const clock = { hour: '2-digit', minute: '2-digit' } as const;
  const until = formatIntl({ at: to, options: clock });
  const freeLine = to === dayEnd ? 'free for the rest of the day' : `free until ${until}`;
  const busyLine = isBusyAtStart
    ? `busy until ${to === dayEnd ? 'the end of the day' : until}`
    : `free only until ${until}`;
  return {
    label: `${day}, ${formatIntl({ at: from, options: clock })}, ${isFree ? freeLine : busyLine}`,
    from,
    to,
    isFree,
  };
};
