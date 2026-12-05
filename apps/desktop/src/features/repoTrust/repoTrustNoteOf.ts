import type { RepoInspection } from './types';

type Params = {
  readonly inspection: RepoInspection | null | undefined;
};

export const repoTrustNoteOf = ({ inspection }: Params): string | null => {
  const state = inspection?.state;
  if (state === 'ask' || state === 'declined') {
    return "This repository's agent config didn't load. Trust it in Settings, Permissions, to load it.";
  }
  if (state === 'fork') {
    return "A fork branch never loads its repository's agent config.";
  }
  return null;
};
