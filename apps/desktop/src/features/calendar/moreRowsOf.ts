import type { WeekGridDay } from '@goodboy/ui';
import { formatDuration } from '../../shared/utils/time/formatDuration';

export type MoreRow = {
  readonly key: string;
  readonly title: string;
  readonly timeLabel: string;
  readonly durationLabel: string | null;
  readonly color: string;
  readonly isListened: boolean;
};

export type MoreList = {
  readonly title: string;
  readonly summary: string;
  readonly rows: ReadonlyArray<MoreRow>;
};

type Params = {
  readonly day: WeekGridDay | undefined;
  readonly keys: ReadonlyArray<string>;
};

const MINUTE_MS = 60_000;
const HOUR_MINUTES = 60;

type ClockParams = {
  readonly minute: number;
};

const minuteClockOf = ({ minute }: ClockParams): string =>
  `${String(Math.floor(minute / HOUR_MINUTES)).padStart(2, '0')}:${String(minute % HOUR_MINUTES).padStart(2, '0')}`;

export const moreRowsOf = ({ day, keys }: Params): MoreList | null => {
  if (day === undefined) {
    return null;
  }
  const blocks = day.blocks
    .filter((block) => keys.includes(block.key))
    .sort((first, second) => first.startMinute - second.startMinute);
  const allDay = (day.allDay ?? []).filter((item) => keys.includes(item.key));
  const rows: ReadonlyArray<MoreRow> = [
    ...allDay.map((item) => ({
      key: item.key,
      title: item.title,
      timeLabel: 'All day',
      durationLabel: null,
      color: item.color,
      isListened: false,
    })),
    ...blocks.map((block) => ({
      key: block.key,
      title: block.title,
      timeLabel: block.timeLabel,
      durationLabel: formatDuration({
        durationMs: (block.endMinute - block.startMinute) * MINUTE_MS,
      }),
      color: block.color,
      isListened: block.isListened === true,
    })),
  ];
  if (rows.length === 0) {
    return null;
  }
  const first = blocks[0];
  const lastEnd = Math.max(...blocks.map((block) => block.endMinute));
  const noun = rows.length === 1 ? 'meeting' : 'meetings';
  const summary =
    first === undefined
      ? `${rows.length} ${noun} all day`
      : `${rows.length} ${noun} between ${minuteClockOf({ minute: first.startMinute })} and ${minuteClockOf({ minute: lastEnd })}`;
  return { title: day.label, summary, rows };
};
