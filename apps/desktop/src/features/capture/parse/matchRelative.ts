import { DAYS_IN_WEEK } from './captureParseConstants';
import type { CaptureToken, Matched, Relative } from './captureParseTypes';
import { NUMBER_WORDS, RELATIVE_LEADS, SPOKEN_RELATIVES, UNIT_WORDS } from './captureVocabulary';

type Params = {
  readonly tokens: ReadonlyArray<CaptureToken>;
  readonly index: number;
};

type UnitParams = {
  readonly amount: number;
  readonly unitKey: string;
};

type AmountParams = {
  readonly key: string;
};

const DIGITS = /^\d{1,3}$/;
const GLUED = /^(\d{1,3})([a-z]{1,10})$/;

const relativeOf = ({ amount, unitKey }: UnitParams): Relative | null => {
  const unit = UNIT_WORDS.get(unitKey);
  if (unit === undefined || amount < 1) {
    return null;
  }
  if (unit === 'weeks') {
    return { amount: amount * DAYS_IN_WEEK, unit: 'days' };
  }
  return { amount, unit };
};

const relativeAmountOf = ({ key }: AmountParams): number | null => {
  if (DIGITS.test(key)) {
    return Number(key);
  }
  return NUMBER_WORDS.get(key) ?? null;
};

export const matchRelative = ({ tokens, index }: Params): Matched<Relative> | null => {
  const lead = tokens[index]?.key ?? '';
  if (!RELATIVE_LEADS.has(lead)) {
    return null;
  }
  const next = tokens[index + 1]?.key ?? '';
  const spoken = SPOKEN_RELATIVES.get(next);
  if (spoken !== undefined) {
    return { length: 2, value: spoken };
  }
  const glued = GLUED.exec(next);
  if (glued !== null) {
    const value = relativeOf({ amount: Number(glued[1]), unitKey: glued[2] ?? '' });
    return value === null ? null : { length: 2, value };
  }
  const amount = relativeAmountOf({ key: next });
  if (amount === null) {
    return null;
  }
  const value = relativeOf({ amount, unitKey: tokens[index + 2]?.key ?? '' });
  return value === null ? null : { length: 3, value };
};
