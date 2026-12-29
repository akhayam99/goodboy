import { MAIL_MONTH_WORD } from '../view/MAIL_MONTH_WORD';
import { mailDayOf } from '../view/mailDayOf';
import { mailMonthOf } from '../view/mailMonthOf';

type Params = {
  readonly words: string;
  readonly sentAt: number;
};

type DateParams = {
  readonly day: number;
  readonly month: number;
  readonly year: string | undefined;
  readonly sentAt: number;
};

export type MailAskedDays = {
  readonly days: ReadonlyArray<number>;
  readonly weekdays: ReadonlyArray<string>;
  readonly isUnsure: boolean;
};

const DAY_FIRST = new RegExp(
  `(?<![\\p{L}\\p{N}])(\\d{1,2})(?:st|nd|rd|th|°|º)?\\s{1,3}(${MAIL_MONTH_WORD})(?!\\p{L})(?:\\s{1,3}(\\d{4}))?`,
  'giu',
);
const MONTH_FIRST = new RegExp(
  `(?<!\\p{L})(${MAIL_MONTH_WORD})\\s{1,3}(\\d{1,2})(?:st|nd|rd|th)?(?![\\p{L}\\p{N}:.])(?:,?\\s{1,3}(\\d{4}))?`,
  'giu',
);
const TWO_DATES = new RegExp(
  `\\d{1,2}(?:st|nd|rd|th)?\\s{1,3}(?:or|o|oppure|and|e)\\s{1,3}\\d{1,2}(?:st|nd|rd|th)?\\s{1,3}(?:${MAIL_MONTH_WORD})(?!\\p{L})`,
  'iu',
);
const ISO = /(?<![\d-])(\d{4})-(\d{2})-(\d{2})(?![\d-])/g;
const NUMERIC = /(?<![\d/.])(il\s{1,3}|l['’])?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?(?![\d/])/gi;
const WORDS =
  /(?<!\p{L})(today|tomorrow|oggi|domani|stasera|tonight|(?:mon|tues|wednes|thurs|fri|satur|sun)day|luned[iì]|marted[iì]|mercoled[iì]|gioved[iì]|venerd[iì]|sabato|domenica)(?!\p{L})/giu;

const dateOf = ({ day, month, year, sentAt }: DateParams): number | null => {
  const sent = new Date(sentAt);
  const at = new Date(year === undefined ? sent.getFullYear() : Number(year), month, day);
  if (at.getMonth() !== month || at.getDate() !== day) {
    return null;
  }
  sent.setHours(0, 0, 0, 0);
  if (year === undefined && at.getTime() < sent.getTime()) {
    at.setFullYear(at.getFullYear() + 1);
  }
  return at.getTime();
};

export const mailAskedDaysOf = ({ words, sentAt }: Params): MailAskedDays => {
  const named = [
    ...[...words.matchAll(DAY_FIRST)].map((match) =>
      dateOf({
        day: Number(match[1]),
        month: mailMonthOf({ word: match[2] ?? '' }),
        year: match[3],
        sentAt,
      }),
    ),
    ...[...words.matchAll(MONTH_FIRST)].map((match) =>
      dateOf({
        month: mailMonthOf({ word: match[1] ?? '' }),
        day: Number(match[2]),
        year: match[3],
        sentAt,
      }),
    ),
    ...[...words.matchAll(ISO)].map((match) =>
      dateOf({ year: match[1], month: Number(match[2]) - 1, day: Number(match[3]), sentAt }),
    ),
  ];
  const numeric = [...words.matchAll(NUMERIC)].map((match) => {
    const [, article, first, second, year] = match;
    const left = Number(first);
    const right = Number(second);
    if (article !== undefined || (left > 12 && right <= 12)) {
      return dateOf({ day: left, month: right - 1, year, sentAt });
    }
    return null;
  });
  const dates = [...named, ...numeric];
  const spoken = [...words.matchAll(WORDS)].map((match) => (match[1] ?? '').toLowerCase());
  return {
    days: [...new Set(dates.filter((date) => date !== null))],
    weekdays: [
      ...new Set(spoken.map((word) => (word === 'stasera' || word === 'tonight' ? 'today' : word))),
    ],
    isUnsure:
      TWO_DATES.test(words) ||
      dates.includes(null) ||
      spoken.some((word) => mailDayOf({ word, from: sentAt }) === null && !/sera|night/.test(word)),
  };
};
