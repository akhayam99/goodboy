import type { WeekGridBlock } from '@goodboy/ui';
import { formatClock } from '../../shared/utils/time/formatClock';
import type { MeetingState } from '../meetings/meetingStateOf';
import { isAdHocMeetingOf } from './chip/isAdHocMeetingOf';
import { computerWord } from '../../shared/platform/computerWord';

export const ADHOC_KEY_PREFIX = 'meeting:';

const MINUTE_MS = 60_000;
const DAY_MINUTES = 24 * 60;
const NEUTRAL = 'var(--color-faint-foreground)';
const CLOCK_TAIL = /, \d{2}:\d{2}$/;

type Params = {
  readonly state: MeetingState;
  readonly dayStart: number;
  readonly dayEnd: number;
  readonly now: number;
};

type IdParams = {
  readonly key: string;
};

export const adhocMeetingIdOf = ({ key }: IdParams): string | null =>
  key.startsWith(ADHOC_KEY_PREFIX) ? key.slice(ADHOC_KEY_PREFIX.length) : null;

export const adhocEndOf = ({ state, now }: Pick<Params, 'state' | 'now'>): number =>
  state.isTranscribing ? Math.max(now, state.meeting.startAt) : state.meeting.endAt;

export const adhocEventOf = ({ state, dayStart, dayEnd, now }: Params): WeekGridBlock | null => {
  const { meeting } = state;
  if (!isAdHocMeetingOf({ meeting })) {
    return null;
  }
  if (state.transcriptMinutes === null && !state.isTranscribing) {
    return null;
  }
  const end = adhocEndOf({ state, now });
  if (meeting.startAt >= dayEnd || end <= dayStart) {
    return null;
  }
  const start = Math.max(meeting.startAt, dayStart);
  const title = meeting.titleSnapshot.replace(CLOCK_TAIL, '');
  const startLabel = formatClock({ at: start });
  const timeLabel = state.isTranscribing ? 'Live' : startLabel;
  return {
    key: `${ADHOC_KEY_PREFIX}${meeting.id}`,
    title,
    startMinute: Math.max(0, Math.round((start - dayStart) / MINUTE_MS)),
    endMinute: Math.min(DAY_MINUTES, Math.max(1, Math.round((end - dayStart) / MINUTE_MS))),
    timeLabel,
    color: NEUTRAL,
    isListened: true,
    phase: state.isTranscribing ? 'live' : 'past',
    rangeLabel: `${startLabel} to ${formatClock({ at: end })}`,
    stateLabel: state.isTranscribing ? 'Live' : null,
    ariaLabel: [
      startLabel,
      title,
      `heard on this ${computerWord()}`,
      state.isTranscribing ? 'live' : null,
    ]
      .filter((part) => part !== null)
      .join(' '),
  };
};
