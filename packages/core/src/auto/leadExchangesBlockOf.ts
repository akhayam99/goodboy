import { stripControlMarkers } from '../context/marker-parsing';
import { cutAtWord } from '../cutAtWord';
import { quotesTextOf } from '../quotesTextOf';
import { saidPartsOf } from '../saidPartsOf';
import { AUTO_LEAD_EXCHANGE_CHARS, AUTO_LEAD_EXCHANGES } from './limits';

export type LeadExchange = Readonly<{
  user: string;
  reply: string | null;
}>;

export type LeadExchangesParams = Readonly<{
  exchanges: ReadonlyArray<LeadExchange>;
}>;

const BLOCK_OPEN = '<<auto>>';
const BLOCK_CLOSE = '<</auto>>';

type TextParams = {
  readonly text: string;
};

const withoutBlocksOf = ({ text }: TextParams): string => {
  let rest = text;
  let kept = '';
  for (;;) {
    const open = rest.indexOf(BLOCK_OPEN);
    if (open < 0) {
      return `${kept}${rest}`;
    }
    const close = rest.indexOf(BLOCK_CLOSE, open);
    if (close < 0) {
      return `${kept}${rest.slice(0, open)}`;
    }
    kept = `${kept}${rest.slice(0, open)}`;
    rest = rest.slice(close + BLOCK_CLOSE.length);
  }
};

const clippedOf = ({ text }: TextParams): string => {
  const flat = withoutBlocksOf({ text }).trim();
  return flat.length > AUTO_LEAD_EXCHANGE_CHARS
    ? `${cutAtWord({ text: flat, max: AUTO_LEAD_EXCHANGE_CHARS })}...`
    : flat;
};

const exchangeWordsOf = ({ text }: TextParams): string => {
  const { own, quotes } = saidPartsOf({ text });
  const said = clippedOf({ text: own });
  return [said, quotesTextOf({ quotes, max: Math.max(0, AUTO_LEAD_EXCHANGE_CHARS - said.length) })]
    .filter((part) => part !== '')
    .join('\n');
};

export const leadExchangesBlockOf = ({ exchanges }: LeadExchangesParams): string => {
  const kept = exchanges.slice(-AUTO_LEAD_EXCHANGES);
  if (kept.length === 0) {
    return '';
  }
  const lines = kept.flatMap(({ user, reply }, index) => {
    const answer = reply === null ? '' : clippedOf({ text: stripControlMarkers(reply) });
    return [
      `${index + 1}. The user wrote:`,
      exchangeWordsOf({ text: user }),
      ...(answer === '' ? [] : ['You answered:', answer]),
    ];
  });
  return ['EARLIER IN THIS CONVERSATION, OLDEST FIRST', ...lines].join('\n');
};
