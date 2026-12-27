import type { ProjectMatch, ProjectMatchVerdict } from '@goodboy/types';
import { folderHolderLineOf } from '../../folderHolderLineOf';

type Params = {
  readonly match: ProjectMatch;
};

const VERDICT_LABEL: Readonly<Record<ProjectMatchVerdict, string>> = {
  same_repository: 'Found',
  same_name_unconfirmed: "Same name, can't confirm",
  different_repository: 'Different repository',
  not_found: 'Not found',
};

export const importFolderLineOf = ({ match }: Params): string => {
  if (match.heldBy !== null) {
    return folderHolderLineOf({ holder: match.heldBy });
  }
  if (match.isHere) {
    return 'Already here';
  }
  if (match.resolvedPath === null) {
    return VERDICT_LABEL[match.verdict];
  }
  return match.verdict === 'same_name_unconfirmed'
    ? `${match.resolvedPath}. ${VERDICT_LABEL[match.verdict]}`
    : match.resolvedPath;
};
