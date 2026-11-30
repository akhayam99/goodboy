import type { CalendarEvent, CalendarRoleEntry } from '@goodboy/types';
import { eventsWithRoles } from '../../../../store/slices/calendar/eventsWithRoles';
import { joinFacts } from '../../../../shared/utils/joinFacts';
import { calendarRowsOf } from '../../../calendar/calendarRowsOf';
import type { ChipCall } from '../../../calendar/chip/callChipTypes';
import { callsOf } from '../../../calendar/chip/callsOf';
import { dayStartOf } from '../../../calendar/dayStartOf';

type Params = {
  readonly events: ReadonlyArray<CalendarEvent>;
  readonly roles: ReadonlyArray<CalendarRoleEntry>;
  readonly now: number;
  readonly needsYou: number;
};

type NeedsParams = {
  readonly count: number;
};

export type NextUp =
  | Readonly<{ kind: 'none' }>
  | Readonly<{
      kind: 'meeting';
      id: string;
      title: string;
      when: string;
      day: number;
      call: ChipCall | null;
      needs: string;
    }>;

const needsLineOf = ({ count }: NeedsParams): string => {
  if (count === 0) {
    return 'Nothing needs you';
  }
  return count === 1 ? '1 session needs you' : `${count} sessions need you`;
};

export const nextUpOf = ({ events, roles, now, needsYou }: Params): NextUp => {
  const visible = eventsWithRoles({ events, roles });
  const row = calendarRowsOf({ events: visible, roles, now }).find(
    (candidate) => candidate.kind === 'event' && !candidate.event.isAllDay && !candidate.isEnded,
  );
  if (row === undefined) {
    return { kind: 'none' };
  }
  const call = callsOf({ events, roles, now }).find((candidate) => candidate.id === row.id);
  return {
    kind: 'meeting',
    id: row.id,
    title: row.title,
    when: joinFacts({ facts: [row.state, row.start] }),
    day: dayStartOf({ at: row.event.start }),
    call: call !== undefined && call.isLinkTrusted ? call : null,
    needs: needsLineOf({ count: needsYou }),
  };
};
