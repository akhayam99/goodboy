import {
  isMeetingLive,
  readMeeting,
  readMeetingReport,
  readMeetingTranscript,
} from '@goodboy/db/meetings';
import { tauriDatabase } from '../../../../../../shared/lib/db';
import { cleanAnswerText } from '../../../../../mail/work/cleanAnswerText';
import { cutText } from '../../../../../../shared/utils/maskSecrets/cutText';
import { mailFactLineOf } from '../../../../../mail/work/mailFactLineOf';
import { maskMailSecrets } from '../../../../../../shared/utils/maskSecrets/maskMailSecrets';
import { notAvailableOf } from '../notAvailableOf';
import { phraseReadsOf } from '../phraseReadsOf';
import type { PrivateLookParams } from '../privateLookTypes';
import { UNTRUSTED_CAPS } from '../untrustedCaps';
import type { UntrustedRead } from '../untrustedRead';
import { meetingArgOf } from './meetingArgOf';
import { MEETING_READ_LINES } from './meetingReadLines';
import { reportPartOf, type ReportPartName } from './reportPartOf';

export type ReportRead = UntrustedRead & { readonly note?: string; readonly title?: string };

const {
  source,
  noHandle,
  deleted,
  noReport,
  canCreate,
  canReadSaid,
  noTranscript,
  stillRecording,
} = MEETING_READ_LINES;

const PARTS: ReadonlyMap<string, ReportPartName> = new Map([
  ['summary', 'summary'],
  ['decisions', 'decisions'],
  ['actions', 'actions'],
  ['questions', 'questions'],
]);

const READ: Readonly<Record<ReportPartName, string>> = {
  summary: 'Read the summary of one report',
  decisions: 'Read the decisions of one report',
  actions: 'Read the actions of one report',
  questions: 'Read the open questions of one report',
  all: 'Read one report',
};

export const lookReport = async ({ args, handles }: PrivateLookParams): Promise<ReportRead> => {
  const db = tauriDatabase;
  const meetingId = meetingArgOf({ args, handles });
  if (meetingId === null) {
    return notAvailableOf({ source, reason: noHandle });
  }
  const [meeting, report, isLive] = await Promise.all([
    readMeeting({ db, meetingId }),
    readMeetingReport({ db, meetingId }),
    isMeetingLive({ db, meetingId }),
  ]);
  if (meeting === null) {
    return notAvailableOf({ source, reason: deleted });
  }
  const title = mailFactLineOf({
    text: meeting.titleSnapshot,
    max: UNTRUSTED_CAPS.meetingTitleChars,
  });
  const live = isLive ? { note: stillRecording } : {};
  const { reported, withoutReport } = phraseReadsOf({ handles });
  if (report === null) {
    const hasTranscript = (await readMeetingTranscript({ db, meetingId })).length > 0;
    const canOffer = hasTranscript && !isLive;
    if (canOffer) {
      withoutReport.add(meetingId);
    }
    const next = hasTranscript ? canReadSaid : noTranscript;
    return {
      ...live,
      text: [noReport, ...(canOffer ? [canCreate] : []), next].join(' '),
      source,
      isTruncated: false,
      concluded: 'Looked for a report, there is none',
      title,
    };
  }
  reported.add(meetingId);
  const part = (typeof args.part === 'string' ? PARTS.get(args.part) : undefined) ?? 'all';
  const whole = cleanAnswerText({
    text: maskMailSecrets({ text: reportPartOf({ report, part }) }),
  });
  const text = cutText({ text: whole, max: UNTRUSTED_CAPS.meetingChars });
  return {
    ...live,
    text,
    source,
    isTruncated: text.length < whole.length,
    concluded: READ[part],
    title,
  };
};
