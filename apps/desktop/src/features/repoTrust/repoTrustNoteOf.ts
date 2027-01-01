import { repoTrustFoundOf } from './repoTrustFoundOf';
import type { RepoInspection } from './types';

type Params = {
  readonly inspection: RepoInspection | null | undefined;
};

export const repoTrustNoteOf = ({ inspection }: Params): string | null => {
  if (inspection == null) {
    return null;
  }
  const { state, files } = inspection;
  const found = files.length === 0 ? '' : `: ${repoTrustFoundOf({ files })}`;
  if (state === 'ask' || state === 'declined') {
    return `This repository's agent config didn't load${found}. Trust it in Workspace, Rules, to load it.`;
  }
  if (state === 'fork') {
    return `This branch holds code from outside this repository, so its agent config didn't load${found}.`;
  }
  return null;
};
