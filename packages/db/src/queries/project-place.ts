import type { Project, ProjectId } from '@goodboy/types';
import type { Database } from '../client';

type SetProjectPlaceParams = {
  readonly db: Database;
  readonly projectId: ProjectId;
  readonly kind: Project['kind'];
  readonly rootPath: string;
  readonly gitChoice: 'in-place' | null;
  readonly remoteUrl?: string | null;
};

export const setProjectPlace = ({
  projectId,
  kind,
  rootPath,
  gitChoice,
  remoteUrl,
}: SetProjectPlaceParams): Promise<void> =>
  Promise.reject(
    new Error('not built yet', { cause: { projectId, kind, rootPath, gitChoice, remoteUrl } }),
  );
