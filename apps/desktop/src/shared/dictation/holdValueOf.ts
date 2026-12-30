import type { DictationHold } from './dictationTypes';

type Params = {
  readonly hold: Pick<DictationHold, 'before' | 'selected' | 'after' | 'applied'>;
};

export const holdValueOf = ({ hold }: Params): string =>
  hold.applied ?? `${hold.before}${hold.selected}${hold.after}`;
