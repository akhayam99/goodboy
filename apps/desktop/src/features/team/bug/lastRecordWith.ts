import { isRecord } from '@goodboy/types/helpers';

type Params = {
  readonly text: string;
  readonly key: string;
};

type RecordParams = {
  readonly text: string;
  readonly from: number;
};

const START = /\{\s{0,40}"/g;
const SIGNS = /\\.|["{}]/gs;
const MAX_TEXT = 40_000;
const MAX_STARTS = 200;

const recordTextAt = ({ text, from }: RecordParams): string | null => {
  let depth = 0;
  let isQuoted = false;
  for (const { 0: sign, index } of text.slice(from).matchAll(SIGNS)) {
    if (sign === '"') {
      isQuoted = !isQuoted;
    }
    if (isQuoted || (sign !== '{' && sign !== '}')) {
      continue;
    }
    depth += sign === '{' ? 1 : -1;
    if (depth === 0) {
      return text.slice(from, from + index + 1);
    }
  }
  return null;
};

export const lastRecordWith = ({ text, key }: Params): Record<string, unknown> | null => {
  const end = text.slice(-MAX_TEXT);
  const starts = [...end.matchAll(START)].slice(-MAX_STARTS).reverse();
  for (const { index } of starts) {
    try {
      const told: unknown = JSON.parse(recordTextAt({ text: end, from: index }) ?? '');
      if (isRecord(told) && key in told) {
        return told;
      }
    } catch {
      continue;
    }
  }
  return null;
};
