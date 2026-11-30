import type { CalendarEvent, CalendarRoleEntry } from '@goodboy/types';
import { formatClock } from '../../shared/utils/time/formatClock';
import { calendarIdentity } from '../session/timeline/calendarIdentity';
import { eventKindOf } from './eventKindOf';
import { eventTitleOf } from './eventTitleOf';

export type HiddenRow = {
  readonly id: string;
  readonly start: string;
  readonly title: string;
  readonly color: string;
};

type Params = {
  readonly events: ReadonlyArray<CalendarEvent>;
  readonly roles: ReadonlyArray<CalendarRoleEntry>;
  readonly keys: ReadonlyArray<string>;
};

export const hiddenRowsOf = ({ events, roles, keys }: Params): ReadonlyArray<HiddenRow> =>
  events
    .filter((event) => keys.includes(event.id))
    .sort((first, second) => first.start - second.start)
    .map((event) => ({
      id: event.id,
      start: formatClock({ at: event.start }),
      title: eventTitleOf({ event, kind: eventKindOf({ event, roles }) }),
      color: calendarIdentity({ sourceId: event.sourceId, calendarId: event.calendarId }),
    }));
