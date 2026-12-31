import type { BrowserStepWhat } from '@goodboy/types';

type Params = {
  readonly what: BrowserStepWhat;
  readonly label: string | null;
};

const READS_LIKE_THE_APP = /[,;:.!?]\s|\b(?:you|asked)\b/i;

const unnamedOf = ({ what }: Pick<Params, 'what'>): string => {
  if (what === 'click') {
    return 'a button';
  }
  return what === 'follow' ? 'a link' : 'a field';
};

export const stepNameOf = ({ what, label }: Params): string => {
  const name = (label ?? '').replaceAll(/\s+/g, ' ').trim();
  if (name === '') {
    return unnamedOf({ what });
  }
  return READS_LIKE_THE_APP.test(name) ? `"${name.replaceAll('"', '')}"` : name;
};
