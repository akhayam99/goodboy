import { AUTO_OLD_ASK_CHARS, AUTO_USER_ASK_CHARS, AUTO_USER_ASKS_CHARS } from './limits';
import { requestLinesOf } from '../requestLinesOf';

type UserAsksParams = {
  readonly asks: ReadonlyArray<string>;
};

export const userAsksBlockOf = ({ asks }: UserAsksParams): string => {
  const { lines, leftOut } = requestLinesOf({
    requests: asks,
    newestChars: AUTO_USER_ASK_CHARS,
    olderChars: AUTO_OLD_ASK_CHARS,
    total: AUTO_USER_ASKS_CHARS,
  });
  if (lines.length === 0) {
    return '';
  }
  return [
    'WHAT THE USER ASKED IN THIS RUN, OLDEST FIRST. Each one stays on your list until a result proves it done.',
    ...(leftOut === 0
      ? []
      : [`[${leftOut} older requests left out. Ask the user when one of them matters.]`]),
    ...lines.map((text, index) => `${leftOut + index + 1}. ${text}`),
  ].join('\n');
};
