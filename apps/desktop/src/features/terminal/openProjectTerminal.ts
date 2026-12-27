import type { Project } from '@goodboy/types';
import { useAppStore } from '../../store';
import { openWorkspaceTerminalAt } from './openWorkspaceTerminalAt';

type Params = {
  readonly project: Pick<Project, 'workspaceId' | 'rootPath'>;
};

export const openProjectTerminal = ({ project }: Params): void => {
  openWorkspaceTerminalAt({
    state: useAppStore.getState(),
    workspaceId: project.workspaceId,
    cwd: project.rootPath,
    isFresh: false,
  });
};
