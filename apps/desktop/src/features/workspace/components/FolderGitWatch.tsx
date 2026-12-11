import type { WorkspaceId } from '@goodboy/types';
import { useFolderFacesOnFocus } from '../hooks/useFolderFacesOnFocus';
import { useFolderGitProbe } from '../hooks/useFolderGitProbe';
import { useRepoDivergenceCheck } from '../hooks/useRepoDivergenceCheck';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const FolderGitWatch = ({ workspaceId }: Props) => {
  useFolderGitProbe({ workspaceId, isIncludingLocalRepos: false });
  useFolderFacesOnFocus();
  useRepoDivergenceCheck({ workspaceId });
  return null;
};
