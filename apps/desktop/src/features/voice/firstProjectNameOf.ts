import type { AppStore } from '../../store/store';
import { voiceWorkspaceOf } from './voiceWorkspaceOf';

type Params = {
  readonly state: AppStore;
};

export const firstProjectNameOf = ({ state }: Params): string | null => {
  const workspaceId = voiceWorkspaceOf({ state });
  const project = state.projects.find(
    (candidate) => workspaceId === null || candidate.workspaceId === workspaceId,
  );
  return project?.name ?? null;
};
