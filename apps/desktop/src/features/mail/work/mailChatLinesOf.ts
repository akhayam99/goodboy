import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import type { MailChatTurn } from './mailChatTypes';
import { mailFactLineOf } from './mailFactLineOf';

type Params = {
  readonly turns: ReadonlyArray<Pick<MailChatTurn, 'status' | 'question' | 'answer' | 'check'>>;
  readonly about?: string;
};

const MAX_TURNS = 6;
const MAX_LINE = 2000;

export const mailChatLinesOf = ({ turns, about = 'the mail' }: Params): ReadonlyArray<string> =>
  turns
    .filter(({ status }) => status === 'done')
    .slice(-MAX_TURNS)
    .flatMap(({ question, answer, check }) => [
      `The person asked: ${JSON.stringify(mailFactLineOf({ text: question, max: MAX_LINE }))}`,
      ...(answer === null
        ? []
        : [untrustedBlock({ source: `an earlier answer about ${about}`, text: answer })]),
      ...(check?.found == null
        ? []
        : [
            'Checked in the code of the person. What it says about the code is a fact:',
            untrustedBlock({
              source: 'the agent that read the code',
              text: mailFactLineOf({ text: check.found, max: MAX_LINE }),
            }),
          ]),
    ]);
