import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import { mailFactLineOf } from './mailFactLineOf';

type Params = {
  readonly question: string;
  readonly account: string;
};

const MAX_QUESTION = 1000;

export const mailCodeCheckPromptOf = ({ question, account }: Params): string =>
  [
    'The person asked this about a mail they received. Answer it from the code of this workspace:',
    JSON.stringify(mailFactLineOf({ text: question, max: MAX_QUESTION })),
    untrustedBlock({
      source: 'a stranger, as a model that read their mail tells it',
      text: account,
    }),
    'Read only the files the question needs. Change nothing.',
    'End with one paragraph that starts with "Answer:". Write it in the language of the question, in plain text with no markdown, in at most five short sentences, and name the file that shows it. If the code leaves it open, say so there.',
  ].join('\n\n');
