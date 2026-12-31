import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import { codeFactLineOf } from './codeFactLineOf';
import { MAX_CHAT_TURNS } from './MAX_CHAT_TURNS';
import type { MailChatTurn } from './mailChatTypes';
import { mailFactLineOf } from './mailFactLineOf';

type ChatLineTurn = Pick<MailChatTurn, 'status' | 'question' | 'answer' | 'check'> & {
  readonly hasMeeting?: boolean;
};

type Params = {
  readonly turns: ReadonlyArray<ChatLineTurn>;
  readonly about?: string;
};

const FROM_MEETING =
  'The answer to it came from a meeting, which is private, so it is left out here. Read the meeting again if you can and need it.';
const MAX_LINE = 2000;

export const mailChatLinesOf = ({ turns, about = 'the mail' }: Params): ReadonlyArray<string> =>
  turns
    .filter(({ status }) => status === 'done')
    .slice(-MAX_CHAT_TURNS)
    .flatMap(({ question, answer, check, hasMeeting = false }) => [
      `The person asked: ${JSON.stringify(mailFactLineOf({ text: question, max: MAX_LINE }))}`,
      ...(hasMeeting ? [FROM_MEETING] : []),
      ...(answer === null || hasMeeting
        ? []
        : [untrustedBlock({ source: `an earlier answer about ${about}`, text: answer })]),
      ...(check?.found == null || hasMeeting
        ? []
        : [
            'Checked in the code of the person. What it says about the code is a fact:',
            untrustedBlock({
              source: 'the agent that read the code',
              text: codeFactLineOf({ text: check.found, max: MAX_LINE }),
            }),
          ]),
    ]);
