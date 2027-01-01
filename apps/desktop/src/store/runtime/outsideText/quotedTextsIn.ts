import { NOTED_SOURCE } from '@goodboy/core/notedFrame';
import { saidPartsOf } from '@goodboy/core/saidPartsOf';
import type { OutsideText } from './types';

type Params = {
  readonly texts: ReadonlyArray<string>;
};

export const quotedTextsIn = ({ texts }: Params): ReadonlyArray<OutsideText> =>
  texts
    .flatMap((text) => saidPartsOf({ text }).quotes)
    .filter((quote) => quote.source !== NOTED_SOURCE);
