import { MAIL_MONTH_WORD } from './MAIL_MONTH_WORD';
import { MAIL_MONTHS } from './MAIL_MONTHS';
import { mailMonthOf } from './mailMonthOf';

type Params = { readonly text: string };

const MAX_TEXT = 4000;
const DAY = String.raw`(3[01]|[12]\d|0?[1-9])(?:st|nd|rd|th|°|º)?`;
const DUE = new RegExp(
  [
    String.raw`(?<!\p{L})(?:by|before|not? later than|deadline:?|due(?: on| by)?|until|entro(?: il)?|scadenza:?)\s{1,3}(?:the )?(?:`,
    String.raw`(today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?!\p{L})`,
    String.raw`|${DAY} (?:of )?(${MAIL_MONTH_WORD})(?!\p{L})`,
    String.raw`|(${MAIL_MONTH_WORD})\.? ${DAY}(?![\p{L}\p{N}]))`,
  ].join(''),
  'iu',
);

const capitalOf = ({ text }: Params): string =>
  `${text.charAt(0).toUpperCase()}${text.slice(1).toLowerCase()}`;

export const mailDueOf = ({ text }: Params): string | null => {
  const found = DUE.exec(text.slice(0, MAX_TEXT));
  if (found === null) {
    return null;
  }
  const [, word, dayFirst, monthAfter, monthFirst, dayAfter] = found;
  if (word !== undefined) {
    return capitalOf({ text: word });
  }
  const month = MAIL_MONTHS[mailMonthOf({ word: monthAfter ?? monthFirst ?? '' })]?.[0] ?? '';
  return `${Number(dayFirst ?? dayAfter)} ${capitalOf({ text: month })}`;
};
