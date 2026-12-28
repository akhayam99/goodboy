import type { RepoTrustState } from './types';

type Params = {
  readonly state: RepoTrustState;
};

export const repoTrustLineOf = ({ state }: Params): string => {
  switch (state) {
    case 'trusted':
      return 'its agent config loads.';
    case 'ask':
      return "its agent config is new or changed and doesn't load yet.";
    case 'declined':
      return "its agent config doesn't load.";
    case 'fork':
      return 'code from outside this repository never loads its agent config.';
    case 'none':
      return 'no agent config.';
    default: {
      const exhaustive: never = state;
      return exhaustive;
    }
  }
};
