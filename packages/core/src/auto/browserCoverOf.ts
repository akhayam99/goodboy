import { isRecord } from '@goodboy/types/helpers';
import type { AskedSave } from './siteWords/askedSaveOf';

export type BrowserCover = AskedSave &
  Readonly<{
    message: string;
    pages: ReadonlyArray<string>;
    files: ReadonlyArray<string>;
    isAgain: boolean;
  }>;

type Params = {
  readonly value: unknown;
};

const addressesOf = ({ value }: Params): ReadonlyArray<string> =>
  Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [];

export const browserCoverOf = ({ value }: Params): BrowserCover | null => {
  if (!isRecord(value)) {
    return null;
  }
  const { message, sentence, kind } = value;
  if (
    typeof message !== 'string' ||
    typeof sentence !== 'string' ||
    (kind !== 'save' && kind !== 'send')
  ) {
    return null;
  }
  return {
    message,
    sentence,
    kind,
    pages: addressesOf({ value: value['pages'] }),
    files: addressesOf({ value: value['files'] }),
    isAgain: value['isAgain'] === true,
  };
};
