import { projectById } from '../../../../store/slices/projects/projectIndex';
import type { AppStore } from '../../../../store/store';
import { activityOf } from '../activityOf';
import type { IndexEntry } from '../indexEntry';

type Params = {
  readonly state: AppStore;
};

export const scriptEntries = ({ state }: Params): ReadonlyArray<IndexEntry> => {
  const workspaceId = state.currentWorkspaceId;
  const scripts = workspaceId === null ? [] : (state.projectScripts[workspaceId] ?? []);
  return scripts.map((script): IndexEntry => {
    const projectName = projectById(state.projects, script.projectId)?.name;
    return {
      value: script.id,
      label: script.name,
      secondary: projectName === undefined ? [] : [projectName],
      detail: projectName ?? null,
      sessionId: null,
      projectId: script.projectId,
      activityAt: activityOf({ iso: script.updatedAt }),
    };
  });
};
