import {
  isMeetingLive,
  listMeetingSpeakers,
  meetingTokensOf,
  readMeeting,
  readMeetingReport,
  readMeetingTranscript,
} from '@goodboy/db/meetings';
import { countNoun } from '../../../../../../shared/utils/countNoun';
import { tauriDatabase } from '../../../../../../shared/lib/db';
import { cleanAnswerText } from '../../../../../mail/work/cleanAnswerText';
import { cutText } from '../../../../../../shared/utils/maskSecrets/cutText';
import { mailFactLineOf } from '../../../../../mail/work/mailFactLineOf';
import { maskMailSecrets } from '../../../../../../shared/utils/maskSecrets/maskMailSecrets';
import { speakerNamesOf } from '../../../../../meetings/transcriptOf';
import { notAvailableOf } from '../notAvailableOf';
import { phraseReadsOf } from '../phraseReadsOf';
import type { PrivateLookParams } from '../privateLookTypes';
import { UNTRUSTED_CAPS } from '../untrustedCaps';
import type { UntrustedRead } from '../untrustedRead';
import { meetingArgOf } from './meetingArgOf';
import { MEETING_READ_LINES } from './meetingReadLines';
import { passagesOf } from './passagesOf';

export type SaidRead = UntrustedRead & { readonly note?: string; readonly title?: string };

const WHO_SAID = 'whoSaid';
const {
  source,
  noHandle,
  deleted,
  noReport,
  noTranscript,
  reportFirst,
  notFound,
  noWord,
  passagesRead,
  stillRecording,
} = MEETING_READ_LINES;

export const lookSaid = async ({ args, handles }: PrivateLookParams): Promise<SaidRead> => {
  const db = tauriDatabase;
  const meetingId = meetingArgOf({ args, handles });
  if (meetingId === null) {
    return notAvailableOf({ source, reason: noHandle });
  }
  const [meeting, report] = await Promise.all([
    readMeeting({ db, meetingId }),
    readMeetingReport({ db, meetingId }),
  ]);
  if (meeting === null) {
    return notAvailableOf({ source, reason: deleted });
  }
  const reads = phraseReadsOf({ handles });
  const { reported, withoutReport } = reads;
  if (report !== null && args.why !== WHO_SAID && !reported.has(meetingId)) {
    return notAvailableOf({ source, reason: reportFirst });
  }
  const [lines, speakers, isLive] = await Promise.all([
    readMeetingTranscript({ db, meetingId }),
    listMeetingSpeakers({ db, meetingId }),
    isMeetingLive({ db, meetingId }),
  ]);
  if (report === null && lines.length > 0 && !isLive) {
    withoutReport.add(meetingId);
  }
  const live = isLive ? { note: stillRecording } : {};
  if (lines.length === 0) {
    const reason =
      report === null ? `${noReport} ${noTranscript}` : 'This meeting has no transcript.';
    return { ...live, ...notAvailableOf({ source, reason }) };
  }
  if (reads.passagesLeft === 0) {
    return notAvailableOf({ source, reason: passagesRead });
  }
  const query = typeof args.query === 'string' ? args.query : '';
  if (meetingTokensOf({ text: query }).length === 0) {
    return notAvailableOf({ source, reason: noWord });
  }
  const passages = passagesOf({
    lines,
    names: speakerNamesOf({ speakers }),
    query,
    limit: reads.passagesLeft,
    chars: UNTRUSTED_CAPS.meetingPassageChars,
  }).map((passage) =>
    cutText({
      text: cleanAnswerText({ text: maskMailSecrets({ text: passage }) }),
      max: UNTRUSTED_CAPS.meetingPassageChars,
    }),
  );
  reads.passagesLeft -= passages.length;
  const whole = passages.join('\n\n');
  const text = cutText({ text: whole, max: UNTRUSTED_CAPS.meetingChars });
  return {
    ...live,
    text: text === '' ? notFound : text,
    source,
    isTruncated: false,
    concluded:
      passages.length === 0
        ? 'Searched one transcript, nothing found'
        : `Read ${countNoun({ count: passages.length, one: 'passage' })} of one transcript`,
    title: mailFactLineOf({ text: meeting.titleSnapshot, max: UNTRUSTED_CAPS.meetingTitleChars }),
  };
};
