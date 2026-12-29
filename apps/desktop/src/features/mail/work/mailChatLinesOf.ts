import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import type { MailChatTurn } from './mailChatTypes';
import { mailFactLineOf } from './mailFactLineOf';

type Params = { readonly turns: ReadonlyArray<MailChatTurn> };

const MAX_TURNS = 6;
const MAX_LINE = 2000;

export const mailChatLinesOf = ({ turns }: Params): ReadonlyArray<string> =>
  turns
    .filter(({ status }) => status === 'done')
    .slice(-MAX_TURNS)
    .flatMap(({ question, answer, check }) => [
      `The person asked: ${JSON.stringify(mailFactLineOf({ text: question, max: MAX_LINE }))}`,
      ...(answer === null
        ? []
        : [untrustedBlock({ source: 'an earlier answer about the mail', text: answer })]),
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
