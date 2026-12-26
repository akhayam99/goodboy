import { dayStartOf } from '../../calendar/dayStartOf';

type Params = {
  readonly now: number;
};

export type Since = Readonly<{
  atMs: number;
  words: 'since yesterday' | 'today';
}>;

const NOON_HOUR = 12;

export const sinceOf = ({ now }: Params): Since =>
  new Date(now).getHours() < NOON_HOUR
    ? { atMs: dayStartOf({ at: now, dayOffset: -1 }), words: 'since yesterday' }
    : { atMs: dayStartOf({ at: now }), words: 'today' };
