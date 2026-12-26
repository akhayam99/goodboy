import type { CaptureToken, DayMatch, Matched } from './captureParseTypes';
import { DATE_PREFIXES, FIRST_WORDS, MONTH_WORDS, NUMBER_WORDS } from './captureVocabulary';

type Params = {
  readonly tokens: ReadonlyArray<CaptureToken>;
  readonly index: number;
};

type TokenParams = {
  readonly token: CaptureToken | undefined;
};

type RealParams = {
  readonly month: number;
  readonly dayOfMonth: number;
};

const DAY_NUMBER = /^(\d{1,2})(?:st|nd|rd|th|°|º)?$/;
const YEAR_NUMBER = /^20\d{2}$/;
const MAX_PREFIXES = 2;
const LEAP_YEAR = 2028;
const ARTICLES: ReadonlySet<string> = new Set(['a', 'an', 'un', 'uno', 'una']);

const dayNumberOf = ({ token }: TokenParams): number | null => {
  const key = token?.key ?? '';
  if (FIRST_WORDS.has(key)) {
    return 1;
  }
  const digits = DAY_NUMBER.exec(key)?.[1];
  if (digits !== undefined) {
    return Number(digits);
  }
  return ARTICLES.has(key) ? null : (NUMBER_WORDS.get(key) ?? null);
};

const monthOf = ({ token }: TokenParams): number | null =>
  MONTH_WORDS.get(token?.key ?? '') ?? null;

const isVerbMay = ({ token }: TokenParams): boolean =>
  token?.key === 'may' && !token.text.startsWith('M');

const isRealDay = ({ month, dayOfMonth }: RealParams): boolean =>
  dayOfMonth >= 1 && new Date(LEAP_YEAR, month, dayOfMonth).getMonth() === month;

export const matchDate = ({ tokens, index }: Params): Matched<DayMatch> | null => {
  let cursor = index;
  while (cursor - index < MAX_PREFIXES && DATE_PREFIXES.has(tokens[cursor]?.key ?? '')) {
    cursor += 1;
  }
  const dayFirst = dayNumberOf({ token: tokens[cursor] });
  const monthAt = tokens[cursor + 1]?.key === 'of' ? cursor + 2 : cursor + 1;
  const isMonthFirst = dayFirst === null;
  const month = monthOf({ token: tokens[isMonthFirst ? cursor : monthAt] });
  const dayAt = tokens[cursor + 1]?.key === 'the' ? cursor + 2 : cursor + 1;
  const dayOfMonth = dayFirst ?? dayNumberOf({ token: tokens[dayAt] });
  if (month === null || dayOfMonth === null || !isRealDay({ month, dayOfMonth })) {
    return null;
  }
  if (isMonthFirst && isVerbMay({ token: tokens[cursor] })) {
    return null;
  }
  const end = (isMonthFirst ? dayAt : monthAt) + 1;
  const yearKey = tokens[end]?.key ?? '';
  const year = YEAR_NUMBER.test(yearKey) ? Number(yearKey) : null;
  return {
    length: end - index + (year === null ? 0 : 1),
    value: { kind: 'date', month, dayOfMonth, year },
  };
};
