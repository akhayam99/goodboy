import type { RepoInspection } from './types';

type Params = {
  readonly inspection: RepoInspection | null | undefined;
};

export const repoTrustNoteOf = ({ inspection }: Params): string | null => {
  const state = inspection?.state;
  if (state === 'ask' || state === 'declined') {
    return `This repository's agent config didn't load. Trust it in Workspace, Rules, to load it.`;
  }
  if (state === 'fork') {
    return "This branch holds code from outside this repository, so its agent config didn't load.";
  }
  return null;
};
