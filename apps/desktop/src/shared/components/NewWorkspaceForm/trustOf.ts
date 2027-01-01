import type { Project } from '@goodboy/types';

type Params = {
  readonly kinds: ReadonlyArray<Project['kind']>;
};

export type Trust = 'inPlaceTrust' | 'branchTrust' | 'mixedTrust';

export const trustOf = ({ kinds }: Params): Trust | null => {
  if (kinds.length === 0) {
    return null;
  }
  if (kinds.every((kind) => kind === 'folder')) {
    return 'inPlaceTrust';
  }
  return kinds.every((kind) => kind === 'repo') ? 'branchTrust' : 'mixedTrust';
};
