import type { ArgKind } from '../argKind';

type Params = {
  readonly refKind: string;
};

export const watchTouchedKindOf = ({ refKind }: Params): ArgKind => {
  if (refKind === 'session') {
    return 'session';
  }
  return refKind === 'agent' ? 'agent' : 'pullRequest';
};
