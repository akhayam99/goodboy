import { isRecord } from '@goodboy/types/helpers';

type Params = {
  readonly envelope: unknown;
};

const WHITESPACE = /\s+/g;

type ValueParams = {
  readonly value: unknown;
};

const normalizedTextOf = ({ value }: ValueParams): string =>
  typeof value === 'string' ? value.replace(WHITESPACE, ' ').trim() : '';

const questionTextsOf = ({ value }: ValueParams): ReadonlyArray<string> =>
  Array.isArray(value)
    ? value.map((entry) => (isRecord(entry) ? normalizedTextOf({ value: entry['text'] }) : ''))
    : [];

export const blockerKeyOf = ({ envelope }: Params): string => {
  if (!isRecord(envelope)) {
    return '';
  }
  const returned = isRecord(envelope['returned']) ? envelope['returned'] : null;
  const needs = returned !== null && isRecord(returned['needs']) ? returned['needs'] : null;
  const request = returned === null ? '' : normalizedTextOf({ value: returned['request'] });
  const declared = isRecord(envelope['declared']) ? envelope['declared'] : null;
  const summary =
    request === '' && declared !== null ? normalizedTextOf({ value: declared['summary'] }) : '';
  return JSON.stringify([
    needs === null
      ? ''
      : normalizedTextOf({ value: needs['kind'] }) + normalizedTextOf({ value: needs['role'] }),
    request,
    ...questionTextsOf({ value: envelope['openQuestions'] }),
    summary,
  ]);
};
