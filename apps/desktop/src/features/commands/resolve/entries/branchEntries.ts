import { projectById } from '../../../../store/slices/projects/projectIndex';
import type { AppStore } from '../../../../store/store';
import { activityOf } from '../activityOf';
import { branchNamesOf } from '../branchNamesOf';
import type { IndexEntry } from '../indexEntry';

type Params = {
  readonly state: AppStore;
};

export const branchEntries = ({ state }: Params): ReadonlyArray<IndexEntry> =>
  state.sessions
    .filter((session) => session.deletedAt == null)
    .flatMap((session) => {
      const projectId = session.activeProjectId ?? state.sessionActiveProject[session.id] ?? null;
      const projectName = projectById(state.projects, projectId)?.name ?? '';
      return branchNamesOf({ state, sessionId: session.id }).map((branch): IndexEntry => ({
        value: branch,
        label: branch,
        secondary: [session.goal, projectName].filter((text) => text.length > 0),
        detail: projectName.length > 0 ? projectName : null,
        sessionId: session.id,
        projectId,
        activityAt: activityOf({ iso: session.lastOpenedAt ?? session.updatedAt }),
      }));
    });
