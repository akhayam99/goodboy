import { AUTO_USER_ASK_CHARS } from './limits';
import { oneLine } from './oneLine';

type UserAsksParams = {
  readonly asks: ReadonlyArray<string>;
};

export const userAsksBlockOf = ({ asks }: UserAsksParams): string => {
  const lines = asks
    .map((text) => oneLine({ text, max: AUTO_USER_ASK_CHARS }))
    .filter((text) => text !== '');
  if (lines.length === 0) {
    return '';
  }
  return [
    'WHAT THE USER ASKED IN THIS RUN, OLDEST FIRST. Each one stays on your list until a result proves it done.',
    ...lines.map((text, index) => `${index + 1}. ${text}`),
  ].join('\n');
};
