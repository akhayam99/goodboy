import { repoTrustFoundOf } from './repoTrustFoundOf';
import type { RepoInspection } from './types';

type Params = {
  readonly inspection: RepoInspection | null;
  readonly isTextHeldBack?: boolean;
};

const foundIn = ({ inspection }: Params): string =>
  inspection === null || inspection.files.length === 0
    ? ''
    : `: ${repoTrustFoundOf({ files: inspection.files })}`;

export const repoTrustNoteOf = ({ inspection, isTextHeldBack = false }: Params): string | null => {
  const state = inspection?.state;
  if (state === 'ask' || state === 'declined') {
    return `This repository's agent config didn't load${foundIn({ inspection })}. Trust it in Workspace, Rules, to load it.`;
  }
  if (state === 'fork') {
    return `This branch holds code from outside this repository, so its agent config didn't load${foundIn({ inspection })}.`;
  }
  return inspection?.isTextHeld === true && isTextHeldBack
    ? "This branch holds code from outside this repository, so its instructions and skills didn't load."
    : null;
};
