import { ownWordsOf } from '@goodboy/core/ownWordsOf';
import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import { splitOutsideText } from './splitOutsideText';
import type { OutsideText } from './types';

type Params = {
  readonly text: string;
  readonly texts: ReadonlyArray<OutsideText>;
  readonly bareLead?: string;
};

export type FramedText = {
  readonly text: string;
  readonly own: string;
};

export const framedTextOf = ({ text, texts, bareLead = '' }: Params): FramedText => {
  const split = splitOutsideText({ text, texts });
  const own = ownWordsOf({ text: split.own });
  if (split.quotes.length === 0) {
    return { text, own };
  }
  const lead = split.kept === '' ? bareLead : split.kept;
  return {
    text: [
      ...(lead === '' ? [] : [lead]),
      ...split.quotes.map(untrustedBlock),
      ...split.framed,
    ].join('\n\n'),
    own,
  };
};
