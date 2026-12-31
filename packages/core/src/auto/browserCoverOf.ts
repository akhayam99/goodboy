import { isRecord } from '@goodboy/types/helpers';
import type { AskedSave } from './siteWords/askedSaveOf';
import type { AskedSaveKind } from './siteWords/saveVerbs';

export type BrowserCover = Omit<AskedSave, 'hasFiles'> &
  Readonly<{
    message: string;
    saidAt: number;
    pages: ReadonlyArray<string>;
    files: ReadonlyArray<string>;
    isAgain: boolean;
  }>;

type Params = {
  readonly value: unknown;
};

const KINDS: ReadonlyArray<AskedSaveKind> = ['save', 'send', 'reply', 'publish'];

const addressesOf = ({ value }: Params): ReadonlyArray<string> =>
  Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [];

export const browserCoverOf = ({ value }: Params): BrowserCover | null => {
  if (!isRecord(value)) {
    return null;
  }
  const { message, sentence } = value;
  const kind = KINDS.find((candidate) => candidate === value['kind']);
  if (typeof message !== 'string' || typeof sentence !== 'string' || kind === undefined) {
    return null;
  }
  return {
    message,
    saidAt: typeof value['saidAt'] === 'number' ? value['saidAt'] : 0,
    sentence,
    kind,
    pages: addressesOf({ value: value['pages'] }),
    files: addressesOf({ value: value['files'] }),
    isAgain: value['isAgain'] === true,
  };
};
