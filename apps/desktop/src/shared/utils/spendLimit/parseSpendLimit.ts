import { spendLimitDoubtOf } from './spendLimitDoubtOf';

const PLAIN = /^\d+(?:[.,]\d+)?$/;
const COMMA_GROUPS = /^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/;
const DOT_GROUPS = /^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/;

type Params = {
  readonly text: string;
};

const plainTextOf = ({ text }: Params): string | null => {
  if (PLAIN.test(text)) {
    return text.replace(',', '.');
  }
  if (COMMA_GROUPS.test(text)) {
    return text.replaceAll(',', '');
  }
  return DOT_GROUPS.test(text) ? text.replaceAll('.', '').replace(',', '.') : null;
};

type DraftParams = {
  readonly draft: string;
};

export const parseSpendLimit = ({ draft }: DraftParams): number | null => {
  const plain = plainTextOf({ text: draft.trim() });
  if (plain === null || spendLimitDoubtOf({ draft }) !== null) {
    return null;
  }
  const amount = Number(plain);
  return amount > 0 ? amount : null;
};
