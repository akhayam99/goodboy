import { CAL_LINE_MINUTES, type WeekGridLine } from '@goodboy/ui';
import type { ReminderEntry } from '@goodboy/types';
import { formatClock } from '../../shared/utils/time/formatClock';
import { captureAtOf } from '../capture/captureAtOf';
import { noteTitleOf } from '../capture/noteTitleOf';
import { clockOnDay } from '../capture/repeat/clockOnDay';
import { isRepeatDay } from '../capture/repeat/isRepeatDay';
import { repeatStateOf } from '../capture/repeat/repeatStateOf';
import { dayStartOf } from './dayStartOf';

type Params = {
  readonly entries: ReadonlyArray<ReminderEntry>;
  readonly dayStart: number;
  readonly now: number;
};

type Timed = {
  readonly entry: ReminderEntry;
  readonly at: number;
  readonly minute: number;
};

type EntryTimesParams = {
  readonly entry: ReminderEntry;
  readonly dayStart: number;
  readonly now: number;
};

type GroupParams = {
  readonly group: ReadonlyArray<Timed>;
};

type TimeParams = {
  readonly at: number;
};

type TextParams = {
  readonly text: string;
};

const HOUR_MINUTES = 60;
const LAST_MINUTE = 24 * HOUR_MINUTES - CAL_LINE_MINUTES;
const SHOWN_LETTERS = 120;
const SHOWN_TITLES = 3;

export const CALENDAR_LINES_KEY = 'several:';

const minuteOf = ({ at }: TimeParams): number => {
  const date = new Date(at);
  return Math.min(date.getHours() * HOUR_MINUTES + date.getMinutes(), LAST_MINUTE);
};

const shortTitleOf = ({ text }: TextParams): string =>
  text.length > SHOWN_LETTERS ? `${text.slice(0, SHOWN_LETTERS).trimEnd()}...` : text;

const timesOf = ({ entry, dayStart, now }: EntryTimesParams): ReadonlyArray<number> => {
  if (entry.doneAt !== null) {
    return [];
  }
  const at = captureAtOf({ entry, now });
  const state = repeatStateOf({ entry, now });
  if (at === null || state === null || entry.dueAt === null) {
    return at === null ? [] : [at];
  }
  const day = new Date(dayStart);
  const { rule } = state;
  const again = clockOnDay({ day, minutes: rule.minutes });
  const isAgain = again > at && isRepeatDay({ pattern: rule, anchor: new Date(entry.dueAt), day });
  return isAgain ? [at, again] : [at];
};

const weekLineOf = ({ group }: GroupParams): ReadonlyArray<WeekGridLine> => {
  const [first] = group;
  if (first === undefined) {
    return [];
  }
  const titles = group.map(({ entry }) => shortTitleOf({ text: noteTitleOf({ words: entry }) }));
  const clock = formatClock({ at: first.at });
  if (group.length === 1) {
    const [title = ''] = titles;
    return [
      {
        key: first.entry.id,
        title,
        minute: first.minute,
        tooltip: `${title}, ${clock}`,
        ariaLabel: `${clock} Reminder: ${title}`,
        isRepeated: first.entry.repeatRule !== null,
      },
    ];
  }
  const title = `${group.length} reminders`;
  const more = group.length - SHOWN_TITLES;
  const names = [...titles.slice(0, SHOWN_TITLES), ...(more > 0 ? [`and ${more} more`] : [])].join(
    ', ',
  );
  return [
    {
      key: `${CALENDAR_LINES_KEY}${first.entry.id}`,
      title,
      minute: first.minute,
      tooltip: `${clock} ${names}`,
      ariaLabel: `${clock} ${title}: ${names}`,
      isRepeated: false,
    },
  ];
};

export const calendarLinesOf = ({
  entries,
  dayStart,
  now,
}: Params): ReadonlyArray<WeekGridLine> => {
  const dayEnd = dayStartOf({ at: dayStart, dayOffset: 1 });
  const timed = entries
    .flatMap((entry): ReadonlyArray<Timed> =>
      timesOf({ entry, dayStart, now })
        .filter((at) => at > now && at >= dayStart && at < dayEnd)
        .map((at) => ({ entry, at, minute: minuteOf({ at }) })),
    )
    .sort((one, two) =>
      one.at === two.at ? one.entry.createdAt - two.entry.createdAt : one.at - two.at,
    );
  const groups: Array<Array<Timed>> = [];
  for (const line of timed) {
    const open = groups.at(-1);
    const start = open?.[0]?.minute;
    if (open !== undefined && start !== undefined && line.minute - start < CAL_LINE_MINUTES) {
      open.push(line);
      continue;
    }
    groups.push([line]);
  }
  return groups.flatMap((group) => weekLineOf({ group }));
};
