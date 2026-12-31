import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import { mailFactLineOf } from './mailFactLineOf';

type CheckedText = 'mail' | 'thread';

type Params = {
  readonly question: string;
  readonly account: string;
  readonly from?: CheckedText;
};

type CheckWords = {
  readonly asked: string;
  readonly teller: string;
  readonly place: string;
};

const MAX_QUESTION = 1000;
const WORDS: Readonly<Record<CheckedText, CheckWords>> = {
  mail: {
    asked: 'a mail they received',
    teller: 'a stranger, as a model that read their mail tells it',
    place: 'name the file that shows it',
  },
  thread: {
    asked: 'a thread in Slack',
    teller: 'people in Slack, as a model that read their thread tells it',
    place: 'name each file that shows it as project/path/to/file.ts:line',
  },
};

export const mailCodeCheckPromptOf = ({ question, account, from = 'mail' }: Params): string =>
  [
    `The person asked this about ${WORDS[from].asked}. Answer it from the code of this workspace:`,
    JSON.stringify(mailFactLineOf({ text: question, max: MAX_QUESTION })),
    untrustedBlock({ source: WORDS[from].teller, text: account }),
    'Read only the files the question needs. Change nothing.',
    `End with one paragraph that starts with "Answer:". Write it in the language of the question, in plain text with no markdown, in at most five short sentences, and ${WORDS[from].place}. If the code leaves it open, say so there.`,
  ].join('\n\n');
