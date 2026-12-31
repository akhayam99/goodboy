import type { BrowserStepWhat } from '@goodboy/types';

type Params = {
  readonly what: BrowserStepWhat;
  readonly label: string | null;
};

const unnamedOf = ({ what }: Pick<Params, 'what'>): string => {
  if (what === 'click') {
    return 'a button';
  }
  return what === 'follow' ? 'a link' : 'a field';
};

export const stepNameOf = ({ what, label }: Params): string => {
  const name = (label ?? '').replaceAll(/\s+/g, ' ').trim();
  return name === '' ? unnamedOf({ what }) : name;
};
