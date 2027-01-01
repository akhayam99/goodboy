import { repoTrustFoundOf } from './repoTrustFoundOf';
import type { RepoInspection } from './types';

type Params = {
  readonly inspection: RepoInspection | null;
  readonly folder: string;
  readonly isTextHeldBack?: boolean;
  readonly isAddedAgent?: boolean;
};

type FoundParams = Pick<Params, 'inspection'>;

const foundIn = ({ inspection }: FoundParams): string =>
  inspection === null || inspection.files.length === 0
    ? ''
    : `: ${repoTrustFoundOf({ files: inspection.files })}`;

export const repoTrustNoteOf = ({
  inspection,
  folder,
  isTextHeldBack = false,
  isAddedAgent = false,
}: Params): string | null => {
  const state = inspection?.state;
  if (state === 'ask' || state === 'declined') {
    return isAddedAgent
      ? `The agent config in ${folder} isn't trusted${foundIn({ inspection })}. Goodboy can't hold it back from an agent you added. Look at it in Workspace, Rules.`
      : `The agent config in ${folder} didn't load${foundIn({ inspection })}. Trust it in Workspace, Rules, to load it.`;
  }
  if (state === 'fork') {
    return `This branch holds code from outside this repository, so its agent config didn't load${foundIn({ inspection })}.`;
  }
  return inspection?.isTextHeld === true && isTextHeldBack
    ? "This branch holds code from outside this repository, so its instructions and skills didn't load."
    : null;
};
