import type { ProjectId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { projectById } from '../../../../store/slices/projects/projectIndex';
import { FolderGitBand } from './FolderGitBand';

type Props = {
  readonly projectId: ProjectId;
  readonly isInitiallyOpen: boolean;
};

export const FolderGitCard = ({ projectId, isInitiallyOpen }: Props) => {
  const project = useAppStore((state) => projectById(state.projects, projectId) ?? null);
  return project === null ? null : (
    <FolderGitBand project={project} isInitiallyOpen={isInitiallyOpen} />
  );
};
