import { sessionMountViews } from '../../../../store/slices/project-mounts/mountRowModel';
import { projectById } from '../../../../store/slices/projects/projectIndex';
import type { AppStore } from '../../../../store/store';
import { activityOf } from '../activityOf';
import type { IndexEntry } from '../indexEntry';

type Params = {
  readonly state: AppStore;
};

export const mountEntries = ({ state }: Params): ReadonlyArray<IndexEntry> =>
  state.sessions
    .filter((session) => session.deletedAt == null)
    .flatMap((session) =>
      sessionMountViews({ state, sessionId: session.id }).map((view): IndexEntry => {
        const projectName = projectById(state.projects, view.projectId)?.name ?? view.mountName;
        return {
          value: view.id,
          label: view.branch,
          secondary: [projectName, session.goal].filter((text) => text.length > 0),
          detail: `${projectName} · ${session.goal}`,
          sessionId: session.id,
          projectId: view.projectId,
          activityAt: activityOf({ iso: session.lastOpenedAt ?? session.updatedAt }),
          isLive: view.isAttached,
        };
      }),
    );
