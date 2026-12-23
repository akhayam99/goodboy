import type { ChipText } from './chipFaceTypes';
import { chipTimeOf } from './chipTimeOf';

type Params = {
  readonly text: ChipText;
  readonly now: number;
};

export const chipTextOf = ({ text, now }: Params): string => {
  if (text.kind === 'text') {
    return text.text;
  }
  if (text.kind === 'start') {
    return chipTimeOf({ time: { kind: 'start', start: text.start }, now });
  }
  if (text.kind === 'since') {
    return chipTimeOf({ time: { kind: 'since', at: text.at }, now });
  }
  return `${text.lead} ${chipTimeOf({ time: { kind: 'left', until: text.until }, now })}`;
};
