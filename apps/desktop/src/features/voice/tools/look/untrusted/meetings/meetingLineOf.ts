import { isTokenInWord, meetingTokensOf, wordsOf } from '@goodboy/db/meetings';
import { mailFactLineOf } from '../../../../../mail/work/mailFactLineOf';

type Params = {
  readonly text: string;
  readonly query: string;
  readonly max: number;
};

type Hit = {
  readonly at: number;
  readonly token: string;
};

const LEAD_CHARS = 40;
const WORD = /[\p{L}\p{N}\p{M}]+/gu;

export const meetingLineOf = ({ text, query, max }: Params): string => {
  const whole = mailFactLineOf({ text, max: Number.MAX_SAFE_INTEGER });
  const tokens = meetingTokensOf({ text: query });
  const hits = [...whole.matchAll(WORD)].flatMap((match): ReadonlyArray<Hit> => {
    const [word = ''] = wordsOf({ text: match[0] });
    return tokens
      .filter((token) => isTokenInWord({ token, word }))
      .map((token) => ({ at: match.index + word.indexOf(token), token }));
  });
  const reach = max - LEAD_CHARS;
  const best = hits.reduce<{ readonly at: number; readonly count: number }>(
    (found, { at }, index) => {
      const near = new Set<string>();
      for (const hit of hits.slice(index, index + reach)) {
        if (hit.at > at + reach) {
          break;
        }
        near.add(hit.token);
      }
      return near.size > found.count ? { at, count: near.size } : found;
    },
    { at: 0, count: 0 },
  );
  if (best.at <= LEAD_CHARS) {
    return mailFactLineOf({ text: whole, max });
  }
  const lead = best.at - LEAD_CHARS;
  const space = whole.indexOf(' ', lead);
  const start = space === -1 || space > best.at ? lead : space + 1;
  return `…${mailFactLineOf({ text: whole.slice(start), max: max - 1 })}`;
};
