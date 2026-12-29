import { isRecord } from '@goodboy/types/helpers';
import type { OutsideText } from './types';

type Params = {
  readonly value: unknown;
};

export const parseOutsideTexts = ({ value }: Params): ReadonlyArray<OutsideText> => {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((entry: unknown): ReadonlyArray<OutsideText> => {
    if (
      !isRecord(entry) ||
      typeof entry['source'] !== 'string' ||
      typeof entry['text'] !== 'string'
    ) {
      return [];
    }
    return [
      {
        source: entry['source'],
        text: entry['text'],
        ...(entry['isDraft'] === true && { isDraft: true }),
      },
    ];
  });
};
