import type { AppStore } from '../../store/store';
import { sessionTitle } from '../../shared/utils/sessionTitle';
import { isOpenTrackerTask } from '../commands/answers/isOpenTrackerTask';
import { trackerItemsOf } from '../commands/answers/trackerItemsOf';

type Params = {
  readonly state: AppStore;
};

const MAX_TITLES = 12;
const MAX_TITLE_CHARS = 80;

type TitleParams = {
  readonly titles: ReadonlyArray<string>;
};

const shortTitlesOf = ({ titles }: TitleParams): ReadonlyArray<string> =>
  titles
    .map((title) => title.trim())
    .filter((title) => title.length > 0 && title.length <= MAX_TITLE_CHARS)
    .slice(0, MAX_TITLES);

export const snapTargetsOf = ({ state }: Params): ReadonlyArray<string> => {
  const projects = state.projects
    .filter((project) => project.workspaceId === state.currentWorkspaceId)
    .map((project) => project.name);
  const sessions = state.sessions.filter(
    (session) => session.workspaceId === state.currentWorkspaceId && session.deletedAt == null,
  );
  const branches = sessions
    .flatMap((session) => state.sessionPhaseRuns[session.id] ?? [])
    .map((agent) => agent.branch?.trim() ?? '')
    .filter((branch) => branch.length > 0);
  const sessionTitles = shortTitlesOf({
    titles: [...sessions]
      .sort((left, right) =>
        (right.lastOpenedAt ?? right.updatedAt).localeCompare(left.lastOpenedAt ?? left.updatedAt),
      )
      .map((session) => sessionTitle({ session })),
  });
  const taskTitles = shortTitlesOf({
    titles: trackerItemsOf({ state })
      .filter(({ record }) => isOpenTrackerTask({ record }))
      .map(({ record }) => record.title),
  });
  return [...new Set([...projects, ...branches, ...sessionTitles, ...taskTitles])];
};
