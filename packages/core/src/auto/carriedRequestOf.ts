import { saidPartsOf } from '../saidPartsOf';
import { untrustedBlock } from '../untrustedBlock';
import type { UserPayload } from './outboxPayload';

type Params = {
  readonly payload: Pick<UserPayload, 'text' | 'userText' | 'ownText'>;
  readonly text?: string;
};

const STARTED_WITH = 'the text this request was started with';

export const carriedRequestOf = ({
  payload,
  text = payload.userText ?? payload.text,
}: Params): string => {
  const own = payload.ownText?.trim();
  if (own === undefined) {
    return text;
  }
  const said = saidPartsOf({ text });
  const rest = said.own
    .split('\n')
    .filter((line) => line.trim() !== '' && !own.includes(line.trim()))
    .join('\n');
  return [
    own,
    ...said.quotes.map(untrustedBlock),
    ...(rest === '' ? [] : [untrustedBlock({ source: STARTED_WITH, text: rest })]),
  ]
    .filter((part) => part !== '')
    .join('\n\n');
};
