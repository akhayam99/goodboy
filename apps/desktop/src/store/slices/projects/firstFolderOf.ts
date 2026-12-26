import type { Project, WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../store';

type Params = {
  readonly state: Pick<AppStore, 'projects'>;
  readonly workspaceId: WorkspaceId | null;
};

export const firstFolderOf = ({ state, workspaceId }: Params): Project | null =>
  state.projects.filter((project) => project.workspaceId === workspaceId)[0] ?? null;
