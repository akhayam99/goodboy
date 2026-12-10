import {
  PageColumn,
  WeekGrid,
  type WeekGridBlock,
  type WeekGridDay,
  type WeekGridMarksParams,
  type WeekGridPhase,
  type WeekGridReply,
} from '@goodboy/ui';
import { MeetingGridMarks } from '../../../../../../features/meetings/components/MeetingGridMarks';
import { meetingMarksOf } from '../../../../../../features/meetings/meetingMarksOf';
import { calendarIdentity } from '../../../../../../features/session/timeline/calendarIdentity';
import { ThemedScene } from '../../u37/ThemedScene';

type Props = {
  readonly theme: 'dark' | 'light';
};

const WORK = calendarIdentity({ sourceId: 'scene-mac', calendarId: 'work' });
const FOCUS = calendarIdentity({ sourceId: 'scene-mac', calendarId: 'focus' });
const PERSONAL = calendarIdentity({ sourceId: 'scene-mac', calendarId: 'personal' });

type BlockParams = {
  readonly key: string;
  readonly title: string;
  readonly from: number;
  readonly hours: number;
  readonly color: string;
  readonly isQuiet?: boolean;
  readonly isBand?: boolean;
  readonly phase?: WeekGridPhase;
  readonly reply?: WeekGridReply;
  readonly stateLabel?: string | null;
  readonly hasCallLink?: boolean;
  readonly isJoinable?: boolean;
};

const HOUR = 60;
const SCENE_WIDTH_PX = 1100;
const NOW_MINUTE = 11 * HOUR + 20;

type ClockParams = {
  readonly from: number;
};

const clockOf = ({ from }: ClockParams): string =>
  `${String(Math.floor(from)).padStart(2, '0')}:${from % 1 === 0 ? '00' : '30'}`;

const blockOf = ({
  key,
  title,
  from,
  hours,
  color,
  isQuiet = false,
  isBand = false,
  phase = 'future',
  reply = 'accepted',
  stateLabel = null,
  hasCallLink = false,
  isJoinable = false,
}: BlockParams): WeekGridBlock => ({
  key,
  title,
  startMinute: from * HOUR,
  endMinute: (from + hours) * HOUR,
  timeLabel: clockOf({ from }),
  color,
  isQuiet,
  isBand,
  phase,
  reply,
  stateLabel,
  hasCallLink,
  isJoinable,
  rangeLabel: `${clockOf({ from })} to ${clockOf({ from: from + hours })}`,
  ariaLabel: `${clockOf({ from })} ${title}`,
});

type DayParams = {
  readonly key: string;
  readonly weekday: string;
  readonly date: string;
  readonly isToday?: boolean;
  readonly isWeekend?: boolean;
  readonly allDay?: ReadonlyArray<string>;
  readonly blocks: ReadonlyArray<WeekGridBlock>;
};

const dayOf = ({
  key,
  weekday,
  date,
  isToday = false,
  isWeekend = false,
  allDay = [],
  blocks,
}: DayParams): WeekGridDay => ({
  key,
  label: `${weekday} ${date} Dec`,
  weekday,
  date,
  isToday,
  isWeekend,
  allDay: allDay.map((title) => ({
    key: `${key}-${title}`,
    title,
    color: WORK,
    ariaLabel: `All day ${title}`,
  })),
  blocks,
});

const DAYS: ReadonlyArray<WeekGridDay> = [
  dayOf({
    key: 'mon',
    weekday: 'Mon',
    date: '30',
    blocks: [
      blockOf({
        key: 'mon-1',
        title: 'Harborline planning',
        from: 9,
        hours: 1.5,
        color: WORK,
        phase: 'past',
      }),
      blockOf({
        key: 'mon-2',
        title: 'Focus',
        from: 13,
        hours: 1,
        color: FOCUS,
        isBand: true,
        phase: 'past',
      }),
    ],
  }),
  dayOf({
    key: 'tue',
    weekday: 'Tue',
    date: '1',
    blocks: [
      blockOf({
        key: 'tue-1',
        title: 'ledger-core standup',
        from: 8.5,
        hours: 0.5,
        color: WORK,
        phase: 'past',
      }),
      blockOf({
        key: 'tue-2',
        title: 'Focus',
        from: 11,
        hours: 2,
        color: FOCUS,
        isBand: true,
        phase: 'past',
      }),
      blockOf({
        key: 'tue-4',
        title: 'Harborline design review',
        from: 11.5,
        hours: 1,
        color: WORK,
        phase: 'past',
      }),
      blockOf({
        key: 'tue-3',
        title: 'Busy',
        from: 15,
        hours: 1,
        color: PERSONAL,
        isQuiet: true,
        isBand: true,
        phase: 'past',
      }),
    ],
  }),
  dayOf({
    key: 'wed',
    weekday: 'Wed',
    date: '2',
    isToday: true,
    allDay: ['Cascadia offsite', 'Acme holiday', 'Northwind freeze'],
    blocks: [
      blockOf({
        key: 'wed-1',
        title: 'ledger-core standup',
        from: 8.5,
        hours: 0.5,
        color: WORK,
        phase: 'past',
      }),
      blockOf({
        key: 'wed-2',
        title: 'Northwind sync',
        from: 11,
        hours: 1,
        color: WORK,
        phase: 'live',
        stateLabel: 'Live',
        hasCallLink: true,
        isJoinable: true,
      }),
      blockOf({ key: 'wed-3', title: 'Acme onboarding', from: 11, hours: 1, color: WORK }),
      blockOf({
        key: 'wed-4',
        title: 'Cascadia design crit',
        from: 11.5,
        hours: 1,
        color: WORK,
        phase: 'soon',
        stateLabel: 'in 10 min',
        hasCallLink: true,
        isJoinable: true,
      }),
      blockOf({
        key: 'wed-5',
        title: 'notify-relay review',
        from: 14,
        hours: 1,
        color: WORK,
        reply: 'waiting',
        stateLabel: 'Reply',
        hasCallLink: true,
      }),
      blockOf({
        key: 'wed-6',
        title: 'Busy',
        from: 16.5,
        hours: 1,
        color: PERSONAL,
        isQuiet: true,
        isBand: true,
      }),
    ],
  }),
  dayOf({
    key: 'thu',
    weekday: 'Thu',
    date: '3',
    blocks: [
      blockOf({
        key: 'thu-1',
        title: 'Northwind sync',
        from: 10.5,
        hours: 0.5,
        color: WORK,
        reply: 'declined',
        stateLabel: 'Declined',
      }),
      blockOf({ key: 'thu-2', title: 'Focus', from: 12, hours: 1.5, color: FOCUS, isBand: true }),
      blockOf({
        key: 'thu-3',
        title: 'payments-api review',
        from: 14,
        hours: 1,
        color: WORK,
        reply: 'maybe',
        stateLabel: 'Maybe',
      }),
    ],
  }),
  dayOf({
    key: 'fri',
    weekday: 'Fri',
    date: '4',
    blocks: [
      blockOf({
        key: 'fri-1',
        title: 'ledger-core standup',
        from: 8.5,
        hours: 0.5,
        color: WORK,
        reply: 'cancelled',
        stateLabel: 'Cancelled',
      }),
      blockOf({ key: 'fri-2', title: 'Focus', from: 10, hours: 3, color: FOCUS, isBand: true }),
    ],
  }),
  dayOf({ key: 'sat', weekday: 'Sat', date: '5', isWeekend: true, blocks: [] }),
  dayOf({ key: 'sun', weekday: 'Sun', date: '6', isWeekend: true, blocks: [] }),
];

const NOOP = () => undefined;

const MARKS = new Map([
  ['mon-1', { hasNotes: false, hasTranscript: true, hasReport: true, isTranscribing: false }],
  ['tue-1', { hasNotes: false, hasTranscript: true, hasReport: false, isTranscribing: false }],
  ['wed-1', { hasNotes: false, hasTranscript: true, hasReport: true, isTranscribing: false }],
  ['wed-2', { hasNotes: false, hasTranscript: true, hasReport: false, isTranscribing: true }],
]);

const renderMarks = ({ blockKey }: WeekGridMarksParams) => {
  const params = MARKS.get(blockKey);
  return params === undefined ? null : <MeetingGridMarks marks={meetingMarksOf(params)} />;
};

export const WeekGridScene = ({ theme }: Props) => (
  <ThemedScene theme={theme}>
    <main className="flex h-screen bg-background py-6 text-foreground">
      <PageColumn width="full" className="flex min-h-0 flex-1 flex-col">
        <WeekGrid
          ariaLabel="Week"
          days={DAYS}
          fromMinute={7 * HOUR}
          toMinute={21 * HOUR}
          width={SCENE_WIDTH_PX}
          lanesMax={2}
          overlap="stack"
          nowMinute={NOW_MINUTE}
          nowLabel="11:20"
          scrollToMinute={8 * HOUR}
          scrollKey="scene"
          selectedKey="wed-2"
          onSelect={NOOP}
          renderMore={() => null}
          onJoin={NOOP}
          renderMarks={renderMarks}
        />
      </PageColumn>
    </main>
  </ThemedScene>
);
