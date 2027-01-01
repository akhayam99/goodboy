import { repoTrustFoundOf } from './repoTrustFoundOf';
import type { RepoInspection } from './types';

type Params = {
  readonly inspection: RepoInspection | null;
  readonly isTextHeldBack?: boolean;
};

type FoundParams = {
  readonly files: ReadonlyArray<string>;
};

const foundIn = ({ files }: FoundParams): string =>
  files.length === 0 ? '' : `: ${repoTrustFoundOf({ files })}`;

export const repoTrustNoteOf = ({ inspection, isTextHeldBack = false }: Params): string | null => {
  switch (inspection?.state) {
    case 'ask':
    case 'declined':
      return `This repository's agent config didn't load${foundIn(inspection)}. Trust it in Workspace, Rules, to load it.`;
    case 'fork':
      return `This branch holds code from outside this repository, so its agent config didn't load${foundIn(inspection)}.`;
    default:
      return inspection?.isTextHeld === true && isTextHeldBack
        ? "This branch holds code from outside this repository, so its instructions and skills didn't load."
        : null;
  }
};
