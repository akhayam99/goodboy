import type { Project } from '@goodboy/types';
import { FOLDER_FACE_COPY } from '../../../features/workspace/folderFaceCopy';

type Params = {
  readonly kinds: ReadonlyArray<Project['kind']>;
};

export const trustLineOf = ({ kinds }: Params): string | null => {
  if (kinds.length === 0) {
    return null;
  }
  if (kinds.every((kind) => kind === 'folder')) {
    return FOLDER_FACE_COPY.inPlaceTrust;
  }
  return kinds.every((kind) => kind === 'repo')
    ? FOLDER_FACE_COPY.branchTrust
    : FOLDER_FACE_COPY.mixedTrust;
};
