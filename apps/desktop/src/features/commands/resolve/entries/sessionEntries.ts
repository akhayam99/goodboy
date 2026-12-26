import { projectById } from '../../../../store/slices/projects/projectIndex';
import type { AppStore } from '../../../../store/store';
import { sessionTitle } from '../../../../shared/utils/sessionTitle';
import { formatAge } from '../../../../shared/utils/time/formatAge';
import { activityOf } from '../activityOf';
import { branchNamesOf } from '../branchNamesOf';
import type { IndexEntry } from '../indexEntry';
import { sessionPullRequestsOf } from '../sessionPullRequestsOf';

type Params = {
  readonly state: AppStore;
  readonly now: number;
};

export const sessionEntries = ({ state, now }: Params): ReadonlyArray<IndexEntry> =>
  state.sessions
    .filter((session) => session.deletedAt == null)
    .map((session): IndexEntry => {
      const projectId = session.activeProjectId ?? state.sessionActiveProject[session.id] ?? null;
      const projectName = projectById(state.projects, projectId)?.name ?? '';
      const at = session.lastOpenedAt ?? session.updatedAt;
      const prs = sessionPullRequestsOf({ state, sessionId: session.id });
      return {
        value: session.id,
        label: sessionTitle({ session }),
        secondary: [
          projectName,
          ...branchNamesOf({ state, sessionId: session.id }),
          ...prs.map((pr) => `${pr.repo} ${pr.number} ${pr.title}`),
        ].filter((text) => text.length > 0),
        detail: [projectName, formatAge({ from: at, now })]
          .filter((text) => text.length > 0)
          .join(' · '),
        sessionId: session.id,
        projectId,
        activityAt: activityOf({ iso: at }),
      };
    });
