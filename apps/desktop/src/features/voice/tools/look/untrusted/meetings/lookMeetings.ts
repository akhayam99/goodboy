import { fillMeetingSearch, meetingTokensOf, searchMeetings } from '@goodboy/db/meetings';
import { countNoun } from '../../../../../../shared/utils/countNoun';
import { tauriDatabase } from '../../../../../../shared/lib/db';
import { mailFactLineOf } from '../../../../../mail/work/mailFactLineOf';
import { notAvailableOf } from '../notAvailableOf';
import type { PrivateLookParams } from '../privateLookTypes';
import { UNTRUSTED_CAPS } from '../untrustedCaps';
import type { UntrustedRead } from '../untrustedRead';
import { MEETING_ARG_KIND } from './meetingArgKind';
import { meetingLineOf } from './meetingLineOf';
import { meetingRangeOf } from './meetingRangeOf';
import { MEETING_READ_LINES } from './meetingReadLines';
import { meetingWhenOf } from './meetingWhenOf';

type MeetingLine = {
  readonly meeting: string;
  readonly title: string;
  readonly when: string;
  readonly hasReport: boolean;
  readonly isStillRecording?: boolean;
  readonly line?: string;
  readonly isOnlyInTranscript?: boolean;
};

export type MeetingsRead = UntrustedRead & {
  readonly now: string;
  readonly meetings: ReadonlyArray<MeetingLine>;
  readonly isStillReading?: boolean;
};

const { source, notFound, noWord } = MEETING_READ_LINES;
const BATCH = 5;
const FILL_LIMIT_MS = 5000;

const fillWithinLimit = async (): Promise<boolean> => {
  const until = Date.now() + FILL_LIMIT_MS;
  let isFilled = await fillMeetingSearch({ db: tauriDatabase, batch: BATCH });
  while (!isFilled && Date.now() < until) {
    isFilled = await fillMeetingSearch({ db: tauriDatabase, batch: BATCH });
  }
  return isFilled;
};

export const lookMeetings = async ({
  args,
  state,
  handles,
  now,
}: PrivateLookParams): Promise<MeetingsRead> => {
  const query = typeof args.query === 'string' ? args.query : '';
  const nowLine = meetingWhenOf({ at: now });
  const range = typeof args.range === 'string' ? args.range : null;
  if (query.trim() !== '' && meetingTokensOf({ text: query }).length === 0) {
    return { ...notAvailableOf({ source, reason: noWord }), now: nowLine, meetings: [] };
  }
  const isFilled = await fillWithinLimit();
  const found = await searchMeetings({
    db: tauriDatabase,
    query,
    ...meetingRangeOf({ range, now }),
    limit: UNTRUSTED_CAPS.meetingRows + 1,
  });
  const shown = found.slice(0, UNTRUSTED_CAPS.meetingRows);
  const known = new Set((state.meetingsList ?? []).map(({ meeting }) => meeting.id));
  if (shown.some(({ id }) => !known.has(id))) {
    await state.loadMeetings();
  }
  const isMore = found.length > shown.length;
  const meetings = shown.map((row): MeetingLine => {
    const line = meetingLineOf({
      text: row.reportText,
      query,
      max: UNTRUSTED_CAPS.meetingLineChars,
    });
    return {
      meeting: handles.handleOf({ kind: MEETING_ARG_KIND, value: row.id }),
      title: mailFactLineOf({ text: row.title, max: UNTRUSTED_CAPS.meetingTitleChars }),
      when: meetingWhenOf({ at: row.startAt }),
      hasReport: row.hasReport,
      ...(row.isLive && { isStillRecording: true }),
      ...(line !== '' && { line }),
      ...(row.isFoundOnlyInTranscript && { isOnlyInTranscript: true }),
    };
  });
  const count = countNoun({ count: shown.length, one: 'meeting' });
  return {
    ...(!isFilled && { isStillReading: true }),
    text: meetings.length === 0 ? notFound : '',
    source,
    isTruncated: isMore,
    concluded: `Searched your meetings, ${isMore ? `${count} shown` : `${count} found`}`,
    now: nowLine,
    meetings,
  };
};
