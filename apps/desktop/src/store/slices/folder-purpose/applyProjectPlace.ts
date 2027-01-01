import type { FolderPurpose, Project, ProjectId } from '@goodboy/types';
import { nowIso } from '../project-mounts/nowIso';
import type { FolderGitChoice } from './state';
import { storeFolderGitChoice } from './storeFolderGitChoice';
import { storeFolderGitNotice } from './storeFolderGitNotice';
import { storeFolderPurpose } from './storeFolderPurpose';
import type { SetFn } from './types';

type Params = Readonly<{
  set: SetFn;
  projectId: ProjectId;
  kind: Project['kind'];
  rootPath: string;
  gitChoice: FolderGitChoice | null;
  remoteUrl?: string;
  purpose?: FolderPurpose;
}>;

export const applyProjectPlace = ({
  set,
  projectId,
  kind,
  rootPath,
  gitChoice,
  remoteUrl,
  purpose,
}: Params): void => {
  set((state) => ({
    projects: state.projects.map((candidate) =>
      candidate.id === projectId
        ? {
            ...candidate,
            kind,
            rootPath,
            ...(remoteUrl !== undefined && { remoteUrl }),
            updatedAt: nowIso({}),
          }
        : candidate,
    ),
  }));
  storeFolderGitChoice({ set, projectId, choice: gitChoice });
  storeFolderGitNotice({ set, projectId, notice: null });
  if (purpose !== undefined) {
    storeFolderPurpose({ set, projectId, purpose });
  }
};
