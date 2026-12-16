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
      (state.sessionProjectMounts[session.id] ?? []).map((mount): IndexEntry => {
        const projectName = projectById(state.projects, mount.projectId)?.name ?? mount.mountName;
        return {
          value: mount.mountId,
          label: mount.branch,
          secondary: [projectName, session.goal].filter((text) => text.length > 0),
          detail: `${projectName} · ${session.goal}`,
          sessionId: session.id,
          projectId: mount.projectId,
          activityAt: activityOf({ iso: session.lastOpenedAt ?? session.updatedAt }),
          isLive: mount.isAttached,
        };
      }),
    );
