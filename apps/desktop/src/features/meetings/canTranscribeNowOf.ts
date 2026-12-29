import type { CalendarEvent } from '@goodboy/types';
import { isOffered } from '../../shared/platform/isOffered';

type Params = {
  readonly event: CalendarEvent;
  readonly now: number;
};

export const canTranscribeNowOf = ({ event, now }: Params): boolean =>
  isOffered({ thing: 'transcripts' }) &&
  !event.isAllDay &&
  !event.isBusyOnly &&
  event.status !== 'cancelled' &&
  event.start <= now &&
  event.end > now &&
  (event.callLink !== null || event.attendees.length > 0);
