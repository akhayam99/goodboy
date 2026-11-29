import { getDefaultBinary } from '@goodboy/core/providers';
import type { Database } from '@goodboy/db';
import { listMeetingSpeakers, readMeeting, readMeetingTranscript } from '@goodboy/db/meetings';
import type { MeetingId } from '@goodboy/types';
import { reportCommands } from '../report/reportCommands';
import { reportWordsOf } from '../report/reportWordsOf';
import { speakerNamesOf } from '../transcriptOf';
import { askAnswerOf } from './askAnswerOf';
import { askContextOf } from './askContextOf';
import { ASK_COPY } from './askCopy';
import { ASK_SYSTEM_PROMPT, askUserMessageOf } from './askPromptOf';

export const ASK_PROVIDER = 'anthropic';

export type AskResult =
  | { readonly kind: 'answered'; readonly answer: string; readonly words: number }
  | { readonly kind: 'off' }
  | { readonly kind: 'deleted' }
  | { readonly kind: 'noTranscript' }
  | { readonly kind: 'stale' };

type Params = {
  readonly db: Database;
  readonly meetingId: MeetingId;
  readonly question: string;
  readonly model: string;
  readonly runId: string;
  readonly isCurrent: () => boolean;
};

export const askAboutMeeting = async ({
  db,
  meetingId,
  question,
  model,
  runId,
  isCurrent,
}: Params): Promise<AskResult> => {
  const meeting = await readMeeting({ db, meetingId });
  if (meeting === null) {
    return { kind: 'deleted' };
  }
  if (!meeting.canAskRead) {
    return { kind: 'off' };
  }
  const [lines, speakers] = await Promise.all([
    readMeetingTranscript({ db, meetingId }),
    listMeetingSpeakers({ db, meetingId }),
  ]);
  const context = askContextOf({
    canAskRead: meeting.canAskRead,
    lines,
    names: speakerNamesOf({ speakers }),
  });
  if (context === null) {
    return { kind: 'noTranscript' };
  }
  const result = await reportCommands.run({
    providerId: ASK_PROVIDER,
    model,
    binary: getDefaultBinary(ASK_PROVIDER),
    userMessage: askUserMessageOf({ context, question }),
    systemPrompt: ASK_SYSTEM_PROMPT,
    runId,
  });
  if (!isCurrent()) {
    return { kind: 'stale' };
  }
  if (result.isTimedOut) {
    throw new Error(ASK_COPY.timedOutLine);
  }
  if ((result.exitCode ?? 0) !== 0 && result.stdout.trim() === '') {
    throw new Error(result.stderr.trim() === '' ? ASK_COPY.emptyAnswerLine : result.stderr.trim());
  }
  const answer = askAnswerOf({ providerId: ASK_PROVIDER, stdout: result.stdout });
  const after = await readMeeting({ db, meetingId });
  if (after === null) {
    return { kind: 'deleted' };
  }
  if (!after.canAskRead) {
    return { kind: 'off' };
  }
  return { kind: 'answered', answer, words: reportWordsOf({ lines }) };
};
